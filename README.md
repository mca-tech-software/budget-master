# Budget Master v96 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v96
- **Auto-Pay `Funded By` Selector (Bank Withdrawal / Credit Card / HSA):** Added an optional **Auto-Pay Funded By** dropdown on both categories (inside **Add / Edit Category**) and sub-items (inside the **Sub-Items** modal when set to **⚡ Auto-Pay**), plus an optional **Card Name** field when **💳 Credit Card** is selected.
- **Clear Funding Source Badges:** Sub-item summary lines now show whether an Auto-Pay item draws from `🏦 Bank`, `💳 Credit Card` (or your card name), or `🏥 HSA`.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v96.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **`v96`** right beside **Budget Master** in the header and under **⚙️ Settings**).
