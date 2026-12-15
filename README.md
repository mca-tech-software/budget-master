# Budget Master v31 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v31
- **Sub-Item Credit Card (`💳 Card Due`) vs. Cash/Bank (`✓ Paid`) Status:**
  - Sub-items with unpaid credit card receipts now show an amber **`💳 Card Due: $X.XX`** badge (and **`Paid (Cash/Bank)`** only for cash/bank-settled portions) instead of turning green and claiming **`Paid`** while the credit card bill is still unpaid.
  - Once you tap **`✓ Mark Card Paid`**, the sub-item automatically turns green (`✓ Paid $X.XX`).
- **PWA Update Banner Placement & One-Tap Reload:**
  - Positioned the update banner below the top window controls with safe-area padding (`margin-right` / `env(titlebar-area-width)`) so **"Update Now"** and **`✕`** sit cleanly to the left of desktop/iPadOS window controls.
  - Tapping **Update Now** once immediately activates the waiting service worker, clears stale caches, and reloads the page cleanly without requiring multiple taps.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v31.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome.
