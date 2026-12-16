# Budget Master v52 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v52
- **Monthly Credit Card Summary Window (`💳 Card Summary`):**
  - Added a **`💳 Card Summary`** button to the top toolbar of the Categories page (always accessible whether viewing the Categories grid or a specific category).
  - Opens a full monthly summary grouped by credit card (**Amex**, **Costco Visa**, **Prime Visa**, **PayPal**, plus any custom cards), showing **Total Card Spend**, **Unpaid (Owed)**, and **Paid Off** totals across all categories for the active month.
  - Lists every purchase under its card with the store name, category (and sub-item), payment status, and dollar amount.
  - Includes **All Card Spend** / **Unpaid Only** filters and one-tap **per-card `✓ Mark Paid`** buttons so you can pay off individual cards as each statement comes due.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v52.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v52`**.
