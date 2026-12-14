# Budget Master v29 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v29
- **Fixed Sub-Item Receipt Dollar Field Padding & Responsive Spacing:**
  - Restored proper left padding (`22px`) on the dollar amount input inside Sub-Items so the `$` prefix no longer overlaps the `"A"` in `"Amount"` or obscures the first digit of entered amounts.
  - Widened the receipt dollar field and added a clean responsive wrap on narrow phone screens, plus `Enter` key submission inside sub-item receipt inputs.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v29.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome.
