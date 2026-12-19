# Budget Master v87 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v87
- **Renamed "Envelopes" → "Categories":** Updated Reserve tab, Budget reserve bar, Diagnostics, and Help guide labels so everything consistently refers to **reserve categories**.
- **Per-Category `Reset unspent at year-end (do not roll over)` Toggle (`cat.reserveNoRollover`):**
  - Added inside **Edit Category** / **Add Category** under **Funded from Prior-Year Reserve**.
  - Unchecked (e.g., **Car Repair**): stacks `Unspent Prior Year + Next-Year Set-Aside` so it keeps growing.
  - Checked: starts next year with only its **`Next-Year Reserve Contribution ($/yr)`** and releases unspent dollars directly to **Investment / Extra Expenses** (`Additional Savings`).
- **Sweep & Released Unspent → `Investment / Extra Expenses`:**
  - Inside **`📊 Prior-Year Review & Adjust`**, the **`Sweep Unspent Surplus`** box now routes funds straight into the new year's **`Additional Savings`** (**`Investment / Extra Expenses`**) instead of splitting evenly across reserve categories, alongside any unspent dollars released by the **Reset unspent at year-end** toggle.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v87.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **⚙️ Settings** shows **`v87`**).
