// Avisos del vínculo casa-cole con la app cerrada (solo en la app de Android), con ntfy o con el servidor propio de Supabase.
// Android revisa cada 15 minutos si las otras tablets han mandado algo y enseña un aviso. Para poder leerlo, la app le
// pasa la clave del vínculo ya derivada; se guarda solo en el almacenamiento privado de la app, como el resto de datos.
import { store } from './store.js';
import { isNative, hasPlugin, plugin, notifications } from './native.js';

export const available = () => isNative() && hasPlugin('LinkNotify');
export const isOn = () => !!store.meta.linkNotify?.on;
const keys = new Map();
const enc = new TextEncoder();
async function rawKey(code) {
  if (keys.has(code)) return keys.get(code);
  // Mismos parámetros que la clave del vínculo (sync.js): PBKDF2-SHA256, 150 000 vueltas.
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('pictomaru-vinculo-v1'), iterations: 150000 }, base, 256));
  const b64 = btoa(String.fromCharCode(...bits)); keys.set(code, b64); return b64;
}
// Pasa a Android la lista actual de vínculos (o la vacía, para apagar los avisos).
export async function configure() {
  if (!available()) return null;
  const sync = await import('./sync.js');
  const srv = sync.server(), on = isOn(), own = srv.kind === 'supabase', links = [];
  if (on) for (const p of store.meta.profiles) {
    const d = p.id === store.meta.active ? store.data : await store.loadProfileData(p.id), l = d.link;
    if (!l?.code || l.revoked) continue;
    const { legacyStopped } = await import('./account-migrate.js');
    if (legacyStopped(d)) continue;
    const { channel } = await sync.deriveLink(l.code);
    // «since» es la hora del último mensaje (ntfy) o su número (Supabase; -1 = desde ahora, sin avisar de lo antiguo).
    links.push({ topic: own ? channel : sync.ntfy.topic(channel), key: await rawKey(l.code), name: p.name, since: l.last ? Math.floor(l.last) : own ? -1 : Math.floor(Date.now() / 1000) });
  }
  return plugin('LinkNotify').configure({ enabled: on, links, server: srv.url, apikey: own ? srv.key : '', me: sync.deviceId(), showText: store.meta.linkNotify?.text !== false });
}
export async function setOn(on, showText = store.meta.linkNotify?.text !== false) {
  if (on && notifications.available() && !(await notifications.ensurePermission())) return false;
  store.meta.linkNotify = { on: !!on, text: !!showText }; await store.saveMeta();
  await configure();
  return true;
}
export const status = () => available() ? plugin('LinkNotify').status() : Promise.resolve(null);
export const checkNow = () => plugin('LinkNotify').checkNow({ ignoreForeground: true });
// Con la app abierta avisa la propia app; al salir se actualiza lo ya visto para no repetir avisos.
let started = false;
export function init() {
  if (started || !available()) return; started = true;
  const fg = v => { try { plugin('LinkNotify').setForeground({ fg: v }); } catch { /* nada */ } };
  fg(document.visibilityState === 'visible');
  document.addEventListener('visibilitychange', () => {
    const v = document.visibilityState === 'visible'; fg(v);
    if (!v && isOn()) configure().catch(() => {});
  });
  if (isOn()) configure().catch(() => {});
}
