// Vínculo casa-cole: sincronización entre las tablets de un alumno (familia, profesorado), con cifrado de extremo a
// extremo. Por defecto usa ntfy.sh (servicio público y libre, sin cuenta: guarda los mensajes 12 h y los adjuntos 3 h);
// opcionalmente, un proyecto propio de Supabase. El servidor solo ve mensajes cifrados (AES-GCM 256) en un «canal»;
// el código del vínculo (que solo conocen las tablets vinculadas) da a la vez el canal y la clave. Sin el código no se
// puede leer nada, ni siquiera desde el servidor.
import { spaceOf } from './spaces.js';
import { mergeWork, markRemoved, workStateOf, applyWorkState } from './merge.js';
import { store } from './store.js';
import { SYNC_URL, SYNC_KEY } from './sync-config.js';
import { normAgendaItem } from './validate.js';
import { legacyStopped } from './account-migrate.js';

const enc = new TextEncoder(), dec = new TextDecoder();
export const TABLE = 'pictomaru_sync';
const B32 = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // sin 0/O ni 1/I para dictarlo sin errores
export const MAX_PAYLOAD = 2.5e6;
export const NTFY_URL = 'https://ntfy.sh';
export const NTFY_MAX = 1.4e6;           // cifrado y en base64 queda por debajo de ~2 MB por adjunto
const NTFY_INLINE = 3900;                 // los mensajes de ntfy admiten 4096 bytes; lo que pase va como adjunto
const NTFY_OVERLAP = 120;                 // segundos
const ATTACH_MS = 3 * 3600e3;             // ntfy borra los adjuntos a las 3 h
const AWAY = 11 * 3600e3;                 // más tiempo sin sincronizar: ntfy puede haber borrado cosas y se pide la puesta al día
const MSGS_EVERY = 6 * 3600e3;            // cada cuánto se repiten los mensajes propios que otra tablet aún no ha visto
const MSGS_DAYS = 14, MSGS_MAX = 60;
const STATE_EVERY = 20 * 3600e3;          // cada tablet reenvía su estado (cuaderno y agenda) como mucho una vez cada 20 h

const toB64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');

// Código del vínculo: 25 caracteres (125 bits), en grupos de 5: «PM-ABCDE-FGHJK-…».
export function newCode() {
  const r = crypto.getRandomValues(new Uint8Array(25));
  const c = [...r].map(b => B32[b % 32]).join('');
  return 'PM-' + c.match(/.{5}/g).join('-');
}
export const normCode = s => { const c = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^PM/, ''); return c.length === 25 && [...c].every(ch => B32.includes(ch)) ? 'PM-' + c.match(/.{5}/g).join('-') : ''; };

const keyCache = new Map();
// Canal (público, identifica la fila en el servidor) y clave (secreta, nunca sale de la tablet), derivados del código.
export async function deriveLink(code) {
  if (keyCache.has(code)) return keyCache.get(code);
  const channel = hex(await crypto.subtle.digest('SHA-256', enc.encode('pictomaru-canal:' + code)));
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('pictomaru-vinculo-v1'), iterations: 150000 }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const v = { channel, key }; keyCache.set(code, v); return v;
}
export async function seal(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj))));
  return 'v1.' + toB64(iv) + '.' + toB64(ct);
}
export async function open(key, payload) {
  const [v, iv, ct] = String(payload).split('.');
  if (v !== 'v1' || !iv || !ct) throw new Error('formato');
  return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(iv) }, key, fromB64(ct))));
}

// Servidor: un Supabase propio (de la compilación o configurado en la tablet) o, si no hay, ntfy.sh sin cuenta.
export function server() {
  const m = store.meta?.sync || {};
  const url = String(m.url || SYNC_URL || '').replace(/\/+$/, ''), key = String(m.key || SYNC_KEY || '');
  if (/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) && key.length > 20) return { kind: 'supabase', url, key };
  return { kind: 'ntfy', url: NTFY_URL };
}
export const serverLabel = srv => srv.kind === 'supabase' ? 'Supabase (' + srv.url.replace('https://', '') + ')' : 'ntfy.sh (sin cuenta)';
// Las claves públicas nuevas (sb_publishable_…) no son un JWT y van solo en «apikey».
const headers = (srv, channel) => ({ apikey: srv.key, ...(srv.key.startsWith('eyJ') ? { Authorization: 'Bearer ' + srv.key } : {}), 'Content-Type': 'application/json', 'x-pictomaru-channel': channel });
const topic = channel => 'pm_' + channel.slice(0, 48);

