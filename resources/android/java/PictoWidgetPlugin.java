package es.pictomaru.app;

import android.content.Context;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.RemoteViews;
import android.widget.TextView;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** La página le pasa al widget la agenda de los próximos días (solo hora, emoji y título) y el nombre del perfil. */
@CapacitorPlugin(name = "PictoWidget")
public class PictoWidgetPlugin extends Plugin {
    @PluginMethod
    public void update(PluginCall call) {
        Context ctx = getContext();
        JSObject data = new JSObject();
        data.put("name", call.getString("name", ""));
        data.put("days", call.getObject("days", new JSObject()));
        ctx.getSharedPreferences(PictoWidgetProvider.PREFS, Context.MODE_PRIVATE).edit().putString("data", data.toString()).apply();
        PictoWidgetProvider.refresh(ctx);
        JSObject r = new JSObject(); r.put("widgets", PictoWidgetProvider.count(ctx)); call.resolve(r);
    }

    /** Dibuja el widget fuera de pantalla y devuelve sus textos (para comprobar que funciona sin ponerlo en el escritorio). */
    @PluginMethod
    public void preview(PluginCall call) {
        final Context ctx = getContext();
        getActivity().runOnUiThread(() -> {
            try {
                RemoteViews rv = PictoWidgetProvider.build(ctx);
                View v = rv.apply(ctx, new FrameLayout(ctx));
                JSObject r = new JSObject();
                r.put("title", ((TextView) v.findViewById(R.id.pm_w_title)).getText().toString());
                r.put("items", ((TextView) v.findViewById(R.id.pm_w_items)).getText().toString());
                r.put("help", ((TextView) v.findViewById(R.id.pm_w_help)).getText().toString());
                r.put("talk", ((TextView) v.findViewById(R.id.pm_w_talk)).getText().toString());
                r.put("widgets", PictoWidgetProvider.count(ctx));
                call.resolve(r);
            } catch (Exception e) { call.reject(e.getMessage() == null ? e.toString() : e.getMessage()); }
        });
    }
}
