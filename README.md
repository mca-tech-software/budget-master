# RetireLedger v2.0 — Encrypted Offline Retirement Budget PWA

**RetireLedger** is a zero-dependency, completely offline retirement budget application built for Android, iOS, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## Security & Cryptographic Architecture (v2.0)
- **Mandatory Password Gate & Encryption at Rest:** On first launch, the app requires creating a **Master Password** (min 8 characters). All financial data in IndexedDB is encrypted with a random 256-bit **Data Encryption Key (DEK)** using `AES-256-GCM` and a fresh 12-byte IV on every save. The DEK is wrapped by a Key Encryption Key derived via `PBKDF2-SHA256` (250,000 iterations).
- **Fingerprint / Face ID Biometric Unlock (WebAuthn PRF):** Users can enroll their device's biometric sensor in the **Vault** tab. Using the **WebAuthn PRF (Pseudo-Random Function)** extension + `HKDF-SHA256`, the device's authenticator deterministically derives a hardware-bound key that unwraps a second copy of the DEK in volatile RAM—never storing the Master Password on disk. Supported on Android (Chrome, Edge, Samsung Internet via Google Password Manager), iOS 18.4+ / Safari 18+ (Face ID / Touch ID via iCloud Keychain), macOS 15+, and Windows 11 Hello.
- **Encrypted-Only JSON Backups (`.vault.json`):** Plain-text JSON exports are disabled by design. Every exported `.vault.json` file is encrypted with `AES-256-GCM` (`PBKDF2-SHA256`, 250k iterations, unique salt and IV) so the file is completely unreadable ciphertext if opened in any text editor or browser.
- **100% Offline & Zero Telemetry:** Enforces a strict Content Security Policy (`connect-src 'none'; form-action 'none';`) and caches the entire application shell via Service Worker. Locks automatically after 15 minutes of inactivity.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `retireledger-github-pages.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of a GitHub repository.
3. Go to **Settings → Pages → Build and deployment → Source: Deploy from a branch**, select `main` and `/ (root)`, and click **Save**.
4. Open your live `https://<username>.github.io/<repo-name>/` URL (HTTPS is required for Web Crypto and WebAuthn biometrics) and install it to your Home Screen.

## Installing on Android & iOS
- **iOS (Safari):** Open your GitHub Pages URL in Safari → tap **Share** → **Add to Home Screen**.
- **Android (Chrome / Samsung Internet):** Open your GitHub Pages URL → tap the browser menu (`⋮`) → **Install app** or **Add to Home screen**.
