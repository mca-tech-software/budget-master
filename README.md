# Budget Master v24 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v24
- **Edit or Delete Remembered `Recent:` Store Names (`✎ Edit List`):**
  - Inside the inline receipt editor, tap **`✎ Edit List`** right next to your **`Recent:`** store chips to fix typos (for example, renaming `Trader Joe` to `Trader Joe's`) or remove unwanted names (`🗑`).
  - Renaming a store updates both the suggestion chip and every matching receipt in that category so the misspelled name disappears immediately.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v24.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Chrome or Safari.
