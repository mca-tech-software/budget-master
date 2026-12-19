# Budget Master v90 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v90
- **Two-Step Share / "Save to Files" Backup Export:** After encryption completes, a dedicated **Share / Save to Files** button calls `navigator.share()` immediately inside your tap gesture (fixing Android Chrome and iPad Safari blocking the share sheet after async encryption), with a direct **Download** button alongside it.
- **1Password Autofill Fix (Backup Passphrase Modal):** Wrapped the passphrase field inside a standard `<form>` with a paired username identifier and `autocomplete="current-password"` so 1Password fills your saved backup passphrase directly.
- **Clean Positive Tiles + Formula Line (`Additional Savings`):** Removed leading minus signs (`−`) from **Pulled YTD** and **Last-Year Reserve Pool**, and added a live formula line directly above the 4 tiles (`Starting − Pulled YTD − Last-Year Pool = Investment / Extra Expenses`).
- **Fixed `Unspent [Year] Regular Budget (Sweep)` Bug:** Switched from the undefined `totalFullYearOutflowCents` property to `totalYearSpentCents` so the tile shows your true unspent regular living budget instead of your entire annual budget.
- **New `Carryover from [Prior Year] Override`:** Added an optional override input inside **Assign Buffer or Record a Reserve Draw** (blank for auto, or enter an exact dollar amount / `$0.00` to clear it).

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v90.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **⚙️ Settings** shows **`v90`**).
