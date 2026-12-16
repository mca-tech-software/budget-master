# Budget Master v54 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v54
- **Additional Savings Balance on the 🪣 Reserve Tab:**
  - Added an editable **Additional Savings Balance ($)** placeholder to the **🏦 Additional Savings** panel on the **Reserve** tab.
  - Displays **Starting Savings**, **Pulled YTD**, and **Savings Remaining** tiles that update automatically whenever you pull funds or undo a transfer.
  - Added a **`+ Pull to Extra Income`** button alongside **`+ Add to Category Budget`** and **`+ Log Extra Expense & Fund`** so you can pull directly from Additional Savings into Extra Income for your overall annual budget.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v54.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v54`**.
