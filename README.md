# Budget Master v104 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v104
- **Universal `✕` Clear Button Inside Every Text/Search Field + Separated `🎤` Button (Option 1):** Every eligible text and search field now has a clean **`✕`** clear button tucked inside the right edge of the input box (auto-hiding when empty), while the **`🎤`** voice dictation button sits *outside* the text border as its own distinct button with a clear gap—preventing accidental taps on **`✕`** when aiming for the microphone.
- **Bolder Up/Down Arrows:** Increased thickness, size, and contrast on both the **💳 Credit Card Summary** within-day reorder arrows (`▲` / `▼`) and the floating bottom-right scroll-jump arrows (`↑` / `↓`).
- **Direct-to-Google-Drive Encrypted Vault Export (`.vault.txt` + Native Save As):**
  - Tapping **Share / Save to Files** hands the AES-256-GCM encrypted backup to the system share sheet as **`.vault.txt`** (`text/plain`) so Chrome on Android and iPad opens **Google Drive / Save to Files** directly instead of silently dropping into Downloads.
  - On supported desktop browsers (like Windows 11 Chrome/Edge), opens a native **Save As** folder picker for **`.vault.json`**; falls back to Downloads with an explicit toast if unsupported.
  - **Restore Backup** accepts both **`.vault.json`** and **`.vault.txt`** encrypted backups identically.
- **One-Tap `↩ Log Refund` Shortcut Inside `✎ Edit Receipt`:** Tapping any existing charge now offers a **`↩ Log Refund`** button that keeps the original receipt untouched and opens a pre-filled refund entry with the same Store, Category/Sub-item, Credit Card, today's date, and an optional **`+ Tax %`** calculator—keeping your Credit Card Summary day tiles aligned line-by-line with your statement.
- **2027 Auto-Pay Funding Carryover:** Creating a new year via **Year Review & Plan** now carries over every category and sub-item's **Funded By** (`Bank` / `Credit Card` / `HSA`), selected **Credit Card**, category description, and reserve no-rollover flag cleanly into 2027.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v104.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **`v104`** right beside **Budget Master** in the header and under **⚙️ Settings**).
