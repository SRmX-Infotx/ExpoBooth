# Expenses Report app: GitHub Pages deployment

Files: index.html, styles.css, app.js, translations.js, releases.js, config.js, manifest.webmanifest, sw.js, icon-192.png, icon-512.png (keep all in the same folder).
Also included: logo.png (the PDF logo, see below).

## Publish
1. Create a public GitHub repository (e.g. `expenses`).
2. Upload all the files to the root of the repository (Add file > Upload files > Commit).
3. Settings > Pages > Source "Deploy from a branch", Branch `main`, folder `/ (root)`, Save.
4. After about a minute the app is at https://<account>.github.io/<repository>/
5. Employees open the link and choose Add to Home Screen (iPhone: Share > Add to Home Screen; Android: menu > Install app).

## Owner settings (employees cannot change these)
- `config.js`: the PDF header box (document title, area, department, document date, version, initials, accent color).
  Edit the file on GitHub and commit. Devices pick up the change the next time they open the app with internet.
- `logo.png`: the official logo shown in the right cell of the PDF header. Employees cannot change it.
  To change it, replace `logo.png` in the repository with a new PNG (transparent background looks best, about 600 px wide).

## Updating the app
Replace the files in the repository. Employees can use Settings > Check for updates.
If devices do not refresh, change `const V='expenses-v63'` in sw.js to a new number.

## Notes
- Reports and files are stored on each device only. Employees should export the PDF and ZIP when a report is finished.
- The first visit needs internet (PDF and ZIP tools load from cdnjs); after that the app works offline.
- Free GitHub Pages sites are public. The app holds no company data, but anyone with the link can open it.


## Code guide (for whoever maintains the app)
- `index.html` - only the page markup (screens, forms, buttons).
- `styles.css` - all the looks (colors, layout, iPhone/iPad sizes).
- `app.js` - all the logic. It starts with a table of contents; each section has a banner and the main functions have a one-line comment. `BUILD` (version date) is at the top.
- `releases.js` - the release notes shown in Settings (newest first).
- `translations.js` - the Spanish texts (`ES`) and patterns (`RULES`). Fix a translation here.
- `config.js` / `logo.png` - owner-only PDF header and logo.
- `sw.js` - offline support. Change `V` whenever you publish a new version.
To publish a new version: add an entry at the top of `RELEASES` in `releases.js` (version number + notes in English and Spanish; the Settings tab shows them), change `BUILD`, the `?v=...` of the four files in `index.html` and the marker comment at the bottom of `index.html`, and `V` in `sw.js`, then upload all the files.

## Continue a report on another device
Reports live only on the device where they were typed. On the Reports tab, **Save report to file** creates a `.json` file with the whole report (fields, expenses, tickets and invoices). On the Archived tab, **Export all archived reports (ZIP)** puts one `.json` per archived report in a ZIP. Use **Open reports from file (.json / .zip)** on the other device.

Every report has a version number and the date of its last change (shown under the report list). When importing, each report is compared with the one on the device: new reports and newer versions are imported; out-of-date files are flagged (a single file asks before replacing; in a ZIP they are skipped).

## Using the app on a PC
Open the same address in Chrome, Edge, Safari or Firefox. In Chrome or Edge you can install it with the *Install app* icon in the address bar, so it opens in its own window. Data is saved only in that browser on that PC (like on a phone): use Settings → Security backup and keep the ZIP outside the PC's browser (OneDrive, a network folder). On a PC, files are usually saved with *Download* instead of *Share*.
