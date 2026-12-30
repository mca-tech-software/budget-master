# Budget Master v106 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v106
- **Monthly `Available for Investment` on 12-Month Tiles (`app.js`, `styles.css`):** Each month tile on the **Budget** tab with logged activity now displays a single compact `💰 $X` line (`Monthly Target − Categories Spent − Loans Paid − Next-Year Reserve Set-Aside`, floored at `$0`; prior-year reserve draws and HSA spending stay excluded). No running total on individual tiles; empty future months stay clean.
- **Categories Tab Selected-Month Banner (`app.js`):** Displays `• 💰 Available for Investment: $X.XX` for the selected month (matching the month's tile), or `$0.00 (no activity)` when nothing has been logged yet.
- **Cumulative `Available for Investment` (Net Across Active Months) (`app.js`):** Added `• 💰 Available for Investment: $X.XX` inside the **Full-Year Totals** line on **All-Categories Overview**, summing net differences (`Monthly Target − Outflow`) across all active months (floored at `$0.00`, with December using exact remainder math on both budget and next-year reserve set-aside to prevent rounding drift).
- **Removed Surplus Sweep & Synced Reserve Read-Only Tile (`index.html`, `app.js`):** Removed the **Sweep Unspent Surplus** input and sweep carryover math from **Prior-Year Review & Adjust** (plus the old User's Guide bullet). Relabeled the **Reserve** tab's **Unspent Regular Budget** tile (dropping `(Sweep)`) as a read-only figure mirroring the exact same cumulative **Available for Investment** total. Per-category **Under by / Over by** tracking stays intact.
- **Delete Fiscal Year Tool (`index.html`, `app.js`, `styles.css`):** Added a **Fiscal Year to Delete** selector and **🗑 Delete Selected Year** button under **⚙️ Settings → Testing & Reset** (with an explicit confirmation prompt naming the year and protection against deleting your only remaining year).
- **Includes All v105 & v104 Enhancements:** Additional Savings carryover, custom group cloning, Year-vs-Year comparison accuracy fix, uncommitted input flush on mobile save, full-width **Categories** search bar, redesigned 2027 Quick Adjustment workflow, `↩ Log Refund` shortcut, universal `✕` clear buttons with separated `🎤` buttons, bolder up/down arrows, `.vault.txt` share-sheet export, and 2027 Auto-Pay funding carryover.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v106.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **`v106`** right beside **Budget Master** in the header and under **⚙️ Settings**).
