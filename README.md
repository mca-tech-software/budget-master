# Budget Master v27 — Encrypted Offline Budget PWA

**Budget Master** is a zero-dependency, completely offline budget application built for iPadOS/iOS, Android, and desktop browsers, ready to host as a static site on **GitHub Pages**.

## What's New in v27
- **Annual-First Three-Tier Traffic Light (`🟢 Green` / `🟡 Amber` / `🔴 Red`):**
  - **Red** is reserved strictly for when actual spending exceeds the **full-year budget** (`Remaining < $0`), preventing false alarms from normal monthly fluctuations.
  - **Amber** highlights months or categories that are temporarily above average pace while still holding positive remaining annual budget.
- **Roll-Forward Monthly Headroom:** Unused budget from earlier low-spend months automatically rolls forward into later months so higher months are absorbed in Green whenever earlier underspending covers them.
- **Schedule-Aware Monthly Targets & Flexible / Annual-Only Pacing:**
  - Categories with **Bi-Monthly, Quarterly, Semi-Annual, or Annual** frequencies distribute their annual target across their scheduled billing months instead of dividing by 12.
  - Optional **Flexible / Annual-Only Pacing** toggle in Add/Edit Category tracks irregular categories (such as Travel or Home Maintenance) purely against the annual budget without flagging individual months.
- **Main Dashboard & 12-Month Grid Refinements:** A single spiky category no longer turns an entire month or the 12-month grid red when your overall annual budget remains on track.

## Deploying to GitHub Pages (Static ZIP)
1. Extract `budget-master-v27.zip`.
2. Upload all 12 files (`index.html`, `styles.css`, `app.js`, `crypto-storage.js`, `xlsx-engine.js`, `sw.js`, `manifest.json`, `icon.svg`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`) to the root of your GitHub repository.
3. Open your live `https://<username>.github.io/<repo-name>/` URL in Safari or Chrome.
