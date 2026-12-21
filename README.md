# ExpoBooth

Contact capture, demo videos and presentations for expo booths. Works offline in a modern browser. Made for iPad, and also runs on other tablets, phones and computers.

## Publishing a new version

1. Make the changes.
2. In `version.js`, raise `version`, set `released` to the date and time, and add the release notes at the top of `notes`.
3. Upload the files to GitHub.

The devices check for a new version when the app opens (at most once an hour) and with
**Settings › About this app › Check for updates**. When one is found, a bar at the top of the screen and an **Update now** button in Settings offer it.
Contacts, videos and presentations stay on the device during an update.