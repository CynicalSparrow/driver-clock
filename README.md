# GB Driver Duty Clock

A single-page, offline web app for keeping a 12-hour van shift inside the **11-hour daily duty limit** of the GB domestic drivers' hours rules.

The day runs as three countdowns:

1. **Time until break**: counts down to the planned break (default 12:30).
2. **Break remaining**: the break starts automatically at the planned time. Tap *Back on duty early* if you're called back.
3. **Time until finish**: counts down to the latest legal clock-out:
   `clock-in + 11h + break actually taken`.
   Starting early or cutting the break short moves this earlier.

Anything that isn't a genuine break counts as duty, so the app works from the break you actually took, not the hour payroll deducts.

## Getting started

Free, no account, and your shifts stay on your phone: nothing is sent anywhere.

1. **Android:** copy this link and paste it into your browser's address bar (tapping it inside another app can leave the download stuck): `https://github.com/CynicalSparrow/driver-clock/releases/latest/download/driver-clock.apk`. Open the downloaded file and allow your browser to install apps when asked. If Play Protect offers to scan it, let it.
   **iPhone or any browser:** open `https://cynicalsparrow.github.io/driver-clock/` and add it to your home screen.
2. Open **Settings** and set your own rota: start and finish times, break time and length, and your late-arrival adjustment if you have one (0 if not).
3. Tap **Clock in** at the start of each shift. The break and the finish countdown take care of themselves.
4. On Android, allow notifications when asked, then use **Settings → Send a test reminder** to check reminders show on your lock screen.
5. Now and then, tap **Back up** in the logbook and save the file somewhere safe, such as your cloud storage, in case you lose or replace your phone.

## Using it

- **Settings**: rota start/finish, break start and length, and optional company-rule warnings (max hours before a break, minimum break length). These warnings never mark a shift as illegal. Only the 11h duty limit does.
- **Today's times**: edit any time if you forgot to tap or the break started late. If the app's data was lost mid-shift, see Backups below.
- **Clock out** is press-and-hold so a stray tap can't end the shift. Every action can be undone from the bar at the bottom.
- **Late-arrival adjustment** (Settings, off by default): for employers who accept arrival within, say, 15 minutes of rota start. Your actual clock-in time is recorded as it is on your employer's system, and the logbook and CSV state the arrival, e.g. "Arrived 07:09: within 15-min adjustment, duty counted from 07:00". Later arrivals are stated as minutes past the adjustment, e.g. "Arrived 07:20: 5 min past 15-min adjustment". Duty is always counted from rota start, since lateness isn't docked, so your legal finish stays at e.g. 19:00. Each shift keeps the setting that applied when it was recorded.
- **Cover and swapped shifts:** the adjustment applies to whatever shift you're working, not only the usual rota. If you clock in well away from your usual start, the app assumes the shift started on the nearest half hour (in at 13:05 means a 13:00 start) and moves the break and finish times to match. Check or change it with **Shift start** under Today's times, or in the logbook editor. A clock-in from 30 minutes before to 2 hours after your usual start is treated as your usual shift.
- **Notes:** add a note to any shift for context, e.g. locked out at the gate or held up by a customer. Use the **Note** row under Today's times during a shift, or the note box when editing a logbook entry. Notes show in the logbook, the CSV export and backups.
- **Forgot to clock out?** If a shift is still open 2 hours after your finish time, the app asks instead of flagging a breach. One tap records your rota finish (e.g. 19:00 yesterday), or you can set a different time. Nothing goes into the logbook until you confirm.
- **Logbook**: completed shifts with duty total, a weekly total, and CSV export. Tap **Edit** on any shift to fix its date or times, with a live legal/over preview before you save. Use **+ Add missed shift** for days you didn't record (pre-filled with your rota). Edits and deletions can be undone.

## Backups (and browsers that clear data on exit)

Data is stored in the browser on your phone. Browsers like Brave can be set to wipe it on exit, so the app is built to cope with that:

- **Auto backup:** every time you clock out, a backup file goes straight to Downloads. You can turn this off in Settings. Downloads aren't touched when the browser clears its data.
- **After a wipe:** with an empty logbook the app shows **Restore logbook from backup**. Pick the newest `driver-clock-backup-….json` from Downloads.
- **Wiped mid-shift:** during rota hours the app offers **Already on shift? Clocked in at 07:00**, which is one tap. The break fills itself in if it's already passed. If you clocked in at another time, use the button below it.
- **Back up** can also be tapped any time. It opens the share sheet, e.g. to save a copy to Drive.

## Android app

An installable Android app (`android/`) wraps the same web app. Its data lives in the app's own storage, so no browser can clear it, and it adds **lock-screen reminders**: notifications 30 and 15 minutes before your legal finish (your amber and red settings) and when you reach 11 hours. They work with the phone locked and the app closed, and move automatically if you start early or your break is cut short. You can turn them off, check notifications are allowed, and send yourself a test reminder in **Settings**.

The app loads the web version from GitHub Pages, so changes to `index.html` reach it without reinstalling. It needs signal the first time it opens; after that it works offline.

**Installing**

1. On the phone, download `driver-clock.apk` from the [latest release](https://github.com/CynicalSparrow/driver-clock/releases/latest/download/driver-clock.apk) and open it. Android asks once to allow installs from your browser.
2. To move your logbook across: in the browser version, tap **Back up** and save the file; in the app, tap **Restore logbook from backup** and pick it.
3. Allow notifications when the app asks (at your first clock-in), then use **Send a test reminder** in Settings to check how they look.

To update, download the latest release and install it over the top. Your data is kept.

**Builds and signing**

The *Android app* GitHub workflow builds a release whenever `android/` changes on `main`. Every version must be signed with the same key, or Android refuses to update the app without uninstalling it, which deletes its data. The key is `android/app/release.keystore`, committed in encrypted form; its password is the `ANDROID_KEYSTORE_PASSWORD` repository secret. Keep a copy of that password somewhere safe.

To build locally (needs the Android SDK and Gradle 8.14): `ANDROID_KEYSTORE_PASSWORD=… gradle -p android assembleRelease`.

## Files

- `index.html`: the whole app.
- `sw.js`: service worker for offline use. The page loads from the network first, so updates arrive the next time you open the app with signal.
- `manifest.json`, `icon-*.png`, `apple-touch-icon.png`: install-to-home-screen metadata and icons.
- `android/`: the Android app. `.github/workflows/android.yml`: builds and publishes it.
- `tests/e2e.js`: end-to-end checks in headless Chromium with a fake clock (`node tests/e2e.js`, needs Playwright).

Data saved by the first version of the app (logbook and any shift in progress) is migrated automatically.

*Not legal advice. Check the current rules on gov.uk and your employer's policy.*
