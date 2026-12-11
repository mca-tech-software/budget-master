# Budget Master v16 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v16
- **Dedicated `💳 Loans / 0%` Tab (Decluttered Main Budget Screen):**
  - Moved installment purchases and interest/0% promotional financing plans into their own dedicated **`💳 Loans / 0%`** tab in the bottom navigation bar so your main **Budget** screen stays clean and uncluttered.
  - Tap **`+ Category`** (from either the **Budget** tab or the **Loans / 0%** tab) and switch between **📋 Budget Category** and **💳 Loan / 0% Financing** to create a 0% promotional purchase (e.g., 12- or 18-month appliance) or an interest loan (e.g., 3% APR for 60 months).
  - Displays **Total Balance Left**, **Monthly Principal & Interest Split**, **Remaining Months**, and **Zero-Interest Payoff Warnings** (`1`–`6` months before payoff due), while still counting payments toward your overall annual budget and charts.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v16.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL on your phone or iPad.