// Datos del servidor propio para el QR y el código, en corto. La clave «anon» antigua es un JWT de unos 210 caracteres
// que no cabe en el QR: como solo cambian la referencia (que ya va en la dirección), las fechas y la firma, se mandan
// esas partes y se reconstruye igual. Si no se puede reconstruir exacta, va entera (solo en el código de texto).
const JWT_HEAD = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9';
const b64url = s => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const anonJwt = (ref, iat, exp, sig) => JWT_HEAD + '.' + b64url(JSON.stringify({ iss: 'supabase', ref, role: 'anon', iat: Number(iat), exp: Number(exp) })) + '.' + sig;
export function packServer(srv) {
  const ref = String(srv?.url || '').match(/^https:\/\/([a-z0-9-]+)\.supabase\.co$/)?.[1], key = String(srv?.key || '');
  if (!ref || !key) return '';
  if (key.startsWith('eyJ')) try {
    const [, body, sig] = key.split('.'), p = JSON.parse(atob(body.replace(/-/g, '+').replace(/_/g, '/')));
    if (anonJwt(ref, p.iat, p.exp, sig) === key) return [ref, 'j', p.iat, p.exp, sig].join('~');
  } catch { /* va entera */ }
  return ref + '~k~' + key;
}
export function unpackServer(text) {
  const [ref, kind, ...r] = String(text || '').split('~');
  if (!/^[a-z0-9-]{1,60}$/.test(ref)) return null;
  const key = kind === 'j' && r.length === 3 && /^\d+$/.test(r[0]) && /^\d+$/.test(r[1]) ? anonJwt(ref, ...r) : kind === 'k' ? r.join('~') : '';
  return okKey(key) ? { url: 'https://' + ref + '.supabase.co', key } : null;
}
// Solo se admite la clave pública: la secreta daría acceso a toda la base de datos.
export function okKey(key) {
  if (!/^[\w.-]{21,600}$/.test(key) || key.startsWith('sb_secret_')) return false;
  if (!key.startsWith('eyJ')) return true;
  try { return JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'anon'; } catch { return false; }
}
// Comprueba que el servidor responde, que la clave vale y que se ejecutó supabase/vinculo.sql. Devuelve '' o el problema.
export async function testServer(srv) {
  const channel = hex(crypto.getRandomValues(new Uint8Array(32)));
  let r;
  try { r = await fetch(srv.url + '/rest/v1/' + TABLE + '?select=id&channel=eq.' + channel + '&limit=1', { headers: headers(srv, channel) }); }
  catch { return 'No se puede conectar con ' + srv.url + '. Revisa la dirección y la conexión. Si el proyecto lleva días sin usarse, puede estar en pausa: ábrelo en supabase.com y reactívalo.'; }
  if (r.ok) return '';
  if (r.status === 404) return 'El proyecto responde, pero falta la tabla: ejecuta supabase/vinculo.sql en el SQL Editor.';
  if (r.status === 401 || r.status === 403) return 'El proyecto no acepta esa clave. Copia la clave pública (publishable o anon) del mismo proyecto.';
  return 'El servidor respondió ' + r.status + '. Si el proyecto está en pausa, reactívalo en supabase.com.';
}
// Cambia el servidor de esta tablet (url vacía: ntfy.sh). Cada servidor numera a su manera, así que todos los alumnos
// vinculados empiezan a leer desde el principio y se presentan otra vez; lo pendiente de enviar sale por el nuevo.
export async function setServer(url, key) {
  const cur = server();
  store.meta.sync = { ...(store.meta.sync || {}), url: url || '', key: url ? key : '' }; await store.saveMeta();
  const now = server();
  if (now.url === cur.url) return;
  for (const p of store.meta.profiles) await store.updateProfileData(p.id, d => { if (d.link) { d.link.last = 0; d.link.seen = []; d.link.stateAt = ''; d.link.error = ''; if (d.link.me) d.link.me.pubSent = false; } });
}

// Supabase: tabla con identificador creciente.
async function supaPost(srv, channel, sender, payload) {
  const r = await fetch(srv.url + '/rest/v1/' + TABLE, { method: 'POST', headers: { ...headers(srv, channel), Prefer: 'return=minimal' }, body: JSON.stringify({ channel, sender, payload }) });
  if (!r.ok) throw new Error('Servidor: ' + r.status);
}
async function supaPull(srv, channel, after) {
  const q = '?select=id,sender,payload,created_at&channel=eq.' + channel + '&id=gt.' + (after || 0) + '&order=id.asc&limit=200';
  const r = await fetch(srv.url + '/rest/v1/' + TABLE + q, { headers: headers(srv, channel) });
  if (!r.ok) throw new Error('Servidor: ' + r.status);
  return r.json();
}

