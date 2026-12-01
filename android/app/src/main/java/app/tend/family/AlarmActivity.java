package app.tend.family;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.lang.ref.WeakReference;
import java.text.DateFormat;
import java.util.Date;
import org.json.JSONObject;

/** Full-screen alarm shown over the lock screen. Vibrates until the user picks an option. */
public class AlarmActivity extends Activity {
    private static final int HERO = 0xFF133B30, INK = 0xFFEEF6F1, INK2 = 0xFFA9C6B8, SUN = 0xFFF4A51C, SUN_INK = 0xFF2A1C00;
    private static WeakReference<AlarmActivity> current = new WeakReference<>(null);
    private JSONObject alarm;
    private Vibrator vibrator;

    static void closeIfShowing(String key) {
        AlarmActivity a = current.get();
        if (a != null && a.alarm != null && key.equals(a.alarm.optString("key"))) a.finish();
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        current = new WeakReference<>(this);
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setStatusBarColor(HERO);
        getWindow().setNavigationBarColor(HERO);
        show(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        show(intent);
    }

    private int dp(float v) { return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics())); }

    private Button button(String label, int bg, int fg, int stroke, View.OnClickListener l) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextColor(fg);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        b.setTypeface(Typeface.create("sans-serif-medium", Typeface.BOLD));
        GradientDrawable g = new GradientDrawable();
        g.setColor(bg);
        g.setCornerRadius(dp(26));
        if (stroke != 0) g.setStroke(dp(1.5f), stroke);
        b.setBackground(g);
        b.setMinHeight(dp(52));
        b.setStateListAnimator(null);
        b.setOnClickListener(l);
        return b;
    }

    private LinearLayout.LayoutParams lp(int w, float weight, int top) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(w, LinearLayout.LayoutParams.WRAP_CONTENT, weight);
        p.topMargin = dp(top);
        return p;
    }

    private TextView text(String s, float sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(color);
        t.setGravity(Gravity.CENTER);
        if (bold) t.setTypeface(Typeface.create("sans-serif", Typeface.BOLD));
        return t;
    }

    private void show(Intent intent) {
        try { alarm = new JSONObject(intent.getStringExtra("alarm")); } catch (Exception e) { finish(); return; }

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        root.setBackgroundColor(HERO);
        root.setPadding(dp(28), dp(40), dp(28), dp(40));

        root.addView(text(DateFormat.getTimeInstance(DateFormat.SHORT).format(new Date()), 56, INK2, true));
        TextView title = text(alarm.optString("title", "Reminder"), 30, INK, true);
        root.addView(title, lp(-1, 0, 12));
        TextView body = text(alarm.optString("body", ""), 16, INK2, false);
        root.addView(body, lp(-1, 0, 8));

        TextView snoozeLabel = text("Snooze", 14, INK2, true);
        root.addView(snoozeLabel, lp(-1, 0, 36));
        LinearLayout snooze = new LinearLayout(this);
        snooze.setOrientation(LinearLayout.HORIZONTAL);
        for (int m : new int[]{5, 10, 15}) {
            final int min = m;
            LinearLayout.LayoutParams p = lp(0, 1, 0);
            p.leftMargin = dp(4); p.rightMargin = dp(4);
            snooze.addView(button(m + " min", Color.TRANSPARENT, INK, 0x55EEF6F1, v -> respond("snooze", min)), p);
        }
        root.addView(snooze, lp(-1, 0, 8));

        root.addView(button("Move to another time", 0x22EEF6F1, INK, 0, v -> move()), lp(-1, 0, 16));

        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout.LayoutParams l1 = lp(0, 1, 0); l1.rightMargin = dp(6);
        LinearLayout.LayoutParams l2 = lp(0, 1, 0); l2.leftMargin = dp(6);
        row.addView(button("Dismiss", 0x22EEF6F1, INK, 0, v -> respond("dismiss", 0)), l1);
        row.addView(button("Done", SUN, SUN_INK, 0, v -> respond("done", 0)), l2);
        root.addView(row, lp(-1, 0, 12));

        setContentView(root);
        vibrate();
    }

    private void vibrate() {
        vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
        if (vibrator == null) return;
        if (Build.VERSION.SDK_INT >= 26) vibrator.vibrate(VibrationEffect.createWaveform(Alarms.PATTERN, 1));
        else vibrator.vibrate(Alarms.PATTERN, 1);
    }

    private void stopVibrate() { if (vibrator != null) vibrator.cancel(); }

    private void respond(String act, int min) {
        stopVibrate();
        Alarms.respond(this, alarm, act, min);
        finish();
    }

    /** Opens Tend on the move sheet (clock picker + conflict check). Unlocks first if needed. */
    private void move() {
        stopVibrate();
        Alarms.respond(this, alarm, "move", 0);
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && km != null && km.isKeyguardLocked()) {
            km.requestDismissKeyguard(this, new KeyguardManager.KeyguardDismissCallback() {
                @Override public void onDismissSucceeded() { startActivity(open); finish(); }
                @Override public void onDismissCancelled() { finish(); }
                @Override public void onDismissError() { finish(); }
            });
        } else {
            startActivity(open);
            finish();
        }
    }

    @Override
    public void onBackPressed() { /* make the user choose an option */ }

    @Override
    protected void onDestroy() {
        stopVibrate();
        if (current.get() == this) current = new WeakReference<>(null);
        super.onDestroy();
    }
}
