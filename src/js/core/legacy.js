// Migración de los datos de la versión anterior (páginas sueltas con localStorage).
// Es de solo lectura: no borra las claves antiguas, para poder volver atrás si fuera necesario.
import { normProfileData, normProfileMeta, isImageDataURL, isAudioDataURL } from './validate.js';
import { defaultBoard } from '../data/defaults.js';

const P = 'pictomaru-';
const parse = (v, def) => { try { const x = JSON.parse(v); return x ?? def; } catch { return def; } };

function buildProfile(get, name, id) {
  const media = {};
  let n = 0;
  const addMedia = (dataURL, kind) => {
    if (kind === 'img' ? !isImageDataURL(dataURL) : !isAudioDataURL(dataURL)) return '';
    const ref = kind + ':legacy' + id + '.' + (n++); media[ref] = dataURL; return ref;
  };
  const board = defaultBoard();
  const settings = { ...parse(get(P + 'settings-v1'), {}) };
  const acc = parse(get(P + 'accessibility-v1'), {});
  const data = { settings: { columns: settings.columns, rate: settings.rate, textScale: acc.size === 'large' ? 1.25 : 1, contrast: acc.contrast === true,
    reduceMotion: acc.calm === true, holdMs: acc.holdMs, scan: acc.scan === true }, board };
  let found = false;
  const custom = parse(get(P + 'custom-phrases-v1'), []);
  if (Array.isArray(custom) && custom.length) { found = true;
    board.push({ id: 'mis-mensajes', name: 'Mis mensajes', emoji: '⭐', items: custom.map(c => ({ label: c?.label, text: c?.phrase, emoji: c?.symbol })) }); }
  const world = parse(get(P + 'world-v1'), []);
  if (Array.isArray(world) && world.length) { found = true;
    board.push({ id: 'mi-mundo', name: 'Mi mundo', emoji: '🌍', items: world.map(w => ({ label: w?.name, text: w?.phrase, emoji: '📷', img: addMedia(w?.photo, 'img') })) }); }
  const ara = parse(get(P + 'arasaac-favorites-v1'), []);
  if (Array.isArray(ara) && ara.length) { found = true;
    board.push({ id: 'arasaac-guardados', name: 'Guardados', emoji: '🧩', items: ara.map(a => ({ label: a?.label, emoji: '🧩', img: addMedia(a?.image, 'img') })) }); }
  const fav = parse(get(P + 'favorites-v1'), []);
  if (Array.isArray(fav) && fav.length) { found = true; data.favorites = fav.map(text => ({ text })); }
  const usage = parse(get(P + 'usage-v1'), null); if (usage) { found = true; data.usage = usage; }
  const agenda = parse(get(P + 'agenda-v1'), null);
  if (Array.isArray(agenda) && agenda.length) { found = true; data.agenda = agenda.map(t => ({ title: t?.name, emoji: t?.symbol, time: t?.time, days: [0, 1, 2, 3, 4, 5, 6] })); }
  const routines = [];
  const r = parse(get(P + 'routines-v1'), []);
  if (Array.isArray(r)) for (const x of r) routines.push({ name: x?.name, steps: (x?.steps || []).map(s => ({ text: s, seconds: 0 })) });
  const acts = parse(get(P + 'activities-v1'), []);
  if (Array.isArray(acts)) for (const x of acts) routines.push({ name: x?.name, steps: (x?.steps || []).map(s => ({ text: s })) });
  if (routines.length) { found = true; data.routines = routines; }
  const mood = parse(get(P + 'mood-v1'), null);
  if (mood && typeof mood === 'object' && !Array.isArray(mood)) { found = true;
    data.moods = Object.entries(mood).map(([d, v]) => ({ at: d + 'T12:00:00', emotion: String(typeof v === 'string' ? v : v?.mood || '').toLowerCase(), level: 3, note: 'Importado de la versión anterior' })); }
  const stories = parse(get(P + 'stories-custom-v1'), []);
  if (Array.isArray(stories) && stories.length) { found = true;
    data.stories = stories.map(s => { const img = addMedia(s?.photo, 'img'); return { title: s?.title, steps: (s?.steps || []).map((t, i) => ({ text: t, img: i === 0 ? img : '' })) }; }); }
  const ach = parse(get(P + 'achievements-v1'), null); if (ach?.stars) { found = true; data.games = { stars: ach.stars }; }
  const goals = parse(get(P + 'goals-v1'), []);
  const map = { 'Conseguido': 'conseguido', 'Con apoyo': 'con-apoyo', 'En proceso': 'en-proceso' };
  if (Array.isArray(goals) && goals.length) { found = true;
    data.goals = goals.map(g => ({ title: g?.title, notes: g?.notes, logs: (g?.logs || []).map(l => ({ at: l?.at, result: map[l?.result] || 'en-proceso' })) })); }
  if (!found && !get(P + 'settings-v1') && !get(P + 'accessibility-v1')) return null;
  return { meta: normProfileMeta({ id: 'legacy' + id, name, avatar: '🙂', ageGroup: 'adulto' }), data: normProfileData(data), media };
}

