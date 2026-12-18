# Budget Master v76 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v76
- **Restored ALL Diagnostics Features with a Phone-Friendly 2-Column Table (`⚙️ Settings → Diagnostics`):**
  - Restored every feature from v74:
    - **App & Face ID Health Card** (version/build, Service Worker state, biometric mode `prf` vs. `platform-uv`, network & vault last-saved timestamp).
    - **Top Integrity & Sync Check Alert Banner** (green passed banner when clean; yellow warning list detailing parent/sub-item diffs, stale receipts, duplicate names, hidden parent receipts, and negative budgets—plus one-tap **`🛠 Fix Parent Roll-Ups`**).
    - **Full Controls:** **`Year` / `Scope` / `Month`** selectors, **`Hide $0.00 / blank`**, **`Mismatches only`**, quick **Search**, **`🔄 Refresh`**, and **`📋 Copy for Excel`** (still exports the full 9-column TSV with separate `Leaf Amount` and `Parent Roll-Up` columns so Excel `=SUM()` never double-counts).
    - **Full Bottom Totals & Budget-Tab Tie-Out Box** (row counts, Regular Total + leaf-sum badge, Reserve, Loans, Grand Total, Budget-tab comparison, Next-Yr Reserve, HSA, Income breakdown, and Reserve Pool override status).
    - **Collapsed Slim Bar** when **OFF**, clearing all rows from the DOM on **OFF** or vault lock.
  - **2-Column On-Screen Viewing Only:** Stripped the visible table down strictly to **`Category / Sub-Item`** (wrapping naturally, indented sub-items, tap-to-expand receipts with payment/note details neatly underneath the store name) and **`Amount`** (right-aligned `108px` tabular numbers)—no horizontal scrolling needed on phones.
- **Help Guide (`📖` → Section 7):** Updated to note the 2-column phone table alongside the full 9-column Excel copy export and all restored Diagnostics tools.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v76.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v76`**.
