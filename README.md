# Budget Master v88 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v88
- **Collapsible Accordion Panels on the `Reserve` Tab:** All 5 major sections (**Prior-Year Reserve Categories**, **Collected This Year for Next Year & Sweep**, **Assign Buffer / Record Draw**, **Additional Savings**, and **HSA / HRA Account**) now start collapsed with their headline summary numbers visible, so you can tap any one open at will.
- **New `Unspent [Year] Regular Budget (Sweep)` Tile:** Displays one accumulated surplus figure across all regular living-budget categories right alongside **Collected in [Year] for [Next Year]**.
- **Capped `Last-Year Reserve Pool` at `$0.00` & Deducted Overages:** Once draws exhaust the pool/override, **Last-Year Reserve Pool** stays at `$0.00` and any overage (`Total Drawn − Base Pool`) is subtracted from **Investment / Extra Expenses**.
- **Net `Reserve Left` Capped at `$0.00`:** When `Total Drawn >= Assigned Reserves`, **Reserve Left** shows `$0.00` instead of a positive leftover figure.
- **Dynamic Year Label for Carryover:** Renamed **Carryover Buffer** to **`Carryover from [Prior Year]`** (e.g., `Carryover from 2025` on 2026, `Carryover from 2026` on 2027).

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v88.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **⚙️ Settings** shows **`v88`**).
