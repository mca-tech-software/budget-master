# Budget Master v49 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v49
- **Sub-Item Name First in Global Receipt Dropdowns & Live Remainder Target Label:**
  - Updated all target dropdowns in the **Global Receipt** window (**Single Category**, **Split Lines**, and **Remaining Balance Goes To**) to display **`Sub-Item (Category)`**—for example, **`Food (Groceries & Household)`**—so the sub-item name is always visible at the front and never clipped on narrow screens.
  - Added a live, non-truncated selected target readout inside the **Remaining Balance Goes To** card that updates immediately whenever you change the dropdown.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v49.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v49`**.
