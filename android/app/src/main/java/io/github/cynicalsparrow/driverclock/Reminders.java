package io.github.cynicalsparrow.driverclock;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Finish-time reminders. The web page works out when they should fire and hands over the
 * full list; this schedules them as exact alarms so they arrive with the phone locked and
 * the app closed, and keeps a copy so they survive a reboot.
 */
final class Reminders {

    static final String CHANNEL_ID = "finish_reminders";
    private static final String PREFS = "reminders";
    private static final String KEY_LIST = "scheduled";
    private static final String ACTION = "io.github.cynicalsparrow.driverclock.REMINDER";
    static final int TEST_ID = 999;

    private Reminders() {
    }

    static void ensureChannel(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null || nm.getNotificationChannel(CHANNEL_ID) != null) return;
        NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID, c.getString(R.string.channel_name), NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription(c.getString(R.string.channel_desc));
        ch.enableVibration(true);
        ch.setVibrationPattern(new long[]{0, 400, 200, 400, 200, 400});
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(ch);
    }

    static synchronized void replaceAll(Context c, String json) {
        SharedPreferences prefs = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        JSONArray old = parse(prefs.getString(KEY_LIST, "[]"));
        for (int i = 0; i < old.length(); i++) {
            JSONObject r = old.optJSONObject(i);
            if (r != null) cancel(c, r.optInt("id"));
        }
        JSONArray wanted = parse(json);
        JSONArray kept = new JSONArray();
        long now = System.currentTimeMillis();
        for (int i = 0; i < wanted.length(); i++) {
            JSONObject r = wanted.optJSONObject(i);
            if (r == null) continue;
            long at = r.optLong("at");
            if (at <= now) continue;
            schedule(c, r.optInt("id"), at, r.optString("title"), r.optString("text"));
            kept.put(r);
        }
        prefs.edit().putString(KEY_LIST, kept.toString()).apply();
    }

    /** After a reboot, app update or clock change: put back the reminders still to come. */
    static void rescheduleSaved(Context c) {
        SharedPreferences prefs = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        replaceAll(c, prefs.getString(KEY_LIST, "[]"));
    }

    static synchronized void forget(Context c, int id) {
        SharedPreferences prefs = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        JSONArray list = parse(prefs.getString(KEY_LIST, "[]"));
        JSONArray kept = new JSONArray();
        for (int i = 0; i < list.length(); i++) {
            JSONObject r = list.optJSONObject(i);
            if (r != null && r.optInt("id") != id) kept.put(r);
        }
        prefs.edit().putString(KEY_LIST, kept.toString()).apply();
    }

    static void scheduleTest(Context c, int delaySeconds) {
        schedule(c, TEST_ID, System.currentTimeMillis() + delaySeconds * 1000L,
                "Test reminder",
                "This is how finish-time reminders will look on your lock screen.");
    }

    private static Intent intent(Context c, int id) {
        return new Intent(c, ReminderReceiver.class).setAction(ACTION + "." + id);
    }

    private static void schedule(Context c, int id, long at, String title, String text) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am == null) return;
        Intent i = intent(c, id).putExtra("id", id).putExtra("title", title).putExtra("text", text).putExtra("at", at);
        PendingIntent pi = PendingIntent.getBroadcast(c, id, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (exactAlarmsAllowed(c)) {
            am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        } else {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        }
    }

    private static void cancel(Context c, int id) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = PendingIntent.getBroadcast(c, id, intent(c, id),
                PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
        if (pi != null) {
            if (am != null) am.cancel(pi);
            pi.cancel();
        }
    }

    static boolean exactAlarmsAllowed(Context c) {
        if (Build.VERSION.SDK_INT < 31) return true;
        AlarmManager am = c.getSystemService(AlarmManager.class);
        return am != null && am.canScheduleExactAlarms();
    }

    static boolean notificationsAllowed(Context c) {
        if (Build.VERSION.SDK_INT >= 33
                && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return false;
        }
        return NotificationManagerCompat.from(c).areNotificationsEnabled();
    }

    static void show(Context c, int id, String title, String text, long at) {
        ensureChannel(c);
        if (Build.VERSION.SDK_INT >= 33
                && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return;
        }
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent content = PendingIntent.getActivity(c, id, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new NotificationCompat.Builder(c, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_clock)
                .setColor(0xFF10B981)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_REMINDER)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setWhen(at > 0 ? at : System.currentTimeMillis())
                .setShowWhen(true)
                .setAutoCancel(true)
                .setContentIntent(content)
                .build();
        NotificationManagerCompat.from(c).notify(id, n);
    }

    private static JSONArray parse(String json) {
        try {
            return new JSONArray(json == null ? "[]" : json);
        } catch (Exception e) {
            return new JSONArray();
        }
    }
}
