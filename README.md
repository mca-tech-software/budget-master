# Budget Master v72 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v72
- **Two-Step Category & Sub-Item Radio Picker Dialog in `🧾 + Receipt`:**
  - Replaced the `<select>` Category/Sub-Item pickers with a dropdown-style button that opens a dedicated **Select Category** popup grouped by section (showing `(N)` counts for categories with sub-items).
  - Tapping a category **without** sub-items fills the field and closes immediately; tapping a category **with** sub-items opens a second step inside the popup listing its sub-items as full-width **radio buttons** (with a **`← Back`** button).
  - Tapping a radio button fills the field with **`Category → Sub-Item`** (e.g., **`Groceries & Household → Produce`**) and closes automatically. Tapping the field again lets you pick a different sub-item or another category anytime.
  - Applied consistently across **Single Category** receipts, every **Split Receipt** pull-out line, and **Remaining Balance Goes To**, and removed the aggressive keyboard auto-focus when opening the receipt modal on touch devices.
- **Fixed `Check for Updates` Timing Bug:**
  - **`Check for Updates`** now shows **`Checking...`** while checking the remote build ID (`index.html?vcheck=...`, `cache: 'no-store'`) and running `swRegistration.update()`, switches to **`Downloading update...`** if a new service worker is installing, and waits for it to settle before displaying either the update banner or `"is up to date"`.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v72.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v72`**.
