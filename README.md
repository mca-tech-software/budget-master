# Budget Master v79 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v79
- **Full `✎ Edit Receipt` Mode & Edit Buttons on Every Receipt:**
  - Upgraded the edit trigger on every receipt row in **Category Receipts**, **💳 Card Summary**, and **📅 Bill / Paid** (non-loan categories) to a clear **`✎ Edit`** button that opens the full **`#modalGlobalReceipt`** window pre-filled in **Edit Receipt** mode.
  - Edit **Category / Sub-Item** (via the same two-step radio picker—without overwriting the receipt's existing payment type or card), **Month** (`Jan–Dec` dropdown, also available when adding new Single or Split receipts), **Store / Merchant Name** (plain text + **`Saved Stores A–Z`** + **`✎ Edit List`**), **Note**, **Payment Type** (**Credit Card / Paid / HSA**), **Credit Card** (plain-text field with saved card chips + **`✎ Edit List`**, no `globalCardDatalist` popup), **Amount** with inline math, and **`+ Charge` / `− Refund`** toggle, or **`🗑 Delete`** with confirmation.
  - Safely removes the receipt from its old category/sub-item/month, preserves any legacy non-entry `Prior Balance` at the destination, re-syncs both origin and destination totals, and refreshes every view (returning you right back to **Card Summary** or **Bill / Paid** if launched from there).
- **Help Guide (`📖` → Section 3):** Updated to document the **`✎ Edit`** button and full Edit Receipt window.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v79.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v79`**.
