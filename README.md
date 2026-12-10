# Budget Master v3 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's Included in v3
- **Simple Integer Versioning (`v3`):** Version numbers increment cleanly as whole integers (`3`, `4`, `5`, ...) across the ZIP archive (`budget-master-v3.zip`), `index.html` (`#appBuildId`), `sw.js` (`budget-master-v3`), and Settings display.
- **Uncluttered Top Settings Gear (`⚙️`) & 3-Tab Bottom Navigation:**
  - Consolidates **Updates**, **Appearance (Light/Dark Mode)**, **Encrypted Backups & Export**, **Offline Excel/CSV Import**, **Security & Biometrics**, **Fiscal Year Cloning**, and **Testing & Reset** under **Settings (`⚙️`)**.
  - Keeps the bottom navigation bar focused on 3 daily tabs: **Budget**, **Charts**, and **IRA / Cash**.
- **Category Sub-Items Breakdown:** Every upper category supports a Sub-Items window to add, rename, edit, or delete individual monthly items that fold up automatically into the parent category total.
- **iPadOS & Tablet Polish:**
  - Free portrait and landscape rotation (`"orientation": "any"` in `manifest.json`).
  - 60-second download link lifetime so iPadOS Safari download prompts never expire before tapping **Download**.
  - Broadened file picker filter (`accept=".json,application/json,*/*"`) so `.vault.json` backups are always selectable in the iPadOS Files app.
  - Responsive 2-column card grid on screens `820px` and wider.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v3.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari on iPad (tap **Share -> Add to Home Screen**) or Chrome on Android (**Install app**).

## Releasing Future Updates (v4, v5, ...)
1. Increment `<meta id="appBuildId" name="app-build-id" content="4">` and `data-app-version="4"` in `index.html`.
2. Increment `APP_VERSION = '4'` and `CACHE_NAME = 'budget-master-v4'` in `sw.js`.
3. Push to GitHub Pages—your device will detect the update automatically and show the **Update Now** banner (or tap **⚙️ Settings -> Check for Updates**).
