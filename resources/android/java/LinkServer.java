package es.pictomaru.app;

import org.json.JSONArray;
import org.json.JSONObject;

import java.net.URLEncoder;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Lee del servidor propio (Supabase) lo que han mandado las otras tablets del vínculo. No usa nada de Android para poder
 * probarla sin emulador (tests/java). El contenido sigue cifrado: aquí solo se descarga.
 */
final class LinkServer {
    interface Http { String get(String url, Map<String, String> headers, int max) throws Exception; }
    interface OnPayload { void accept(String payload) throws Exception; }
    static class TooBig extends Exception { TooBig() { super("Respuesta demasiado grande"); } }

    static final int PAGE = 100, MAX_PAGES = 5, MAX_PAYLOAD = 4_000_000;

    private LinkServer() { }

    /** Las mismas cabeceras que la página (sync.js): las claves nuevas (sb_publishable_…) van solo en «apikey». */
    static Map<String, String> headers(String apikey, String channel) {
        Map<String, String> h = new LinkedHashMap<>();
        h.put("apikey", apikey);
        if (apikey.startsWith("eyJ")) h.put("Authorization", "Bearer " + apikey);
        h.put("x-pictomaru-channel", channel);
        return h;
    }

    /**
     * Pasa a «on» cada envío posterior a cursor[0] y va avanzando el cursor. Primero pide solo los números y luego cada
     * envío por separado: uno muy grande (fotos) no impide leer los demás. Si falla la conexión, el cursor se queda en lo
     * último leído y se sigue desde ahí la próxima vez. Un cursor negativo significa «empezar desde ahora».
     */
    static void read(Http http, String base, String apikey, String channel, String me, long[] cursor, OnPayload on) throws Exception {
        Map<String, String> h = headers(apikey, channel);
        String table = base + "/rest/v1/pictomaru_sync?channel=eq." + channel;
        if (cursor[0] < 0) {
            JSONArray last = new JSONArray(http.get(table + "&select=id&order=id.desc&limit=1", h, 10_000));
            cursor[0] = last.length() > 0 ? last.getJSONObject(0).getLong("id") : 0;
            return;
        }
        for (int page = 0; page < MAX_PAGES; page++) {
            JSONArray ids = new JSONArray(http.get(table + "&select=id&sender=neq." + URLEncoder.encode(me, "UTF-8") + "&id=gt." + cursor[0] + "&order=id.asc&limit=" + PAGE, h, 100_000));
            for (int i = 0; i < ids.length(); i++) {
                long id = ids.getJSONObject(i).getLong("id");
                String payload = null;
                try {
                    JSONArray one = new JSONArray(http.get(table + "&select=payload&id=eq." + id, h, MAX_PAYLOAD));
                    if (one.length() > 0) { JSONObject o = one.getJSONObject(0); payload = o.getString("payload"); }
                } catch (TooBig e) { /* se verá al abrir la app */ }
                if (payload != null) on.accept(payload);
                cursor[0] = id;
            }
            if (ids.length() < PAGE) return;
        }
    }
}
