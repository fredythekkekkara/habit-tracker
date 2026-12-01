package app.tend.family;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import org.json.JSONObject;

/** Handles Snooze / Done / Dismiss tapped on the notification itself. */
public class ActionReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        try {
            JSONObject a = new JSONObject(intent.getStringExtra("alarm"));
            Alarms.respond(c, a, intent.getStringExtra("act"), intent.getIntExtra("min", 10));
        } catch (Exception ignored) { }
    }
}
