# Budget Master v19 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v19
- **What-If Loan Pre-Calculator & Total Loan Cost (`💳 Loans / 0%` Tab):**
  - Added a standalone **🧮 Loan Pre-Calculator (What-If)** card on the **`💳 Loans / 0%`** tab so you can enter a **Loan Amount ($)**, **Interest (% APR)**, and **Months** to check the **Monthly Payment**, **Total Interest**, **Total Loan Cost (Principal + Interest)**, and **Month 1 Principal/Interest split** before deciding whether to take out a loan—without saving anything to your budget.
  - Includes a one-tap **`+ Add This Loan to Tab`** button to copy your tested numbers straight into a new loan item if you decide to proceed.
  - Also displays **Total Interest** and **Total Loan Cost** live while entering or editing any loan inside **+ Category → 💳 Loan / 0% Financing** and on each saved loan card.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v19.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL on your phone or iPad.
