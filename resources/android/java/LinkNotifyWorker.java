package es.pictomaru.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.util.Base64;

import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/** Revisa los vínculos y enseña un aviso por alumno con las novedades (mensajes, tareas, parte del día…). */
public class LinkNotifyWorker extends Worker {
    static final String CHANNEL = "pm_vinculo";

    public LinkNotifyWorker(@NonNull Context ctx, @NonNull WorkerParameters params) { super(ctx, params); }

    @NonNull
    @Override
    public Result doWork() {
        try { check(getApplicationContext(), false); } catch (Exception e) { /* se reintenta en la próxima vuelta */ }
        return Result.success();
    }

    static class CheckResult {
        int found = 0;
        boolean posted = false;
        List<String> texts = new ArrayList<>();
        List<String> errors = new ArrayList<>();
    }

    /** Guarda la configuración que manda la página sin perder lo que ya se había visto ("since" e identificadores). */
    static synchronized void mergeConfig(SharedPreferences p, boolean enabled, String server, String apikey, String me, boolean showText, String linksJson) {
        try {
            // Cada servidor numera a su manera: al cambiar de servidor no vale lo que se había visto en el anterior.
            JSONObject old = server.equals(p.getString("server", server)) ? new JSONObject(p.getString("state", "{}")) : new JSONObject();
            JSONArray links = new JSONArray(linksJson);
            JSONObject state = new JSONObject();
            for (int i = 0; i < links.length(); i++) {
                JSONObject l = links.getJSONObject(i);
                String topic = l.optString("topic");
                JSONObject prev = old.optJSONObject(topic);
                long since = prev == null ? l.optLong("since", 0) : Math.max(l.optLong("since", 0), prev.optLong("since", 0));
                JSONObject s = new JSONObject();
                s.put("since", since);
                s.put("seen", prev == null ? new JSONArray() : prev.optJSONArray("seen"));
                state.put(topic, s);
            }
            p.edit().putBoolean("enabled", enabled).putString("server", server).putString("apikey", apikey).putString("me", me).putBoolean("showText", showText)
                .putString("links", linksJson).putString("state", state.toString()).apply();
        } catch (Exception e) {
            p.edit().putBoolean("enabled", enabled).putString("links", linksJson).apply();
        }
    }

    static synchronized CheckResult check(Context ctx, boolean ignoreForeground) throws Exception {
        CheckResult res = new CheckResult();
        SharedPreferences p = ctx.getSharedPreferences(LinkNotifyPlugin.PREFS, Context.MODE_PRIVATE);
        if (!p.getBoolean("enabled", false)) return res;
        // Con la app abierta ya avisa la propia app: no se repite.
        boolean fg = p.getBoolean("fg", false) && System.currentTimeMillis() - p.getLong("fgAt", 0) < 30 * 60 * 1000L;
        String server = p.getString("server", "https://ntfy.sh");
        String apikey = p.getString("apikey", "");   // solo con servidor propio (Supabase)
        String me = p.getString("me", "");
        boolean showText = p.getBoolean("showText", true);
        JSONArray links = new JSONArray(p.getString("links", "[]"));
        JSONObject state = new JSONObject(p.getString("state", "{}"));
        int notifId = 3000;
        for (int i = 0; i < links.length(); i++) {
            JSONObject l = links.getJSONObject(i);
            String topic = l.optString("topic"), name = l.optString("name", "el alumno");
            byte[] key = Base64.decode(l.optString("key"), Base64.DEFAULT);
            JSONObject st = state.optJSONObject(topic);
            if (st == null) { st = new JSONObject(); st.put("since", 0); st.put("seen", new JSONArray()); }
            long since = st.optLong("since", 0);
            JSONArray seen = st.optJSONArray("seen"); if (seen == null) seen = new JSONArray();
            List<String> seenList = new ArrayList<>(); for (int k = 0; k < seen.length(); k++) seenList.add(seen.optString(k));
            List<String> lines = new ArrayList<>();
            Map<String, Boolean> who = new LinkedHashMap<>();
            long maxTime = since;
            if (!apikey.isEmpty()) {
                long[] cursor = { since };
                try {
                    LinkServer.read(LinkNotifyWorker::get, server, apikey, topic, me, cursor, payload -> {
                        JSONObject ev; try { ev = new JSONObject(open(key, payload)); } catch (Exception e) { return; }
                        String line = me.equals(ev.optString("device")) ? null : describe(ev, showText);
                        if (line == null) return;
                        res.found++; lines.add(line); who.put(ev.optString("from", "Otra tablet"), true);
                    });
                } catch (Exception e) { res.errors.add(e.getMessage() == null ? e.toString() : e.getMessage()); }
                maxTime = cursor[0];
            } else try {
                String body = get(server + "/" + topic + "/json?poll=1&since=" + (since > 0 ? since : "all"), 4_000_000);
                for (String ln : body.split("\n")) {
                    if (ln.trim().isEmpty()) continue;
                    JSONObject m; try { m = new JSONObject(ln); } catch (Exception e) { continue; }
                    if (!"message".equals(m.optString("event"))) continue;
                    String id = m.optString("id"); long time = m.optLong("time", 0);
                    if (time > maxTime) maxTime = time;
                    if (seenList.contains(id)) continue;
                    seenList.add(id);
                    String[] parts = m.optString("message").split(" ");
                    if (parts.length < 2 || parts[1].equals(me)) continue;
                    String payload = null;
                    if ("PM1".equals(parts[0]) && parts.length >= 3) payload = parts[2];
                    else if ("PM1A".equals(parts[0]) && m.optJSONObject("attachment") != null) {
                        String url = m.getJSONObject("attachment").optString("url");
                        if (url.startsWith("https://ntfy.sh/file/") || url.startsWith(server + "/file/")) payload = get(url, 3_000_000).trim();
                    }
                    if (payload == null) continue;
                    JSONObject ev; try { ev = new JSONObject(open(key, payload)); } catch (Exception e) { continue; }
                    String line = describe(ev, showText);
                    if (line == null) continue;
                    res.found++; lines.add(line); who.put(ev.optString("from", "Otra tablet"), true);
                }
            } catch (Exception e) { res.errors.add(e.getMessage() == null ? e.toString() : e.getMessage()); }
            while (seenList.size() > 300) seenList.remove(0);
            st.put("since", maxTime); st.put("seen", new JSONArray(seenList)); state.put(topic, st);
            res.texts.addAll(lines);
            if (!lines.isEmpty() && (ignoreForeground || !fg)) res.posted |= post(ctx, notifId + i, name, lines, android.text.TextUtils.join(", ", who.keySet()));
        }
        p.edit().putString("state", state.toString()).putLong("lastCheck", System.currentTimeMillis()).apply();
        return res;
    }

