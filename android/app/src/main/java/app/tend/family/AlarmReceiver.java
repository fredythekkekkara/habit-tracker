package app.tend.family;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import org.json.JSONObject;

/** Fired by AlarmManager at the reminder time. */
public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        try {
            JSONObject a = new JSONObject(intent.getStringExtra("alarm"));
            AlarmStore.removeSnooze(c, a.optString("key"));
            Alarms.ring(c, a);
        } catch (Exception ignored) { }
    }
}
