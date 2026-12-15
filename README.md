# Budget Master v35 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v35
- **Shared Prior-Year Reserve Pool & Over-Budget Reallocation:**
  - Automatically includes unused budget from the prior year (`prevYear`) in your **Prior-Year Reserve Pool** alongside explicit per-category starting reserves (`$350` or any starting balance you set), so your full pool of last year's unused money is visible in the **🪣 Reserve** tab.
  - Lets you pull funds directly into any category—including categories that went over budget—and adjust allocations from the shared reserve pool in one place.
- **Live Next-Year Accumulation Tracker:**
  - Clearly displays how much money you have collected this year for next year (`Next-Yr Collected YTD` and full-year `Next-Yr Target`), combining explicit next-year category contributions and any surplus you swept into next year's reserve.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v35.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome.
