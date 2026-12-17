# Budget Master v61 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v61
- **Calmer, Overall-First Budget Colors (`📋 Budget` Tab):**
  - The **12-Month Grid** and **Main Month Status Box** now turn **red** strictly when your **overall combined spending** exceeds your total annual budget.
  - Individual category overages no longer turn the rest of the year's calendar red—months stay **green** (or **soft amber** if that month's total was above average) with a quiet `1 cat over` note, while still preserving full category-level tracking for **📊 Prior-Year Review & Adjust**.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v61.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v61`**.
