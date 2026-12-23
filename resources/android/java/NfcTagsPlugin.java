package es.pictomaru.app;

// Etiquetas NFC: escribe una dirección pictomaru://etiqueta/… y avisa a la página cuando se acerca una.
// Aquí no se interpreta el contenido: lo valida src/js/core/nfctags.js, que solo admite pantallas del alumno o una frase.
import android.content.Intent;
import android.net.Uri;
import android.nfc.NdefMessage;
import android.nfc.NdefRecord;
import android.nfc.NfcAdapter;
import android.nfc.Tag;
import android.nfc.tech.Ndef;
import android.nfc.tech.NdefFormatable;
import android.os.Handler;
import android.os.Looper;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "NfcTags")
public class NfcTagsPlugin extends Plugin {
    private static final String PREFIX = "pictomaru://etiqueta/";
    private final Handler main = new Handler(Looper.getMainLooper());
    private PluginCall pending;

    private static String tagOf(Intent i) {
        if (i == null || !NfcAdapter.ACTION_NDEF_DISCOVERED.equals(i.getAction()) || i.getData() == null) return null;
        String u = i.getData().toString();
        return u.startsWith(PREFIX) && u.length() <= 600 ? u : null;
    }

    @PluginMethod
    public void status(PluginCall call) {
        NfcAdapter a = NfcAdapter.getDefaultAdapter(getContext());
        JSObject r = new JSObject();
        r.put("available", a != null);
        r.put("enabled", a != null && a.isEnabled());
        call.resolve(r);
    }

    // Etiqueta con la que se ha abierto la app (se consume una sola vez).
    @PluginMethod
    public void getLaunchTag(PluginCall call) {
        Intent i = getActivity() == null ? null : getActivity().getIntent();
        String u = tagOf(i);
        if (u != null) i.setData(null);
        JSObject r = new JSObject();
        r.put("uri", u == null ? "" : u);
        call.resolve(r);
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        String u = tagOf(intent);
        if (u == null) return;
        JSObject o = new JSObject();
        o.put("uri", u);
        notifyListeners("tag", o, true);
    }

    // Espera a que se acerque una etiqueta y la escribe. Termina con la etiqueta escrita, con un error o con cancel().
    @PluginMethod
    public void write(PluginCall call) {
        String uri = call.getString("uri", "");
        boolean overwrite = Boolean.TRUE.equals(call.getBoolean("overwrite", false));
        NfcAdapter a = NfcAdapter.getDefaultAdapter(getContext());
        if (uri == null || !uri.startsWith(PREFIX)) { call.reject("Dirección no válida.", "dato"); return; }
        if (a == null || !a.isEnabled() || getActivity() == null) { call.reject("El NFC no está disponible o está apagado.", "apagado"); return; }
        synchronized (this) {
            if (pending != null) pending.reject("Cancelado.", "cancelado");
            pending = call;
        }
        main.removeCallbacksAndMessages(null);
        NdefMessage msg = new NdefMessage(new NdefRecord[] { NdefRecord.createUri(uri) });
        getActivity().runOnUiThread(() -> {
            try {
                a.enableReaderMode(getActivity(), tag -> onTag(tag, msg, overwrite),
                    NfcAdapter.FLAG_READER_NFC_A | NfcAdapter.FLAG_READER_NFC_B | NfcAdapter.FLAG_READER_NFC_F | NfcAdapter.FLAG_READER_NFC_V, null);
            } catch (Exception e) { finish("No se pudo encender el lector.", "error"); }
        });
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        finish("Cancelado.", "cancelado");
        call.resolve();
    }

    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        finish("Cancelado.", "cancelado");
    }

    private void onTag(Tag tag, NdefMessage msg, boolean overwrite) {
        synchronized (this) { if (pending == null) return; }
        String error = null, code = "error";
        try {
            Ndef ndef = Ndef.get(tag);
            if (ndef != null) {
                try {
                    ndef.connect();
                    if (!ndef.isWritable()) { error = "Esta etiqueta está protegida y no se puede escribir."; code = "protegida"; }
                    else if (ndef.getMaxSize() < msg.toByteArray().length) { error = "No cabe en esta etiqueta. Usa una con más memoria o un texto más corto."; code = "pequena"; }
                    else if (!overwrite && foreign(ndef.getNdefMessage())) { error = "Esta etiqueta ya tiene otro contenido."; code = "ocupada"; }
                    else ndef.writeNdefMessage(msg);
                } finally { try { ndef.close(); } catch (Exception e) { /* nada */ } }
            } else {
                NdefFormatable f = NdefFormatable.get(tag);
                if (f == null) { error = "Este tipo de etiqueta no sirve. Busca etiquetas NTAG213 o NTAG215."; code = "tipo"; }
                else try { f.connect(); f.format(msg); } finally { try { f.close(); } catch (Exception e) { /* nada */ } }
            }
        } catch (Exception e) { error = "Se ha separado antes de terminar. Mantén la etiqueta pegada e inténtalo otra vez."; code = "separada"; }
        finish(error, code);
    }

    // ¿Tiene algo que no ha escrito PICTOMARU? No se borra sin preguntar.
    private static boolean foreign(NdefMessage m) {
        if (m == null) return false;
        for (NdefRecord r : m.getRecords()) {
            if (r.getTnf() == NdefRecord.TNF_EMPTY) continue;
            Uri u = r.toUri();
            if (u == null || !u.toString().startsWith(PREFIX)) return true;
        }
        return false;
    }

    private void finish(String error, String code) {
        PluginCall c;
        synchronized (this) { c = pending; pending = null; }
        if (c == null) return;
        if (error == null) c.resolve(); else c.reject(error, code);
        // El lector sigue encendido un momento: si no, Android abriría al instante la etiqueta recién escrita.
        main.postDelayed(() -> {
            synchronized (this) { if (pending != null) return; }
            NfcAdapter a = NfcAdapter.getDefaultAdapter(getContext());
            try { if (a != null && getActivity() != null && !getActivity().isDestroyed()) a.disableReaderMode(getActivity()); } catch (Exception e) { /* nada */ }
        }, "cancelado".equals(code) && error != null ? 0 : 3000);
    }
}