export function migrateLegacy() {
  const out = [];
  try {
    const ls = window.localStorage; if (!ls) return out;
    const keys = Object.keys(ls).filter(k => k.startsWith(P));
    if (!keys.length) return out;
    const def = buildProfile(k => ls.getItem(k), 'Principal', 'default');
    // Mensajes de voz grabados (eran globales): pasan al perfil principal.
    const voice = parse(ls.getItem(P + 'voice-v1'), []);
    const target = def || { meta: normProfileMeta({ id: 'legacydefault', name: 'Principal' }), data: normProfileData({}), media: {} };
    if (Array.isArray(voice) && voice.length) {
      const items = [];
      voice.forEach((v, i) => { if (isAudioDataURL(v?.audio)) { const ref = 'aud:legacydefault.v' + i; target.media[ref] = v.audio; items.push({ label: v.name, emoji: '🎙️', audio: ref }); } });
      if (items.length) target.data.board.push(...normProfileData({ board: [{ id: 'grabados', name: 'Grabados', emoji: '🎙️', items }] }).board);
    }
    if (def || voice.length) out.push(target);
    const index = parse(ls.getItem(P + 'profile-index-v1'), []);
    if (Array.isArray(index)) for (const p of index.slice(0, 12)) {
      if (!p || typeof p.id !== 'string') continue;
      const prefix = P + 'profile-data:' + encodeURIComponent(p.id) + ':';
      const get = k => k === P + 'settings-v1' ? (ls.getItem(P + 'settings-profile-' + p.id) ?? ls.getItem(prefix + k)) : ls.getItem(prefix + k);
      const prof = buildProfile(get, String(p.name || 'Perfil'), p.id.replace(/[^A-Za-z0-9-]/g, '').slice(0, 40));
      if (prof) out.push(prof);
    }
  } catch (e) { console.warn('Migración de datos anteriores omitida', e); }
  return out;
}

// Copias antiguas (v1/v2): {entries:{clave: valor}} con claves de localStorage.
export function legacyBackupToProfiles(obj) {
  const entries = obj?.entries && typeof obj.entries === 'object' ? obj.entries : {};
  const keys = Object.keys(entries).filter(k => typeof k === 'string' && k.startsWith(P) && k.length < 200).slice(0, 400);
  const get = k => (typeof entries[k] === 'string' ? entries[k] : null);
  const out = [];
  const def = buildProfile(get, 'Principal (copia antigua)', 'bk' + Date.now().toString(36));
  if (def) out.push(def);
  const index = parse(get(P + 'profile-index-v1'), []);
  if (Array.isArray(index)) for (const p of index.slice(0, 12)) {
    if (!p || typeof p.id !== 'string') continue;
    const prefix = P + 'profile-data:' + encodeURIComponent(p.id) + ':';
    const prof = buildProfile(k => get(prefix + k) ?? (k === P + 'settings-v1' ? get(P + 'settings-profile-' + p.id) : null), String(p.name || 'Perfil'), 'bk' + p.id.replace(/[^A-Za-z0-9-]/g, '').slice(0, 30));
    if (prof) out.push(prof);
  }
  void keys;
  return out;
}
