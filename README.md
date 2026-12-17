# Budget Master v58 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v58
- **Fixed `Last-Year Reserve Pool Override` (`🪣 Reserve` Tab):**
  - Entering a manual override and tapping **Save Pool** now strictly applies your exact number without being clamped by `Drawn (YTD)`.
  - Syncs across both the top **Last-Yr Bucket Total / Bucket Left** strip and the **🏦 Additional Savings** panel (and resets to automatic for future fiscal years).
- **`🏥 HSA Account` Bucket & Receipt Payment Option:**
  - Added a dedicated **🏥 HSA Account** panel on the **🪣 Reserve** tab tracking **Starting HSA Balance**, **HSA Spent (YTD)**, and **HSA Balance Left**.
  - Added **🏥 HSA** as a payment option in **🧾 + Receipt**, the inline receipt editor, and category default payment settings.
  - Receipts marked **🏥 HSA** log under your category for your records and deduct from your **HSA Balance Left**, while staying completely excluded from your living budget and Credit Card summary.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v58.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v58`**.
