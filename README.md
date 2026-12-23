# Budget Master v93 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v93
- **Per-Tile `🧾 + Receipt` Buttons with Auto-Fill:** Removed the global `+ Receipt` button from the top of the **All Categories** page and placed `🧾 + Receipt` directly at the top of each category tile and sub-item tile. Tapping it automatically pre-fills the exact category (or `Category → Sub-Item`) on the receipt form, and returns you right back to the sub-items window when launched from a sub-item.
- **Decluttered Category Tiles with Collapsible `▸ Summary` Shelf:** Removed the duplicate `Prior-Yr Reserve` text and moved detailed budget metadata, notes, and variance/pace/remaining pills into a collapsible **▸ Summary** shelf on each category tile.
- **Cleaner Sub-Item Tiles with Collapsible `▸ Summary` Shelf:** Kept each sub-item tile focused on its name, status badge, Due/Paid fields, and auto-filled `🧾 + Receipt` button, tucking YTD totals, notes, Auto-Pay/Manual toggle, due day, and billing frequency controls into a collapsible **▸ Summary** shelf.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v93.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **`v93`** right beside **Budget Master** in the header and under **⚙️ Settings**).