    /** Texto del aviso según el tipo de novedad. Lo que no interesa avisar (lecturas, estado, presentaciones…) devuelve null. */
    static String describe(JSONObject ev, boolean showText) {
        String from = ev.optString("from", "Otra tablet");
        JSONObject d = ev.optJSONObject("data"); if (d == null) d = new JSONObject();
        switch (ev.optString("type")) {
            case "msg": {
                String t = d.optString("text", "").trim();
                if (!showText || t.isEmpty()) return "💬 Mensaje nuevo de " + from;
                return "💬 " + from + ": " + (t.length() > 140 ? t.substring(0, 139) + "…" : t);
            }
            case "task": return "📝 " + from + " ha puesto una tarea" + (showText && !d.optString("title").isEmpty() ? ": " + d.optString("title") : "");
            case "diary": return "📒 " + from + " ha escrito el parte del día";
            case "agenda": return "📅 " + from + " ha cambiado la agenda";
            case "report": return "📄 " + from + " ha enviado un informe";
            case "photo": return "📷 " + from + " ha enviado una foto";
            case "goal": return "🎯 " + from + " ha puesto un objetivo nuevo";
            default: return null;
        }
    }

    static boolean post(Context ctx, int id, String name, List<String> lines, String from) {
        NotificationManagerCompat nm = NotificationManagerCompat.from(ctx);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Casa y cole", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("Mensajes, tareas y novedades de las otras tablets del vínculo");
            ((NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE)).createNotificationChannel(ch);
        }
        if (!nm.areNotificationsEnabled()) return false;
        Intent open = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        if (open == null) open = new Intent();
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        String title = "PICTOMARU · " + name;
        String text = lines.size() == 1 ? lines.get(0) : lines.size() + " novedades de " + from;
        NotificationCompat.InboxStyle inbox = new NotificationCompat.InboxStyle();
        for (int k = Math.max(0, lines.size() - 6); k < lines.size(); k++) inbox.addLine(lines.get(k));
        int icon = ctx.getResources().getIdentifier("ic_stat_icon_config_sample", "drawable", ctx.getPackageName());
        if (icon == 0) icon = ctx.getApplicationInfo().icon;
        // En la pantalla de bloqueo solo se ve que hay novedades, sin el contenido.
        NotificationCompat.Builder pub = new NotificationCompat.Builder(ctx, CHANNEL).setSmallIcon(icon)
            .setContentTitle("PICTOMARU").setContentText("Novedades de casa y cole");
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(icon).setContentTitle(title).setContentText(text).setStyle(lines.size() > 1 ? inbox : new NotificationCompat.BigTextStyle().bigText(text))
            .setContentIntent(pi).setAutoCancel(true).setNumber(lines.size())
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setPublicVersion(pub.build())
            .setPriority(NotificationCompat.PRIORITY_DEFAULT).setCategory(NotificationCompat.CATEGORY_MESSAGE);
        try { nm.notify(id, b.build()); return true; } catch (SecurityException e) { return false; }
    }

    static String open(byte[] key, String payload) throws Exception {
        String[] p = payload.split("\\.");
        if (p.length != 3 || !"v1".equals(p[0])) throw new Exception("formato");
        byte[] iv = Base64.decode(p[1], Base64.DEFAULT), ct = Base64.decode(p[2], Base64.DEFAULT);
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, iv));
        return new String(c.doFinal(ct), StandardCharsets.UTF_8);
    }

    static String get(String url, int max) throws Exception { return get(url, new LinkedHashMap<>(), max); }

    static String get(String url, Map<String, String> headers, int max) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000); c.setReadTimeout(30000);
        c.setRequestProperty("User-Agent", "PICTOMARU");
        for (Map.Entry<String, String> h : headers.entrySet()) c.setRequestProperty(h.getKey(), h.getValue());
        int code = c.getResponseCode();
        if (code < 200 || code >= 300) throw new Exception("El servidor respondió " + code);
        try (InputStream in = c.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[16384]; int n, total = 0;
            while ((n = in.read(buf)) > 0) { total += n; if (total > max) throw new LinkServer.TooBig(); out.write(buf, 0, n); }
            return out.toString("UTF-8");
        } finally { c.disconnect(); }
    }
}
