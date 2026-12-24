package es.pictomaru.app;

import java.util.*;
import java.util.regex.*;

/** Prueba de LinkServer contra un Supabase simulado que aplica los mismos filtros. */
public class LinkServerTest {
    static class Row { long id; String channel, sender, payload; Row(long i, String c, String s, String p) { id = i; channel = c; sender = s; payload = p; } }
    static final List<Row> rows = new ArrayList<>();
    static final List<Map<String, String>> sent = new ArrayList<>();
    static long failAt = -1, bigAt = -1;
    static String param(String url, String name) { Matcher m = Pattern.compile("[?&]" + name + "=([^&]*)").matcher(url); return m.find() ? m.group(1) : null; }
    static String fake(String url, Map<String, String> h, int max) throws Exception {
        sent.add(h);
        String ch = param(url, "channel").substring(3), id = param(url, "id"), not = param(url, "sender"), sel = param(url, "select");
        if (!ch.equals(h.get("x-pictomaru-channel"))) return "[]";   // como la regla de seguridad de vinculo.sql
        List<Row> out = new ArrayList<>();
        for (Row r : rows) if (r.channel.equals(ch) && (not == null || !r.sender.equals(not.substring(4))) && (id == null || (id.startsWith("gt.") ? r.id > Long.parseLong(id.substring(3)) : r.id == Long.parseLong(id.substring(3))))) out.add(r);
        if ("id.desc".equals(param(url, "order"))) Collections.reverse(out);
        int lim = param(url, "limit") == null ? 1000 : Integer.parseInt(param(url, "limit"));
        if (sel.equals("payload")) { if (out.get(0).id == failAt) throw new java.io.IOException("sin conexión"); if (out.get(0).id == bigAt) throw new LinkServer.TooBig(); }
        StringBuilder b = new StringBuilder("[");
        for (Row r : out.subList(0, Math.min(lim, out.size()))) b.append(b.length() > 1 ? "," : "").append(sel.equals("id") ? "{\"id\":" + r.id + "}" : "{\"payload\":\"" + r.payload + "\"}");
        return b.append("]").toString();
    }
    static List<String> read(long[] cur) throws Exception { List<String> got = new ArrayList<>(); LinkServer.read(LinkServerTest::fake, "https://x.supabase.co", "sb_publishable_x", "c1", "yo", cur, got::add); return got; }
    static void eq(Object a, Object b, String what) { if (!Objects.equals(a, b)) throw new AssertionError(what + ": " + a + " ≠ " + b); System.out.println("OK " + what); }

    public static void main(String[] a) throws Exception {
        rows.add(new Row(1, "c1", "otra", "viejo")); rows.add(new Row(2, "c2", "otra", "de otro alumno")); rows.add(new Row(3, "c1", "yo", "mío"));
        long[] cur = { -1 };
        eq(read(cur), List.of(), "al activarlos no avisa de lo antiguo"); eq(cur[0], 3L, "y empieza desde el último");
        long[] empty = { -1 }; LinkServer.read(LinkServerTest::fake, "https://x.supabase.co", "k", "nuevo", "yo", empty, p -> { }); eq(empty[0], 0L, "vínculo sin mensajes");
        rows.add(new Row(4, "c1", "otra", "m4")); rows.add(new Row(5, "c1", "yo", "mío")); rows.add(new Row(6, "c2", "otra", "ajeno")); rows.add(new Row(7, "c1", "otra", "m7")); rows.add(new Row(8, "c1", "otra", "m8"));
        failAt = 7; List<String> got = new ArrayList<>(); boolean failed = false;
        try { LinkServer.read(LinkServerTest::fake, "https://x.supabase.co", "sb_publishable_x", "c1", "yo", cur, got::add); } catch (java.io.IOException e) { failed = true; }
        eq(failed && got.equals(List.of("m4")) && cur[0] == 4, true, "si falla la conexión, avisa de lo leído y recuerda dónde iba");
        failAt = -1; eq(read(cur), List.of("m7", "m8"), "sigue por donde iba, sin repetir ni saltarse nada"); eq(read(cur), List.of(), "no repite avisos");
        rows.add(new Row(9, "c1", "otra", "enorme")); rows.add(new Row(10, "c1", "otra", "m10")); bigAt = 9;
        eq(read(cur), List.of("m10"), "un envío enorme no bloquea los siguientes");
        for (int i = 11; i <= 260; i++) rows.add(new Row(i, "c1", "otra", "m" + i));
        eq(read(cur).size(), 250, "más de una página"); eq(cur[0], 260L, "hasta el final");
        eq(sent.stream().noneMatch(h -> h.containsKey("Authorization")), true, "clave nueva solo en apikey");
        eq(LinkServer.headers("eyJabc", "c").get("Authorization"), "Bearer eyJabc", "clave antigua también en Authorization");
    }
}
