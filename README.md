# Budget Master v68 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v68
- **Quiet Loan Due Reminder on the 12-Month Grid (`📋 Budget` Tab):**
  - Displays a compact **`💳 Loan due`** (or **`💳 2 loans due`**) note on any month tile that has an unpaid scheduled loan payment—keeping the box calm and uncolored—and clears automatically once that month's loan payment is marked **Paid** on the **💳 Loans / 0%** tab.
- **One-Tap Jump to Loans in Month Drilldown:**
  - Tapping a month tile with an unpaid scheduled loan shows the loan name, installment progress, and amount due alongside a **`💳 Open Loans`** button that jumps straight to the **💳 Loans / 0%** tab.
- **Clearer Loans Tab Button:**
  - Relabeled the top button on the **💳 Loans / 0%** tab from **`+ Category`** to **`+ Add Loan`**.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v68.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v68`**.
