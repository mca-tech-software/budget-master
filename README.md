# Budget Master v100 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v100
- **Single-Item Credit Card Name Indicators:** Fixed single-item categories (without sub-items) and `#itemBillStatusBadge` so unpaid credit card charges display the specific card name (for example, `⚡ 💳 Amex Due $XX.XX`) instead of a generic `Card Due` label.
- **Faster Edit Access:** Surfaced compact edit actions directly on category/sub-item headers so you can jump straight to editing without hunting inside collapsed summary shelves.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v100.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **`v100`** right beside **Budget Master** in the header and under **⚙️ Settings**).
