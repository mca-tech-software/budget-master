# Budget Master v26 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v26
- **Compact Top Monthly-Categories Button:** Quick-access compact pill at the top of the main Budget screen above the trajectory chart (`📂 View Categories for <Month>`).
- **Dynamic `Allocated Budget [Year]` Button & Quick-Edit Modal:** Tap the bottom `💰 Allocated Budget 2026` button (dynamically synced to the selected fiscal year) to adjust any category's annual allocation with quick `−$50` / `−$10` / `+$10` / `+$50` step buttons or direct input and immediately update the main dashboard.
- **Category-Level Default Payment Method:** Choose **`💳 Credit Card (Unpaid)`** or **`✓ Paid (Cash/Bank)`** inside Add/Edit Category so new receipts inherit that status automatically while individual receipts remain toggleable.
- **Full Sub-Item + Category Receipts:** Log and edit individual receipts both on standalone categories and inside sub-item categories, with automatic roll-up into sub-item Paid totals, category totals, and monthly credit card payoff tracking.
- **Multi-Tab `.xlsx` Import & Clean Dismiss:** Multi-year Excel workbooks stay loaded across tabs during import with `✓` checkmarks on committed tabs, plus a **`✓ Done / Clear Preview`** button and automatic memory cleanup when leaving Settings.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v26.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome.
