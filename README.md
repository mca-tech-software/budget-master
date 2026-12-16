# Budget Master v47 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v47
- **Compact Main-Page Month Summary with `▼ More Details` / `▲ Hide Details` Toggle:**
  - On the main **Budget** screen, the month status box now defaults to a clean, compact view showing just the main rolled-up amount and status badge.
  - Tap **`▼ More Details (N)`** whenever you want to inspect the full list of over-year or above-pace categories, and tap **`▲ Hide Details`** to collapse it back down.
- **Quick-Jump `📂 Categories ▾` Button on the Categories Page:**
  - Added a **`📂 Categories ▾`** button right beside **`🧾 + Receipt`** and **`+ Category`** at the top of the **Categories** screen so you can jump straight to any category (or back to **All Categories**) from anywhere on that page.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v47.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v47`**.
