# Budget Master v107 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v107
- **Fixed Edit-Pencil Modal Stacking inside Prior-Year Reserve Categories (`styles.css`):** Elevated edit/entry modals (`#modalCategory`, `#modalSubItems`, `#modalMonthEntries`, `#modalGlobalReceipt` at `z-index: 112`; `#modalItemFinance` at `113`; `#modalPassphrase` at `120`) above container/summary modals (`#modalReserveCategories`, `#modalCreditCardSummary` at `100`) while preserving nested picker stacking (`#modalReceiptTargetPicker` at `115`). Tapping **✎** inside **Prior-Year Reserve Categories** now opens **Edit Category** directly in front.
- **Default New Fiscal Years to `$0.00` Prior-Year Carryover (`app.js`):** Brand-new fiscal years created via **Prior-Year Review & Adjust** or initialized in `ensureYearObj()` now default `priorCarryoverOverrideCents` to `0`, preventing prior-year regular budget unspent amounts (already absorbed into investments) from inflating the new year's unassigned carryover buffer or **Last-Year Reserve Pool**. Existing years remain untouched, and you can still enter a custom carryover or tap **Auto** under **Reserve → Assign Buffer or Record a Reserve Draw** at any time.
- **Includes All v106 & v105 Enhancements:** Monthly `Available for Investment` on 12-month tiles and the **Categories** tab banner, net cumulative `Available for Investment` on **All-Categories Overview** and the read-only **Reserve** tab tile, complete removal of Surplus Sweep, **🗑 Delete Fiscal Year** tool under **⚙️ Settings**, Additional Savings carryover, custom group cloning, Year-vs-Year comparison accuracy fix, `↩ Log Refund` shortcut, universal `✕` clear buttons, and `.vault.txt` / `.vault.json` encrypted backups.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v107.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **`v107`** right beside **Budget Master** in the header and under **⚙️ Settings**).
