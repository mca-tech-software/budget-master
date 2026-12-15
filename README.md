# Budget Master v34 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v34
- **Prior-Year Reserve Bucket Tab (`🪣 Reserve` in Bottom Navigation Bar):**
  - Added a dedicated **Reserve** button in the bottom navigation bar showing your full bucket of money from last year (`Starting Reserve`, `Drawn YTD`, `Remaining Reserve`, and `Next-Yr Set-Aside`).
  - Displays every category you checked as **Funded from Prior-Year Reserve** (or accumulating a Next-Year Reserve), with interactive controls to pull/draw funds from the reserve for the active month (`+ Draw` / `− Return`) or adjust each category's starting reserve balance and next-year contribution directly in one place.
- **Quick-Launch `❓ Help` Button & Complete User's Guide:**
  - Added a **`❓ Help`** pill button in the top header bar that opens an easy-to-follow, searchable/sectioned **Complete User's Guide** covering Vault & Biometrics, Budget & Monthly Pace, Categories & Sub-Items, Credit Card vs. Cash Receipts, Prior-Year Reserve Bucket, Loans / 0% Financing, Excel Import/Export, and Syncing Between Android & iPad.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v34.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome.
