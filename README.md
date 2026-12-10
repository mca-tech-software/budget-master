# Budget Master v13 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v13
- **Year-vs-Year Side-by-Side Comparison (`⚖️ Compare Years`):**
  - Open from the **Budget** screen, the **Charts** tab, or **⚙️ Settings → Fiscal Year Management** to compare any two imported fiscal years (such as `2024` vs. `2026`) side by side without modifying any saved data.
  - Switch between **Full Year (Jan–Dec)** and **YTD Through Active Month** for fair apples-to-apples comparisons between completed past years and a partial current year, or tap **`⇄`** to swap years.
  - Compares overall **Spending**, **Total Income Budget**, **Net Cushion**, and **Annual Category Allocations** with exact `$` and `%` changes, plus a category-by-category and sub-item breakdown with Group filtering and sorting by largest increase or decrease.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v13.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL on your phone or iPad.