// ntfy: cada evento es un mensaje del tema «pm_<canal>» con el texto «PM1 <tablet> <cifrado>». Si no cabe, el cifrado
// va como adjunto y el mensaje dice «PM1A <tablet>». Solo se usan parámetros en la dirección (sin cabeceras propias).
export const NTFY_BLOCKED = 'ntfy.sh ya no admite envíos desde esta app: hace falta un servidor propio';
const ntfyErr = r => new Error(r.status === 429 ? 'ntfy.sh: demasiados envíos hoy desde esta red; se reintentará más tarde' : r.status === 413 ? 'ntfy.sh: el envío es demasiado grande' : 'ntfy.sh: ' + r.status);
async function ntfyPost(srv, channel, sender, payload) {
  const base = srv.url + '/' + topic(channel) + '?firebase=no';
  const line = 'PM1 ' + sender + ' ' + payload;
  let r;
  try {
    r = line.length <= NTFY_INLINE
      ? await fetch(base, { method: 'POST', body: line })
      : await fetch(base + '&filename=pm.txt&message=' + encodeURIComponent('PM1A ' + sender), { method: 'PUT', body: payload });
  } catch (e) {
    // Desde el 16/12/2026 ntfy.sh rechaza los envíos desde páginas web y la app solo ve un «fallo de red». Si leer sí
    // funciona, no es la conexión: se dice qué pasa. Lo pendiente sigue en la cola y saldrá con el servidor nuevo.
    const reads = await fetch(srv.url + '/' + topic(channel) + '/json?poll=1&since=1m').then(x => x.ok, () => false);
    throw reads ? new Error(NTFY_BLOCKED) : e;
  }
  if (r.status === 403) throw new Error(NTFY_BLOCKED);
  if (!r.ok) throw ntfyErr(r);
}
async function ntfyPull(srv, channel, since) {
  // Se vuelve a pedir un margen de 2 minutos: un mensaje puede tardar en aparecer en el servidor. Los repetidos se descartan.
  const r = await fetch(srv.url + '/' + topic(channel) + '/json?poll=1&since=' + (since ? Math.max(0, Math.floor(since) - NTFY_OVERLAP) : 'all'));
  if (!r.ok) throw ntfyErr(r);
  const out = [];
  for (const ln of (await r.text()).split('\n')) {
    let m; try { m = JSON.parse(ln); } catch { continue; }
    if (!m || m.event !== 'message' || typeof m.message !== 'string') continue;
    const [tag, sender, payload] = m.message.split(' ');
    if (tag === 'PM1' && payload) out.push({ id: m.id, time: m.time, sender, payload });
    else if (tag === 'PM1A' && m.attachment?.url) out.push({ id: m.id, time: m.time, sender, url: m.attachment.url, expires: Number(m.attachment.expires) || 0 });
  }
  return out;
}
export const ntfy = { post: (...a) => ntfyPost(...a), pull: (...a) => ntfyPull(...a), attachment: (...a) => ntfyAttachment(...a), topic };
async function ntfyAttachment(url) {
  // '' = no existe o ha caducado (definitivo). Si falla la conexión o el servidor, da error: se reintentará.
  if (!/^https:\/\/ntfy\.sh\/file\/[A-Za-z0-9._-]+$/.test(url)) return '';
  const r = await fetch(url);
  if (r.ok) return r.text();
  if (r.status === 404 || r.status === 410) return '';
  throw ntfyErr(r);
}

