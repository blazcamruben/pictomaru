package es.pictomaru.app;

// Actualización desde la propia app: descarga la APK de la versión publicada en GitHub y abre el instalador de
// Android. Android siempre pide confirmar la instalación y solo la acepta si está firmada con la misma clave,
// así que los datos se conservan y nadie puede colar otra app.
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.ShortcutInfoCompat;
import androidx.core.content.pm.ShortcutManagerCompat;
import androidx.core.graphics.drawable.IconCompat;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

@CapacitorPlugin(name = "ApkInstaller")
public class ApkInstallerPlugin extends Plugin {
    private static final String PREFIX = "https://github.com/blazcamruben/pictomaru/releases/download/";
    // Pantallas a las que se puede entrar desde un acceso directo (pictomaru://help, pictomaru://communicate).
    private static final Set<String> ROUTES = new HashSet<>(Arrays.asList("help", "communicate"));

    private static String routeOf(Intent i) {
        if (i == null || i.getData() == null) return null;
        Uri u = i.getData();
        if (!"pictomaru".equals(u.getScheme())) return null;
        return ROUTES.contains(u.getHost()) ? u.getHost() : null;
    }

    // Pantalla pedida al abrir la app desde un acceso directo (se consume una sola vez).
    @PluginMethod
    public void getLaunchRoute(PluginCall call) {
        JSObject r = new JSObject();
        Intent i = getActivity() == null ? null : getActivity().getIntent();
        String route = routeOf(i);
        if (route != null) i.setData(null);
        r.put("route", route == null ? "" : route);
        call.resolve(r);
    }

    // Con la app ya abierta, Android entrega el acceso directo aquí.
    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        String route = routeOf(intent);
        if (route == null) return;
        JSObject o = new JSObject();
        o.put("route", route);
        notifyListeners("route", o, true);
    }

    // Pide al escritorio de Android que añada un icono propio (Android muestra su confirmación).
    @PluginMethod
    public void pinShortcut(PluginCall call) {
        String route = call.getString("route", "");
        String label = call.getString("label", "PICTOMARU");
        if (!ROUTES.contains(route)) { call.reject("Pantalla no válida"); return; }
        Context ctx = getContext();
        if (!ShortcutManagerCompat.isRequestPinShortcutSupported(ctx)) { call.reject("Este escritorio de Android no permite añadir accesos directos desde la app"); return; }
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("pictomaru://" + route));
        i.setClassName(ctx.getPackageName(), ctx.getPackageName() + ".MainActivity");
        ShortcutInfoCompat info = new ShortcutInfoCompat.Builder(ctx, "pin-" + route)
            .setShortLabel(label.length() > 25 ? label.substring(0, 25) : label)
            .setIcon(IconCompat.createWithResource(ctx, R.mipmap.ic_launcher))
            .setIntent(i).build();
        JSObject r = new JSObject();
        r.put("requested", ShortcutManagerCompat.requestPinShortcut(ctx, info, null));
        call.resolve(r);
    }

    @PluginMethod
    public void canInstall(PluginCall call) {
        JSObject r = new JSObject();
        r.put("allowed", Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls());
        call.resolve(r);
    }

    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) { call.reject("No se pudo abrir el ajuste: " + e.getMessage()); }
    }

    // Abre los ajustes de «Salida de texto a voz» de Android (elegir el motor de voz preferido, p. ej. el de Google).
    @PluginMethod
    public void openTtsSettings(PluginCall call) {
        try {
            Intent i = new Intent("com.android.settings.TTS_SETTINGS");
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            try {
                Intent i = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
                call.resolve();
            } catch (Exception e2) { call.reject("No se pudieron abrir los ajustes de voz"); }
        }
    }

    // Abre la ficha de una app en Play Store (intent market://) sin sacar la web de PICTOMARU fuera del WebView.
    @PluginMethod
    public void openPlayStore(PluginCall call) {
        String id = call.getString("id", "com.google.android.tts");
        if (id == null || !id.matches("[A-Za-z0-9_.]+")) { call.reject("Aplicación no válida"); return; }
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + id));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            try {
                Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=" + id));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
                call.resolve();
            } catch (Exception e2) { call.reject("No hay Play Store en este dispositivo"); }
        }
    }

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || !url.startsWith(PREFIX) || !url.endsWith(".apk")) { call.reject("Dirección de descarga no válida"); return; }
        new Thread(() -> {
            try {
                File dir = new File(getContext().getCacheDir(), "actualizacion");
                dir.mkdirs();
                File out = new File(dir, "PICTOMARU.apk");
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                c.setInstanceFollowRedirects(true);
                c.setConnectTimeout(20000);
                c.setReadTimeout(60000);
                int code = c.getResponseCode();
                if (code != 200) throw new Exception("HTTP " + code);
                long total = c.getContentLengthLong(), done = 0; int last = -1;
                try (InputStream in = c.getInputStream(); FileOutputStream fo = new FileOutputStream(out)) {
                    byte[] buf = new byte[65536]; int n;
                    while ((n = in.read(buf)) > 0) {
                        fo.write(buf, 0, n); done += n;
                        int pct = total > 0 ? (int) (done * 100 / total) : -1;
                        if (pct != last && pct % 5 == 0) { last = pct; JSObject p = new JSObject(); p.put("percent", pct); notifyListeners("progress", p); }
                    }
                }
                if (total > 0 && done != total) throw new Exception("Descarga incompleta");
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", out);
                Intent i = new Intent(Intent.ACTION_VIEW);
                i.setDataAndType(uri, "application/vnd.android.package-archive");
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
                JSObject r = new JSObject(); r.put("bytes", done);
                call.resolve(r);
            } catch (Exception e) { call.reject("No se pudo descargar la actualización: " + e.getMessage()); }
        }).start();
    }
}
