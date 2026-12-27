# Budget Master v99 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v99
- **Fixed Sub-Items Modal `Funded By` & Credit Card Picker:** Fixed the broken category lookup (`$('subItemsCatId').value`) so switching **Funded By** to **💳 Credit Card** inside a sub-item's **▸ Summary** shelf immediately saves, keeps the shelf open, and displays your saved credit card dropdown (`Amex`, `Costco Visa`, `Prime Visa`, `PayPal`, `+ Add New Card...`).
- **Simplified Tap-to-Open Sub-Item Status Pills with `⚡` Auto-Pay Badges:** Sub-item pills on category tiles now act as clean, at-a-glance status indicators—showing **`⚡`** for Auto-Pay items, **amber** for unpaid credit card charges (`⚡ 💳 Amex Due $XX.XX`), **green** for paid items (`⚡ Paid $XX.XX • 🏦 Bank`), and **red** for overdue manual bills. Tapping any pill opens the **Sub-Items** editor scrolled directly to and highlighting that sub-item.
- **Full Two-Way Sync Across Sub-Items, Receipts, Pills & `💳 Card Summary`:** Changing **Funded By** or the chosen credit card in **Sub-Items** immediately updates the active month's `⚡ Auto-Pay` receipt (flipping between Paid Bank/HSA and Unpaid Credit Card), updates the category tile's status pill, and updates **💳 Card Summary**. Editing an `⚡ Auto-Pay` receipt directly in **Edit Receipt** syncs back to the sub-item or category as well.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v99.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **`v99`** right beside **Budget Master** in the header and under **⚙️ Settings**).
