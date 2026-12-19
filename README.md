# Budget Master v81 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v81
- **Standalone Category `Scheduled Auto-Pay ($)` (`cat.defaultDueCents`):**
  - Added **`⚡ Scheduled Auto-Pay ($)`** inside both **`✏ Edit Category`** (for non-loan, non-sub-item categories) and **`📅 Due / Schedule`** (`#modalMonthEntries`), shown **only** when **`⚡ Auto` / `⚡ Auto-Pay`** is selected (**`✋ Manual`** stays blank).
  - Uses the exact same priority order as sub-items (`getCategoryEffectiveDueInfo`):
    1. Unpaid credit card receipts logged for that month
    2. Month-specific **Amount Due ($)** override
    3. **`Scheduled Auto-Pay ($)`** (Auto-Pay + scheduled month only; skips `As Needed` and off-cycle months)
    4. Blank / `$0.00`
  - Clearing a month-specific override falls back to the scheduled Auto-Pay figure, deleting a card receipt restores it automatically, and **Paid ($)** stays blank until you tap **`✓ Mark Paid`** / **`✓ Mark Card Paid`** or record the payment.
  - Standalone categories set to **Auto-Pay** now always display a clear **`⚡ Auto`** badge (and scheduled due amount when set) on the category card, summary pill grid, and **Categories** jump dropdown—even when monthly with no due date set.
- **Upgraded Inline Sub-Item Pill Editor:**
  - Replaced the static mode badge with a **clickable `⚡ Auto-Pay` / `✋ Manual` switch** directly inside the tapped sub-item pill.
  - Added an inline **`⚡ Scheduled Auto-Pay ($)`** box (shown only when Auto-Pay is active; toggling updates visibility live without losing unsaved edits), crisp field labels (`Name`, `Month Due` / `Mo Override`, `Paid`), and a clear **`Scheduled Due: $X.XX`** banner so numbers are immediately readable with no cramped placeholder clipping.
- **Year Roll-Forward & Help Guide:**
  - Preserves `cat.defaultDueCents` (alongside `sub.defaultDueCents`) when cloning or planning next year's budget.
  - Updated **Help (`📖` → Section 3)** to cover standalone Auto-Pay and the upgraded inline sub-item pill editor.
  - Fixed `#catFreqInput` so selecting **`As Needed`** hides the Billing / Start Month dropdown cleanly.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v81.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and verify **⚙️ Settings** shows **`v81`**.
