# Budget Master v102 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v102
- **Universal Voice Dictation (`🎤`) Across All Text & Search Inputs:** Added a shared Web Speech API dictation engine (`SpeechRecognition` / `webkitSpeechRecognition`) that automatically places a compact **`🎤`** microphone button inside every eligible free-text and search field across the app:
  - **Notes:** Receipt notes, Category descriptions, Sub-Item notes, Bill Due/Paid entry notes, Additional Income notes, and Savings notes.
  - **Names, Stores & Cards:** Store/merchant names, custom Credit Card names, Category & Group names, Sub-Item names, Income & Fund names, and inline rename fields.
  - **Search & Find Bars:** Budget search, Credit Card Summary search, Receipt Category Picker search, Prior-Year Analysis, Year Comparison, Allocated Budget, Reserve Bucket, Diagnostics, and User's Guide search bars.
- **Smart Field Behavior & Live Feedback:** Automatically skips passwords, numeric/currency inputs, hidden inputs, and the Excel paste box; pulses red (`⏹`) while listening; appends text with clean spacing to notes/names, replaces queries in search bars, and triggers auto-save (`input` + `change`) automatically.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v102.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome and tap **Update Now** (verifying **`v102`** right beside **Budget Master** in the header and under **⚙️ Settings**).
