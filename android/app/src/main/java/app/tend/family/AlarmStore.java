package app.tend.family;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Persists alarms and pending user actions, and (re)schedules everything with AlarmManager.
 * "planned" comes from the web app; "snoozed" is owned natively so a reschedule never drops a snooze.
 */
public final class AlarmStore {
    private static final String PREF = "tend_alarms";
    private AlarmStore() {}

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREF, Context.MODE_PRIVATE); }

    static synchronized JSONArray get(Context c, String k) {
        try { return new JSONArray(prefs(c).getString(k, "[]")); } catch (JSONException e) { return new JSONArray(); }
    }

    static synchronized void put(Context c, String k, JSONArray a) { prefs(c).edit().putString(k, a.toString()).commit(); }

    static void setPlanned(Context c, JSONArray a) { put(c, "planned", a); }

    static synchronized void addSnooze(Context c, JSONObject alarm, long at) {
        try {
            JSONObject copy = new JSONObject(alarm.toString());
            copy.put("at", at);
            JSONArray out = without(get(c, "snoozed"), copy.optString("key"));
            out.put(copy);
            put(c, "snoozed", out);
        } catch (JSONException ignored) { }
    }

    static synchronized void removeSnooze(Context c, String key) { put(c, "snoozed", without(get(c, "snoozed"), key)); }

    static synchronized void enqueueAction(Context c, String key, String action) {
        try {
            JSONArray q = get(c, "actions");
            q.put(new JSONObject().put("key", key).put("action", action).put("time", System.currentTimeMillis()));
            put(c, "actions", q);
        } catch (JSONException ignored) { }
    }

    static synchronized JSONArray takeActions(Context c) {
        JSONArray q = get(c, "actions");
        put(c, "actions", new JSONArray());
        return q;
    }

    private static JSONArray without(JSONArray a, String key) {
        JSONArray out = new JSONArray();
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o != null && !key.equals(o.optString("key"))) out.put(o);
        }
        return out;
    }

    static int code(String key) { return key.hashCode(); }

    private static Intent fireIntent(Context c, String key) {
        return new Intent(c, AlarmReceiver.class).setAction("app.tend.family.ALARM:" + key);
    }

    /** Cancel what was scheduled before, then schedule every future planned + snoozed alarm. */
    static synchronized void scheduleAll(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;

        JSONArray prev = get(c, "scheduledKeys");
        for (int i = 0; i < prev.length(); i++) {
            String key = prev.optString(i);
            PendingIntent pi = PendingIntent.getBroadcast(c, code(key), fireIntent(c, key), PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
            if (pi != null) { am.cancel(pi); pi.cancel(); }
        }

        JSONArray all = new JSONArray();
        JSONArray planned = get(c, "planned"), snoozed = get(c, "snoozed");
        for (int i = 0; i < planned.length(); i++) all.put(planned.opt(i));
        for (int i = 0; i < snoozed.length(); i++) all.put(snoozed.opt(i));

        long now = System.currentTimeMillis();
        JSONArray keys = new JSONArray();
        for (int i = 0; i < all.length(); i++) {
            JSONObject a = all.optJSONObject(i);
            if (a == null) continue;
            long at = a.optLong("at", 0);
            String key = a.optString("key", "");
            if (at <= now || key.isEmpty()) continue;
            Intent fire = fireIntent(c, key).putExtra("alarm", a.toString());
            PendingIntent pi = PendingIntent.getBroadcast(c, code(key), fire, flags);
            Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            PendingIntent show = PendingIntent.getActivity(c, 0, open, flags);
            try {
                if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) {
                    am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, show), pi);
                } else {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
                }
            } catch (SecurityException e) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            }
            keys.put(key);
        }
        put(c, "scheduledKeys", keys);
    }
}
