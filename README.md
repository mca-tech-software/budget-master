# Budget Master v109 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v109
- **Fixed `All-Categories Overview: Loading...` Hang (`app.js`):** Fixed an out-of-scope `subs` reference in `renderMainPageMonthSummaries()` when scanning for unscheduled Credit Union Bill Payer items by defining `const bpSubs = getCategorySubItems(cat)` directly before the 12-month loop.
- **Includes All v108 Enhancements:** Funded By (`🏦 Bank` / `💳 Credit Card` / `🏥 HSA`) visible on **Manual** categories and sub-items, **Credit Union Bill Payer** reminder & monthly checkoff, and auto-capitalized voice dictation.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v109.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **`v109`** right beside **Budget Master** in the header and under **⚙️ Settings**).
