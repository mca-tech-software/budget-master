# Budget Master v20 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v20
- **Main Page Active-Month Status, 12-Month Summary & Full-Year Trajectory Chart:**
  - Opening the app immediately shows whether the selected month is **On Track** or **Not Tracking / Over Budget**, listing any categories over their monthly target.
  - Displays a **Full-Year Budget Trajectory (`Jan–Dec`)** chart right on the main Budget page comparing cumulative actual spending against your budget trajectory (colored green when below/on trajectory and red when above trajectory).
  - Includes a **12-Month Summary Grid** (`Jan`–`Dec`) and **Active Month** selector: tapping any month updates the active month and category cards below, and clicking a month that is over budget or off trajectory opens an instant **Over-Budget Categories** breakdown.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v20.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL on your phone or iPad.