export function deviceId() {
  if (!store.meta.deviceId) { store.meta.deviceId = 'd' + toB64(crypto.getRandomValues(new Uint8Array(9))).replace(/[^A-Za-z0-9]/g, ''); store.saveMeta(); }
  return store.meta.deviceId;
}
// Clave propia de la tablet (ECDH P-256, nunca sale de ella salvo la parte pública). Sirve para pasar un código
// nuevo del vínculo solo a las tablets que se quedan: la que se quita lo recibe, pero no puede abrirlo.
let myKeys = null;
const EC = { name: 'ECDH', namedCurve: 'P-256' };
export async function deviceKeys() {
  if (myKeys && store.meta.deviceKey) return myKeys;   // tras restablecer la app se crea una clave nueva
  let k = store.meta.deviceKey;
  if (!k?.priv?.d || !k?.pub?.x) {
    const pair = await crypto.subtle.generateKey(EC, true, ['deriveKey']);
    k = { priv: await crypto.subtle.exportKey('jwk', pair.privateKey), pub: await crypto.subtle.exportKey('jwk', pair.publicKey) };
    store.meta.deviceKey = k; await store.saveMeta();
  }
  const { d, x, y } = k.priv;
  myKeys = { pub: { x: k.pub.x, y: k.pub.y }, priv: await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d, x, y }, EC, false, ['deriveKey']) };
  return myKeys;
}
export const okPub = j => !!j && typeof j.x === 'string' && typeof j.y === 'string' && /^[A-Za-z0-9_-]{40,50}$/.test(j.x) && /^[A-Za-z0-9_-]{40,50}$/.test(j.y);
async function pairKey(pub) {
  const { priv } = await deviceKeys();
  const other = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: pub.x, y: pub.y }, EC, false, []);
  return crypto.subtle.deriveKey({ name: 'ECDH', public: other }, priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const today = () => { const t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
const READONLY_OK = ['hello', 'read'];

// Nombre con el que firma esta tablet. Cada espacio (familia, profesorado) tiene el suyo, por si se comparte la tablet.
export const deviceName = () => String(store.meta?.sync?.names?.[spaceOf()] || store.meta?.sync?.name || '').slice(0, 40);

// Envía un evento del perfil (si está vinculado). Si no hay conexión, queda en la cola y se reintenta.
export async function emit(profileId, type, data, quiet = false) {
  const pd = await store.loadProfileData(profileId);
  if (!pd.link?.code || pd.link.revoked || legacyStopped(pd)) return false;
  if (pd.link.me?.ro && !READONLY_OK.includes(type)) return false;   // tablet de «solo ver»: no envía
  const ev = { id: crypto.randomUUID?.() || String(Date.now()) + Math.random(), type, at: new Date().toISOString(), from: deviceName(), role: data?.role, data };
  const size = JSON.stringify(ev).length, max = server().kind === 'ntfy' ? NTFY_MAX : MAX_PAYLOAD;
  if (size > max) throw new Error('Demasiado grande para enviarlo (máx. ' + (max / 1e6).toLocaleString('es') + ' MB). Quita fotos o vídeos.');
  await store.updateProfileData(profileId, d => {
    if (/-del$/.test(type)) markRemoved(d, data?.id);
    d.link.outbox.push(ev); if (d.link.outbox.length > 200) d.link.outbox.splice(0, d.link.outbox.length - 200); });
  if (!quiet) flushSoon();
  return ev;
}

// Aplica un evento recibido a los datos del perfil. Devuelve un texto para avisar o ''.
export function applyEvent(d, ev) {
  const x = ev.data || {};
  const sender = d.link.members.find(m => m.device === ev.device);
  if (sender?.ro && !READONLY_OK.includes(ev.type)) return '';   // lo que mande una tablet de «solo ver» no se aplica
  switch (ev.type) {
    case 'rekey': {   // el vínculo cambia de código (se ha quitado una tablet o ha caducado un acceso)
      const out = Array.isArray(x.out) ? x.out.map(String) : [], names = Array.isArray(x.outNames) ? x.outNames.map(n => String(n).slice(0, 40)) : [];
      if (ev._code) {
        d.link.code = ev._code; d.link.rekeyed = true;
        d.link.members = d.link.members.filter(m => !out.includes(m.device));
        return '🔐 El vínculo tiene un código nuevo' + (names.length ? ': ya no está ' + names.join(', ') : '') + '. Esta tablet sigue unida.';
      }
      d.link.revoked = out.includes(ev.me) ? 'out' : 'qr';
      return d.link.revoked === 'out' ? '🔒 Esta tablet ya no está en el vínculo.' : '🔐 El vínculo ha cambiado de código: hay que escanear el QR nuevo.';
    }
    case 'hello': {
      const i = d.link.members.findIndex(m => m.device === ev.device);
      const m = { device: ev.device, name: String(x.name || 'Tablet').slice(0, 40), role: String(x.role || '').slice(0, 20), at: ev.at,
        pub: okPub(x.pub) ? { x: x.pub.x, y: x.pub.y } : (i >= 0 ? d.link.members[i].pub || null : null), ro: !!x.ro, until: /^\d{4}-\d{2}-\d{2}$/.test(x.until) ? x.until : '', by: String(x.by || '').slice(0, 40),
        since: (i >= 0 && (d.link.members[i].since || d.link.members[i].at)) || ev.at };   // desde cuándo está: no se le reenvían mensajes anteriores
      if (i >= 0) d.link.members[i] = m; else d.link.members.push(m);
      return i >= 0 ? '' : '🔗 Se ha unido ' + m.name;
    }
    case 'diary':
      if (!diaryPut(d, x.date, x.field, x.text, x.by, ev.at)) return '';
      return x.field === 'note' ? '📒 Nota del cole en el cuaderno' : '🏡 Mensaje de casa en el cuaderno';
    case 'state': {   // estado reciente de otra tablet: recupera lo que se hubiera perdido (ntfy solo guarda 12 h)
      let n = 0;
      for (const [date, e] of Object.entries(x.diary && typeof x.diary === 'object' ? x.diary : {}).slice(0, 60)) {
        if (!e || typeof e !== 'object') continue;
        for (const f of ['note', 'home']) if (e[f + 'At'] && diaryPut(d, date, f, e[f], e.by, String(e[f + 'At']))) n++;
      }
      n += applyRemoved(d, x.removed);   // lo que las demás borraron mientras esta tablet no estaba
      for (const it of Array.isArray(x.agenda) ? x.agenda.slice(0, 150) : []) {
        if (!it || typeof it !== 'object' || (d.link.removed || []).includes(it.id)) continue;
        const item = normAgendaItem(it), i = d.agenda.findIndex(a => a.id === item.id);
        if (i < 0) { if (d.agenda.length < 150) { d.agenda.push(item); n++; } }
        else if (item.updatedAt > (d.agenda[i].updatedAt || '')) { d.agenda[i] = keepPhoto(item, d.agenda[i]); n++; }   // gana el cambio más reciente
      }
      n += applyWorkState(d, x.work, ev.at);
      return n ? '🔄 Recuperadas ' + n + ' novedades' : '';
    }
    case 'agenda': {
      if (!x.item || typeof x.item !== 'object') return '';
      if ((d.link.removed || []).includes(x.item.id)) return '';   // ya se quitó: no vuelve
      const item = normAgendaItem(x.item), i = d.agenda.findIndex(a => a.id === item.id);
      if (!item.updatedAt && !Number.isNaN(Date.parse(ev.at))) item.updatedAt = new Date(ev.at).toISOString();   // enviada por una versión anterior
      if (i >= 0) {
        if (item.updatedAt && item.updatedAt <= (d.agenda[i].updatedAt || '')) return '';   // aquí hay un cambio igual o más reciente
        d.agenda[i] = keepPhoto(item, d.agenda[i]);
      } else if (d.agenda.length < 150) d.agenda.push(item);
      return '📅 Agenda actualizada: ' + String(x.item.title || '').slice(0, 40);
    }
    case 'agenda-del': {
      const n = d.agenda.length; d.agenda = d.agenda.filter(a => a.id !== x.id);
      markRemoved(d, x.id);
      return d.agenda.length < n ? '📅 Actividad quitada de la agenda' : '';
    }
    case 'msg': {
      if (d.link.msgs.some(m => m.id === ev.id)) return '';
      d.link.msgs.push({ id: ev.id, at: ev.at, from: String(ev.from || 'Tablet').slice(0, 40), role: String(x.role || '').slice(0, 20), text: String(x.text || '').slice(0, 1000), mine: false });
      if (d.link.msgs.length > 300) d.link.msgs.splice(0, d.link.msgs.length - 300);
      d.link.unread = (d.link.unread || 0) + 1;
      return '💬 ' + (ev.from || 'Mensaje') + ': ' + String(x.text || '').slice(0, 60);
    }
    case 'msgs': {   // mensajes que otra tablet repite por si no llegaron (ntfy los borra a las 12 h)
      const from = Date.now() - (MSGS_DAYS + 1) * 864e5; let n = 0;
      for (const m of Array.isArray(x.msgs) ? x.msgs.slice(0, MSGS_MAX) : []) {
        if (!m || typeof m.id !== 'string' || !m.id || typeof m.text !== 'string' || !m.text || !(Date.parse(m.at) > from) || d.link.msgs.some(o => o.id === m.id)) continue;
        d.link.msgs.push({ id: m.id.slice(0, 60), at: new Date(m.at).toISOString(), from: String(m.from || 'Tablet').slice(0, 40), role: String(m.role || '').slice(0, 20), text: m.text.slice(0, 1000), mine: false }); n++;
      }
      if (!n) return '';
      d.link.msgs.sort((a, b) => a.at.localeCompare(b.at));
      if (d.link.msgs.length > 300) d.link.msgs.splice(0, d.link.msgs.length - 300);
      d.link.unread = (d.link.unread || 0) + n;
      return n === 1 ? '💬 Ha llegado un mensaje que faltaba' : '💬 Han llegado ' + n + ' mensajes que faltaban';
    }
    case 'materials': {
      if (d.link.pending.length >= 20) return '';
      d.link.pending.push({ id: ev.id, at: ev.at, from: ev.from, materials: x.materials });
      return '📦 Materiales recibidos de ' + (ev.from || 'otra tablet');
    }
    default: { const t = mergeWork(d, ev); return t ?? ''; }
  }
}

// Las fotos propias no viajan con la agenda: si llega sin imagen, se conserva la que ya tenía la actividad en esta tablet.
const keepPhoto = (item, cur) => item.img || !cur.img ? item : { ...item, img: cur.img };
function applyRemoved(d, ids) {
  let n = 0;
  for (const id of Array.isArray(ids) ? ids.slice(0, 300) : []) {
    if (typeof id !== 'string' || !id || (d.link.removed || []).includes(id)) continue;
    markRemoved(d, id);
    for (const k of ['agenda', 'goals', 'tasks', 'photos', 'observations']) if (Array.isArray(d[k])) { const len = d[k].length; d[k] = d[k].filter(o => o.id !== id); n += len - d[k].length; }
  }
  return n;
}

// Cuaderno: gana la versión más reciente de cada campo. Devuelve true si cambia algo.
function diaryPut(d, date, field, text, by, at) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !['note', 'home'].includes(field) || typeof at !== 'string') return false;
  const cur = d.diary[date] || { note: '', home: '', by: '', at: '' };
  const stamp = cur[field + 'At'] || (field === 'note' ? cur.at : '') || '';
  if (stamp && stamp >= at) return false;   // ya está esta versión o una más nueva
  cur[field] = String(text || '').slice(0, 1000); cur[field + 'At'] = at;
  if (field === 'note') { cur.by = String(by || '').slice(0, 20); cur.at = at; }
  d.diary[date] = cur;
  return true;
}

