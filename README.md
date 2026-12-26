# Budget Master v98 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v98
- **Saved Credit Card Dropdown Everywhere Auto-Pay Appears:** Replaced the plain card text field with your global saved credit card list (`Amex`, `Costco Visa`, `Prime Visa`, `PayPal`, plus custom cards and a **`+ Add New Card...`** option) across all 5 Auto-Pay locations: **Sub-Items Modal**, **Inline Sub-Item Pill Editor**, **New Sub-Item Form**, **Add / Edit Category Modal**, and **Single-Item Bill Due / Paid Modal**.
- **Global Card Sync & Receipt Auto-Fill:** Auto-Pay card assignments stay synced with `getCreditCardList()` and global card renames, and tapping **`🧾 + Receipt`** on a card-funded Auto-Pay item pre-selects **💳 Credit Card (Unpaid)** and that exact card automatically.
- **Automatic Due-Date Posting for Auto-Pay:** On or after an Auto-Pay item's scheduled **Due Date** for the current calendar month (defaulting to the 1st if no due day is set, never posting early for future months):
  - **🏦 Bank Withdrawal / 🏥 HSA** auto-posts as **Paid** (`⚡ Auto-Pay`) and shows **green** right away.
  - **💳 Credit Card (chosen card)** auto-posts as an **Unpaid Credit Card** entry (`⚡ Auto-Pay`), showing **amber** (`💳 Card Due $XX.XX`) on the sub-item/category and immediately increasing that card's monthly balance in **💳 Card Summary** until marked paid at month-end (when it turns **green**).
  - Deleting an auto-posted entry suppresses re-posting for that month so it never reappears automatically.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v98.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **`v98`** right beside **Budget Master** in the header and under **⚙️ Settings**).
