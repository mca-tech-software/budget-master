# Budget Master v70 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v70
- **All Categories Rolled Up Matches Excel Column Sums Dollar-for-Dollar:**
  - The **All Categories Rolled Up** summary banner (on both **📋 Budget** and **📂 Categories**), the **12-Month Grid** tiles, the **Month Drilldown**, and the selected-month figure in the top summary strip now sum **direct regular category spending only** (excluding monthly Next-Year Reserve set-asides and separate loan payments).
- **Separate Inline Breakdown Notes:**
  - Any non-zero monthly items outside regular budget categories now display cleanly as separate notes right beside **All Categories Rolled Up**:
    - **`🌱 Next-Yr Reserve: $X/mo`** (1/12th monthly set-aside collected for next year)
    - **`💳 Loans Paid: $X`** (payments logged on the `💳 Loans / 0%` tab)
    - **`🏦 Reserve Drawn: $X`** (draws from Prior-Year Reserve buckets)
    - **`🏥 HSA: $X`** (HSA-funded medical receipts)
    - **`💳 Card Owed: $X`** (unpaid credit card charges for the month)

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v70.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v70`**.