// Estado reciente para reenviar: cuaderno de las 3 últimas semanas y actividades de la agenda (sin fotos propias).
export function stateOf(d, now = Date.now()) {
  const from = new Date(now - 21 * 864e5).toISOString().slice(0, 10), diary = {};
  for (const [k, e] of Object.entries(d.diary || {})) if (k >= from && e && (e.noteAt || e.homeAt)) diary[k] = { note: e.note || '', noteAt: e.noteAt || '', home: e.home || '', homeAt: e.homeAt || '', by: e.by || '' };
  return { diary, work: workStateOf(d, now), removed: (d.link?.removed || []).slice(-300), agenda: (d.agenda || []).map(a => ({ ...a, img: String(a.img || '').startsWith('arasaac:') ? a.img : '' })) };
}

let busy = false, timer = null, notifyAt = 0, notifyCode = '';
// Avisos con la app cerrada: se le pasa a Android lo ya visto y los vínculos actuales (como mucho cada 5 minutos o si cambian).
function notifyRefresh() {
  if (!store.meta?.linkNotify?.on) return;
  const codes = store.data?.link?.code || '';
  if (Date.now() - notifyAt < 300000 && codes === notifyCode) return;
  notifyAt = Date.now(); notifyCode = codes;
  import('./linknotify.js').then(m => m.configure()).catch(() => {});
}
const listeners = new Set();
export const onSync = fn => { listeners.add(fn); return () => listeners.delete(fn); };
function flushSoon() { clearTimeout(timer); timer = setTimeout(() => syncAll().catch(() => {}), 400); }

