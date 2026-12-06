# Maintaining Driver Clock

Notes for whoever looks after the app. For using it, see the [README](README.md).

## How it fits together

- **The web app** is `index.html`, published by GitHub Pages at `https://cynicalsparrow.github.io/driver-clock/`.
- **The Android app** (`android/`) is a small wrapper that loads that same page. Its data lives in the app's own storage, so no browser can clear it. Changes to `index.html` reach installed apps automatically, the next time they open with signal.
- **Keep GitHub Pages switched on.** The Android app depends on it. If the site goes down, installed apps keep working from their saved copy, but new installs can't load anything, and a fresh install needs signal the first time it opens.
- **The service worker** (`sw.js`) keeps a saved copy for offline use. It only replaces that copy with a good response from the site, so an outage can't break the app. Bump `CACHE_NAME` when the list of cached files changes.

## Builds and signing

- **Automatic builds:** the *Android app* workflow (`.github/workflows/android.yml`) builds a signed APK and publishes it as the latest GitHub release whenever `android/` changes on `main`. You can also start it by hand from the Actions tab. Web-only changes don't need a new APK.
- **Always the same key:** every version must be signed with the same key, or Android refuses to update the app without uninstalling it first, which deletes its data.
- **Where the key lives:** `android/app/release.keystore`, committed in encrypted form. Its password is the `ANDROID_KEYSTORE_PASSWORD` repository secret, and a copy should be kept in a password manager.

To build locally (needs the Android SDK and Gradle 8.14):

```bash
ANDROID_KEYSTORE_PASSWORD=… gradle -p android assembleRelease
```

## Tests

Both need Playwright with Chromium.

- `node tests/e2e.js` runs end-to-end checks of the app in headless Chromium with a fake clock. That includes the Android features, tested against a stand-in for the app's bridge.
- `node tests/offline.js` checks the app still loads while the site is down or returning errors.

## Files

- `index.html`: the whole web app.
- `sw.js`: service worker for offline use.
- `manifest.json`, `icon-*.png`, `apple-touch-icon.png`: install-to-home-screen metadata and icons.
- `android/`: the Android app.
- `.github/workflows/android.yml`: builds and publishes the Android app.
- `tests/`: the checks above.
