# Budget Master v66 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v66
- **Month Summary Banner on the Categories Page:**
  - Added the same rolled-up Month Summary banner from the **📋 Budget** tab (under/over monthly target badge, *All Categories Rolled Up* spent vs. monthly target, remaining annual balance, reserve/card notes, and **▼ More Details** toggle) directly to the top of the **📂 Categories** page.
- **Underspent Months Stay Green:**
  - Any month that is underspent overall (and within the annual budget) now stays calm green instead of turning yellow/amber when individual categories spike or go over.
- **Cleaner Dark Mode Amber:**
  - Refined the dark-mode warning tint to a cleaner, warmer amber for genuinely overspent months.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v66.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v66`**.
