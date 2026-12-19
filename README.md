# Budget Master v83 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's Fixed in v83
- **Reserve Tab Rendering Crash Fix (Restores All Reserve Categories & Numbers):**
  - Replaced the stale `priorPoolBaseCents` reference inside `renderReserveBucketView()` with `priorPoolDeductCents` so saving or loading a **`Last-Year Reserve Pool Override`** no longer throws a `ReferenceError` before the Reserve tiles and category list render.
  - Moved `syncResAllocSubSelectUI()` out of `bindEvents()` to outer scope right above `renderReserveBucketView()`, eliminating the second `ReferenceError` that stopped the Reserve tab (and downstream `renderAll()` refreshes for **Loans**, **IRA**, **Charts**, and **Diagnostics**) from finishing.
  - Preserves all **v82** features unchanged: Option B receipt-locked **`Amount Due`** / **`Paid`** fields with **`✎ Edit Receipt`** / **`✓ Mark Card Paid`**, per-category **Prior-Year Reserve** envelopes with true negative deficits (no cross-category blame), **Carryover Buffer** assignment + Undo, year-end deficit reset to `$0.00`, and sub-item routing for Reserve draws.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v83.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **⚙️ Settings** shows **`v83`**).
