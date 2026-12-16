# Budget Master v51 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v51
- **Credit Card Picker & Customizable Card List:**
  - When logging a **💳 Credit Card (Unpaid)** receipt (Single or Split mode), a **Which Credit Card?** selector appears with one-tap chips pre-seeded with **Amex**, **Costco Visa**, **Prime Visa**, and **PayPal**.
  - Type any new card name to automatically add it to your saved card list, or tap **✎ Edit Cards** to rename (updating matching receipts across all categories) or remove cards.
- **Per-Card Display in Receipts Menu & Unpaid Summary Bar:**
  - Each credit card receipt in the **🧾 Receipts (N) ▾** pull-down menu now displays its specific card badge (e.g., `💳 Amex`, `💳 Costco Visa`).
  - Tapping a receipt opens the inline editor where you can assign or switch the credit card at any time.
  - The top **Credit Card Unpaid** bar on the Categories page now displays a per-card subtotal breakdown for the active month.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v51.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v51`**.
