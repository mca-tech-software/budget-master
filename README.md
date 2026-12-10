# Budget Master v12 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v12
- **Separate `Amount Due`, `Due Date`, and `Paid` Entries on Both Items and Sub-Items:**
  - When a bill arrives before its due date, enter the **Amount Due ($)** and **Due Date** inside either an Item's **📅 Bill / Paid** window or a category's **Sub-Items** window while leaving **Paid ($)** blank.
  - Because **Paid** is separate from **Amount Due**, incoming bills appear clearly for scanning (`Due $145.00 • Dec 15`) without deducting from your Paid totals until you actually pay them.
  - Once you pay the bill, enter the amount in **Paid ($)** (or tap **`✓ Pay Due`** / **`✓ Mark Paid`**).
  - If a manual bill's **Due Date** passes with nothing entered in **Paid ($)**, the **Due Date pill** and the parent rollup **`Sub-Items (N)`** / **`📅 Bill / Paid`** pill automatically turn **red** until Paid is recorded.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v12.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL on your phone or iPad.
