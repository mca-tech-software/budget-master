# Budget Master v67 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v67
- **Fixed Group / Section Selector in Add & Edit Category:**
  - Replaced the `<datalist>` text box (which filtered out other groups once pre-filled) with a native dropdown (`<select>`) listing all existing groups and sections cleanly on iPadOS, Android, and Windows 11.
  - Added a **`+ Create New Group / Section...`** option at the bottom of the dropdown that reveals a text field whenever you want to create a brand-new group.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v67.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v67`**.
