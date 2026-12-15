# Budget Master v30 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v30
- **Clean Category Summary Grid (`View Categories`):**
  - Opening **View Categories** now shows a clean, scannable summary pill/card for every category at the top of the page—displaying **Monthly Target**, **Currently Spent**, **Month Under/Over**, and **Cumulative Under/Overspent through the active month**—eliminating endless scrolling.
  - Tapping any category summary pill opens that category's full interactive detail view (receipts, sub-items, quick entry, due dates, and 12-month audit drawer), with a quick **`← All Categories`** button to return to the summary grid.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v30.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome.
