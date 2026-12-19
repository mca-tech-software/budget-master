# Budget Master v82 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v82
- **Option B — Receipt-Backed Items & Sub-Items Stay Locked & Synced:**
  - Whenever a category or sub-item has any non-HSA receipt(s) logged for the active month, its monthly **`Amount Due ($)`** and **`Paid ($)`** fields lock read-only across the **Sub-Items** modal, **inline sub-item pill editor**, and **`📅 Due / Schedule`** modal—eliminating snap-backs, difference math (`curPaid − cardUnpaid`), and receipt-vs-stored Diagnostics mismatches.
  - Shows a concise inline notice with **`✎ Edit Receipt`** (when 1 receipt exists, opening the full editor and returning you to the same modal) or **`✎ Edit Receipts (N)`** (when 2+ exist), plus **`✓ Mark Card Paid`** whenever unpaid credit card receipts exist.
  - **`⚡ Scheduled Auto-Pay ($)`** remains editable for months without receipts.
  - Fixed the inline sub-item pill **`Pay Due`** button (`data-inl-paydue-sub`) so it flips unpaid credit card receipts to `'paid'` and re-syncs cleanly.
  - Updated `setItemDirectPaidCents()` to preserve **HSA** receipts and card/payment metadata (and fixed legacy `monthlyActualsCents` ordering in `renderEntriesModal` so plain balances without receipts stay directly editable).
- **Per-Category Prior-Year Reserve Envelopes (No Cross-Category Blame):**
  - Each **`Prior-Year Reserve`** category tracks its own balance independently: `Starting Balance + Savings Cover − Full Year Drawn`.
  - Removed the Jan–Dec chronological shared-pool sweep that turned healthy late-year categories (like Property Tax) red for another category's shortfall.
  - Only a category that spends past its own balance turns red, showing its true **negative deficit** (e.g., `−$111.00`), the month(s) that pushed it over, and a **`🏦 Cover from Savings`** button targeting that category.
  - At year-end rollover, unspent balances stay attached to each category while any mid-year deficit resets cleanly to **`$0.00`** for next year.
  - **Carryover Buffer & Manual Override:** Unspent prior-year budget rolls forward into a separate non-blocking **Carryover Buffer** tile with **`+ Assign Buffer to Starting Reserve`** (plus **`🗑` Undo** via `yearObj.priorBufferAssignments`). **`Last-Year Reserve Pool Override`** stays available inside **Additional Savings** without turning healthy cards red.
  - **Sub-Item & Regular-Category Guards:** Added sub-item selectors on Reserve tab **`+ Pull` / `− Return`** and **`+ Pull into Active Month`** so pulls never write hidden parent-level receipts, removed the shared-pool pull blocker, and added confirmation warnings before pulling puts a category into deficit or flips a regular category with existing spending into Prior-Year Reserve.
- **Help Guide (`📖` → Sections 3 & 4):** Updated to explain receipt-locked editing and per-category reserve envelopes.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v82.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v82`**.
