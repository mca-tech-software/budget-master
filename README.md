# Budget Master v60 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v60
- **Consolidated Fiscal Year Planning onto the `📋 Budget` Tab:**
  - Removed the redundant **Fiscal Year Management** panel from **⚙️ Settings** so Settings stays focused strictly on app-level tools (Updates, Backups, Excel Import, Security/Biometrics, and Reset).
  - Added a one-tap **`📅 Plan [Next Year]`** button right alongside **⚖️ Compare Years** and **📊 Analyze [Prior Year] & Adjust [Active Year]** on the **📋 Budget** tab, keeping full multi-year comparison, prior-year review, and new-year creation in one place.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v60.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v60`**.
