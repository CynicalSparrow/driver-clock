package io.github.cynicalsparrow.driverclock;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Fired by AlarmManager at a reminder's time: shows the notification. */
public class ReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        int id = intent.getIntExtra("id", 0);
        Reminders.show(context, id,
                intent.getStringExtra("title"),
                intent.getStringExtra("text"),
                intent.getLongExtra("at", 0));
        if (id != Reminders.TEST_ID) Reminders.forget(context, id);
    }
}
