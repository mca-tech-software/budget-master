# Budget Master v50 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v50
- **Dark Mode Readability Fix:** Added `color-scheme: light` / `color-scheme: dark`, global `<button>` / `<input>` / `<select>` / `<option>` dark-mode color inheritance, and explicit `var(--text)` rules on 12-month tiles, summary pills, and buttons so text is crisp and readable in Dark Mode on iPadOS and Android.
- **Categories Quick-Jump Menu Alignment Fix:** Shifted the `📂 Categories ▾` dropdown right-aligned to the trigger (`left: 0`) with dynamic viewport-edge clamping so the full category list is always visible and never cut off.
- **Sub-Items Quick-Jump Pull-Down Menu:** Added a `📂 Sub-Items (N) ▾` dropdown inside the Sub-Items window so categories with many sub-items can jump straight to any sub-item with smooth scrolling and a brief highlight pulse.
- **Clean Receipts Pull-Down Menu on Category Cards:** Replaced the multi-pill receipt cloud on Category Detail cards with a collapsible `🧾 Receipts (N) ▾` pull-down menu displaying each receipt's payment status (`💳 Card` vs `✓ Paid`), sub-item tag, store name, and dollar amount. Tapping any receipt row opens the inline editor for quick updates, toggling paid status, or deletion.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v50.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v50`**.
