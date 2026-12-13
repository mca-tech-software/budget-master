# Budget Master v22 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v22
- **Inline Editable Receipt Pills & Sub-Item Pills (No Pop-Up Required):**
  - Tap any receipt pill (e.g., `Trader Joe's: $84.50 ✎`) or **`+ Receipt`** on a Category card to edit the receipt name and dollar amount directly inline on the card—no pop-up window needed.
  - Tap any Sub-Item pill (e.g., `Power (Paid $145.00) ✎`) or **`+ Sub-Item`** on a Sub-Items card to edit the sub-item name, **Due ($)**, and **Paid ($)** directly inline on the card (and roll the totals up automatically).
  - Removed `backdrop-filter` blur on `.modal-backdrop` so remaining schedule/settings modals render reliably without blanking inputs in Chrome or Safari.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v22.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Chrome or Safari.
