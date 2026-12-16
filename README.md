# Budget Master v56 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v56
- **Optional Last-Year Reserve Pool Override (`🪣 Reserve` Tab → `🏦 Additional Savings`):**
  - Added an optional **Last-Year Reserve Pool Override ($)** input right below **Additional Savings Balance ($)** with **Save Pool** and **Auto** reset buttons.
  - Leave it blank (default) to automatically pull your rolled-over Last-Year Reserve Pool each year, or enter a manual amount whenever you need to match your own starting records without affecting any other calculations in the app.
  - Each new fiscal year created via **📊 Prior-Year Review & Adjust** starts blank (automatic) by default.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v56.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v56`**.
