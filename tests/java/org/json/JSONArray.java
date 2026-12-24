package org.json;
public class JSONArray {
    final java.util.List<Object> l = new java.util.ArrayList<>();
    private String s; private int i;
    public JSONArray() { }
    public JSONArray(String text) { s = text; Object v = value(); if (!(v instanceof JSONArray)) throw new RuntimeException("no es una lista"); l.addAll(((JSONArray) v).l); }
    public int length() { return l.size(); }
    public JSONObject getJSONObject(int n) { return (JSONObject) l.get(n); }
    private char skip() { while (Character.isWhitespace(s.charAt(i))) i++; return s.charAt(i); }
    private Object value() {
        char c = skip();
        if (c == '[') { JSONArray a = new JSONArray(); i++; while (skip() != ']') { a.l.add(value()); if (skip() == ',') i++; } i++; return a; }
        if (c == '{') { JSONObject o = new JSONObject(); i++; while (skip() != '}') { String k = (String) value(); skip(); i++; o.m.put(k, value()); if (skip() == ',') i++; } i++; return o; }
        if (c == '"') { int e = s.indexOf('"', i + 1); String r = s.substring(i + 1, e); i = e + 1; return r; }
        int b = i; while (i < s.length() && "-0123456789".indexOf(s.charAt(i)) >= 0) i++;
        return Long.parseLong(s.substring(b, i));
    }
}
