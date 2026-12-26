# Budget Master v97 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v97
- **Auto-Pay `Funded By` Everywhere (`Bank Withdrawal` / `Credit Card` / `HSA` + Optional Card Name):**
  - **Sub-Items Modal (`renderSubItemsModal`):** Restored the **Funded By:** row right below **⚡ Scheduled Auto-Pay ($)** inside each Auto-Pay sub-item's **▸ Summary** shelf and surfaced the funding label (`Auto (🏦 Bank)`, `Auto (💳 Card)`, `Auto (🏥 HSA)`) in the summary hint.
  - **New Sub-Item Form:** Added a **Funded By:** selector (plus optional card name) when creating a new **⚡ Auto** sub-item, and fixed the out-of-scope variable bug in `btnAddSubItem`.
  - **Inline Sub-Item Pill Editor:** Added **Funded By:** controls directly below **Scheduled Auto-Pay ($)** on the category tile's inline sub-item editor with live Auto-Pay/Manual toggling, save persistence, and pill badge labels.
  - **Single-Item Bill Due / Paid Modal (`modalMonthEntries`):** Added **Funded By:** right below **⚡ Scheduled Auto-Pay ($)** for single-item categories set to **⚡ Auto-Pay**.
  - **Core Helpers & Loans Save Fix:** Restored `normalizeAutoFundedBy` / `formatAutoFundedByLabel` / `buildAutoFundedBadgeHtml` helpers in `app.js` and removed out-of-scope `autoFundedBy` assignments from the Loans category save branch.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v97.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **`v97`** right beside **Budget Master** in the header and under **⚙️ Settings**).
