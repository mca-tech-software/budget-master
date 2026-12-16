# Budget Master v44 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v44
- **Streamlined Receipt Entry at Category Level Only:**
  - Removed the duplicate receipt entry box from inside the **Sub-Items** pop-up window so all receipts are entered and managed in one place on the category card—keeping your **Recent** store-name suggestions, autocomplete, and `✎ Edit List` consistent while still letting you tag each receipt to a sub-item via the `Sub-Item` dropdown.
  - The **Sub-Items** pop-up stays clean and focused on **Amount Due**, **Paid**, **Auto/Manual**, **Due Date**, **Billing Frequency**, and the **`📅 12-Mo ▼`** audit trail.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v44.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v44`**.
