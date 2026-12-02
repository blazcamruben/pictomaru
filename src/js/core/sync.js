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

const enc = new TextEncoder(), dec = new TextDecoder();
export const TABLE = 'pictomaru_sync';
const B32 = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // sin 0/O ni 1/I para dictarlo sin errores
export const MAX_PAYLOAD = 2.5e6;
export const NTFY_URL = 'https://ntfy.sh';
export const NTFY_MAX = 1.4e6;           // cifrado y en base64 queda por debajo de ~2 MB por adjunto
const NTFY_INLINE = 3900;
const NTFY_OVERLAP = 120;                 // segundos                // los mensajes de ntfy admiten 4096 bytes; lo que pase va como adjunto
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
const headers = (srv, channel) => ({ apikey: srv.key, Authorization: 'Bearer ' + srv.key, 'Content-Type': 'application/json', 'x-pictomaru-channel': channel });
const topic = channel => 'pm_' + channel.slice(0, 48);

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
const ntfyErr = r => new Error(r.status === 429 ? 'ntfy.sh: demasiados envíos hoy desde esta red; se reintentará más tarde' : r.status === 413 ? 'ntfy.sh: el envío es demasiado grande' : 'ntfy.sh: ' + r.status);
async function ntfyPost(srv, channel, sender, payload) {
  const base = srv.url + '/' + topic(channel) + '?firebase=no';
  const line = 'PM1 ' + sender + ' ' + payload;
  const r = line.length <= NTFY_INLINE
    ? await fetch(base, { method: 'POST', body: line })
    : await fetch(base + '&filename=pm.txt&message=' + encodeURIComponent('PM1A ' + sender), { method: 'PUT', body: payload });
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
    else if (tag === 'PM1A' && m.attachment?.url) out.push({ id: m.id, time: m.time, sender, url: m.attachment.url });
  }
  return out;
}
export const ntfy = { post: (...a) => ntfyPost(...a), pull: (...a) => ntfyPull(...a), attachment: (...a) => ntfyAttachment(...a), topic };
async function ntfyAttachment(url) {
  if (!/^https:\/\/ntfy\.sh\/file\/[A-Za-z0-9._-]+$/.test(url)) return '';
  const r = await fetch(url); return r.ok ? r.text() : '';
}

export function deviceId() {
  if (!store.meta.deviceId) { store.meta.deviceId = 'd' + toB64(crypto.getRandomValues(new Uint8Array(9))).replace(/[^A-Za-z0-9]/g, ''); store.saveMeta(); }
  return store.meta.deviceId;
}
// Nombre con el que firma esta tablet. Cada espacio (familia, profesorado) tiene el suyo, por si se comparte la tablet.
export const deviceName = () => String(store.meta?.sync?.names?.[spaceOf()] || store.meta?.sync?.name || '').slice(0, 40);

