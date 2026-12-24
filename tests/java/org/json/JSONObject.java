package org.json;
// Lo mínimo de org.json (que en Android ya viene incluido) para probar LinkServer sin descargar nada.
public class JSONObject {
    final java.util.Map<String, Object> m = new java.util.LinkedHashMap<>();
    public long getLong(String k) { return ((Number) get(k)).longValue(); }
    public String getString(String k) { return (String) get(k); }
    Object get(String k) { if (!m.containsKey(k)) throw new RuntimeException("No value for " + k); return m.get(k); }
}
