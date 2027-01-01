// The app version and its release notes, shown in Settings and at the bottom of every page.
//
// Every time you upload changed app files:
//   1. raise `version` (for example 1.3.0 → 1.3.1 for a fix, 1.4.0 for a new feature),
//   2. set `released` to the date and time of the upload,
//   3. add the release notes at the top of `notes`.
// The devices compare this number with their own and offer the update.
self.EXPOBOOTH_RELEASE = {
  version: '1.30.0',
  released: '2027-01-01T16:40:00+01:00',
  notes: [
    {
      version: '1.30.0', date: '2027-01-01',
      changes: [
        'Easier to read: warnings and errors (“Still needed…”, form and PIN errors) use a darker amber.',
        'Contact form: a line under the title says what is needed (a full name, an email or phone, and the consent), and the consent is marked with *.',
        'Visitor kiosk: 20 seconds before an unfinished form closes, “Still there?” appears with Keep going.',
        'Contacts: the search box has a name for VoiceOver; Export says why it cannot be used when there are no contacts; clearer texts when the list is empty or nothing matches.',
        'The ⓘ help buttons and the file buttons are easier to tap.',
        'Same words everywhere: Reset this section / Reset the order / Reset the colors, “Default” instead of “As usual” and “Default space”, and the Big buttons have the same name in the order list and in their ⚙. Shorter help for the order of the Home page.'
      ]
    },
    {
      version: '1.29.6', date: '2026-12-31',
      changes: [
        'Home: the contact count and “App ready to work offline” are now at the bottom, below the footer and all the other parts, just above the app version.'
      ]
    },
    {
      version: '1.29.5', date: '2026-12-31',
      changes: [
        'Home: new button “⇅ Order of the sections” at the top, which opens the order of the Home sections in Settings › Home & colors.',
        'The button is hidden with kiosk or attract mode on.'
      ]
    },
    {
      version: '1.29.4', date: '2026-12-31',
      changes: [
        'Attract mode: a check every 5 seconds makes sure the video really plays. A video the iPad paused by itself starts again (without sound), and a video that stays stuck for about 20 seconds is followed by the presentations (if attract mode shows them) or by the next video.',
        'Attract mode continues at once when the screen comes back on.',
        'In attract mode a video that cannot be played is skipped without an error message for visitors.'
      ]
    },
    {
      version: '1.29.3', date: '2026-12-27',
      changes: [
        'With kiosk or attract mode on, Home also hides the offline status (“App ready to work offline”) from visitors.'
      ]
    },
    {
      version: '1.29.2', date: '2026-12-27',
      changes: [
        'With kiosk or attract mode on, Home no longer shows the number of contacts or the app version to visitors. Staff still find them in the Contacts, Statistics and Settings tabs.'
      ]
    },
    {
      version: '1.29.1', date: '2026-12-26',
      changes: [
        'Big buttons ⚙: new option “Don’t play the videos in the Demo loop button”. The button then shows a still picture of the first video with the play sign, instead of playing the videos silently. Tapping it still starts the demo loop.',
        'The option is per expo, is part of Import layout and of the expo export, and Cancel changes brings it back.'
      ]
    },
    {
      version: '1.29.0', date: '2026-12-26',
      changes: [
        'Buttons now react when tapped: they sink a little while pressed and spring back when let go, so it is clear the tap was received. This covers all buttons, also the big buttons on Home, the choices in the section settings and the tabs.',
        'With “Reduce motion” on in the iPad settings, buttons only darken a little instead of moving.'
      ]
    },
    {
      version: '1.28.2', date: '2026-12-26',
      changes: [
        'Section ⚙ › Size and place: “Size” is now “Size of the buttons” (Big buttons) or “Size of the QR codes and labels” (QR codes and labels), with a line that says what it changes.'
      ]
    },
    {
      version: '1.28.1', date: '2026-12-26',
      changes: [
        'Keep its size works the same in every section: the picture keeps the size it has with the full width of Home, also in the QR codes and labels section, which is only as wide as its codes.'
      ]
    },
    {
      version: '1.28.0', date: '2026-12-26',
      changes: [
        'Section ⚙ › Background › Size of the picture: “Fit the section” or “Keep its size and show a part of it”. With “Keep its size” the picture keeps the size it has with the full width of Home, whatever the width and the height of the section, and both bars show on the preview (on the right and at the bottom) to choose which part of the picture shows.',
        'The choice now shows for any section with a background picture, also with a height in pixels.'
      ]
    },
    {
      version: '1.27.4', date: '2026-12-26',
      changes: [
        'Fixed: with a tall section the preview cuts it off at the bottom, and the bar for the picture showed below the preview, over the settings. The bar now stays on the part of the picture that shows in the preview.'
      ]
    },
    {
      version: '1.27.3', date: '2026-12-26',
      changes: [
        'Section ⚙ › Background: new choice “Picture in a narrower section” for a section with a width under 100% and an automatic height. “Make it smaller to fit the width” (as before) or “Keep its size and show a part of it”: the picture keeps the height it has with the full width, and the bar at the bottom of the preview chooses which part shows.'
      ]
    },
    {
      version: '1.27.2', date: '2026-12-26',
      changes: [
        'When the picture of a section is wider than the section (for example with a width under 100%), a bar at the bottom of the picture in the preview chooses which part shows, from the left side to the right side. It works like the bar for tall pictures.',
        'Each bar shows whenever the section cuts off part of its picture, also with an automatic height when the content makes the section taller than its picture.'
      ]
    },
    {
      version: '1.27.1', date: '2026-12-26',
      changes: [
        'The part of a tall picture to show is now chosen with a bar like a scroll bar, over the right edge of the picture in the section preview. Drag the handle up or down; the handle is as tall as the part of the picture that shows. Tapping the bar moves the handle there.',
        'Under Background, a note says which part shows, with a Default button to go back to the middle.'
      ]
    },
    {
      version: '1.27.0', date: '2026-12-26',
      changes: [
        'Section ⚙ › Background: when a section has a fixed height and its picture is taller, the new slider “Part of the picture shown” chooses which part of the picture shows, from the top to the bottom.',
        'The slider shows only when the picture is cut at the top or bottom. Default goes back to the middle (or to the Picture position chosen in Advanced mode).'
      ]
    },
    {
      version: '1.26.2', date: '2026-12-26',
      changes: [
        'The note under Text color now says exactly which text it changes: the title, headings and your own text. Text on the white cards and on the big buttons keeps its own color.'
      ]
    },
    {
      version: '1.26.1', date: '2026-12-26',
      changes: [
        'Fixed: changing the Text color of a section did not change your own text when “Different color for your text” was on (an Advanced mode option). Choosing a Text color now turns that option off, so the color is used for all the text of the section.'
      ]
    },
    {
      version: '1.26.0', date: '2026-12-26',
      changes: [
        'Videos: change the order of the videos with the ◀ and ▶ buttons on each video. The number on each video shows its place. The demo loop and the Home preview play the videos in this order.',
        'The video order is saved in the expo export and comes back when the expo is imported. Videos imported into an expo that already has videos go after them.',
        'The order buttons are hidden when the app is protected (kiosk or locked).'
      ]
    },
    {
      version: '1.25.2', date: '2026-12-26',
      changes: [
        'Contact settings work like the ⚙ page of a section: once something is changed, Done pulses and stays on the screen, and Cancel changes brings back the settings as they were when you opened them.'
      ]
    },
    {
      version: '1.25.1', date: '2026-12-26',
      changes: [
        'The contact settings moved from Settings to the Contacts tab: ⚙ Contact settings opens your name, the contact form and the follow-up message of the selected expo.',
        'The button is hidden while the device is protected (kiosk mode, or locked by the staff PIN).'
      ]
    },
    {
      version: '1.25.0', date: '2026-12-26',
      changes: [
        'New in the Expos tab: Export this expo saves an expo as one .expobooth file, to keep a copy or to open it on another device. You choose what goes in it: Home page, presentations, videos, contacts, colors, contact form and follow-up, and modes settings.',
        'Import expo opens such a file. You choose what to take from it, and whether it becomes a new expo or goes into the selected one. Nothing already on the device is copied twice, and whether kiosk or attract mode is on does not change.'
      ]
    },
    {
      version: '1.24.5', date: '2026-12-25',
      changes: [
        'Import layout moved from Settings to the Expos tab, under the selected expo.'
      ]
    },
    {
      version: '1.24.4', date: '2026-12-25',
      changes: [
        'When a setting has a value that is not one of its choices, a chosen Custom button shows it, for example Custom · 55%. Tapping it opens Advanced mode at that slider.'
      ]
    },
    {
      version: '1.24.3', date: '2026-12-25',
      changes: [
        'In the ⚙ page of a section, the text color has one place: the Text group (formerly Your own text). Change the text color colors all the text of the section, your own text included.',
        'A different color for your own text is in Advanced mode. Background and colors is now called Background.'
      ]
    },
    {
      version: '1.24.2', date: '2026-12-25',
      changes: [
        'Quick styles undo what another style set: after Picture banner, Plain or Card no longer leave the picture transparent.'
      ]
    },
    {
      version: '1.24.1', date: '2026-12-25',
      changes: [
        'More options in the ⚙ page of a section is now called Advanced mode: a switch that is marked ✓ while it is on.'
      ]
    },
    {
      version: '1.24.0', date: '2026-12-25',
      changes: [
        'The ⚙ page of a section is simpler. At first it shows only what most people need; Advanced mode shows everything, and this choice is kept on the device.',
        'Quick styles: Plain, Card, Highlighted, Outline and Picture banner give a section a ready-made look in one tap.',
        'Sizes, spaces, transparency and corners are clear choices such as Small, Medium and Large. The sliders for exact values are in Advanced mode.',
        'Groups fold away and show in one line what they hold, and an ⓘ button in each heading shows its help.'
      ]
    },
    {
      version: '1.23.1', date: '2026-12-25',
      changes: [
        'Questions such as "Undo the changes?" or "Delete this contact?" now open in the design of the app, with clear buttons, instead of the boxes of the device.',
        'Buttons that delete or remove something are red, and Cancel is ready to tap first. Escape or a tap beside the box answers Cancel.'
      ]
    },
    {
      version: '1.23.0', date: '2026-12-25',
      changes: [
        'In the ⚙ page of a section, Cancel changes appears next to Done once something was changed. It brings the section back to how it was when you opened the page, its background picture included.'
      ]
    },
    {
      version: '1.22.3', date: '2026-12-25',
      changes: [
        'In the ⚙ page of a section, once something was changed, Done stays on the screen in the bottom corner while you scroll. Without changes it stays at the top as before.'
      ]
    },
    {
      version: '1.22.2', date: '2026-12-25',
      changes: [
        'In the ⚙ page of a section on iPad, the screen no longer jumps after choosing in a list or changing a setting: the preview keeps its height while it updates, and the setting you touched stays in place.'
      ]
    },
    {
      version: '1.22.1', date: '2026-12-25',
      changes: [
        'In the ⚙ page of a section, Done turns to the main color and pulses once something was changed, until you tap it.'
      ]
    },
    {
      version: '1.22.0', date: '2026-12-25',
      changes: [
        'New in the ⚙ page of the big buttons: an animation for the New contact button to catch the eye of visitors.',
        'Breathe fades it softly in and out, like the hint of attract mode; Pulse makes it grow a little with a glow. It is off unless chosen.'
      ]
    },
    {
      version: '1.21.1', date: '2026-12-24',
      changes: [
        'Each label in QR codes and labels has a size: the same as a QR code, or double, as wide as two QR codes.'
      ]
    },
    {
      version: '1.21.0', date: '2026-12-24',
      changes: [
        'The QR section is now QR codes and labels: next to QR codes it can show labels, cards with a text of your own such as an offer or your stand number.',
        'Add them in its ⚙ page with ＋ Add label; QR codes and labels show side by side, and Size makes them all larger or smaller.'
      ]
    },
    {
      version: '1.20.7', date: '2026-12-24',
      changes: [
        'The background picture of a section now covers the whole section, the space above and below included, and can make the section taller. To keep it between those spaces, untick Picture covers the whole section.'
      ]
    },
    {
      version: '1.20.6', date: '2026-12-24',
      changes: [
        'In the ⚙ page of the big buttons: the text of the New contact button can be changed; its icon stays.'
      ]
    },
    {
      version: '1.20.5', date: '2026-12-24',
      changes: [
        'In the ⚙ page of a section, the settings that appear when you turn something on are shown in a shaded block right under it, so it is clear what they belong to.'
      ]
    },
    {
      version: '1.20.4', date: '2026-12-24',
      changes: [
        'In the ⚙ page of the presentation shortcuts: Size of the names, shown while the names of the presentations are shown.'
      ]
    },
    {
      version: '1.20.3', date: '2026-12-24',
      changes: [
        'In the ⚙ page of the presentation shortcuts: show or hide the title "Presentations", its size in pixels, and the size of each presentation in pixels.',
        'They replace Size in percent for this part; a size chosen before becomes the same size in pixels.'
      ]
    },
    {
      version: '1.20.2', date: '2026-12-24',
      changes: [
        'In the ⚙ page of a section, each slider has a Default button that puts that setting back to how the section looks at first.'
      ]
    },
    {
      version: '1.20.1', date: '2026-12-24',
      changes: [
        'The ⚙ page of a section is easier to use: Show this section on Home at the top, then the settings of that part, then Size and place, Your own text, Background and colors, and Border and shadow.',
        'Settings that do not apply yet are left out and appear when they do, for example the picture settings once a picture is chosen.'
      ]
    },
    {
      version: '1.20.0', date: '2026-12-24',
      changes: [
        'Settings has three categories now: Contacts and Home & colors for the selected expo, and This device for this device only.',
        'Contacts: your name, the contact form and the follow-up message. Home & colors: the order and spacing of Home, the colors and Import layout. This device: the screen, the staff PIN, the storage and the version.',
        'In the ⚙ page of the presentation shortcuts and the QR codes, Small, Medium and Large are gone: Size makes the whole part larger or smaller. A size chosen before becomes the same size in percent.'
      ]
    },
    {
      version: '1.19.5', date: '2026-12-24',
      changes: [
        'The ⚙ buttons of Home no longer show on top of the menu bar when the page scrolls.',
        'New in the ⚙ page of the presentation shortcuts: show or hide the name of each presentation under its picture.'
      ]
    },
    {
      version: '1.19.4', date: '2026-12-24',
      changes: [
        'The big buttons have no Small, Medium and Large any more: their Size of the text now makes the whole buttons larger or smaller, with their icons. A size chosen before becomes the same size in percent.'
      ]
    },
    {
      version: '1.19.3', date: '2026-12-24',
      changes: [
        'New in Settings › Home page › Order of the Home page: Space between sections, the same space between every two parts of Home.'
      ]
    },
    {
      version: '1.19.2', date: '2026-12-24',
      changes: [
        'In Settings › Home page, each part of Home has an eye button next to its ⚙ to show or hide it on Home.'
      ]
    },
    {
      version: '1.19.1', date: '2026-12-24',
      changes: [
        'In the ⚙ page of the title name: its size in pixels, in place of Small, Medium, Large and the size in percent.',
        'Also new: the position of the title name in its section, in nine places from top left to bottom right.'
      ]
    },
    {
      version: '1.19.0', date: '2026-12-24',
      changes: [
        'New in Settings › Display: Wide screen. On a TV or a large monitor the app uses the whole width and shows everything larger, automatically or at a size you choose.',
        'It is set for this device only. Videos, presentations and attract mode still fill the screen as before.'
      ]
    },
    {
      version: '1.18.3', date: '2026-12-24',
      changes: [
        'The separate header, footer and background pictures are gone: each section has its own background picture in its ⚙ page.',
        'Pictures chosen before are moved there by themselves: the header and footer pictures to their sections, and the picture behind the title and buttons to both of them.'
      ]
    },
    {
      version: '1.18.2', date: '2026-12-24',
      changes: [
        'Demo loop button first, New contact second is now in the ⚙ page of the big buttons.'
      ]
    },
    {
      version: '1.18.1', date: '2026-12-24',
      changes: [
        'Settings › Home page now only has Import layout and the order of Home. The rest is in the ⚙ page of each section:',
        'the header and footer pictures in the ⚙ of the header and the footer, the picture behind the title and buttons in the ⚙ of either, and Small, Medium or Large under Size.'
      ]
    },
    {
      version: '1.18.0', date: '2026-12-24',
      changes: [
        'The QR section can show several QR codes, each with its own web address and caption. They are set in the ⚙ page of the QR section; the QR code set before in Settings › Home page becomes the first one.',
        'Position on the page (in More, formerly Alignment) places the section on the left, in the center or on the right of Home, with its content on the same side.'
      ]
    },
    {
      version: '1.17.5', date: '2026-12-24',
      changes: [
        'New in the ⚙ page of a section: Rounded corners of the picture, apart from Rounded corners of the section. It also rounds the header and footer pictures.'
      ]
    },
    {
      version: '1.17.4', date: '2026-12-24',
      changes: [
        'Space above and Space below are now inside a section: the section grows by them, its background picture keeps its size, and a text over the section moves with the section.'
      ]
    },
    {
      version: '1.17.3', date: '2026-12-24',
      changes: [
        'New in the More settings of a section: Space below.'
      ]
    },
    {
      version: '1.17.2', date: '2026-12-24',
      changes: [
        'In the ⚙ page of a section, "As usual" is now called "Default": no change from the normal look of the section.'
      ]
    },
    {
      version: '1.17.1', date: '2026-12-24',
      changes: [
        'A section with a background picture and an automatic height now takes the height of the picture, so the whole picture shows.'
      ]
    },
    {
      version: '1.17.0', date: '2026-12-24',
      changes: [
        'Each part of Home has a ⚙ button for staff. It opens a page to change how that part looks, with a live preview.',
        'For each part: its width and height, the size of its text, your own text with its position, a background picture with its transparency, or a background color.',
        'Also: alignment, text color, space inside and above, rounded corners, border, shadow, and hiding the part.',
        'New in Settings › Home page: Import layout copies the Home layout of another expo, so it does not have to be set up again.'
      ]
    },
    {
      version: '1.16.0', date: '2026-12-24',
      changes: [
        'The header picture and the footer picture can now be moved too, in Settings › Home page › Order of the Home page.',
        'By default they stay at the top and at the bottom; an order saved before keeps them there.'
      ]
    },
    {
      version: '1.15.0', date: '2026-12-24',
      changes: [
        'New "Order of the Home page" in Settings › Home page: move the title name, the big buttons, the presentation shortcuts and the QR code up or down with the arrows.',
        'New option to show the demo loop button first and the New contact button second.',
        'Each expo has its own order. "Back to the original order" restores it. With a background picture, the title name and the big buttons stay together on the picture.'
      ]
    },
    {
      version: '1.14.0', date: '2026-12-21',
      changes: [
        'While kiosk mode and attract mode are both off, the staff PIN is asked only once: the staff tabs then stay open, also when you go to Home or the app is closed and opened again.',
        'They lock again as soon as kiosk or attract mode is turned on, or with the new "Lock now" button in Settings › This device.',
        'With kiosk or attract mode on, nothing changes: the staff tabs lock when you leave them or after 5 minutes without a touch.'
      ]
    },
    {
      version: '1.13.0', date: '2026-12-21',
      changes: [
        'Follow up several contacts: Stop keeps the contact on screen and the ones after it selected, so you can go on later where you left off. Skipped contacts are taken out of the selection.',
        'Before starting, if some selected contacts were already followed up, the app lists them with the date and asks: Skip them, Send to them again, or Cancel.'
      ]
    },
    {
      version: '1.12.0', date: '2026-12-18',
      changes: [
        'Follow up several contacts at once: in Contacts, tap "Select", tick the contacts (or "Select all shown") and tap "Follow up selected".',
        'Choose the presentations once; they are kept for every contact. The subject and message are written for each contact with their name, company and expo.',
        'The window goes from one contact to the next ("Contact 2 of 5"): Share or Email marks the contact as followed up and shows the next one, Skip leaves it out, Stop ends.'
      ]
    },
    {
      version: '1.11.0', date: '2026-12-18',
      changes: [
        'Security: "Forgot PIN?" no longer removes the PIN by typing RESET. A forgotten PIN can now be replaced only with the recovery code.',
        'Every new or changed PIN comes with a recovery code of 16 characters, shown once. Write it down and keep it away from the device; the app stores only a protected hash of it.',
        'A PIN set in an earlier version gets its recovery code the next time it is entered.',
        'Settings › This device shows when the recovery code was created and has a "New recovery code" button. Wrong recovery codes count towards the same waiting time as wrong PINs.'
      ]
    },
    {
      version: '1.10.0', date: '2026-12-18',
      changes: [
        'Security: after 5 wrong staff PINs, each further try must wait longer (30 seconds, then 1, 2, 4 minutes, up to 15 minutes), so the PIN cannot be guessed by trying many numbers.',
        'Security: the staff PIN is no longer stored as typed, only as a protected hash. A PIN set in an earlier version is converted the next time it is entered.',
        'Security: the app tells the browser to run only its own files, and PDF presentations can never make the viewer run code.',
        'Security: ExpoBooth cannot be shown inside another website\'s page.',
        'Security: imported CSV files cannot use column names that would change how the app works.'
      ]
    },
    {
      version: '1.9.9', date: '2026-12-15',
      changes: [
        'While a video or presentation plays full screen, nothing of the app is left behind it: the rest of the app is hidden and the background is black up to the edges of the screen, also when the screen is pulled.',
        'The status bar turns black too, and everything comes back when the video or presentation closes.'
      ]
    },
    {
      version: '1.9.8', date: '2026-12-15',
      changes: [
        'Fixed: while a video or a presentation is playing, the page behind it no longer scrolls. The same applies to attract mode, the thank-you screen and the contact form.',
        'When the video, presentation or form closes, the page is back at the same place as before.'
      ]
    },
    {
      version: '1.9.7', date: '2026-12-11',
      changes: [
        'The app no longer says "iPad" where it means any device: for example "This device" in Settings and "Add from this device".',
        'Settings are split into categories: Contact form, Follow-up, Home page, Colors and This device. Tap a category at the top to see its settings.',
        'This device holds the staff PIN, storage, version, updates and release notes. These apply to the device, the others to the selected expo.',
        'The category you opened last comes back next time.'
      ]
    },
    {
      version: '1.9.6', date: '2026-12-11',
      changes: [
        'The update bar no longer appears while kiosk mode or attract mode is on, so visitors never see it. Staff update with "Update now" in Settings › About this app.'
      ]
    },
    {
      version: '1.9.5', date: '2026-12-11',
      changes: [
        'When the demo loop plays, the video name and the Next and Close buttons fade out after 5 seconds. Tap the video to show them again.',
        'They stay visible while the video is paused, and they float over the video so it no longer changes size.'
      ]
    },
    {
      version: '1.9.4', date: '2026-12-11',
      changes: [
        'New "Only during active hours" switch for attract mode. Off: attract mode runs at any time of day. On: only between Active from and Until.',
        'The switch starts off. The times you chose are kept for when you turn it on.'
      ]
    },
    {
      version: '1.9.3', date: '2026-12-11',
      changes: [
        'Once attract mode has started by itself, the tabs and staff information are hidden for visitors. Staff tap "Staff" and enter the PIN to get them back; they stay until attract mode starts again.',
        'Attract mode now also starts when the device was left on a staff tab, as soon as the set time without a touch has passed.',
        'The Modes tab says when it is outside the active hours and from what time attract mode will start.'
      ]
    },
    {
      version: '1.9.2', date: '2026-12-11',
      changes: [
        'All one-line boxes and drop-down lists have the same height. The time boxes in Modes are no longer taller and no longer stick out of the box.',
        'Modes are laid out in columns of equal width: Start after, Active from and Until in one row; Show and Each slide stays in the next.'
      ]
    },
    {
      version: '1.9.1', date: '2026-12-11',
      changes: [
        'Attract mode plays the videos on the whole screen, without the video name, the Next and Close buttons or the playback controls. Slides are shown the same way.',
        'New option in Modes: "Fill the whole screen" zooms videos that do not match the screen shape (for example portrait videos on a landscape screen) and cuts off their edges. By default the whole video stays visible.'
      ]
    },
    {
      version: '1.9.0', date: '2026-12-11',
      changes: [
        'New Modes tab for staff only. It always asks for the staff PIN, and the modes can only be turned on once a PIN is set.',
        'Visitor kiosk mode: visitors fill in a larger, simpler form themselves, then see a thank-you screen. The tabs and staff information are hidden; staff tap "Staff" in the corner and enter the PIN. An unfinished form is closed after a set time and never shown to the next visitor.',
        'Attract mode: after a set time without a touch, the device plays the demo videos or a slideshow of the starred PDF presentations, or both, full screen. It runs only between the hours you choose. A touch brings back Home.',
        'Kiosk contacts appear as "Visitor kiosk" under Captured by in Statistics.'
      ]
    },
    {
      version: '1.8.3', date: '2026-12-11',
      changes: [
        'Each contact in the list has its own "✉ Follow up" button, so the contact does not need to be opened first.',
        'Contacts already followed up show "✓ Again" instead. On narrow screens only the icon is shown.'
      ]
    },
    {
      version: '1.8.2', date: '2026-12-11',
      changes: [
        'Extra fields: the grey example text in the empty box is gone, because it looked like real fields.',
        'A line under the box now says which extra fields the contact form of this expo shows, or that there are none yet.',
        'New "Add example fields" button fills the box with examples you can change.'
      ]
    },
    {
      version: '1.8.1', date: '2026-12-11',
      changes: [
        'The fields of the follow-up message and the QR code use the whole width of the screen. Side by side on a wide screen, one below the other on a narrow one.',
        'Text boxes such as the follow-up message, notes and products grow with their text, so the whole text is visible without scrolling inside the box.'
      ]
    },
    {
      version: '1.8.0', date: '2026-12-11',
      changes: [
        'Card or badge photo on each contact: tap "Add photo" in the contact form. The photo is made smaller to save space, shown in the contact list, and shared together with the CSV when you export.',
        'QR code on Home: type a web address or any text in Settings › QR code on Home, with an optional caption. It works offline. Its size is under Home page sizes.',
        'Extra fields for each expo: list them in Settings, one per line. "Timeline: Now, This year, Later" gives a field with choices. They appear on the contact form, in the search and as columns in the CSV.',
        'Follow up from a contact: open a saved contact and tap "Follow up". Choose presentations to send and share them with a ready-made message (Mail, WhatsApp…), or open an email without files. The message is set per expo in Settings, and the contact is marked as followed up.',
        'New Statistics tab: contacts, today, high priority, followed up, contacts per day, busiest hours, interests, priority, who captured them and the choice fields. For this expo or all expos. It is protected by the staff PIN.'
      ]
    },
    {
      version: '1.7.1', date: '2026-12-11',
      changes: ['In Home page sizes, "Heading (expo name)" is now called "Title name".']
    },
    {
      version: '1.7.0', date: '2026-12-11',
      changes: [
        'New "Home page sizes" in Settings: Small, Medium or Large for the title name, for the New contact and demo loop buttons, and for the presentation shortcuts.',
        'Medium is the look so far. Sizes belong to each expo, like the colors.'
      ]
    },
    {
      version: '1.6.3', date: '2026-12-11',
      changes: [
        'New "Update now" button in Settings › About this app when a new version is available.',
        'The update messages no longer call the bar "blue", because it takes the main color of the expo.'
      ]
    },
    {
      version: '1.6.2', date: '2026-12-11',
      changes: [
        'In Settings › About this app the release notes are folded under one line. Tap "Release notes" to see the versions.'
      ]
    },
    {
      version: '1.6.1', date: '2026-12-11',
      changes: [
        'The New contact button on Home has a new icon of a person with a plus. It follows the color set of the expo.'
      ]
    },
    {
      version: '1.6.0', date: '2026-12-11',
      changes: [
        'The demo loop button on Home plays the videos silently, one after another, while Home is on screen.',
        'Tapping it opens the full-screen loop with sound, starting with the video the button was showing.',
        'The button video pauses on the other tabs, while a video or presentation is open, and when the screen is off, to save battery.',
        'In Low Power Mode, an iPad or iPhone does not play videos by itself; the button then shows the first frame.'
      ]
    },
    {
      version: '1.5.0', date: '2026-12-11',
      changes: [
        'The demo loop button on Home shows a picture of the first video of the loop with a play sign.',
        'Without videos it still says "Demo loop: add videos first".'
      ]
    },
    {
      version: '1.4.1', date: '2026-12-11',
      changes: [
        'Fixed: tapping the blue update bar reloaded the old version instead of installing the new one.',
        'Updates now always download fresh files, even when the device still keeps copies of the old ones.',
        'If an update cannot be downloaded, the bar says so instead of silently reloading.'
      ]
    },
    {
      version: '1.4.0', date: '2026-12-11',
      changes: [
        'New Colors section in Settings: choose a ready-made color set or pick the main color, the second color and the background yourself.',
        'Colors belong to each expo, like the Home pictures, so every expo can match its own branding. "Copy the settings" of a new expo copies them too.',
        'Text on buttons turns white or black by itself so it stays readable.',
        '"Back to the original colors" restores the blue look.'
      ]
    },
    {
      version: '1.3.0', date: '2026-12-11',
      changes: [
        'The app version and the date and time of the last update are shown at the bottom of every page.',
        'Settings › This device › About this app shows the version and these release notes.',
        'New "Check for updates" button in Settings.',
        'The app also checks by itself when it opens (at most once an hour) and shows a bar at the top of the screen when a new version is available. Tap the bar to update.'
      ]
    },
    {
      version: '1.2.0', date: '2026-12-11',
      changes: [
        'Presentations starred for Home show a preview of their first page.',
        'PowerPoint files show a PPTX card, because their pages cannot be drawn in the app. Import them as PDF to get a preview.'
      ]
    },
    {
      version: '1.1.0', date: '2026-12-04',
      changes: [
        'Optional staff PIN for Contacts, Expos and Settings.',
        '"Save & add another" button and a "Saved" message on the contact form.',
        'The contact form says exactly what is still missing, and a wrong email is marked in red.',
        'Reminder for contacts from earlier days that were never exported.',
        'Warning when the app is not on the Home Screen, where the iPad or iPhone keeps the data safer.',
        'Button to delete contacts that were already exported.',
        'Smaller fixes: demo loop hint, "1 contact" wording, link to rename the first expo, scrolling tabs on narrow screens.'
      ]
    }
  ]
};
