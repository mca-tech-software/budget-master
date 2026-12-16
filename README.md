# Budget Master v55 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v55
- **Redesigned 🏦 Additional Savings Panel (`🪣 Reserve` Tab):**
  - Displays four live summary tiles: **Starting Savings**, **Pulled YTD** (auto-populated from Next-Year Reserve accumulations and subtracted from Starting Savings), **Last-Year Reserve Pool** (auto-populated from your Starting Bucket Total—or Drawn YTD if exceeded—and subtracted from Starting Savings), and **Investment / Extra Expenses** (what remains free to invest or spend on extra expenses after reserve allocations and any manual pulls).
- **Simplified Add / Edit Category Modal:**
  - Removed the legacy **Sinking-Fund Rollover** checkbox completely (carryovers are handled cleanly by the **🪣 Reserve** tab).
  - Automatically hides **Flexible / Annual-Only Pacing** whenever **Funded from Prior-Year Reserve** is checked.
- **Streamlined Fiscal Year Management (⚙️ Settings):**
  - Removed **Quick Clone Without Review** so new fiscal years are always created through **📊 Analyze Prior Year & Adjust New Year**.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v55.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v55`**.
