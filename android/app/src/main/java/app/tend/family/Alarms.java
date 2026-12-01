package app.tend.family;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import org.json.JSONObject;

/** Rings an alarm (insistent full-screen notification) and handles the user's response. */
public final class Alarms {
    static final String CHANNEL = "tend_alarms_v1";
    static final long[] PATTERN = {0, 800, 400, 800, 400, 800, 1200};
    private Alarms() {}

    static Uri sound() {
        Uri u = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        return u != null ? u : RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
    }

    static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null || nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Reminders and alarms", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Habit and planner reminders that ring until you respond");
        ch.enableVibration(true);
        ch.setVibrationPattern(PATTERN);
        ch.setSound(sound(), new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(ch);
    }

    static int id(String key) { return AlarmStore.code(key); }

    static PendingIntent actionIntent(Context c, JSONObject a, String act, int minutes) {
        String key = a.optString("key");
        Intent i = new Intent(c, ActionReceiver.class)
                .setAction("app.tend.family.ACT:" + act + ":" + minutes + ":" + key)
                .putExtra("alarm", a.toString()).putExtra("act", act).putExtra("min", minutes);
        return PendingIntent.getBroadcast(c, (key + act + minutes).hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void ring(Context c, JSONObject a) {
        ensureChannel(c);
        String key = a.optString("key");
        Intent full = new Intent(c, AlarmActivity.class)
                .putExtra("alarm", a.toString())
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION);
        PendingIntent fullPi = PendingIntent.getActivity(c, id(key), full, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_tend)
                .setColor(0xFF1F6B4F)
                .setContentTitle(a.optString("title", "Reminder"))
                .setContentText(a.optString("body", ""))
                .setStyle(new NotificationCompat.BigTextStyle().bigText(a.optString("body", "")))
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOngoing(true)
                .setAutoCancel(false)
                .setTimeoutAfter(10 * 60 * 1000)
                .setVibrate(PATTERN)
                .setSound(sound(), AudioManager.STREAM_ALARM)
                .setFullScreenIntent(fullPi, true)
                .setContentIntent(fullPi)
                .addAction(0, "Snooze 10 min", actionIntent(c, a, "snooze", 10))
                .addAction(0, "Done", actionIntent(c, a, "done", 0))
                .addAction(0, "Dismiss", actionIntent(c, a, "dismiss", 0));
        Notification n = b.build();
        n.flags |= Notification.FLAG_INSISTENT; // repeat sound and vibration until the user responds
        try { NotificationManagerCompat.from(c).notify(id(key), n); } catch (SecurityException ignored) { }
    }

    /** snooze | done | dismiss | move */
    static void respond(Context c, JSONObject a, String act, int minutes) {
        String key = a.optString("key");
        NotificationManagerCompat.from(c).cancel(id(key));
        if ("snooze".equals(act)) {
            AlarmStore.addSnooze(c, a, System.currentTimeMillis() + minutes * 60_000L);
            AlarmStore.scheduleAll(c);
        } else {
            AlarmStore.removeSnooze(c, key);
            AlarmStore.enqueueAction(c, key, act);
            TendAlarmPlugin.poke();
        }
        AlarmActivity.closeIfShowing(key);
    }
}
