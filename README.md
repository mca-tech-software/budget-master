# Budget Master v25 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v25
- **Credit Card (`💳 Unpaid`) vs. Cash/Bank (`✓ Paid`) Receipts & End-of-Month Card Payoff:**
  - New receipts default to **`💳 Credit Card (Unpaid)`** (with a one-tap toggle to **`✓ Paid (Cash/Bank)`** when adding or editing any receipt pill).
  - Unpaid credit card receipts still count immediately toward your category's monthly budget target (so you always know if you are on track or over budget), while showing an amber **`💳 Card Due: $X.XX`** badge instead of falsely showing as paid cash.
  - At the top of the **Categories** page (and in your main monthly summary), Budget Master totals your unpaid credit card charges for the active month and gives you a one-tap **`✓ Mark Card Paid ($X.XX)`** button when you pay your credit card bill at the end of the month—without double-counting your expenses.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v25.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome.
