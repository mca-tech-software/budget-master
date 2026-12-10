# Budget Master v8 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v8
- **Direct On-Device Fingerprint Sensor Priority (`crypto-storage.js`):**
  - Updated WebAuthn PRF registration and unlock to request a non-discoverable, device-bound platform credential (`residentKey: 'discouraged'`, `hints: ['client-device']`, and `transports: ['internal']`) so your phone's built-in fingerprint sensor opens directly instead of creating a synced passkey in third-party password managers.
- **Includes All v7 Features:**
  - Smart CSV & Excel importer supporting Groups/Sections, Sub-Items, Rollover flags, Annual Income Sources, Additional Income, and IRA Funding, plus one-entry receipt accumulation (`+ Add` / `− Sub`).

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v8.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL on your phone or iPad.
