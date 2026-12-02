package app.tend.family;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.lang.ref.WeakReference;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(
    name = "TendAlarm",
    permissions = { @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = "notifications") }
)
public class TendAlarmPlugin extends Plugin {
    private static WeakReference<TendAlarmPlugin> instance = new WeakReference<>(null);

    @Override
    public void load() {
        instance = new WeakReference<>(this);
        Alarms.ensureChannel(getContext());
    }

    /** Tell the web app that actions are waiting (it then calls takeActions). */
    static void poke() {
        TendAlarmPlugin p = instance.get();
        if (p != null) p.notifyListeners("alarmAction", new JSObject());
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        notifyListeners("alarmAction", new JSObject());
    }

    @PluginMethod
    public void schedule(PluginCall call) {
        JSArray alarms = call.getArray("alarms", new JSArray());
        AlarmStore.setPlanned(getContext(), alarms);
        AlarmStore.scheduleAll(getContext());
        call.resolve();
    }

    @PluginMethod
    public void takeActions(PluginCall call) {
        JSONArray q = AlarmStore.takeActions(getContext());
        JSObject r = new JSObject();
        try { r.put("actions", new JSArray(q.toString())); } catch (Exception e) { r.put("actions", new JSArray()); }
        call.resolve(r);
    }

    @PluginMethod
    public void status(PluginCall call) {
        Context c = getContext();
        JSObject r = new JSObject();
        boolean enabled = NotificationManagerCompat.from(c).areNotificationsEnabled();
        if (Build.VERSION.SDK_INT >= 33) enabled = enabled && getPermissionState("notifications") == PermissionState.GRANTED;
        r.put("notifications", enabled);
        if (Build.VERSION.SDK_INT >= 31) {
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            r.put("exactAlarms", am != null && am.canScheduleExactAlarms());
        }
        if (Build.VERSION.SDK_INT >= 34) {
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            r.put("fullScreen", nm != null && nm.canUseFullScreenIntent());
        }
        r.put("platform", "android");
        call.resolve(r);
    }

    @PluginMethod
    public void requestNotifications(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "notificationsResult");
            return;
        }
        if (!NotificationManagerCompat.from(getContext()).areNotificationsEnabled()) openAppNotificationSettings();
        call.resolve();
    }

    @PermissionCallback
    private void notificationsResult(PluginCall call) {
        if (getPermissionState("notifications") != PermissionState.GRANTED) openAppNotificationSettings();
        call.resolve();
    }

    private void openAppNotificationSettings() {
        Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName())
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { getContext().startActivity(i); } catch (Exception ignored) { }
    }

    @PluginMethod
    public void openExactAlarmSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 31) {
            Intent i = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getContext().getPackageName()))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try { getContext().startActivity(i); } catch (Exception ignored) { }
        }
        call.resolve();
    }

    @PluginMethod
    public void openFullScreenSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 34) {
            Intent i = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + getContext().getPackageName()))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try { getContext().startActivity(i); } catch (Exception e) { openAppNotificationSettings(); }
        } else {
            openAppNotificationSettings();
        }
        call.resolve();
    }

    @PluginMethod
    public void test(PluginCall call) {
        int seconds = call.getInt("seconds", 10);
        long at = System.currentTimeMillis() + seconds * 1000L;
        try {
            JSONObject a = new JSONObject()
                    .put("key", "t|test|" + at).put("at", at)
                    .put("title", "Test alarm").put("body", "This is how Tend reminders vibrate. Choose an option to stop it.");
            AlarmStore.addSnooze(getContext(), a, at);
            AlarmStore.scheduleAll(getContext());
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not set the test alarm");
        }
    }
}
