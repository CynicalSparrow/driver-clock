package io.github.cynicalsparrow.driverclock;

import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Environment;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.MediaStore;
import android.provider.Settings;
import android.webkit.JavascriptInterface;

import androidx.core.content.FileProvider;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Methods the web page can call as window.AndroidApp.* for the things a browser normally
 * does itself (saving files, the share sheet, vibration) plus lock-screen reminders.
 */
final class AppBridge {

    private final MainActivity activity;

    AppBridge(MainActivity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public String version() {
        try {
            return activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0).versionName;
        } catch (PackageManager.NameNotFoundException e) {
            return "";
        }
    }

    /** Saves a file to Downloads/Driver Clock without asking. Returns true if it worked. */
    @JavascriptInterface
    public boolean saveToDownloads(String name, String mime, String content) {
        try {
            ContentResolver resolver = activity.getContentResolver();
            ContentValues values = new ContentValues();
            values.put(MediaStore.Downloads.DISPLAY_NAME, safeName(name));
            values.put(MediaStore.Downloads.MIME_TYPE, mime);
            values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Driver Clock");
            values.put(MediaStore.Downloads.IS_PENDING, 1);
            Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) return false;
            try (OutputStream out = resolver.openOutputStream(uri)) {
                if (out == null) return false;
                out.write(content.getBytes(StandardCharsets.UTF_8));
            }
            values.clear();
            values.put(MediaStore.Downloads.IS_PENDING, 0);
            resolver.update(uri, values, null, null);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    /** Opens the share sheet with the file attached (save to Drive, Files, email...). */
    @JavascriptInterface
    public boolean shareFile(String name, String mime, String content) {
        try {
            File dir = new File(activity.getCacheDir(), "share");
            if (!dir.isDirectory() && !dir.mkdirs()) return false;
            File file = new File(dir, safeName(name));
            try (FileOutputStream out = new FileOutputStream(file)) {
                out.write(content.getBytes(StandardCharsets.UTF_8));
            }
            Uri uri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".files", file);
            Intent send = new Intent(Intent.ACTION_SEND)
                    .setType(mime)
                    .putExtra(Intent.EXTRA_STREAM, uri)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            send.setClipData(ClipData.newRawUri(name, uri));
            Intent chooser = Intent.createChooser(send, name);
            activity.runOnUiThread(() -> {
                try {
                    activity.startActivity(chooser);
                } catch (ActivityNotFoundException ignored) {
                }
            });
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    /** Comma-separated vibration pattern in ms, e.g. "250,120,250" (vibrate, pause, vibrate). */
    @JavascriptInterface
    public void vibrate(String pattern) {
        try {
            String[] parts = pattern.split(",");
            long[] timings = new long[parts.length + 1];
            for (int i = 0; i < parts.length; i++) timings[i + 1] = Long.parseLong(parts[i].trim());
            Vibrator v = activity.getSystemService(Vibrator.class);
            if (v != null && v.hasVibrator()) v.vibrate(VibrationEffect.createWaveform(timings, -1));
        } catch (Exception ignored) {
        }
    }

    /** Replaces all pending reminders. JSON array of {id, at (ms), title, text}. */
    @JavascriptInterface
    public void setReminders(String json) {
        Reminders.replaceAll(activity, json);
    }

    /** Fires a sample reminder in a few seconds, so the lock-screen look can be checked. */
    @JavascriptInterface
    public void testReminder(int delaySeconds) {
        Reminders.scheduleTest(activity, Math.max(1, delaySeconds));
    }

    /** {"notifications": bool, "canAsk": bool, "exact": bool} */
    @JavascriptInterface
    public String reminderStatus() {
        try {
            return new JSONObject()
                    .put("notifications", Reminders.notificationsAllowed(activity))
                    .put("exact", Reminders.exactAlarmsAllowed(activity))
                    .toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    @JavascriptInterface
    public void requestNotificationPermission() {
        activity.runOnUiThread(activity::requestNotificationPermission);
    }

    @JavascriptInterface
    public void openNotificationSettings() {
        Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, activity.getPackageName());
        activity.runOnUiThread(() -> {
            try {
                activity.startActivity(i);
            } catch (ActivityNotFoundException ignored) {
            }
        });
    }

    private static String safeName(String name) {
        String n = name == null ? "" : name.replaceAll("[^A-Za-z0-9._ -]", "_").trim();
        return n.isEmpty() ? "driver-clock.txt" : n;
    }
}
