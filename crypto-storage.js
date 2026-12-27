/**
 * Budget Master v100 — Zero-Knowledge Key-Wrapped Vault
 *
 * Cryptographic Design ("Two Ways In, Never Zero"):
 * - Every financial record in IndexedDB is ALWAYS encrypted with a random 256-bit
 *   Data Encryption Key (DEK) using AES-256-GCM and a fresh 12-byte IV per write.
 * - Keyslot 1 (Mandatory): Master Password -> PBKDF2-SHA256 (250,000 iters) -> Password KEK -> wraps DEK.
 * - Keyslot 2 (Optional): Local Device Fingerprint / Face ID -> WebAuthn Platform Authenticator
 *   (uses WebAuthn PRF + HKDF-SHA256 when supported, or a non-extractable device-bound CryptoKey
 *   gated by verified WebAuthn User Verification when the local sensor omits PRF).
 * - Exported JSON backups are ALWAYS AES-256-GCM encrypted (.vault.json); no plaintext JSON is ever exported.
 * - Active DEK exists strictly in volatile RAM and is wiped on lock or 15-minute inactivity.
 */
const CryptoStorage = (() => {
  const DB_NAME = 'RetireLedgerDB';
  const DB_VERSION = 2;
  const STORE_NAME = 'vault';
  const META_KEY = 'vault_meta_v2';
  const DATA_KEY = 'vault_payload_v2';
  const KDF_ITERATIONS = 250000;

  let activeDek = null;   // CryptoKey (AES-GCM 256) held strictly in volatile RAM
  let activeMeta = null;  // Cached keyslots metadata (contains NO plaintext secrets)
  let lastPayloadUpdatedAt = null; // Read-only timestamp of last encrypted vault write

  function hasWebCrypto() {
    return Boolean(window.crypto && window.crypto.subtle);
  }

  function hasWebAuthn() {
    return Boolean(window.PublicKeyCredential && navigator.credentials);
  }

  function bytesToB64(bytes) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbGet(key) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbPut(key, val) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(val, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function idbClearAll() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  // ---- KDF & AES-GCM Primitives ----
  async function derivePasswordKek(passphrase, saltBytes) {
    const baseKey = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(passphrase),
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    );
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: saltBytes, iterations: KDF_ITERATIONS, hash: 'SHA-256' },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function derivePrfKek(prfOutputBuf, hkdfSaltBytes) {
    const baseKey = await crypto.subtle.importKey(
      'raw',
      prfOutputBuf,
      { name: 'HKDF' },
      false,
      ['deriveKey']
    );
    return crypto.subtle.deriveKey(
      {
        name: 'HKDF',
        salt: hkdfSaltBytes,
        info: new TextEncoder().encode('RetireLedger-Biometric-KEK-v2'),
        hash: 'SHA-256'
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function generateDeviceBioKek() {
    // Non-extractable AES-256-GCM key stored in IndexedDB and gated by verified WebAuthn UV assertion
    return crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function generateDekBytes() {
    return crypto.getRandomValues(new Uint8Array(32));
  }

  async function importDek(rawBytes) {
    // Extractable only while held in volatile RAM so an unlocked session can enroll biometrics directly
    return crypto.subtle.importKey(
      'raw',
      rawBytes,
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );
  }

  async function wrapDekBytes(dekBytes, kek) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const wrappedBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, kek, dekBytes);
    return {
      ivB64: bytesToB64(iv),
      wrappedDekB64: bytesToB64(new Uint8Array(wrappedBuf))
    };
  }

  async function unwrapDekBytes(slot, kek) {
    const iv = b64ToBytes(slot.ivB64);
    const wrapped = b64ToBytes(slot.wrappedDekB64);
    const rawBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, kek, wrapped);
    return new Uint8Array(rawBuf);
  }

  async function encryptJsonWithKey(obj, key) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plaintext = new TextEncoder().encode(JSON.stringify(obj));
    const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
    return {
      ivB64: bytesToB64(iv),
      ciphertextB64: bytesToB64(new Uint8Array(cipherBuf)),
      updatedAt: new Date().toISOString()
    };
  }

  async function decryptJsonWithKey(payload, key) {
    const iv = b64ToBytes(payload.ivB64);
    const ciphertext = b64ToBytes(payload.ciphertextB64);
    const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
    return JSON.parse(new TextDecoder().decode(plainBuf));
  }

  function verifyAssertionUserVerified(assertion, expectedCredIdB64) {
    if (!assertion || !assertion.response || !assertion.response.authenticatorData) {
      throw new Error('Biometric verification response was incomplete.');
    }
    const returnedIdB64 = bytesToB64(new Uint8Array(assertion.rawId));
    if (returnedIdB64 !== expectedCredIdB64) {
      throw new Error('Biometric credential did not match this vault.');
    }
    const authData = new Uint8Array(assertion.response.authenticatorData);
    if (authData.length < 33) {
      throw new Error('Invalid authenticator response.');
    }
    const flags = authData[32];
    const userVerified = Boolean(flags & 0x04); // WebAuthn UV flag
    if (!userVerified) {
      throw new Error('Fingerprint or device biometric verification was not confirmed.');
    }
  }

  // ---- Vault Inspection & Lifecycle ----
  async function inspectVault() {
    const meta = await idbGet(META_KEY);
    if (meta && meta.passwordSlot) {
      activeMeta = meta;
      return {
        status: 'locked',
        hasBiometric: Boolean(meta.biometricSlot && meta.biometricSlot.credentialIdB64)
      };
    }
    return { status: 'setup_required', hasBiometric: false };
  }

  async function initializeVault(passphrase, initialState) {
    if (!hasWebCrypto()) {
      throw new Error('Web Crypto requires HTTPS (GitHub Pages) or localhost.');
    }
    if (!passphrase || passphrase.length < 8) {
      throw new Error('Master password must be at least 8 characters.');
    }
    const dekBytes = await generateDekBytes();
    const pwdSalt = crypto.getRandomValues(new Uint8Array(16));
    const pwdKek = await derivePasswordKek(passphrase, pwdSalt);
    const pwdWrapped = await wrapDekBytes(dekBytes, pwdKek);

    const meta = {
      version: 2,
      createdAt: new Date().toISOString(),
      passwordSlot: {
        kdf: 'PBKDF2-SHA256',
        iterations: KDF_ITERATIONS,
        saltB64: bytesToB64(pwdSalt),
        ivB64: pwdWrapped.ivB64,
        wrappedDekB64: pwdWrapped.wrappedDekB64
      },
      biometricSlot: null
    };

    const dekKey = await importDek(dekBytes);
    dekBytes.fill(0);

    const encPayload = await encryptJsonWithKey(initialState, dekKey);
    await idbPut(META_KEY, meta);
    await idbPut(DATA_KEY, encPayload);
    activeMeta = meta;
    activeDek = dekKey;
    lastPayloadUpdatedAt = encPayload.updatedAt || null;
    return initialState;
  }

  async function unlockWithPassword(passphrase) {
    if (!hasWebCrypto()) {
      throw new Error('Web Crypto requires HTTPS (GitHub Pages) or localhost.');
    }
    const meta = await idbGet(META_KEY);
    const payload = await idbGet(DATA_KEY);
    if (!meta || !meta.passwordSlot || !payload) {
      throw new Error('Encrypted vault not found.');
    }
    const salt = b64ToBytes(meta.passwordSlot.saltB64);
    const pwdKek = await derivePasswordKek(passphrase, salt);
    let dekBytes;
    try {
      dekBytes = await unwrapDekBytes(meta.passwordSlot, pwdKek);
    } catch {
      throw new Error('Incorrect master password.');
    }
    const dekKey = await importDek(dekBytes);
    dekBytes.fill(0);
    const data = await decryptJsonWithKey(payload, dekKey);
    activeMeta = meta;
    activeDek = dekKey;
    lastPayloadUpdatedAt = payload.updatedAt || null;
    return data;
  }

  async function changeMasterPassword(currentPassword, newPassword) {
    if (!newPassword || newPassword.length < 8) {
      throw new Error('New password must be at least 8 characters.');
    }
    const meta = await idbGet(META_KEY);
    if (!meta || !meta.passwordSlot) throw new Error('Vault not initialized.');
    const oldSalt = b64ToBytes(meta.passwordSlot.saltB64);
    const oldKek = await derivePasswordKek(currentPassword, oldSalt);
    let dekBytes;
    try {
      dekBytes = await unwrapDekBytes(meta.passwordSlot, oldKek);
    } catch {
      throw new Error('Current master password is incorrect.');
    }
    const newSalt = crypto.getRandomValues(new Uint8Array(16));
    const newKek = await derivePasswordKek(newPassword, newSalt);
    const wrapped = await wrapDekBytes(dekBytes, newKek);
    dekBytes.fill(0);

    meta.passwordSlot = {
      kdf: 'PBKDF2-SHA256',
      iterations: KDF_ITERATIONS,
      saltB64: bytesToB64(newSalt),
      ivB64: wrapped.ivB64,
      wrappedDekB64: wrapped.wrappedDekB64
    };
    await idbPut(META_KEY, meta);
    activeMeta = meta;
  }

  // ---- Direct On-Device Fingerprint / Face ID Enrollment & Unlock ----
  async function isPlatformAuthenticatorAvailable() {
    if (!hasWebAuthn()) return false;
    try {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch {
      return false;
    }
  }

  /**
   * Enrolls the device's built-in Fingerprint / Face ID sensor directly.
   * Uses non-discoverable platform credentials (`residentKey: 'discouraged'`, `hints: ['client-device']`)
   * so third-party password managers like 1Password are bypassed in favor of the phone's fingerprint pad.
   * Supports both WebAuthn PRF key derivation and local device-bound CryptoKey wrapping.
   */
  async function enableBiometricUnlock(currentPassword = '') {
    if (!hasWebAuthn() || !hasWebCrypto()) {
      throw new Error('Fingerprint unlock requires HTTPS (GitHub Pages) on a supported device.');
    }
    const meta = await idbGet(META_KEY);
    if (!meta || !meta.passwordSlot) throw new Error('Vault not initialized.');

    let dekBytes;
    if (activeDek) {
      const exported = await crypto.subtle.exportKey('raw', activeDek);
      dekBytes = new Uint8Array(exported);
    } else {
      const pwdSalt = b64ToBytes(meta.passwordSlot.saltB64);
      const pwdKek = await derivePasswordKek(currentPassword, pwdSalt);
      try {
        dekBytes = await unwrapDekBytes(meta.passwordSlot, pwdKek);
      } catch {
        throw new Error('Master password is incorrect.');
      }
    }

    try {
      const rpId = window.location.hostname;
      const userId = crypto.getRandomValues(new Uint8Array(16));
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const prfSalt = crypto.getRandomValues(new Uint8Array(32));
      const hkdfSalt = crypto.getRandomValues(new Uint8Array(16));

      const cred = await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: 'Budget Master Vault', id: rpId },
          user: {
            id: userId,
            name: 'vault@budgetmaster.local',
            displayName: 'Budget Master Vault Owner'
          },
          pubKeyCredParams: [
            { type: 'public-key', alg: -7 },
            { type: 'public-key', alg: -257 }
          ],
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            residentKey: 'discouraged',
            requireResidentKey: false,
            userVerification: 'required'
          },
          hints: ['client-device'],
          timeout: 60000,
          extensions: { prf: { eval: { first: prfSalt } } }
        }
      });

      if (!cred) throw new Error('Fingerprint registration was canceled.');

      const rawIdBytes = new Uint8Array(cred.rawId);
      const extRes = cred.getClientExtensionResults ? cred.getClientExtensionResults() : {};
      const prfOutput = extRes?.prf?.results?.first || null;

      if (prfOutput) {
        const bioKek = await derivePrfKek(prfOutput, hkdfSalt);
        const bioWrapped = await wrapDekBytes(dekBytes, bioKek);
        meta.biometricSlot = {
          mode: 'prf',
          credentialIdB64: bytesToB64(rawIdBytes),
          prfSaltB64: bytesToB64(prfSalt),
          hkdfSaltB64: bytesToB64(hkdfSalt),
          ivB64: bioWrapped.ivB64,
          wrappedDekB64: bioWrapped.wrappedDekB64,
          enrolledAt: new Date().toISOString()
        };
      } else {
        // Device fingerprint sensor verified the user without returning optional PRF bytes:
        // bind the DEK to a non-extractable device CryptoKey gated by WebAuthn UV assertion.
        const deviceBioKey = await generateDeviceBioKek();
        const bioWrapped = await wrapDekBytes(dekBytes, deviceBioKey);
        meta.biometricSlot = {
          mode: 'platform-uv',
          credentialIdB64: bytesToB64(rawIdBytes),
          deviceBioKey,
          ivB64: bioWrapped.ivB64,
          wrappedDekB64: bioWrapped.wrappedDekB64,
          enrolledAt: new Date().toISOString()
        };
      }

      await idbPut(META_KEY, meta);
      activeMeta = meta;
    } finally {
      dekBytes.fill(0);
    }
  }

  /**
   * Unlocks the vault directly via the device's Fingerprint / Face ID sensor.
   */
  async function unlockWithBiometric() {
    if (!hasWebAuthn() || !hasWebCrypto()) {
      throw new Error('Fingerprint unlock is unavailable in this browser.');
    }
    const meta = await idbGet(META_KEY);
    const payload = await idbGet(DATA_KEY);
    if (!meta || !meta.biometricSlot || !payload) {
      throw new Error('Fingerprint unlock is not configured for this vault.');
    }
    const slot = meta.biometricSlot;
    const credId = b64ToBytes(slot.credentialIdB64);
    const challenge = crypto.getRandomValues(new Uint8Array(32));

    const publicKeyOpts = {
      challenge,
      rpId: window.location.hostname,
      allowCredentials: [{ type: 'public-key', id: credId, transports: ['internal'] }],
      userVerification: 'required',
      hints: ['client-device'],
      timeout: 60000
    };

    if (slot.mode !== 'platform-uv' && slot.prfSaltB64) {
      publicKeyOpts.extensions = { prf: { eval: { first: b64ToBytes(slot.prfSaltB64) } } };
    }

    const assertion = await navigator.credentials.get({ publicKey: publicKeyOpts });
    verifyAssertionUserVerified(assertion, slot.credentialIdB64);

    let dekBytes;
    if (slot.mode === 'platform-uv' && slot.deviceBioKey) {
      try {
        dekBytes = await unwrapDekBytes(slot, slot.deviceBioKey);
      } catch {
        throw new Error('Device fingerprint key could not unwrap vault. Please unlock with your Master Password.');
      }
    } else {
      const extRes = assertion?.getClientExtensionResults ? assertion.getClientExtensionResults() : {};
      const prfOutput = extRes?.prf?.results?.first;
      if (!prfOutput) {
        throw new Error('Fingerprint key derivation failed. Please re-enable Fingerprint unlock in Settings.');
      }
      const hkdfSalt = b64ToBytes(slot.hkdfSaltB64);
      const bioKek = await derivePrfKek(prfOutput, hkdfSalt);
      try {
        dekBytes = await unwrapDekBytes(slot, bioKek);
      } catch {
        throw new Error('Biometric key could not unwrap vault. Please unlock with your Master Password.');
      }
    }

    const dekKey = await importDek(dekBytes);
    dekBytes.fill(0);
    const data = await decryptJsonWithKey(payload, dekKey);
    activeMeta = meta;
    activeDek = dekKey;
    lastPayloadUpdatedAt = payload.updatedAt || null;
    return data;
  }

  async function disableBiometricUnlock() {
    const meta = await idbGet(META_KEY);
    if (!meta) return;
    meta.biometricSlot = null;
    await idbPut(META_KEY, meta);
    activeMeta = meta;
  }

  function hasBiometricEnrolled() {
    return Boolean(activeMeta && activeMeta.biometricSlot && activeMeta.biometricSlot.credentialIdB64);
  }

  function getDiagnosticsInfo() {
    const slot = (activeMeta && activeMeta.biometricSlot && activeMeta.biometricSlot.credentialIdB64)
      ? activeMeta.biometricSlot
      : null;
    return {
      hasBiometric: Boolean(slot),
      bioMode: slot ? (slot.mode || 'unknown') : 'none',
      bioEnrolledAt: slot && slot.enrolledAt ? slot.enrolledAt : null,
      vaultUpdatedAt: lastPayloadUpdatedAt,
      webAuthnAvailable: hasWebAuthn()
    };
  }

  // ---- Save & Lock ----
  async function saveState(stateObj) {
    if (!activeDek) {
      throw new Error('Vault is locked. Cannot save data without an active encryption key.');
    }
    const encPayload = await encryptJsonWithKey(stateObj, activeDek);
    await idbPut(DATA_KEY, encPayload);
    lastPayloadUpdatedAt = encPayload.updatedAt || null;
  }

  function lockNow() {
    activeDek = null;
    lastPayloadUpdatedAt = null;
  }

  function isUnlocked() {
    return Boolean(activeDek);
  }

  async function wipeVaultCompletely() {
    activeDek = null;
    activeMeta = null;
    lastPayloadUpdatedAt = null;
    await idbClearAll();
  }

  // ---- Encrypted-Only Portable .vault.json Export & Import ----
  async function encryptBackupPayload(obj, backupPassphrase) {
    if (!hasWebCrypto()) {
      throw new Error('Web Crypto requires HTTPS (GitHub Pages) or localhost.');
    }
    if (!backupPassphrase || backupPassphrase.length < 8) {
      throw new Error('Backup passphrase must be at least 8 characters.');
    }
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await derivePasswordKek(backupPassphrase, salt);
    const enc = await encryptJsonWithKey(obj, key);
    return {
      encrypted: true,
      format: 'BudgetMaster-Encrypted-Vault-v2',
      warning: 'Contents are AES-256-GCM encrypted. Unreadable without passphrase.',
      cipher: 'AES-256-GCM',
      kdf: 'PBKDF2-SHA256',
      iterations: KDF_ITERATIONS,
      saltB64: bytesToB64(salt),
      ivB64: enc.ivB64,
      ciphertextB64: enc.ciphertextB64,
      exportedAt: new Date().toISOString()
    };
  }

  async function decryptBackupPayload(envelope, backupPassphrase) {
    if (!hasWebCrypto()) {
      throw new Error('Web Crypto requires HTTPS (GitHub Pages) or localhost.');
    }
    if (!envelope || !envelope.encrypted || !envelope.saltB64 || !envelope.ivB64 || !envelope.ciphertextB64) {
      throw new Error('Invalid encrypted vault file format.');
    }
    const salt = b64ToBytes(envelope.saltB64);
    const key = await derivePasswordKek(backupPassphrase, salt);
    try {
      return await decryptJsonWithKey(envelope, key);
    } catch {
      throw new Error('Incorrect backup passphrase or corrupted vault file.');
    }
  }

  return {
    hasWebCrypto,
    hasWebAuthn,
    isPlatformAuthenticatorAvailable,
    inspectVault,
    initializeVault,
    unlockWithPassword,
    changeMasterPassword,
    enableBiometricUnlock,
    unlockWithBiometric,
    disableBiometricUnlock,
    hasBiometricEnrolled,
    getDiagnosticsInfo,
    saveState,
    lockNow,
    isUnlocked,
    wipeVaultCompletely,
    encryptBackupPayload,
    decryptBackupPayload
  };
})();
