# Budget Master v36 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v36
- **External Savings Pull & Allocation Panel (`🏦 Savings` in Reserve Tab):**
  - Added a dedicated **Savings** card right beneath the Prior-Year Reserve Bucket pull box in the **🪣 Reserve** tab.
  - Lets you pull funds from an external savings account into any category—such as covering an over-budget category or an extra expense purchase—either by adding to that category's annual budget or covering a purchase in the active month, while keeping a running tally and log of Savings transfers for the year.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v36.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome.
