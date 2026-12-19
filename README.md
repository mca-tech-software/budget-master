# Budget Master v85 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v85
- **Collapsible `Details (N)` / `Hide Details` Toggles on 6 Inline Lists:**
  - Starts collapsed by default, hides the button when empty, displays the live item count (e.g., `Details (9)`), and keeps all edit/delete buttons working once expanded:
    1. **HSA Account → `#hsaReceiptsList`** *(Reserve tab)*
    2. **Additional Savings → `#savTransfersList`** *(Reserve tab)*
    3. **Additional Savings → `#savAdjustList`** *(Reserve tab)*
    4. **Assign Buffer → `#resBufferAssignList`** *(Reserve tab)*
    5. **IRA / Funding Sources → `#fundingSourcesContainer`** *(IRA tab)*
    6. **Bill / Paid → `#entriesListContainer`** *(Bill/Paid modal)*
  - **Charts**, **Income Manager**, on-demand modals, and core working views remain visible as requested.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v85.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **⚙️ Settings** shows **`v85`**).