// Mensajes que conviene repetir. Sin «since»: los propios de las 2 últimas semanas que alguna tablet no ha visto. Con
// «since» (una tablet vuelve tras un tiempo sin conexión): todos los recientes desde que esa tablet está en el vínculo.
export function msgsToRepeat(link, { since = null, now = Date.now() } = {}) {
  const from = new Date(now - MSGS_DAYS * 864e5).toISOString();
  const pend = m => link.members.some(t => m.at >= (t.since || t.at || '') && !((link.reads || {})[t.device] >= m.at));
  return link.msgs.filter(m => m.at >= from && (since !== null ? m.at >= since : m.mine && pend(m))).slice(-MSGS_MAX).map(({ id, at, from, role, text }) => ({ id, at, from, role, text }));
}
// Se mandan en trozos que caben en un mensaje normal de ntfy (12 h) y no como adjunto (3 h).
export function packMsgs(list, max = 2300) {
  const out = []; let cur = [], size = 0;
  for (const m of list) {
    const n = enc.encode(JSON.stringify(m)).length + 1;
    if (cur.length && size + n > max) { out.push(cur); cur = []; size = 0; }
    cur.push(m); size += n;
  }
  if (cur.length) out.push(cur);
  return out.slice(-12);   // como mucho 12 envíos por vez (los más recientes)
}
async function repeatMsgs(profileId, opts = {}) {
  const { link } = await store.loadProfileData(profileId), list = msgsToRepeat(link, opts), now = Date.now();
  if (!list.length) return;
  if (opts.since == null && now - Math.max(Date.parse(link.msgsAt || 0), Date.parse(list[0].at)) < MSGS_EVERY) return;
  await store.updateProfileData(profileId, d => { d.link.msgsAt = new Date(now).toISOString(); });
  for (const msgs of packMsgs(list)) await emit(profileId, 'msgs', { msgs }, true);
}

