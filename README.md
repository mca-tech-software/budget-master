# Budget Master v15 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v15
- **Installment Loan & Zero-Interest Payoff Tracking on Main Page Items (`+ Loan / 0%`):**
  - Tap **`+ Loan / 0%`** on any item card (or **💳 Financing / Loan** inside its drawer) to track installment purchases—such as a **0% APR** appliance promotion for 12–18 months or a **3% APR** auto loan for 60 months.
  - Displays the live **month progress** (e.g., `Mo 8 of 60 (52 left)`), **Principal vs. Interest** split for the active month, **Remaining Balance**, and **Payoff Month/Year** right on the main Budget card, plus a full month-by-month amortization schedule inside the modal.
  - **Configurable Zero-Interest Payoff Warning (`1`–`6` months before due):** Set how many months ahead of the final payoff deadline you want to be warned (e.g., 4, 3, or 2 months before an 18-month zero-interest deadline). Once inside that window, the card highlights in amber—and turns urgent red in the final 1 month—so you never miss paying off a deferred-interest balance in time.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v15.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL on your phone or iPad.
