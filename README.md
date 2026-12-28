# Budget Master v103 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v103
- **Receipt Date Calendar Picker (`Add / Edit Receipt`):** Added a native **`📅 Date`** calendar picker right next to the **Month** selector that pre-fills today's date for the current month (or the 1st for other months), syncs automatically with the Month dropdown, saves `receiptDate` on both Single and Split receipts, and stamps scheduled due dates onto newly auto-posted `⚡ Auto-Pay` entries. Existing undated receipts remain untouched until edited.
- **Chronological Day Tiles & Within-Day Reorder in `💳 Credit Card Summary`:** Each credit card now groups charges into chronological day tiles (showing the day, item count, and daily subtotal) with a one-tap **`📅 Oldest First / Newest First`** toggle (undated older receipts sit cleanly in an **Undated** tile at the bottom). Whenever a day has 2+ charges, you can reorder them right inside that tile using the touch-friendly **`⠿`** drag handle or **`▲` / `▼`** buttons to match your credit card statement line-by-line.
- **Date Badges & Chronological Sorting Across Receipt Lists:** Category receipt dropdowns and single-item Bill Due / Paid receipt lists now show compact date badges and sort chronologically by date.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v103.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **`v103`** right beside **Budget Master** in the header and under **⚙️ Settings**).
