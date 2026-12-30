# Budget Master v105 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v105
- **Additional Savings Carryover & Surplus Sweep Fix (`app.js`):** Creating a new fiscal year now carries over your ending Additional Savings balance (minus manual pulls) plus any **Sweep Unspent Surplus** amount directly into the new year's `additionalSavingsBalanceCents` (automatically freeing unspent balances from **Reset unspent at year-end** reserve categories into Investment / Extra Expenses without double-counting). Also resets the sweep input to `0.00` each time the analysis modal opens.
- **Custom Category Groups Carryover (`app.js`):** Clones `customGroups` cleanly into the new fiscal year (and merges any missing groups when updating an existing target year).
- **Year-vs-Year Comparison Accuracy Fix (`app.js`):** Passes each compared year object (`objA` / `objB`) explicitly into `computeCategoryMetrics()` so savings-cover lookups reflect each year accurately instead of defaulting to the active year.
- **Uncommitted Input Flush on Mobile/iPad Save (`app.js`):** Automatically commits any focused `Base` or `Final` 2027 budget input when tapping **✅ Create & Save / Update Budget** so last-second edits are never lost.
- **Includes All v104 Enhancements:** Full-width **Categories** tab search bar, redesigned **2027 Quick Adjustment** workflow (3 base strategies + live `% Preview` opt-in + editable Final 2027 + **Prior-Year Reserve Carryover**), one-tap **`↩ Log Refund`** shortcut with optional `+ Tax %`, universal **`✕`** clear buttons inside text/search boxes with separated **`🎤`** buttons, bolder up/down arrows, direct-to-Google-Drive **`.vault.txt`** share-sheet export, and 2027 Auto-Pay funding carryover.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v105.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **`v105`** right beside **Budget Master** in the header and under **⚙️ Settings**).
