# Budget Master v65 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v65
- **Prior-Year Reserve Bucket Decoupled from Budget Active Month:**
  - The **Prior-Year Reserve Bucket** summary tiles (**Last-Yr Bucket Total**, **Total Drawn**, and **Bucket Left**) and **📂 View Reserve Categories** popup now calculate across the **full year (Jan–Dec)** rather than cutting off at the Budget tab's selected month.
  - **Collected This Year for Next Year** remains unchanged.
  - Whenever the reserve pool or an individual reserve category goes over at any point in the year, both the red alert box and the affected category card reveal the exact **month(s)** and **overage amount(s)** (e.g., `⚠️ Over in Oct: +$111.00`), while staying quiet whenever nothing is overdrawn.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v65.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v65`**.
