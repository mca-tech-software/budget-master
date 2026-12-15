# Budget Master v33 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v33
- **Rolled-Up Monthly Under/Over Headline Pill:**
  - The main **Active Month Status Banner** on the Budget home screen now always displays the exact rolled-up dollar amount under or over your monthly target (`$X.XX under mo target` or `+$X.XX over mo target`) right in the headline pill—even when individual category spike chips are shown underneath—so you can see at a glance whether the selected month as a whole is underspent or overspent.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v33.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome.
