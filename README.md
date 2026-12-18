# Budget Master v71 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v71
- **Streamlined `📋 Budget` Tab Layout:**
  - Moved **`💰 Allocated Budget [Year]`** directly underneath the top **Total Budget / Spent / Remaining** summary tiles.
  - Removed the 3-button action row (`Categories`, `+ Receipt`, `+ Category`) from the **Budget** tab (all three remain at the top of the **Categories** page).
  - Placed a direct one-tap **`📂 All Categories`** button right inside the Month Summary box (above the 12-month grid) alongside **`▼ More Details`**, jumping straight into the **All Categories grid** for the active month.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v71.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v71`**.
