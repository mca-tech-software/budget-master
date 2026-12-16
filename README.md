# Budget Master v46 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v46
- **Fixed `🧾 + Receipt` Button Cache Mismatch (`?v=46` Cache-Busting):**
  - Added versioned `?v=46` query strings to `styles.css`, `crypto-storage.js`, `xlsx-engine.js`, and `app.js` in `index.html` and `sw.js`, preventing browsers from pairing a newly loaded `index.html` with a stale cached `app.js` (which caused the new `🧾 + Receipt` buttons to appear on screen without active click handlers).
  - Updated the Content Security Policy from `connect-src 'none'` to `connect-src 'self'` so the same-origin startup update check works cleanly on GitHub Pages while still blocking all external servers.
  - Added defensive error reporting around opening the Global Receipt / Split Receipt modal.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v46.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v46`**.
