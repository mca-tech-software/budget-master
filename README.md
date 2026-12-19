# Budget Master v84 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v84
- **HSA / HRA-Funded Loans (`cat.financePlan.paidFromHsa`):**
  - Added a **`🏥 Paid from HSA / HRA Account`** checkbox inside both **`✏ Edit Item`** (Loan / 0% Financing mode) and **`💳 Schedule & Terms`**.
  - `getYearHsaSummary()` now includes monthly payments recorded on HSA/HRA-funded loans so **HSA Spent (YTD)**, **Full Yr**, **HSA Balance Left**, and the **HSA Account** list automatically reflect every payment.
  - `getYearBudgetTotals()` excludes HSA/HRA-funded loans from **`Total Budget` / `Allocated`**, **`Spent (YTD)`**, **`Remaining`**, and next year's **Carryover Buffer**.
  - **`Loans / 0%`** cards display a **`🏥 HSA/HRA`** badge, and **Diagnostics** counts them under **HSA Receipts / Payments** so the living-budget tie-out stays accurate.
  - `financePlan` cloning preserves `paidFromHsa` automatically when rolling into a new year.
- **Help Guide (`📖` → Section 4):** Updated the HSA Account bullet to cover HSA/HRA-funded loans.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v84.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **⚙️ Settings** shows **`v84`**).
