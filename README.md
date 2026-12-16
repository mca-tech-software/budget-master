# Budget Master v45 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v45
- **Centralized Top-Level `🧾 + Receipt` Workflow (Budget Home & Categories Page):**
  - Added a **`🧾 + Receipt`** button on both the main **Budget** screen and the **Categories** screen so every receipt can be logged from one fast, uncluttered window.
- **Global Store List & `✎ Edit List` Across All Categories:**
  - Remembers stores across your entire budget (Costco, Lowe's, Home Depot, Walmart, etc.) with autocomplete, one-tap **Recent** chips, and a global **`✎ Edit List`** manager to rename or clean up store names everywhere at once.
- **Inline Math (`+` / `−`) & Multi-Category Split Receipt with Automatic Tax Allocation:**
  - Type multiple items right into any amount box (such as `10 + 14.99 + 6.50`) without needing a calculator—live subtotals update as you type.
  - Switch to **Split Receipt** mode for multi-category trips (like Costco): enter the exact **Receipt Total** and **Tax**, pull out specific items into their categories or sub-items (with per-line **Taxable** checkboxes and inline math), and let the **Remainder** bucket automatically absorb the leftover pre-tax balance and exact remaining tax to the penny.
- **Decluttered Category Cards:**
  - Removed duplicate receipt-entry and quick-add boxes from individual category cards while preserving logged receipt pills for quick inline editing, `💳` ↔ `✓ Paid` toggling, or deletion.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v45.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v45`**.
