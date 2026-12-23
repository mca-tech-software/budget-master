# Budget Master v92 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v92
- **Bottom-Right Floating `↑` / `↓` Scroll Jump Buttons:** Relocated the stacked floating Top/Bottom scroll jump controls from the top-right to the bottom-right corner (`bottom: calc(74px + var(--safe-bottom)); right: 12px;`) so they stay cleanly clear of upper controls and the bottom navigation bar.
- **Adjustable All-Categories Overview Alert Threshold (`⚙️ Settings`):** Added a configurable **All-Categories Overview Alert Threshold ($)** setting (default **$100**, saved inside your encrypted vault and `.vault.json` backups; enter `0` to flag any overage) so minor line-item overages don't clutter the overview.
- **Calmer All-Categories Overview Colors:** The **All-Categories Overview** card now turns red **only** when total full-year spending exceeds your overall annual budget (`remainingBudgetCents < 0`). Otherwise it stays calm with a softer amber status pill (`Yr OK • X Notes`) and amber detail chips.
- **Whole-Dollar Rounding in Year-End Evaluations:** Rounded all displayed totals, variances, comparisons, and suggested next-year budget adjustments to the nearest whole dollar in **Prior-Year Review & Adjust**, **Compare Years**, and the **Year-End Review & Planning** summary hint (while keeping exact cents in daily ledgers and receipts).

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v92.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **`v92`** right beside **Budget Master** in the header and under **⚙️ Settings**).
