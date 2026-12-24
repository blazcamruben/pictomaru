package es.pictomaru.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Widget de la pantalla de inicio: la agenda de hoy (lo que toca ahora y lo siguiente), «Pedir ayuda» y «Comunicar». */
public class PictoWidgetProvider extends AppWidgetProvider {
    static final String PREFS = "pm_widget";

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, build(ctx));
    }

    static void refresh(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, PictoWidgetProvider.class));
        for (int id : ids) mgr.updateAppWidget(id, build(ctx));
    }

    static int count(Context ctx) {
        return AppWidgetManager.getInstance(ctx).getAppWidgetIds(new ComponentName(ctx, PictoWidgetProvider.class)).length;
    }

    /** Texto de la agenda de hoy: «▶» marca lo que toca ahora; se enseñan hasta 5 actividades desde la actual. */
    static String[] texts(Context ctx) {
        String title = "PICTOMARU · Hoy", body = "Abre PICTOMARU para ver la agenda de hoy";
        try {
            JSONObject o = new JSONObject(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("data", "{}"));
            String name = o.optString("name", "");
            if (!name.isEmpty()) title = "PICTOMARU · Hoy · " + name;
            String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
            String now = new SimpleDateFormat("HH:mm", Locale.US).format(new Date());
            JSONObject days = o.optJSONObject("days");
            JSONArray items = days == null ? null : days.optJSONArray(today);
            if (items != null) {
                if (items.length() == 0) body = "Hoy no hay nada en la agenda";
                else {
                    int cur = 0;
                    for (int i = 0; i < items.length(); i++) { String t = items.getJSONObject(i).optString("time", ""); if (!t.isEmpty() && t.compareTo(now) <= 0) cur = i; }
                    StringBuilder sb = new StringBuilder();
                    for (int i = cur, n = 0; i < items.length() && n < 5; i++, n++) {
                        JSONObject it = items.getJSONObject(i);
                        if (sb.length() > 0) sb.append('\n');
                        sb.append(i == cur ? "▶ " : "    ").append(it.optString("time", "").isEmpty() ? "" : it.optString("time") + "  ")
                          .append(it.optString("emoji", "")).append(it.optString("emoji", "").isEmpty() ? "" : " ").append(it.optString("title", ""));
                    }
                    body = sb.toString();
                }
            }
        } catch (Exception e) { /* se enseña el texto por defecto */ }
        return new String[] { title, body };
    }

    static PendingIntent open(Context ctx, String route, int code) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("pictomaru://" + route));
        i.setClassName(ctx.getPackageName(), ctx.getPackageName() + ".MainActivity");
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(ctx, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static RemoteViews build(Context ctx) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.pm_widget);
        String[] t = texts(ctx);
        v.setTextViewText(R.id.pm_w_title, t[0]);
        v.setTextViewText(R.id.pm_w_items, t[1]);
        v.setOnClickPendingIntent(R.id.pm_w_items, open(ctx, "agenda", 41));
        v.setOnClickPendingIntent(R.id.pm_w_title, open(ctx, "agenda", 42));
        v.setOnClickPendingIntent(R.id.pm_w_help, open(ctx, "help", 43));
        v.setOnClickPendingIntent(R.id.pm_w_talk, open(ctx, "communicate", 44));
        return v;
    }
}
