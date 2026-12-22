package es.pictomaru.app;

import android.content.Context;
import android.content.SharedPreferences;

import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkInfo;
import androidx.work.WorkManager;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.List;
import java.util.concurrent.TimeUnit;

/**
 * Avisos del vínculo casa-cole con la app cerrada. La página le pasa, por cada alumno vinculado, el tema de ntfy (o el canal de Supabase),
 * la clave AES del vínculo (ya derivada) y el nombre; Android revisa cada 15 minutos (WorkManager, con internet)
 * si hay novedades de las otras tablets, las descifra en la propia tablet y enseña un aviso. Nada sale de la tablet
 * salvo la consulta al servidor, que ya hacía la app.
 */
@CapacitorPlugin(name = "LinkNotify")
public class LinkNotifyPlugin extends Plugin {
    static final String PREFS = "pm_link_notify";
    static final String WORK = "pm-link-notify";

    @PluginMethod
    public void configure(PluginCall call) {
        Context ctx = getContext();
        boolean enabled = call.getBoolean("enabled", false);
        JSArray links = call.getArray("links", new JSArray());
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        LinkNotifyWorker.mergeConfig(p, enabled, call.getString("server", "https://ntfy.sh"), call.getString("apikey", ""), call.getString("me", ""), call.getBoolean("showText", true), links.toString());
        WorkManager wm = WorkManager.getInstance(ctx);
        if (enabled && links.length() > 0) {
            Constraints c = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
            PeriodicWorkRequest req = new PeriodicWorkRequest.Builder(LinkNotifyWorker.class, 15, TimeUnit.MINUTES).setConstraints(c).build();
            wm.enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.KEEP, req);
        } else {
            wm.cancelUniqueWork(WORK);
        }
        JSObject r = new JSObject();
        r.put("enabled", enabled && links.length() > 0);
        call.resolve(r);
    }

    @PluginMethod
    public void setForeground(PluginCall call) {
        getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putBoolean("fg", call.getBoolean("fg", false)).putLong("fgAt", System.currentTimeMillis()).apply();
        call.resolve();
    }

    /** Revisa ahora mismo (lo mismo que hace Android cada 15 minutos). Para las pruebas y para «Probar el aviso». */
    @PluginMethod
    public void checkNow(PluginCall call) {
        final Context ctx = getContext();
        final boolean force = call.getBoolean("ignoreForeground", true);
        new Thread(() -> {
            try {
                LinkNotifyWorker.CheckResult r = LinkNotifyWorker.check(ctx, force);
                JSObject o = new JSObject();
                o.put("found", r.found);
                o.put("posted", r.posted);
                JSArray texts = new JSArray(); for (String t : r.texts) texts.put(t);
                JSArray errors = new JSArray(); for (String t : r.errors) errors.put(t);
                o.put("texts", texts);
                o.put("errors", errors);
                call.resolve(o);
            } catch (Exception e) {
                call.reject(e.getMessage() == null ? "No se pudo revisar" : e.getMessage());
            }
        }).start();
    }

    @PluginMethod
    public void status(PluginCall call) {
        final Context ctx = getContext();
        new Thread(() -> {
            JSObject o = new JSObject();
            boolean scheduled = false;
            try {
                List<WorkInfo> list = WorkManager.getInstance(ctx).getWorkInfosForUniqueWork(WORK).get(10, TimeUnit.SECONDS);
                for (WorkInfo w : list) if (w.getState() == WorkInfo.State.ENQUEUED || w.getState() == WorkInfo.State.RUNNING) scheduled = true;
            } catch (Exception e) { /* sin datos */ }
            SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            o.put("scheduled", scheduled);
            o.put("enabled", p.getBoolean("enabled", false));
            o.put("lastCheck", p.getLong("lastCheck", 0));
            o.put("notificationsAllowed", androidx.core.app.NotificationManagerCompat.from(ctx).areNotificationsEnabled());
            call.resolve(o);
        }).start();
    }
}
