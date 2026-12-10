# Budget Master v14 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v14
- **Billing Frequency & Starting/Billing Month (`Monthly`, `Bi-Monthly`, `Quarterly`, `Semi-Annual`, `Annual`):**
  - Every sub-item (and standalone item) now lets you pick its billing schedule—**Monthly**, **Bi-Monthly (every 2 months)**, **Quarterly (every 3 months)**, **Semi-Annual (every 6 months)**, or **Annual (once a year)**—plus the starting or billing month (`Jan`–`Dec`).
  - **Zero false red overdue alerts in off-months:** Off-cycle months automatically show when the next bill is due (e.g., `Bi-Monthly • Next Jan 18` or `Annual • Next Oct 15`) without turning red, while scheduled billing months trigger red overdue alerts if a manual bill passes its due date unpaid.
  - **Spreadsheet & CSV Template Support:** Includes optional `Frequency` and `Bill Month` columns in the CSV template, importer (with automatic anchor-month detection from your first paid month if `Bill Month` is left blank), and round-trip `.xlsx` exports.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v14.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL on your phone or iPad.
