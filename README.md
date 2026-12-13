# Budget Master v23 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v23
- **Automatic Per-Category Store / Payee Memory (`Recent:` Quick-Pick Pills & Autocomplete):**
  - Each category automatically remembers the store or payee names you enter across your receipts (for example, `Trader Joe's`, `Walmart`, `Costco`, and `Fred Meyer` under **Groceries & Household**) without cluttering unrelated categories.
  - When adding (`+ Receipt`) or editing a receipt pill inline, tap any remembered store pill to fill the store name and jump straight to the **`$`** amount box, or type to filter via autocomplete.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v23.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Chrome or Safari.
