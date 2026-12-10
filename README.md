# Budget Master v10 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v10
- **Sub-Item Auto-Payment vs. Manual Toggle & Due Date:**
  - Every sub-item inside a category's **Sub-Items** window now lets you switch between **⚡ Auto-Pay** and **✋ Manual** with one tap and choose its monthly **Due Date** (`1st`–`31st`, or `No due date`).
  - Set payment mode and due date right when creating a new sub-item or edit any existing sub-item anytime—settings persist across all 12 months and carry forward automatically when cloning a fiscal year.
  - Main category cards show each sub-item's payment mode and active-month due date (e.g., `Power (Auto • Dec 15)`) and highlight unpaid manual bills (`1 manual due`).
  - Round-trip `.xlsx` exports and the CSV template/importer also preserve `Payment` and `Due Day` columns.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v10.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL on your phone or iPad.
