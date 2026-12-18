# Budget Master v74 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v74
- **Collapsible Diagnostics Panel (`⚙️ Settings → Diagnostics`):**
  - Stays collapsed to a single slim bar when **OFF** (default, stored locally in `localStorage` with zero vault schema changes).
  - Flip **ON** to reveal the full Excel reconciliation suite:
    - **App & Face ID Health Card** (version/build, Service Worker state, biometric mode `prf` vs. `platform-uv`, network & vault last-saved timestamp — no keys or dollar figures exposed).
    - **Year / View Scope / Month** selectors (`Selected Month`, `YTD`, `Full Year`), **`Hide $0.00 / blank`**, **`Mismatches only`**, quick **Search**, **`🔄 Refresh`**, and **`📋 Copy for Excel`** (TSV with separate `Leaf Amount` and `Parent Roll-Up` columns so Excel `=SUM()` never double-counts).
    - **Automatic Integrity Checks:** Parent ≠ sub-item sums (with one-tap **`🛠 Fix Parent Roll-Ups`**), receipts ≠ stored totals (catches stale receipts after merge re-imports), duplicate category/sub-item names, hidden parent receipts under sub-items, and negative budgets/net credits.
    - **Tap-to-Expand Receipt Drilldown** right inside the table showing store/label, month, amount, payment type/card, note, `↩ Refund`, and `Prior Balance` tags.
    - **Bottom Totals & Budget-Tab Tie-Out** (Regular, Reserve, Loans, Grand Total, Budget-tab comparison, Income breakdown, Reserve Pool override status, Next-Yr Reserve, and HSA reference rows).
  - Collapses and clears all rendered rows immediately when turned **OFF** or when the vault is locked.
- **`+ Charge` / `− Refund` Toggle in `🧾 + Receipt` (Single Category) + Card-Credit Roll-Up Fix:**
  - Enter positive amounts (e.g., `12.50`) and toggle **`− Refund`** so iPad/phone keypads no longer need a minus key; negative entries display a **`↩ Refund`** pill and net against the exact credit card.
  - Updated `syncSubItemFromEntries()`, `syncCategoryFromSubItems()`, and the Sub-Items modal due sum so net-negative unpaid card credits on a sub-item offset sibling unpaid card charges cleanly.
- **Full Help Guide Refresh (`📖`):**
  - Updated Sections 2, 3, 4, 5, and 7 to match v74 accurately (preserving Section 4's Additional Savings pull-button comparison table and `[UNCOVERED]` guide).

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v74.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v74`**.
