# Budget Master v57 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v57
- **Traditional IRA — Taxes Only (100% Withheld) on the `🏦 IRA / Cash` Tab:**
  - Added a dedicated **Traditional IRA — Taxes Only (100% Withheld)** account type with separate **Federal (IRS) ($)** and **State Tax ($)** inputs.
  - Automatically sums both into **Gross Distribution**, marks **100% Withheld**, keeps **Net Deposit** at **$0.00**, and stays completely self-contained without affecting your living budget.
- **Auto-Sync Regular IRA Net Deposits to Budget Income:**
  - Regular IRA and retirement funding sources include an **Auto-sync monthly Net Deposit to Budget tab (Extra Income)** toggle (enabled by default).
  - Entering, editing, or clearing a monthly distribution automatically keeps your Budget tab's income in sync (and removing a source cleans up its synced entries).

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v57.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v57`**.
