# Budget Master v4 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v4
- **Show / Hide Password Seeing-Eye Toggle:** Every Master Password and backup passphrase input across First-Time Setup, Vault Unlock, Biometric Enrollment, Master Password Change, and Encrypted Backup Export/Restore now includes a crisp seeing-eye button to toggle between visible text and masked dots—and automatically resets to dots on close or lock.
- **Reordered Add / Edit Category Modal:** **Group / Section** is now the first field at the top of the Add/Edit Category window (with quick suggestions from existing sections), followed by **Category Name**, **Annual Allocation ($)**, and **Sinking-Fund Rollover**.
- **Previous-Year Full-Year Analysis & New-Year Adjustments:**
  - Review the entire previous year's budget vs. actual spending (highlighting exact over-budget and under-budget amounts and percentages per category and overall).
  - Adjust next year's category budgets individually or with one-tap presets (**Keep Prior Budget**, **Match Prior Actuals**, **Raise Over-Budget Only**, or **Apply % Across All**) with optional **Sinking-Fund Rollover** carryovers.
  - Accessible directly from the Budget tab's **Prior-Year Review & Adjust** bar, automatically when switching to an empty new year, or under **⚙️ Settings -> Fiscal Year Management**.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v4.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL on your iPad or phone.

## Releasing Future Updates (v5, v6, ...)
1. Increment `<meta id="appBuildId" name="app-build-id" content="5">` and `data-app-version="5"` in `index.html`.
2. Increment `APP_VERSION = '5'` and `CACHE_NAME = 'budget-master-v5'` in `sw.js`.
3. Push to GitHub Pages—your device will detect the update automatically and show the **Update Now** banner (or tap **⚙️ Settings -> Check for Updates**).
