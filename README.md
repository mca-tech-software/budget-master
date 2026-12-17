# Budget Master v62 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v62
- **Simplified `📋 Budget` Tab:**
  - Replaced the `📂 View Categories for [Month]` button with a top-of-page **`📂 Categories ▾`** pull-down menu alongside **`🧾 + Receipt`** and **`+ Category`**.
  - Removed the duplicate Full-Year Budget Trajectory chart from the Budget tab (available in **📈 Charts**) while keeping the interactive **12-Month Grid squares**.
  - Moved **⚖️ Compare Years**, **📊 Analyze Prior Year & Adjust**, and **📅 Plan Next Year** to the bottom of the Budget tab inside a collapsed-by-default **📅 Year-End Review & Planning** rollup.
  - Preserved calmer **v61** color logic (red strictly when overall combined spending exceeds the total annual budget).
- **Clearer & Cleaner `🪣 Reserve` Tab:**
  - Pinpoints the exact cause of any **Prior-Year Reserve Bucket** shortfall (specific category overage vs. a lower **Manual Pool Override**) inside the red alert box and highlights offending category cards in red instead of green.
  - Replaced the long inline list of reserve categories with an on-demand **`📂 View Reserve Categories`** popup with a **`Done`** button.
  - Added a **Pulled by Category** summary (with tap-to-filter and live dropdown readout) inside **🏦 Additional Savings**.
- **Optional Notes Everywhere:**
  - Added an optional **Note / Purchase Description** field to **Receipts** (Single & Split), **Sub-Items**, and **Categories**.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v62.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v62`**.