// Envía lo pendiente y recibe lo nuevo de todos los perfiles vinculados de esta tablet.
export async function syncAll() {
  const srv = server();
  if (busy || navigator.onLine === false) return { ok: false, reason: busy ? 'busy' : 'offline' };
  busy = true;
  const notes = [];
  let errors = 0;
  try {
    const me = deviceId();
    for (const p of store.meta.profiles) {
      const pd = await store.loadProfileData(p.id);
      if (!pd.link?.code || pd.link.revoked || legacyStopped(pd)) continue;
      if (pd.link.me?.until && pd.link.me.until < today()) { await store.updateProfileData(p.id, d => { d.link.revoked = 'expired'; }); notes.push({ profile: p.name, text: '⏳ Ha terminado el acceso temporal de esta tablet al vínculo.' }); continue; }
      if (!pd.link.me?.pubSent) await sayHello(p.id).catch(() => {});   // vínculos de versiones anteriores: presentar la clave de esta tablet
      try {
        const { channel, key } = await deriveLink(pd.link.code);
        const ntfy = srv.kind === 'ntfy';
        // 0) con ntfy (guarda solo 12 h), reenviar de vez en cuando el estado reciente para quien estuvo desconectado
        if (ntfy && pd.link.members.length && Date.now() - Date.parse(pd.link.stateAt || 0) > STATE_EVERY) await sendState(p.id);
        if (ntfy && !pd.link.me?.ro) await repeatMsgs(p.id);
        // 1) enviar la cola
        const flush = async () => {
          for (const ev of [...(await store.loadProfileData(p.id)).link.outbox]) {
            await (ntfy ? ntfyPost : supaPost)(srv, channel, me, await seal(key, { ...ev, device: me }));
            await store.updateProfileData(p.id, d => { d.link.outbox = d.link.outbox.filter(x => x.id !== ev.id); });
          }
        };
        await flush();
        // 2) recibir
        const events = [], hellos = [], away = ntfy && pd.link.syncedAt && Date.now() - Date.parse(pd.link.syncedAt) > AWAY;
        let held = 0;   // adjuntos que no se han podido descargar todavía
        let after = pd.link.last || 0, seen = new Set(pd.link.seen || []), rows;
        const take = async (r, payload) => { if (r.sender === me || !payload) return; try {
          const ev = await open(key, payload);
          if (ev.type === 'rekey') { ev.me = me; ev._code = await openRekey(pd.link, ev, me).catch(() => ''); }
          else delete ev._code;
          events.push(ev); if (ev.type === 'hello') hellos.push(ev);
        } catch { /* no se puede descifrar: se ignora */ } };
        if (ntfy) {
          rows = await ntfyPull(srv, channel, after);
          let hold = Infinity;
          for (const r of rows) {
            const time = Number(r.time) || 0; after = Math.max(after, time);
            if (seen.has(r.id)) continue;
            let payload = r.payload ?? '';
            if (r.url && r.sender !== me) {
              try { payload = await ntfyAttachment(r.url); }
              catch { if (Date.now() < (r.expires ? r.expires * 1000 : time * 1000 + ATTACH_MS)) { held++; hold = Math.min(hold, time); continue; } }   // no se da por visto: se reintenta hasta que caduque
            }
            seen.add(r.id); await take(r, payload);
          }
          await apply(p, events, Math.min(after, hold), [...seen].slice(-600), notes);
        } else do {
          rows = await supaPull(srv, channel, after); events.length = 0;
          for (const r of rows) { after = Math.max(after, Number(r.id) || 0); await take(r, r.payload); }
          await apply(p, events, after, null, notes);
        } while (rows.length === 200 && (await store.loadProfileData(p.id)).link?.code === pd.link.code);
        if ((await store.loadProfileData(p.id)).link?.code !== pd.link.code) { flushSoon(); continue; }   // código nuevo: se lee el canal nuevo en la siguiente vuelta
        // 2b) accesos temporales caducados que dio esta tablet: cambiar el código sin ellos
        const gone = (await store.loadProfileData(p.id)).link.members.filter(m => m.until && m.until < today() && m.by === me);
        if (gone.length) { await rotateInner(p.id, gone.map(m => m.device)); notes.push({ profile: p.name, text: '⏳ Ha caducado el acceso de ' + gone.map(m => m.name).join(', ') + '. El vínculo tiene un código nuevo.' }); continue; }
        // 3) alguien nuevo (o que vuelve) se ha presentado: con ntfy, mandarle el estado para que se ponga al día
        if (hellos.length) {
          await sendState(p.id);
          // Las que vuelven tras muchas horas reciben también los mensajes recientes (solo desde que están en el vínculo).
          const { link } = await store.loadProfileData(p.id), back = link.members.filter(m => hellos.some(e => e.device === m.device && e.data?.back));
          if (ntfy && back.length) await repeatMsgs(p.id, { since: back.map(m => m.since || m.at).sort()[0] });
          await flush();
        }
        // 4) esta tablet ha estado muchas horas sin sincronizar: pide a las demás lo que se haya perdido
        if (away) { await sayHello(p.id, true); await flush(); }
        if (held) { await store.updateProfileData(p.id, d => { d.link.error = 'falta por descargar un envío con fotos o materiales'; }); continue; }
      } catch (e) { errors++; await store.updateProfileData(p.id, d => { d.link.error = String(e?.message || e).slice(0, 120); }); continue; }
      await store.updateProfileData(p.id, d => { d.link.error = ''; });
    }
  } finally { busy = false; notifyRefresh(); }
  for (const fn of listeners) try { fn(notes); } catch { /* aviso */ }
  return { ok: !errors, notes };
}

async function apply(p, events, after, seen, notes) {
  await store.updateProfileData(p.id, d => {
    for (const ev of events) { const t = applyEvent(d, ev); if (t) notes.push({ profile: p.name, text: t }); }
    if (d.link.rekeyed) { delete d.link.rekeyed; d.link.last = 0; d.link.seen = []; }
    else if (!d.link.revoked) { d.link.last = after; if (seen) d.link.seen = seen; }
    d.link.syncedAt = new Date().toISOString();
  });
}
// Muchos cambios de golpe en la agenda (importar un calendario): van juntos en un solo envío.
export async function shareAgenda(profileId) {
  const { link } = await store.loadProfileData(profileId); if (!link?.code || link.revoked || link.me?.ro) return;
  await sendState(profileId); await syncAll();
}
async function sendState(profileId) {
  const d = await store.loadProfileData(profileId);
  const st = stateOf(d);
  if (!Object.keys(st.diary).length && !st.agenda.length && !st.removed.length && !Object.values(st.work).some(v => v.length)) return;
  await store.updateProfileData(profileId, x => { x.link.stateAt = new Date().toISOString(); });
  await emit(profileId, 'state', st, true).catch(() => {});
}

export async function setDeviceName(name) {
  const n = String(name || '').slice(0, 40), cur = store.meta.sync || {};
  store.meta.sync = { ...cur, name: cur.name || n, names: { ...(cur.names || {}), [spaceOf()]: n } }; await store.saveMeta();
}