// Envía un evento del perfil (si está vinculado). Si no hay conexión, queda en la cola y se reintenta.
export async function emit(profileId, type, data, quiet = false) {
  const pd = await store.loadProfileData(profileId);
  if (!pd.link?.code) return false;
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
  switch (ev.type) {
    case 'hello': {
      const i = d.link.members.findIndex(m => m.device === ev.device);
      const m = { device: ev.device, name: String(x.name || 'Tablet').slice(0, 40), role: String(x.role || '').slice(0, 20), at: ev.at };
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
      for (const it of Array.isArray(x.agenda) ? x.agenda.slice(0, 150) : []) {
        if (!it || typeof it !== 'object' || d.agenda.some(a => a.id === it.id) || (d.link.removed || []).includes(it.id) || d.agenda.length >= 150) continue;
        d.agenda.push(normAgendaItem(it)); n++;
      }
      n += applyWorkState(d, x.work, ev.at);
      return n ? '🔄 Recuperadas ' + n + ' novedades' : '';
    }
    case 'agenda': {
      if (!x.item || typeof x.item !== 'object') return '';
      const item = normAgendaItem(x.item), i = d.agenda.findIndex(a => a.id === item.id);
      if (i >= 0) d.agenda[i] = item; else if (d.agenda.length < 150) d.agenda.push(item);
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
    case 'materials': {
      if (d.link.pending.length >= 20) return '';
      d.link.pending.push({ id: ev.id, at: ev.at, from: ev.from, materials: x.materials });
      return '📦 Materiales recibidos de ' + (ev.from || 'otra tablet');
    }
    default: { const t = mergeWork(d, ev); return t ?? ''; }
  }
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
  return { diary, work: workStateOf(d, now), agenda: (d.agenda || []).map(a => ({ ...a, img: String(a.img || '').startsWith('arasaac:') ? a.img : '' })) };
}

let busy = false, timer = null;
const listeners = new Set();
export const onSync = fn => { listeners.add(fn); return () => listeners.delete(fn); };
function flushSoon() { clearTimeout(timer); timer = setTimeout(() => syncAll().catch(() => {}), 400); }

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
      if (!pd.link?.code) continue;
      try {
        const { channel, key } = await deriveLink(pd.link.code);
        const ntfy = srv.kind === 'ntfy';
        // 0) con ntfy (guarda solo 12 h), reenviar de vez en cuando el estado reciente para quien estuvo desconectado
        if (ntfy && pd.link.members.length && Date.now() - Date.parse(pd.link.stateAt || 0) > STATE_EVERY) await sendState(p.id);
        // 1) enviar la cola
        const flush = async () => {
          for (const ev of [...(await store.loadProfileData(p.id)).link.outbox]) {
            await (ntfy ? ntfyPost : supaPost)(srv, channel, me, await seal(key, { ...ev, device: me }));
            await store.updateProfileData(p.id, d => { d.link.outbox = d.link.outbox.filter(x => x.id !== ev.id); });
          }
        };
        await flush();
        // 2) recibir
        const events = [], hellos = [];
        let after = pd.link.last || 0, seen = new Set(pd.link.seen || []), rows;
        const take = async (r, payload) => { if (r.sender === me || !payload) return; try { const ev = await open(key, payload); events.push(ev); if (ev.type === 'hello') hellos.push(ev); } catch { /* no se puede descifrar: se ignora */ } };
        if (ntfy) {
          rows = await ntfyPull(srv, channel, after);
          for (const r of rows) { after = Math.max(after, Number(r.time) || 0); if (seen.has(r.id)) continue; seen.add(r.id); await take(r, r.payload ?? (r.sender !== me ? await ntfyAttachment(r.url).catch(() => '') : '')); }
          await apply(p, events, after, [...seen].slice(-300), notes);
        } else do {
          rows = await supaPull(srv, channel, after); events.length = 0;
          for (const r of rows) { after = Math.max(after, Number(r.id) || 0); await take(r, r.payload); }
          await apply(p, events, after, null, notes);
        } while (rows.length === 200);
        // 3) alguien nuevo (o que vuelve) se ha presentado: con ntfy, mandarle el estado para que se ponga al día
        if (hellos.length) { await sendState(p.id); await flush(); }
      } catch (e) { errors++; await store.updateProfileData(p.id, d => { d.link.error = String(e?.message || e).slice(0, 120); }); continue; }
      await store.updateProfileData(p.id, d => { d.link.error = ''; });
    }
  } finally { busy = false; }
  for (const fn of listeners) try { fn(notes); } catch { /* aviso */ }
  return { ok: !errors, notes };
}

async function apply(p, events, after, seen, notes) {
  await store.updateProfileData(p.id, d => {
    for (const ev of events) { const t = applyEvent(d, ev); if (t) notes.push({ profile: p.name, text: t }); }
    d.link.last = after; if (seen) d.link.seen = seen; d.link.syncedAt = new Date().toISOString();
  });
}
async function sendState(profileId) {
  const d = await store.loadProfileData(profileId);
  const st = stateOf(d);
  if (!Object.keys(st.diary).length && !st.agenda.length && !Object.values(st.work).some(v => v.length)) return;
  await store.updateProfileData(profileId, x => { x.link.stateAt = new Date().toISOString(); });
  await emit(profileId, 'state', st, true).catch(() => {});
}

export async function setDeviceName(name) {
  const n = String(name || '').slice(0, 40), cur = store.meta.sync || {};
  store.meta.sync = { ...cur, name: cur.name || n, names: { ...(cur.names || {}), [spaceOf()]: n } }; await store.saveMeta();
}

// Crea o se une a un vínculo para el perfil y se presenta a las demás tablets.
export async function joinLink(profileId, code, { name, role }) {
  const c = normCode(code);
  if (!c) throw new Error('El código no es válido. Debe tener la forma PM-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX.');
  await store.updateProfileData(profileId, d => { d.link = { code: c, joinedAt: new Date().toISOString(), last: 0, seen: [], removed: [], stateAt: '', members: [], msgs: [], outbox: [], pending: [], unread: 0, syncedAt: '', error: '' }; });
  await setDeviceName(name);
  await emit(profileId, 'hello', { name, role });
  return c;
}
export async function leaveLink(profileId) { await store.updateProfileData(profileId, d => { d.link = null; }); }

// Sincronización periódica: al abrir, cada 60 s con la app visible y al volver a primer plano.
export function startSync() {
  const tick = () => { if (document.visibilityState === 'visible') syncAll().catch(() => {}); };
  setTimeout(tick, 3000); setInterval(tick, 60000);
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('online', tick);
}
