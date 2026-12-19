# Budget Master v89 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v89
- **Native Share / "Save to Files" for Encrypted JSON Export:**
  - Uses the browser's Web Share API (`navigator.canShare({ files })` + `navigator.share({ files })`) when exporting your encrypted `.vault.json` backup.
  - On iPadOS/iOS and Android, tapping Export opens the native system share sheet so you can pick **Save to Files** (or any folder/app) instead of going straight into Downloads.
  - Canceling the share sheet (`AbortError`) exits cleanly without triggering a duplicate download, and unsupported desktop browsers automatically fall back to the standard file download.
- **Lightweight Resume Update Check (`visibilitychange`):**
  - Re-checks for a newer version once when you bring Budget Master back to the foreground after locking your screen or switching apps, with a **15-minute cooldown** and automatic offline skip.
  - Displays the `#updateBanner` immediately whenever a newer build number is detected.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v89.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **⚙️ Settings** shows **`v89`**).
