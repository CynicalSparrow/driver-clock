# GB Driver Duty Clock

An app for keeping a 12-hour van shift inside the **11-hour daily duty limit** of the GB domestic drivers' hours rules. There's an Android app, and a browser version for any other phone.

Free, no account, and your shifts stay on your phone: nothing is sent anywhere.

## Getting started

1. **Android:** copy this link and paste it into your browser's address bar (tapping it inside another app can leave the download stuck): `https://github.com/CynicalSparrow/driver-clock/releases/latest/download/driver-clock.apk`. Open the downloaded file and allow your browser to install apps when asked. If Play Protect offers to scan it, let it.
   **iPhone or any browser:** open `https://cynicalsparrow.github.io/driver-clock/` and add it to your home screen.
2. Open **Settings** and set your own rota: start and finish times, break time and length, and your late-arrival adjustment if you have one (0 if not).
3. Tap **Clock in** at the start of each shift. The break and the finish countdown take care of themselves.
4. On Android, allow notifications when asked, then use **Settings → Send a test reminder** to check reminders show on your lock screen.
5. Now and then, tap **Back up** in the logbook and save the file somewhere safe, such as your cloud storage, in case you lose or replace your phone.

## How your day works

The app runs three countdowns:

1. **Time until break**: counts down to your planned break.
2. **Break remaining**: the break starts by itself at the planned time. If you're called back early, tap **Back on duty early**.
3. **Time until finish**: counts down to the latest time you can legally clock out: when you clocked in, plus 11 hours, plus the break you actually took. Starting early or a short break moves it earlier.

Anything that isn't a genuine break counts as duty, so the app goes by the break you actually got, not the hour payroll deducts.

## Features

- **Settings:** your rota, break, warning times, and optional company-rule warnings (maximum hours before a break, minimum break length). Company-rule warnings never mark a shift as illegal; only the 11-hour limit does.
- **Today's times:** edit any time if you forgot to tap or your break started late.
- **Clocking out** is press-and-hold, so a stray tap can't end your shift. Everything can be undone from the bar at the bottom.
- **Late-arrival adjustment:** if your employer accepts arriving within, say, 15 minutes of your start, set it in Settings. Your real clock-in time is recorded, and the logbook says e.g. "Arrived 07:09: within 15-min adjustment". Later arrivals show as minutes past the adjustment. Duty is counted from your rota start either way.
- **Cover and swapped shifts:** if you clock in well away from your usual start, the app assumes the shift started on the nearest half hour (in at 13:05 means a 13:00 start) and moves the break and finish to match. Check or change it with **Shift start** under Today's times.
- **Notes:** add a note to any shift, e.g. locked out at the gate or held up by a customer.
- **Forgot to clock out?** If a shift is still open 2 hours after your finish, the app asks what time you finished instead of recording a breach. One tap records your rota finish, or you can set another time.
- **Logbook:** your shifts with duty totals, a weekly total, and CSV export. Tap **Edit** to fix a past shift, or **+ Add missed shift** for a day you didn't record.

## Lock-screen reminders (Android)

The Android app reminds you 30 and 15 minutes before your legal finish (your amber and red warning times) and when you reach 11 hours. Reminders show with the phone locked and the app closed, and move if you start early or your break is cut short. Turn them off or send a test in **Settings**.

If a reminder arrives late while your phone is locked, set Driver Clock's battery use to **Unrestricted** in its Android app settings.

## Backups

- **At every clock-out** a backup file is saved to your Downloads (in a "Driver Clock" folder on Android). You can turn this off in Settings.
- **Back up** in the logbook opens your phone's share sheet, so you can save a copy to your cloud storage.
- **Restore** loads a backup, e.g. on a new phone. Shifts already in the app are kept.

In the browser version, some browsers (such as Brave with "clear data on exit") can wipe the app's data. If that happens, use **Restore logbook from backup**. If you were mid-shift, the app offers to pick your shift back up in one tap. The Android app isn't affected.

## Updating the Android app

Most updates arrive by themselves. If you're told there's a new version, paste the download link from step 1 into your browser again and install it over the top. Your logbook is kept.

---

*Not legal advice. Check the current rules on gov.uk and your employer's policy.*

<sub>[Notes for maintaining the app](MAINTAINING.md)</sub>
