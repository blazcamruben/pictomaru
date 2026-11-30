// Puente con funciones nativas de Android (Capacitor). En navegador se usan alternativas web.
const Cap = () => window.Capacitor;
export const isNative = () => !!Cap()?.isNativePlatform?.();
export function plugin(name) {
  const c = Cap(); if (!c) return null;
  if (!isNative()) return null;
  try { return c.Plugins?.[name] || (c.registerPlugin ? c.registerPlugin(name) : null); } catch { return null; }
}
export function hasPlugin(name) {
  const c = Cap(); return !!(c && isNative() && (c.isPluginAvailable ? c.isPluginAvailable(name) : c.Plugins?.[name]));
}

// Guardar/compartir un archivo. En Android se escribe en caché y se abre el menú «Compartir»
// (permite guardarlo en Drive, Archivos, correo, etc.). En navegador se descarga.
export async function saveFile(filename, text, mime = 'application/json') {
  const binary = text instanceof Uint8Array;
  if (isNative() && hasPlugin('Filesystem') && hasPlugin('Share')) {
    const fs = plugin('Filesystem'), share = plugin('Share');
    let data = text;
    if (binary) { let b = ''; for (let i = 0; i < text.length; i += 0x8000) b += String.fromCharCode.apply(null, text.subarray(i, i + 0x8000)); data = btoa(b); }
    const res = await fs.writeFile(binary ? { path: filename, data, directory: 'CACHE' } : { path: filename, data, directory: 'CACHE', encoding: 'utf8' });
    await share.share({ title: filename, url: res.uri, dialogTitle: 'Guardar o enviar ' + filename });
    return 'shared';
  }
  const url = URL.createObjectURL(new Blob([text], { type: binary ? mime : mime + ';charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}
export async function shareText(text) {
  if (isNative() && hasPlugin('Share')) { await plugin('Share').share({ text }); return true; }
  if (navigator.share) { await navigator.share({ text }); return true; }
  return false;
}

// Recordatorios: notificaciones locales en Android. En navegador solo avisos dentro de la app.
export const notifications = {
  available: () => isNative() && hasPlugin('LocalNotifications'),
  async ensurePermission() {
    if (!this.available()) return false;
    const ln = plugin('LocalNotifications');
    let p = await ln.checkPermissions();
    if (p.display !== 'granted') p = await ln.requestPermissions();
    return p.display === 'granted';
  },
  // Programa recordatorios semanales para las actividades de la agenda con aviso activado.
  // groups: [{name, items}] — uno por perfil, para que cada persona reciba sus recordatorios.
  async sync(groups) {
    if (!this.available()) return { ok: false, reason: 'no-native' };
    const ln = plugin('LocalNotifications');
    const pending = await ln.getPending();
    const old = (pending.notifications || []).filter(n => n.id >= 1000);   // ids < 1000: avisos puntuales (temporizador)
    if (old.length) await ln.cancel({ notifications: old.map(n => ({ id: n.id })) });
    const list = [];
    let nid = 1000;
    for (const { name: profileName, items } of groups) for (const it of items) {
      if ((!it.reminder && !it.warn) || !it.time) continue;
      const [hour, minute] = it.time.split(':').map(Number);
      // Aviso de transición: n minutos antes (si cae antes de las 00:00 no se programa).
      const wt = hour * 60 + minute - (it.warn || 0), wh = Math.floor(wt / 60), wm = wt % 60, wbody = 'En ' + it.warn + ' minutos: ' + it.emoji + ' ' + it.title;
      if (it.warn && wt >= 0) {
        if (it.date && !it.days.length) { const at = new Date(it.date + 'T' + String(wh).padStart(2, '0') + ':' + String(wm).padStart(2, '0') + ':00'); if (at > new Date()) list.push({ id: nid++, title: 'PICTOMARU · ' + profileName, body: wbody, schedule: { at, allowWhileIdle: true } }); }
        else for (const d of it.days) list.push({ id: nid++, title: 'PICTOMARU · ' + profileName, body: wbody, schedule: { on: { weekday: d + 1, hour: wh, minute: wm }, allowWhileIdle: true } });
      }
      if (!it.reminder) continue;
      const days = it.days.length ? it.days : [];
      if (it.date && !days.length) {
        const at = new Date(it.date + 'T' + it.time + ':00');
        if (at > new Date()) list.push({ id: nid++, title: 'PICTOMARU · ' + profileName, body: it.emoji + ' ' + it.title, schedule: { at, allowWhileIdle: true } });
        continue;
      }
      for (const d of days) list.push({ id: nid++, title: 'PICTOMARU · ' + profileName, body: it.emoji + ' ' + it.title,
        schedule: { on: { weekday: d + 1, hour, minute }, allowWhileIdle: true } });
      if (list.length > 60) break;
    }
    if (!list.length) return { ok: true, count: 0 };
    if (!(await this.ensurePermission())) return { ok: false, reason: 'permission' };
    await ln.schedule({ notifications: list });
    return { ok: true, count: list.length };
  }
};

// Aviso puntual (p. ej. fin del temporizador con la app en segundo plano).
export async function notifyAt(id, title, body, at) {
  if (!notifications.available()) return false;
  try { if (!(await notifications.ensurePermission())) return false; await plugin('LocalNotifications').schedule({ notifications: [{ id, title, body, schedule: { at, allowWhileIdle: true } }] }); return true; } catch { return false; }
}
export async function cancelNotification(id) {
  if (!notifications.available()) return;
  try { await plugin('LocalNotifications').cancel({ notifications: [{ id }] }); } catch { /* nada */ }
}
export function vibrate(ms = 30) {
  try { if (isNative() && hasPlugin('Haptics')) plugin('Haptics').impact({ style: 'LIGHT' }); else navigator.vibrate?.(ms); } catch { /* opcional */ }
}
export function keepAwake(on) {
  // Mantiene la pantalla encendida durante temporizadores si el navegador lo permite.
  try {
    if (on && 'wakeLock' in navigator) navigator.wakeLock.request('screen').then(l => (keepAwake.lock = l)).catch(() => {});
    else keepAwake.lock?.release?.();
  } catch { /* opcional */ }
}
export function onBackButton(fn) {
  if (isNative() && hasPlugin('App')) plugin('App').addListener('backButton', fn);
}
export function minimizeApp() {
  try { if (isNative() && hasPlugin('App')) plugin('App').minimizeApp(); } catch { /* opcional */ }
}
