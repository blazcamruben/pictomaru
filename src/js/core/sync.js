// Vínculo casa-cole: sincronización entre las tablets de un alumno (familia, profesorado) a través de un servidor
// Supabase, con cifrado de extremo a extremo. El servidor solo guarda mensajes cifrados (AES-GCM 256) en un «canal»;
// el código del vínculo (que solo conocen las tablets vinculadas) da a la vez el canal y la clave. Sin el código no se
// puede leer nada, ni siquiera desde el servidor.
import { store } from './store.js';
import { SYNC_URL, SYNC_KEY } from './sync-config.js';
import { normAgendaItem } from './validate.js';

const enc = new TextEncoder(), dec = new TextDecoder();
export const TABLE = 'pictomaru_sync';
const B32 = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // sin 0/O ni 1/I para dictarlo sin errores
export const MAX_PAYLOAD = 2.5e6;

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

// Servidor: el de la compilación (sync-config.js) o el que se configure en la tablet.
export function server() {
  const m = store.meta?.sync || {};
  const url = String(m.url || SYNC_URL || '').replace(/\/+$/, ''), key = String(m.key || SYNC_KEY || '');
  return /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) && key.length > 20 ? { url, key } : null;
}
const headers = (srv, channel) => ({ apikey: srv.key, Authorization: 'Bearer ' + srv.key, 'Content-Type': 'application/json', 'x-pictomaru-channel': channel });

async function post(srv, channel, sender, payload) {
  const r = await fetch(srv.url + '/rest/v1/' + TABLE, { method: 'POST', headers: { ...headers(srv, channel), Prefer: 'return=minimal' }, body: JSON.stringify({ channel, sender, payload }) });
  if (!r.ok) throw new Error('Servidor: ' + r.status);
}
async function pull(srv, channel, after) {
  const q = '?select=id,sender,payload,created_at&channel=eq.' + channel + '&id=gt.' + (after || 0) + '&order=id.asc&limit=200';
  const r = await fetch(srv.url + '/rest/v1/' + TABLE + q, { headers: headers(srv, channel) });
  if (!r.ok) throw new Error('Servidor: ' + r.status);
  return r.json();
}

export function deviceId() {
  if (!store.meta.deviceId) { store.meta.deviceId = 'd' + toB64(crypto.getRandomValues(new Uint8Array(9))).replace(/[^A-Za-z0-9]/g, ''); store.saveMeta(); }
  return store.meta.deviceId;
}
export const deviceName = () => String(store.meta?.sync?.name || '').slice(0, 40);

// Envía un evento del perfil (si está vinculado). Si no hay conexión, queda en la cola y se reintenta.
export async function emit(profileId, type, data) {
  const pd = await store.loadProfileData(profileId);
  if (!pd.link?.code) return false;
  const ev = { id: crypto.randomUUID?.() || String(Date.now()) + Math.random(), type, at: new Date().toISOString(), from: deviceName(), role: data?.role, data };
  const size = JSON.stringify(ev).length;
  if (size > MAX_PAYLOAD) throw new Error('Demasiado grande para enviarlo (máx. 2,5 MB). Quita fotos o vídeos.');
  await store.updateProfileData(profileId, d => { d.link.outbox.push(ev); if (d.link.outbox.length > 200) d.link.outbox.splice(0, d.link.outbox.length - 200); });
  flushSoon();
  return true;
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
    case 'diary': {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(x.date) || !['note', 'home'].includes(x.field)) return '';
      const cur = d.diary[x.date] || { note: '', home: '', by: '', at: '' };
      const stamp = cur[x.field + 'At'] || (x.field === 'note' ? cur.at : '') || '';
      if (stamp && stamp > ev.at) return '';   // ya hay una versión más nueva
      cur[x.field] = String(x.text || '').slice(0, 1000); cur[x.field + 'At'] = ev.at;
      if (x.field === 'note') { cur.by = String(x.by || '').slice(0, 20); cur.at = ev.at; }
      d.diary[x.date] = cur;
      return x.field === 'note' ? '📒 Nota del cole en el cuaderno' : '🏡 Mensaje de casa en el cuaderno';
    }
    case 'agenda': {
      if (!x.item || typeof x.item !== 'object') return '';
      const item = normAgendaItem(x.item), i = d.agenda.findIndex(a => a.id === item.id);
      if (i >= 0) d.agenda[i] = item; else if (d.agenda.length < 150) d.agenda.push(item);
      return '📅 Agenda actualizada: ' + String(x.item.title || '').slice(0, 40);
    }
    case 'agenda-del': { const n = d.agenda.length; d.agenda = d.agenda.filter(a => a.id !== x.id); return d.agenda.length < n ? '📅 Actividad quitada de la agenda' : ''; }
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
    default: return '';
  }
}

let busy = false, timer = null;
const listeners = new Set();
export const onSync = fn => { listeners.add(fn); return () => listeners.delete(fn); };
function flushSoon() { clearTimeout(timer); timer = setTimeout(() => syncAll().catch(() => {}), 400); }

// Envía lo pendiente y recibe lo nuevo de todos los perfiles vinculados de esta tablet.
export async function syncAll() {
  const srv = server();
  if (!srv || busy || navigator.onLine === false) return { ok: false, reason: srv ? 'busy' : 'noserver' };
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
        // 1) enviar la cola
        for (const ev of [...pd.link.outbox]) {
          await post(srv, channel, me, await seal(key, { ...ev, device: me }));
          await store.updateProfileData(p.id, d => { d.link.outbox = d.link.outbox.filter(x => x.id !== ev.id); });
        }
        // 2) recibir
        let after = pd.link.last || 0, rows;
        do {
          rows = await pull(srv, channel, after);
          const events = [];
          for (const r of rows) { after = Math.max(after, Number(r.id) || 0); if (r.sender === me) continue; try { events.push(await open(key, r.payload)); } catch { /* no se puede descifrar: se ignora */ } }
          await store.updateProfileData(p.id, d => { for (const ev of events) { const t = applyEvent(d, ev); if (t) notes.push({ profile: p.name, text: t }); } d.link.last = after; d.link.syncedAt = new Date().toISOString(); });
        } while (rows.length === 200);
      } catch (e) { errors++; await store.updateProfileData(p.id, d => { d.link.error = String(e?.message || e).slice(0, 120); }); continue; }
      await store.updateProfileData(p.id, d => { d.link.error = ''; });
    }
  } finally { busy = false; }
  for (const fn of listeners) try { fn(notes); } catch { /* aviso */ }
  return { ok: !errors, notes };
}

// Crea o se une a un vínculo para el perfil y se presenta a las demás tablets.
export async function joinLink(profileId, code, { name, role }) {
  const c = normCode(code);
  if (!c) throw new Error('El código no es válido. Debe tener la forma PM-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX.');
  await store.updateProfileData(profileId, d => { d.link = { code: c, joinedAt: new Date().toISOString(), last: 0, members: [], msgs: [], outbox: [], pending: [], unread: 0, syncedAt: '', error: '' }; });
  store.meta.sync = { ...(store.meta.sync || {}), name: String(name || '').slice(0, 40) }; await store.saveMeta();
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
