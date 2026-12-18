# Budget Master v73 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v73
- **Additional Savings Balance `+ Add` / `− Subtract` Adjustments (`🪣 Reserve` Tab):**
  - Added an **Adjust Additional Savings Balance** entry box right beneath **Save Balance** with **Amount ($)** (inline math supported), optional **Note** (e.g., *Credit card payoff*, *Next-month transfer in*, *Interest earned*), **`+ Add`**, and **`− Subtract`**.
  - Keeps balance deposits and withdrawals completely separate from **Budget** Extra Income, category spending, and your **manual pulls** log—updating **Starting Savings** and **Investment / Extra Expenses** directly.
  - Blocks subtractions that would push **Additional Savings Balance** below `$0.00`, and includes an undoable (**`🗑`**) adjustment log (stored inside your encrypted vault alongside your existing data).
- **Updated User's Guide (`📖` Help Button):**
  - Expanded Section 4 (**Reserve Tab — Bucket of Money from Last Year & Additional Savings**) with the full explanation and comparison table for **`+ Pull to Extra Income`**, **`🏦 Cover Category Shortfall`**, and **`+ Log Extra Expense & Fund`**, a plain-English explanation of **`[UNCOVERED $X.XX]`** (and **`[ABOVE PACE]`**), and guidance on the new **`+ Add` / `− Subtract`** balance adjustments—keeping the Reserve tab buttons clean with no inline hints.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v73.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v73`**.