// Crea o se une a un vínculo para el perfil y se presenta a las demás tablets.
// limits: { ro: solo ver, until: 'AAAA-MM-DD' (acceso temporal), by: tablet que dio el acceso }.
export async function joinLink(profileId, code, { name, role, limits = {} }) {
  const c = normCode(code);
  if (!c) throw new Error('El código no es válido. Debe tener la forma PM-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX.');
  const until = /^\d{4}-\d{2}-\d{2}$/.test(limits.until) ? limits.until : '';
  if (until && until < today()) throw new Error('Este acceso temporal ya ha caducado. Pide un QR nuevo.');
  const me = { role: String(role || '').slice(0, 20), ro: !!limits.ro, until, by: String(limits.by || '').slice(0, 40), pubSent: false };
  await store.updateProfileData(profileId, d => {
    // Volver a escanear el QR del mismo vínculo (por ejemplo, al cambiar de servidor) no borra mensajes ni lo pendiente.
    if (d.link?.code === c && !d.link.revoked) { Object.assign(d.link, { me, last: 0, seen: [], stateAt: '', error: '' }); return; }
    d.link = { code: c, joinedAt: new Date().toISOString(), last: 0, seen: [], removed: [], stateAt: '', members: [], msgs: [], outbox: [], pending: [], unread: 0, syncedAt: '', error: '', me, revoked: '' };
  });
  await setDeviceName(name);
  await sayHello(profileId);
  return c;
}
// Se presenta a las demás tablets: nombre, espacio, clave pública y, si los tiene, sus límites.
// back: vuelve tras muchas horas sin conexión y pide los mensajes recientes.
async function sayHello(profileId, back = false) {
  const pd = await store.loadProfileData(profileId), me = pd.link?.me || {};
  const { pub } = await deviceKeys();
  const ev = await emit(profileId, 'hello', { name: deviceName() || 'Tablet', role: me.role || '', pub, ro: !!me.ro, until: me.until || '', by: me.by || '', ...(back ? { back: true } : {}) }, true);
  if (ev) await store.updateProfileData(profileId, d => { d.link.me = { ...(d.link.me || {}), pubSent: true }; });
  flushSoon();
}
// Abre la parte del «rekey» que va cifrada para esta tablet. Devuelve el código nuevo o ''.
async function openRekey(link, ev, me) {
  const x = ev.data || {}, box = x.boxes?.[me];
  const known = link.members.find(m => m.device === ev.device);
  if (!box || !okPub(x.pub) || known?.ro || (known?.pub && known.pub.x !== x.pub.x)) return '';
  return normCode((await open(await pairKey(x.pub), box))?.code);
}

// Cambia el código del vínculo y se lo pasa, cifrado con la clave de cada una, a las tablets que se quedan.
// out: tablets que salen. Las que no tienen clave (versiones anteriores a la 1.32) tendrán que escanear el QR nuevo.
export async function rotateLink(profileId, out = []) {
  while (busy) await new Promise(r => setTimeout(r, 150));
  busy = true;
  try { return await rotateInner(profileId, out); } finally { busy = false; }
}
async function rotateInner(profileId, out) {
  const srv = server(), pd = await store.loadProfileData(profileId), link = pd.link;
  if (legacyStopped(pd)) throw new Error('Esta ficha ya no usa el vínculo antiguo.');
  if (!link?.code || link.revoked || link.me?.ro || link.me?.until) throw new Error('Esta tablet no puede cambiar el código del vínculo.');
  if (navigator.onLine === false) throw new Error('Hace falta internet para avisar a las demás tablets.');
  const code = newCode(), me = deviceId(), { pub } = await deviceKeys();
  const keep = link.members.filter(m => !out.includes(m.device)), boxes = {}, noKey = [];
  for (const m of keep) { if (okPub(m.pub)) boxes[m.device] = await seal(await pairKey(m.pub), { code }); else noKey.push(m.name); }
  const ev = { id: crypto.randomUUID?.() || String(Date.now()) + Math.random(), type: 'rekey', at: new Date().toISOString(), from: deviceName(), device: me,
    data: { pub, boxes, out, outNames: link.members.filter(m => out.includes(m.device)).map(m => m.name) } };
  const { channel, key } = await deriveLink(link.code);
  await (srv.kind === 'ntfy' ? ntfyPost : supaPost)(srv, channel, me, await seal(key, ev));   // por el canal viejo, para que lo reciban todas
  await store.updateProfileData(profileId, d => { d.link.code = code; d.link.last = 0; d.link.seen = []; d.link.members = keep; d.link.error = ''; });
  await sayHello(profileId);
  return { moved: Object.keys(boxes).length, noKey };
}
export async function leaveLink(profileId) { await store.updateProfileData(profileId, d => { d.link = null; }); }

// Sincronización periódica: al abrir, cada 60 s con la app visible y al volver a primer plano.
export function startSync() {
  const tick = () => { if (document.visibilityState === 'visible') syncAll().catch(() => {}); };
  setTimeout(tick, 3000); setInterval(tick, 60000);
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('online', tick);
}
