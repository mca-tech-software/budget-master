# Budget Master v101 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v101
- **Top-Level `✏ Edit` Button on Every Category Card:** Placed a compact **`✏ Edit`** button directly in the category header (right beside **`🧾 + Receipt`** and **`▼`**) so you can edit any category with one tap without expanding the summary shelf or audit drawer. Single-item Auto-Pay categories also display their **`⚡`** funding badge right in the category title.
- **Complete Single-Item Category Auto-Pay & Credit Card Sync:** Editing a category, toggling **⚡ Auto-Pay**, or setting **Scheduled Auto-Pay ($)** now immediately syncs existing auto-posted entries (`syncAutoPostedEntryFunding`) and runs `processScheduledAutoPays()` so card-funded Auto-Pay categories post under their chosen credit card cleanly.
- **Scheduled / Pending Auto-Pay on Card in `💳 Credit Card Summary`:** Opening **💳 Credit Card Summary** automatically processes due Auto-Pay items first and displays a separate **⚡ Scheduled Auto-Pay on Card (Pending Due Date)** section for card-funded Auto-Pay categories and sub-items that haven't posted yet (without double-counting posted unpaid totals), with tap-to-edit shortcuts and fixed card-name search filtering.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v101.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **`v101`** right beside **Budget Master** in the header and under **⚙️ Settings**).
