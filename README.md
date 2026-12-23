# Budget Master v94 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v94
- **`🔥 Most Spent` Summary Shelf on the Top `Budget` Page:** Added a collapsible **▸ 🔥 Most Spent** shelf right below **All-Categories Overview** with a **Full Year / Active Month** toggle and one-tap jump straight into any top-spending category.
- **Inline Group Management in `💰 Allocated Budget`:** Made every group heading directly editable to rename the group across all its categories, added a **+ Add Group** input (supporting empty groups with a **🗑 Remove** button while empty, saved in `yearObj.customGroups` and hidden on **All Categories** until populated), and added a **Group** dropdown on every category card for quick reassignment.
- **Persistent Sort Dropdown on `All Categories`:** Added a saved **Sort** control synced across **All Categories** and the **📂 Categories ▾** jump menu with four modes: **By Group (Default)**, **By Group (A–Z)**, **Alphabetical (A–Z)**, and **Most Spent (High → Low)**.
- **Live `🔍 Find` Search & Jump Across All 10 Lists & Menus:** Added live type-to-find search (with quick clear `✕` and Enter-to-jump where applicable) to **All Categories**, **📂 Categories ▾**, **📂 Sub-Items ▾**, **💰 Allocated Budget**, **Receipt `Select Category` Picker**, **💳 Credit Card Summary**, **📊 Prior-Year Analysis**, **⚖️ Year-vs-Year Comparison**, **🪣 Prior-Year Reserve Categories**, and **📖 Complete User's Guide**.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v94.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **`v94`** right beside **Budget Master** in the header and under **⚙️ Settings**).
