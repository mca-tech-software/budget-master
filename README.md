# Budget Master v108 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v108
- **Funded By (`🏦 Bank` / `💳 Credit Card` / `🏥 HSA`) for Manual Items & Sub-Items (`index.html`, `app.js`, `styles.css`):** Keeps the **Funded By** selector (and credit card picker) visible for both **✋ Manual** and **⚡ Auto** items across **Add / Edit Category**, **Sub-Items** (add, summary, and inline pill editor), and **Item Bill Details**. Manual sub-item pills, sub-item summary hints, and standalone category cards now display their **`🏦 Bank`**, **`💳 [Card]`**, or **`🏥 HSA`** badge directly (defaulting existing manual items to **`🏦 Bank`** until changed; auto-posting stays strictly on **⚡ Auto** items).
- **Credit Union Bill Payer Reminder & Checkoff (`index.html`, `app.js`, `styles.css`):** Added a **`🏦 Credit Union Bill Payer`** checkbox for **Manual** categories and sub-items (carried over automatically to new fiscal years). Bill Payer items display **`🏦 Bill Payer`** on their badge, provide a one-tap **`☐ Set in Bill Payer`** / **`✓ Set in Bill Payer`** monthly checkoff button next to Due/Paid controls, show an amber **`⚠️ Not set in Bill Payer`** warning until checked off or paid, and surface clickable **`🏦 ... not set in Bill Payer`** alert chips in **All-Categories Overview** and the **Categories** tab month banner.
- **Auto-Capitalize Voice Dictation (`app.js`):** Automatically capitalizes the first letter of dictated text in empty fields and after sentence-ending punctuation (`.`, `!`, `?`) across all microphone-enabled inputs (notes, names, stores, cards, and search bars).
- **Includes All v107 & v106 Enhancements:** Fixed **Edit Category** modal stacking inside **Prior-Year Reserve Categories**, `$0.00` default prior-year carryover for new fiscal years, monthly and cumulative **Available for Investment** tracking, Surplus Sweep removal, and **🗑 Delete Fiscal Year**.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v108.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **`v108`** right beside **Budget Master** in the header and under **⚙️ Settings**).
