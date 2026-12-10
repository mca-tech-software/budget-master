# Budget Master v9 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v9
- **Direct Fingerprint Sensor Support Alongside 1Password (`crypto-storage.js`, `app.js`):**
  - Resolves the `"did not return PRF encryption key material"` error when using your phone's built-in local fingerprint pad alongside third-party password managers like **1Password**.
  - Enrolling **👆 Enable Fingerprint / Face ID** inside Settings now opens your phone's native fingerprint pad immediately with one tap (without re-typing your Master Password while unlocked), verifies your fingerprint via WebAuthn User Verification (`UV`), and wraps your vault key locally so 1Password continues handling all of your other accounts undisturbed.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v9.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL on your phone or iPad.
