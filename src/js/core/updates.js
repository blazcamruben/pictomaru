// Comprobación de actualizaciones contra GitHub Releases (sin servidores propios).
// Android no permite que una APK instalada fuera de Google Play se actualice sola: la app avisa,
// abre la descarga y la persona confirma la instalación (los datos se conservan).
// Requiere que las versiones del repositorio sean públicas; si no lo son, se informa de ello.
import { APP_VERSION, store } from './store.js';
import { isNative, plugin, hasPlugin } from './native.js';
export const REPO = 'blazcamruben/pictomaru';
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };

export async function checkUpdate() {
  let r;
  try { r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout?.(10000) }); }
  catch { return { status: 'offline' }; }
  if (r.status === 404) return { status: 'private' };
  if (!r.ok) return { status: 'error' };
  const rel = await r.json();
  const version = String(rel.tag_name || '').replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+$/.test(version)) return { status: 'error' };
  const apk = (rel.assets || []).find(a => /instalable\.apk$/.test(a.name));
  return { status: newer(version, APP_VERSION) ? 'available' : 'current', version, url: apk?.browser_download_url || rel.html_url, page: rel.html_url, notes: String(rel.body || '').slice(0, 400) };
}
// Abre la descarga en el navegador del sistema (Android pide confirmar la instalación).
export function openDownload(url) {
  if (!/^https:\/\/github\.com\//.test(url)) return;
  // En Android, navegar a un dominio externo lo abre en el navegador del sistema (Capacitor).
  if (isNative()) { location.href = url; return; }
  window.open(url, '_blank', 'noopener');
}
// Comprobación automática como mucho una vez al día, solo con conexión y solo para avisar.
export async function autoCheck(onAvailable) {
  if (!navigator.onLine || store.meta.updateCheck === false) return;
  const last = Date.parse(store.meta.lastUpdateCheck || 0);
  if (Date.now() - last < 864e5) { if (store.meta.updateAvailable && newer(store.meta.updateAvailable.version, APP_VERSION)) onAvailable(store.meta.updateAvailable); return; }
  const res = await checkUpdate();
  store.meta.lastUpdateCheck = new Date().toISOString();
  store.meta.updateAvailable = res.status === 'available' ? { version: res.version, url: res.url } : null;
  await store.saveMeta();
  if (res.status === 'available') onAvailable(res);
}
void plugin;
