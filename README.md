# Budget Master v91 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v91
- **Full-Year All-Categories Overview on the Budget Tab:** Replaced the active-month highlight on `#mainMonthStatusBox` with a full-year **`[Year] All-Categories Overview`** displaying full-year totals across all categories and surfacing every active full-year issue (over-budget regular categories, overdrawn/uncovered Prior-Year Reserve categories, and overdue unpaid scheduled bills) with clickable issue chips under **▼ More Details (N)**. The **📂 All Categories** subpage continues to provide month-by-month filtering and summaries.
- **Subtle Version Tag in the Top Header:** Added a small, muted **`v91`** tag right beside **Budget Master** in the top bar (synced dynamically from `APP_VERSION`) so you can verify your active build immediately on launch.
- **Floating Top-Right Stacked `↑` / `↓` Scroll Jump Buttons:** Added compact, floating **Top (`↑`)** and **Bottom (`↓`)** jump buttons pinned to the top-right corner whenever a main page or scrollable modal (such as **Allocated Budget**, **Prior-Year Reserve Categories**, **Annual Income**, or long **Category Detail** views) is tall enough to scroll—automatically hiding on short screens.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v91.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **`v91`** right beside **Budget Master** in the header and under **⚙️ Settings**).
