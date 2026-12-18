# Budget Master v77 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v77
- **Plain-Text `Store / Merchant Name` Input in `🧾 + Receipt`:**
  - Removed the `list="globalStoreDatalist"` autocomplete dropdown (and native down-arrow) from **Store / Merchant Name**, adding `autocomplete="off"` and `autocapitalize="words"` so tapping the field immediately opens the keyboard with no screen-filling store list blocking text entry.
  - The **`Saved Stores A–Z`** dropdown right underneath (plus **`✎ Edit List`**) continues to fill **Store / Merchant Name** whenever you select a saved store, and typing a matching store name still stays in sync with the dropdown.
- **Help Guide (`📖` → Section 3):** Updated the **Saved Stores A–Z** description to match the plain-text input behavior.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v77.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v77`**.
