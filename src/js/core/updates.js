// Comprobación de actualizaciones contra GitHub Releases (sin servidores propios).
// Android no permite que una APK instalada fuera de Google Play se actualice sola: la app avisa,
// abre la descarga y la persona confirma la instalación (los datos se conservan).
// Requiere que las versiones del repositorio sean públicas; si no lo son, se informa de ello.
import { APP_VERSION, store } from './store.js';
import { isNative, plugin, hasPlugin } from './native.js';
export const REPO = 'blazcamruben/pictomaru';
// Versión ligera (sin voz natural): build.json con {"lite": true}; versión completa (voz dentro): {"full": true}. Cada una se actualiza a la suya.
// Versión de Google Play: {"play": true}; Google Play no permite que la app se actualice sola: lo hace la tienda.
export const buildInfo = { lite: false, full: false, play: false, loaded: false };
export async function loadBuildInfo() {
  if (buildInfo.loaded) return buildInfo;
  try { const r = await fetch('build.json', { cache: 'no-cache' }); if (r.ok) { const j = await r.json(); buildInfo.lite = j?.lite === true; buildInfo.full = j?.full === true; buildInfo.play = j?.play === true; } } catch { /* versión completa */ }
  buildInfo.loaded = true; return buildInfo;
}
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };

export async function checkUpdate() {
  await loadBuildInfo();
  if (buildInfo.play) return { status: 'play' };
  let r;
  try { r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout?.(10000) }); }
  catch { return { status: 'offline' }; }
  if (r.status === 404) return { status: 'private' };
  if (!r.ok) return { status: 'error' };
  const rel = await r.json();
  const version = String(rel.tag_name || '').replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+$/.test(version)) return { status: 'error' };
  await loadBuildInfo();
  const assets = rel.assets || [];
  const apk = (buildInfo.lite && assets.find(a => /-ligera\.apk$/.test(a.name))) || (buildInfo.full && assets.find(a => /-completa\.apk$/.test(a.name))) || assets.find(a => /instalable\.apk$/.test(a.name));
  return { status: newer(version, APP_VERSION) ? 'available' : 'current', version, url: apk?.browser_download_url || rel.html_url, page: rel.html_url, notes: String(rel.body || '').slice(0, 400) };
}
// Abre la descarga en el navegador del sistema (Android pide confirmar la instalación).
export function openDownload(url) {
  if (!/^https:\/\/github\.com\//.test(url)) return;
  // En Android, navegar a un dominio externo lo abre en el navegador del sistema (Capacitor).
  if (isNative()) { location.href = url; return; }
  window.open(url, '_blank', 'noopener');
}
// Descarga e instalación desde la propia app (complemento nativo ApkInstaller). Android pide confirmar; la primera vez
// hay que permitir que PICTOMARU instale apps. Sin el complemento (navegador o versiones antiguas) se abre la descarga.
export async function installUpdate(url, onProgress) {
  if (!(isNative() && hasPlugin('ApkInstaller'))) { openDownload(url); return { mode: 'browser' }; }
  const P = plugin('ApkInstaller');
  const { allowed } = await P.canInstall();
  if (!allowed) { await P.openInstallSettings(); return { mode: 'permission' }; }
  const h = onProgress ? await P.addListener('progress', e => onProgress(e.percent)) : null;
  try { await P.downloadAndInstall({ url }); return { mode: 'installer' }; }
  finally { h?.remove?.(); }
}
// Al abrir la app (y al volver a ella tras un rato) se comprueba si hay versión nueva, solo con conexión.
export async function autoCheck(onAvailable, { minGapMs = 0 } = {}) {
  if (!navigator.onLine || store.meta.updateCheck === false) return;
  if ((await loadBuildInfo()).play) return;   // en Google Play actualiza la tienda
  const last = Date.parse(store.meta.lastUpdateCheck || 0);
  if (Date.now() - last < minGapMs) return;
  const res = await checkUpdate();
  if (res.status === 'offline' || res.status === 'error') return;
  store.meta.lastUpdateCheck = new Date().toISOString();
  store.meta.updateAvailable = res.status === 'available' ? { version: res.version, url: res.url } : null;
  await store.saveMeta();
  if (res.status === 'available') onAvailable(res);
}
