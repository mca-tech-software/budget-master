# Budget Master v80 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v80
- **Recurring `Scheduled Auto-Pay ($)` on Auto-Pay Sub-Items (Manual Stays Blank):**
  - When adding a new **`⚡ Auto-Pay`** sub-item, the initial **Scheduled Auto-Pay ($)** amount entered saves as `sub.defaultDueCents` and automatically shows up on every scheduled month (respecting Monthly, Bi-Monthly, Quarterly, Semi-Annual, and Annual schedules; skipped for off-cycle months and `As Needed`).
  - Existing **`⚡ Auto-Pay`** sub-items display a dedicated **`Scheduled Auto-Pay ($)`** box inside the **Sub-Items** window (left blank until entered once so variable bills aren't unexpectedly auto-filled).
  - **`✋ Manual`** sub-items never show or apply a recurring default amount—they stay blank each month until you enter an Amount Due or log an unpaid credit card receipt.
  - Month-specific **Amount Due ($)** overrides apply strictly to that one month (clearing the override reverts to the Scheduled Auto-Pay figure). **Paid ($)** always stays blank until you tap **`Pay Due`** / **`✓ Pay Due`** or record the payment.
  - Switching a sub-item from **Auto-Pay** to **Manual** hides the Scheduled Auto-Pay box and stops applying it immediately (keeping the saved value tucked away in case you switch back).
  - Deleting a receipt from an Auto-Pay sub-item restores the scheduled Auto-Pay figure automatically.
  - `sub.defaultDueCents` also carries forward cleanly when planning next year's budget.
- **Inline Sub-Item Due Date Picker:**
  - Added the **`Due Date`** dropdown (`No due date` / `Due 1st–31st`) and a compact `⚡ Auto-Pay` / `✋ Manual` badge directly inside the inline sub-item pill editor on the category card so you can change dates without opening the full **Sub-Items** window.
- **Help Guide (`📖` → Section 3):** Updated the Sub-Items section to explain Scheduled Auto-Pay vs. blank Manual amounts and inline due date editing.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v80.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v80`**.
