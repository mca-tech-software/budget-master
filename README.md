# Budget Master v78 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v78
- **Upfront Diagnostics Totals & Mismatch Alert Banner (`⚙️ Settings → Diagnostics`):**
  - Moved the **Totals & Budget-Tab Tie-Out** box (`#diagTotalsSummary`) directly beneath the **Year / View Scope / Month** selectors so you see the scope, row counts, Regular Categories Total, Reserve, Loans, Grand Total, Budget-tab comparison, Next-Year Reserve, HSA, Income breakdown, and Reserve Pool status immediately without scrolling past every entry.
  - Placed the **Sync & Integrity Alert Banner** (`#diagIntegrityAlert`) directly **above** the Totals box (above the filters/search toolbar and 2-column category/sub-item table).
  - Kept all v76/v77 features intact: 2-column phone-friendly table, tap-to-expand receipts, `Hide $0.00 / blank`, `Mismatches only`, search, `🔄 Refresh`, 9-column `📋 Copy for Excel`, App & Face ID health card, collapsed-when-OFF privacy behavior, and plain-text **`Store / Merchant Name`** input (no `globalStoreDatalist` popup) with **`Saved Stores A–Z`** underneath.
- **Help Guide (`📖` → Section 7):** Updated to match the upfront alert banner and totals box order.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v78.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v78`**.
