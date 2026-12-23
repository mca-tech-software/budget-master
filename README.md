# Budget Master v95 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v95
- **Fixed Category Detail View Rendering:** Rebuilt the `groups` map in `renderBudgetView()` before the category detail loop so tapping any category from the **All Categories** grid, **🔍 Find**, **📂 Categories ▾**, or **🔥 Most Spent** reliably displays the full category tile, group heading, **`🧾 + Receipt`** button, progress bar, **▸ Summary** shelf, and 12-month drawer.
- **Date-Stamped Encrypted Vault Backups:** Updated encrypted vault export filenames to `budget-master-encrypted-YYYY-MM-DD.vault.json` (using your device's local date) so backups don't overwrite each other and sort chronologically, while maintaining 100% backward compatibility with all previous `.vault.json` backups.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v95.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **`v95`** right beside **Budget Master** in the header and under **⚙️ Settings**).
