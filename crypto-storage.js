/**
 * RetireLedger v2.0 — Zero-Knowledge Key-Wrapped Vault
 *
 * Cryptographic Design ("Two Ways In, Never Zero"):
 *  - Every financial record in IndexedDB is ALWAYS encrypted with a random 256-bit
 *    Data Encryption Key (DEK) using AES-256-GCM and a fresh 12-byte IV per write.
 *  - Keyslot 1 (Mandatory): Master Password -> PBKDF2-SHA256 (250,000 iters) -> Password KEK -> wraps DEK.
 *  - Keyslot 2 (Optional):  Fingerprint / Face ID -> WebAuthn PRF Extension -> HKDF-SHA256 -> Biometric KEK -> wraps DEK.
 *  - Exported JSON backups are ALWAYS AES-256-GCM encrypted (.vault.json); no plaintext JSON is ever exported.
 *  - Keys exist strictly in volatile RAM and are wiped on lock or 15-minute inactivity.
 */

const CryptoStorage = (() => {
  const DB_NAME = 'RetireLedgerDB';
  const DB_VERSION = 2;
  const STORE_NAME = 'vault';
  const META_KEY = 'vault_meta_v2';
  const DATA_KEY = 'vault_payload_v2';
  const LEGACY_KEY = 'primary_ledger';
  const KDF_ITERATIONS = 250000;

  let activeDek = null;       // CryptoKey (AES-GCM 256) held strictly in volatile RAM
  let activeMeta = null;      // Cached keyslots metadata (contains NO plaintext secrets)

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
      {
        name: 'PBKDF2',
        salt: saltBytes,
        iterations: KDF_ITERATIONS,
        hash: 'SHA-256'
      },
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

  async function generateDekBytes() {
    return crypto.getRandomValues(new Uint8Array(32));
  }

  async function importDek(rawBytes) {
    return crypto.subtle.importKey(
      'raw',
      rawBytes,
      { name: 'AES-GCM', length: 256 },
      false,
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
    // Check if there is an older v1 unencrypted record to migrate
    const legacy = await idbGet(LEGACY_KEY);
    if (legacy) {
      return { status: 'setup_required', hasBiometric: false, hasLegacy: true };
    }
    return { status: 'setup_required', hasBiometric: false, hasLegacy: false };
  }

  /**
   * Initializes a brand-new encrypted vault with a mandatory Master Password.
   */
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
    // Wipe raw DEK buffer from JS memory immediately
    dekBytes.fill(0);

    const encPayload = await encryptJsonWithKey(initialState, dekKey);
    await idbPut(META_KEY, meta);
    await idbPut(DATA_KEY, encPayload);

    activeMeta = meta;
    activeDek = dekKey;
    return initialState;
  }

  /**
   * Unlocks the vault using the Master Password.
   */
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
    return data;
  }

  /**
   * Changes the Master Password by re-wrapping the existing DEK.
   */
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

  // ---- WebAuthn PRF Biometric Enrollment & Unlock (Fingerprint / Face ID) ----
  async function isPlatformAuthenticatorAvailable() {
    if (!hasWebAuthn()) return false;
    try {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch {
      return false;
    }
  }

  /**
   * Enrolls Fingerprint / Face ID using WebAuthn PRF extension.
   * Requires current Master Password once to unwrap the DEK and wrap a biometric keyslot.
   */
  async function enableBiometricUnlock(currentPassword) {
    if (!hasWebAuthn() || !hasWebCrypto()) {
      throw new Error('Biometric WebAuthn requires HTTPS (GitHub Pages) on a supported device.');
    }
    const meta = await idbGet(META_KEY);
    if (!meta || !meta.passwordSlot) throw new Error('Vault not initialized.');

    // Step 1: Verify password and unwrap DEK bytes temporarily
    const pwdSalt = b64ToBytes(meta.passwordSlot.saltB64);
    const pwdKek = await derivePasswordKek(currentPassword, pwdSalt);
    let dekBytes;
    try {
      dekBytes = await unwrapDekBytes(meta.passwordSlot, pwdKek);
    } catch {
      throw new Error('Master password is incorrect.');
    }

    try {
      const rpId = window.location.hostname;
      const userId = crypto.getRandomValues(new Uint8Array(16));
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const prfSalt = crypto.getRandomValues(new Uint8Array(32));
      const hkdfSalt = crypto.getRandomValues(new Uint8Array(16));

      // Step 2: Create platform passkey requesting PRF extension
      const cred = await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: 'RetireLedger Vault', id: rpId },
          user: {
            id: userId,
            name: 'vault@retireledger.local',
            displayName: 'RetireLedger Vault Owner'
          },
          pubKeyCredParams: [
            { type: 'public-key', alg: -7 },   // ES256
            { type: 'public-key', alg: -257 }  // RS256
          ],
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            residentKey: 'preferred',
            userVerification: 'required'
          },
          timeout: 60000,
          extensions: {
            prf: {
              eval: { first: prfSalt }
            }
          }
        }
      });

      if (!cred) throw new Error('Biometric registration was canceled.');

      const extRes = cred.getClientExtensionResults ? cred.getClientExtensionResults() : {};
      let prfOutput = extRes?.prf?.results?.first || null;

      // Some browsers (e.g. Safari/older Chrome) report prf.enabled=true on create and return the PRF output on get()
      if (!prfOutput) {
        if (extRes?.prf && extRes.prf.enabled === false) {
          throw new Error('This device/password manager does not support WebAuthn PRF key derivation. Use your Master Password.');
        }
        const assertChallenge = crypto.getRandomValues(new Uint8Array(32));
        const assertion = await navigator.credentials.get({
          publicKey: {
            challenge: assertChallenge,
            rpId,
            allowCredentials: [{ type: 'public-key', id: new Uint8Array(cred.rawId) }],
            userVerification: 'required',
            timeout: 60000,
            extensions: {
              prf: {
                eval: { first: prfSalt }
              }
            }
          }
        });
        const assertExt = assertion?.getClientExtensionResults ? assertion.getClientExtensionResults() : {};
        prfOutput = assertExt?.prf?.results?.first || null;
      }

      if (!prfOutput) {
        throw new Error('Your browser or authenticator did not return PRF encryption key material. Ensure Google Password Manager (Android) or Apple Passwords / iCloud Keychain (iOS 18.4+) is active.');
      }

      // Step 3: Derive Biometric KEK via HKDF and wrap the DEK
      const bioKek = await derivePrfKek(prfOutput, hkdfSalt);
      const bioWrapped = await wrapDekBytes(dekBytes, bioKek);

      meta.biometricSlot = {
        credentialIdB64: bytesToB64(new Uint8Array(cred.rawId)),
        prfSaltB64: bytesToB64(prfSalt),
        hkdfSaltB64: bytesToB64(hkdfSalt),
        ivB64: bioWrapped.ivB64,
        wrappedDekB64: bioWrapped.wrappedDekB64,
        enrolledAt: new Date().toISOString()
      };

      await idbPut(META_KEY, meta);
      activeMeta = meta;
    } finally {
      dekBytes.fill(0);
    }
  }

  /**
   * Unlocks the vault with Fingerprint / Face ID via WebAuthn PRF.
   */
  async function unlockWithBiometric() {
    if (!hasWebAuthn() || !hasWebCrypto()) {
      throw new Error('Biometric unlock is unavailable in this browser.');
    }
    const meta = await idbGet(META_KEY);
    const payload = await idbGet(DATA_KEY);
    if (!meta || !meta.biometricSlot || !payload) {
      throw new Error('Biometric unlock is not configured for this vault.');
    }

    const slot = meta.biometricSlot;
    const credId = b64ToBytes(slot.credentialIdB64);
    const prfSalt = b64ToBytes(slot.prfSaltB64);
    const hkdfSalt = b64ToBytes(slot.hkdfSaltB64);
    const challenge = crypto.getRandomValues(new Uint8Array(32));

    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        rpId: window.location.hostname,
        allowCredentials: [{ type: 'public-key', id: credId }],
        userVerification: 'required',
        timeout: 60000,
        extensions: {
          prf: {
            eval: { first: prfSalt }
          }
        }
      }
    });

    const extRes = assertion?.getClientExtensionResults ? assertion.getClientExtensionResults() : {};
    const prfOutput = extRes?.prf?.results?.first;
    if (!prfOutput) {
      throw new Error('Biometric key derivation failed. Please unlock with your Master Password.');
    }

    const bioKek = await derivePrfKek(prfOutput, hkdfSalt);
    let dekBytes;
    try {
      dekBytes = await unwrapDekBytes(slot, bioKek);
    } catch {
      throw new Error('Biometric key could not unwrap vault. Please unlock with your Master Password.');
    }

    const dekKey = await importDek(dekBytes);
    dekBytes.fill(0);

    const data = await decryptJsonWithKey(payload, dekKey);
    activeMeta = meta;
    activeDek = dekKey;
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

  // ---- Save & Lock ----
  async function saveState(stateObj) {
    if (!activeDek) {
      throw new Error('Vault is locked. Cannot save data without an active encryption key.');
    }
    const encPayload = await encryptJsonWithKey(stateObj, activeDek);
    await idbPut(DATA_KEY, encPayload);
  }

  function lockNow() {
    activeDek = null;
  }

  function isUnlocked() {
    return Boolean(activeDek);
  }

  async function wipeVaultCompletely() {
    activeDek = null;
    activeMeta = null;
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
      format: 'RetireLedger-Encrypted-Vault-v2',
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
    saveState,
    lockNow,
    isUnlocked,
    wipeVaultCompletely,
    encryptBackupPayload,
    decryptBackupPayload
  };
})();
