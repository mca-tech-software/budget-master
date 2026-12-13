# Budget Master v21 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v21
- **Uncluttered Main Summary Page + Separate Categories View (`📂 View Categories for <Month>`):**
  - Removed the full scrolling list of category cards from the main **Budget** landing page so the home screen stays focused on your **Total Budget / Spent / Remaining** tiles, **Active Month On-Track Summary**, **Full-Year Budget Trajectory (`Jan–Dec`)** chart, **12-Month Summary Grid**, and clickable **Over-Budget Categories** drilldown.
  - Added a **`📂 View Categories for <Month>`** pill button at the bottom of the main summary card that opens a dedicated **Categories** page for the selected month—complete with a **← Summary** back button, **Active Month** switcher, and **`+ Category`** button.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v21.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL on your phone or iPad.
