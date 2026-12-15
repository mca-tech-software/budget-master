# Budget Master v41 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v41
- **12-Month Paid Audit Trail in BOTH Sub-Item Views (Inline Pill Editor & Sub-Items Window):**
  - **On the Category Card (Inline Sub-Item Pill):** Tap any sub-item pill (such as `Food`) and tap **`📅 12-Mo Audit`** to expand/collapse its 12-month (`Jan`–`Dec`) paid grid right inline.
  - **Inside the `Sub-Items (N)` Pop-Up Window:** Every sub-item now places a prominent **`📅 12-Mo ▼`** toggle button right in the top header next to the sub-item name, cleanly expanding and collapsing the 12-month `Jan`–`Dec` paid grid (with tap-to-jump on any month).

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v41.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v41`**.
