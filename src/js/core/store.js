// Almacén local por perfiles sobre IndexedDB.
// Cada perfil guarda sus datos bajo su propia clave ("p:<id>") y sus fotos/audios bajo "img:<id>.*" / "aud:<id>.*",
// de modo que borrar, exportar o cambiar de perfil nunca mezcla información entre personas.
import { db, vaultKey } from './db.js';
import { normProfileData, normProfileMeta, normRoutine, normStory, normTale, normAgendaItem, normBoard, validateBackup, normClasses, refOk, isImageDataURL, isAudioDataURL, mediaOk, LIMITS } from './validate.js';
import { AGE_PRESETS, AGE_CONTENT } from '../data/defaults.js';
import { migrateLegacy, legacyBackupToProfiles } from './legacy.js';
import { uid } from './ui.js';

export const APP_VERSION = '1.42.0';
const META = 'meta', META_X = 'meta-x', SNAP_PREFIX = 'snap:', MAX_SNAPS = 4;
const listeners = new Set();
const mediaCache = new Map();
let saveTimer = null, pending = false;
// Los cambios de un perfil que no está abierto (leer, modificar y guardar) y el cambio de perfil van de uno en uno: así dos
// cambios a la vez, por ejemplo la sincronización y el panel de clase, no se pisan.
let profileQueue = Promise.resolve();
const inTurn = fn => { const r = profileQueue.then(fn); profileQueue = r.catch(() => {}); return r; };

export const store = {
  meta: null, data: null, ready: false, error: null,
  get profile() { return this.meta?.profiles.find(p => p.id === this.meta.active) || null; },
  get settings() { return this.data.settings; },

  async init() {
    let meta = await db.get(META);
    if (meta?.private) {   // con contraseña: los nombres y ajustes generales van cifrados aparte
      const full = await db.get(META_X);
      if (!full) throw new Error('Faltan los datos generales cifrados.');
      meta = { ...full, vault: meta.vault };
    }
    if (!meta) {
      meta = { schema: 1, active: null, profiles: [], pins: {}, legacyMigrated: false, lastSnapshot: null, createdAt: new Date().toISOString() };
    }
    meta.profiles = (Array.isArray(meta.profiles) ? meta.profiles : []).map(normProfileMeta);
    meta.pins = meta.pins && typeof meta.pins === 'object' ? meta.pins : {};
    this.meta = meta;
    if (!meta.legacyMigrated) {
      const migrated = migrateLegacy();
      for (const p of migrated) await this._writeNewProfile(p.meta, p.data, p.media);
      meta.legacyMigrated = true;
      if (migrated.length) meta.migratedCount = migrated.length;
    }
    if (!meta.profiles.length) {
      const m = normProfileMeta({ id: uid(), name: 'Principal', avatar: '🙂', ageGroup: 'adulto' });
      await this._writeNewProfile(m, normProfileData({}), {});
      meta.firstRun = true;
    }
    if (!meta.profiles.some(p => p.id === meta.active)) meta.active = meta.profiles[0].id;
    meta.classes = normClasses(meta.classes, meta.profiles.map(p => p.id));
    await this.saveMeta();
    await this._loadActive();
    this.ready = true;
    try { await navigator.storage?.persist?.(); } catch { /* opcional */ }
    // Copia automática diaria en el propio dispositivo (protección frente a borrados accidentales).
    if (!meta.lastSnapshot || Date.now() - Date.parse(meta.lastSnapshot) > 864e5) this.snapshot('automática diaria').catch(() => {});
  },
  async _loadActive() {
    const raw = await db.get('p:' + this.meta.active);
    this.data = normProfileData(raw || {});
  },
  // Prepara lo que hay que guardar de un perfil nuevo, sin escribir nada todavía.
  _prepareProfile(meta, data, media = {}, existing = this.meta.profiles) {
    meta = normProfileMeta(meta);
    if (existing.some(p => p.id === meta.id)) meta.id = uid();
    // Las referencias de medios se reescriben con el id del perfil nuevo.
    const { data: d2, media: m2 } = rekeyMedia(meta.id, data, media, meta);
    const puts = { ['p:' + meta.id]: normProfileData(d2) };
    for (const [k, v] of Object.entries(m2)) puts[k] = v;
    return { meta, puts };
  },
  async _writeNewProfile(meta, data, media = {}) {
    const p = this._prepareProfile(meta, data, media);
    await db.batch(p.puts);
    this.meta.profiles.push(p.meta);
    return p.meta;
  },
  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  emit() { for (const fn of listeners) try { fn(); } catch (e) { console.error(e); } },

  // Guardado con pequeña espera para agrupar cambios; flush() fuerza la escritura.
  save() { pending = true; clearTimeout(saveTimer); saveTimer = setTimeout(() => this.flush(), 250); },
  async flush() {
    clearTimeout(saveTimer);
    if (!pending || !this.data) return true;
    pending = false;
    try { await db.set('p:' + this.meta.active, this.data); return true; }
    catch (e) { this.error = e; pending = true; document.dispatchEvent(new CustomEvent('pictomaru:save-error', { detail: e })); return false; }
  },
  // Con la protección por contraseña, «meta» solo lleva lo necesario para pedirla; todo lo demás va cifrado en «meta-x».
  metaWrite(meta = this.meta) {
    if (!meta.vault || !vaultKey.active) return { puts: { [META]: meta }, dels: [META_X] };
    const { vault, ...rest } = meta;
    return { puts: { [META]: { schema: 1, private: true, vault }, [META_X]: rest }, dels: [] };
  },
  async saveMeta() { const { puts, dels } = this.metaWrite(); await db.batch(puts, dels); },

  async switchProfile(id) {
    if (!this.meta.profiles.some(p => p.id === id)) throw new Error('Perfil inexistente');
    await inTurn(async () => {
      await this.flush();
      const data = normProfileData((await db.get('p:' + id)) || {});
      await this.flush();                                  // lo que se haya cambiado mientras se leía el otro perfil
      this.meta.active = id; this.data = data; mediaCache.clear();   // a la vez: nunca hay datos de uno con el nombre de otro
      await this.saveMeta();
    });
    this.emit();
  },
  async createProfile({ name, avatar, ageGroup, copyFrom }) {
    if (this.meta.profiles.length >= LIMITS.profiles) throw new Error('Máximo de ' + LIMITS.profiles + ' perfiles.');
    const meta = normProfileMeta({ id: uid(), name, avatar, ageGroup });
    let data = normProfileData({});
    let media = {};
    if (copyFrom && this.meta.profiles.some(p => p.id === copyFrom)) {
      const src = copyFrom === this.meta.active ? this.data : normProfileData(await db.get('p:' + copyFrom));
      // Se copia solo la configuración del tablero (no historial, emociones ni objetivos).
      data.board = structuredClone(src.board); data.routines = structuredClone(src.routines); data.stories = structuredClone(src.stories); data.tales = structuredClone(src.tales);
      media = await this._collectMedia(copyFrom, { board: data.board, routines: data.routines, stories: data.stories, tales: data.tales });
    }
    const preset = AGE_PRESETS[meta.ageGroup];
    if (preset) Object.assign(data.settings, { columns: preset.columns, textScale: preset.textScale, rate: preset.rate, contrast: !!preset.contrast });
    if (!copyFrom) applyAgeContent(data, meta.ageGroup);
    const m = await this._writeNewProfile(meta, data, media);
    await this.saveMeta();
    return m;
  },
  async updateProfileMeta(id, patch, { silent = false } = {}) {
    const i = this.meta.profiles.findIndex(p => p.id === id);
    if (i < 0) return;
    this.meta.profiles[i] = normProfileMeta({ ...this.meta.profiles[i], ...patch, id });
    await this.saveMeta(); if (!silent) this.emit();
  },
  async deleteProfile(id) {
    if (this.meta.profiles.length <= 1) throw new Error('Debe existir al menos un perfil.');
    await this.snapshot('antes de eliminar un perfil');
    const keys = await db.keys();
    const dels = ['p:' + id, ...keys.filter(k => typeof k === 'string' && ['img:', 'aud:', 'vid:'].some(pre => k.startsWith(pre + id + '.')))];
    await db.batch({}, dels);
    this.meta.profiles = this.meta.profiles.filter(p => p.id !== id);
    for (const c of this.meta.classes) c.students = c.students.filter(s => s !== id);
    if (this.meta.active === id) { this.meta.active = this.meta.profiles[0].id; await this._loadActive(); mediaCache.clear(); }
    await this.saveMeta(); this.emit();
  },

  // Aulas (grupos de alumnos) del profesorado.
  async saveClass(c) {
    const list = normClasses([...this.meta.classes.filter(x => x.id !== c.id), c], this.meta.profiles.map(p => p.id));
    const i = this.meta.classes.findIndex(x => x.id === c.id);
    const saved = list[list.length - 1];
    if (i >= 0) this.meta.classes[i] = saved; else this.meta.classes.push(saved);
    await this.saveMeta(); this.emit(); return saved;
  },
  // Reparte una rutina, historia, actividad de agenda o categoría del perfil activo a otros perfiles (un aula).
  // Copia también sus fotos y audios con claves del perfil destino; si ya se repartió antes, la actualiza.
  async shareContent(targetIds, kind, obj) {
    const key = { routine: 'routines', story: 'stories', agenda: 'agenda', category: 'board', tale: 'tales' }[kind];
    const norm = { routine: normRoutine, story: normStory, agenda: normAgendaItem, category: c => normBoard([c])[0], tale: normTale }[kind];
    const max = { routine: LIMITS.routines, story: LIMITS.stories, agenda: LIMITS.agenda, category: LIMITS.categories, tale: 30 }[kind];
    if (!key || kind === 'category' && obj.core) throw new Error('Este contenido no se puede repartir.');
    await this.flush();
    const media = await this._collectMedia(this.meta.active, obj), origin = obj.shared || obj.id;
    let n = 0, full = 0;
    for (const tid of targetIds) {
      if (tid === this.meta.active || !this.meta.profiles.some(p => p.id === tid)) continue;
      const { data, media: m2 } = rekeyMedia(tid, obj, media, null);
      let ok = true;
      await this.updateProfileData(tid, d => {
        const list = d[key], i = list.findIndex(x => x.shared === origin);
        if (i < 0 && list.length >= max) { ok = false; return; }
        const copy = norm({ ...data, id: i >= 0 ? list[i].id : uid(), shared: origin });
        if (i >= 0) list[i] = copy; else list.push(copy);
      });
      if (!ok) { full++; continue; }
      if (Object.keys(m2).length) await db.batch(m2);
      n++;
    }
    return { n, full };
  },
  // Paquete de materiales para otra tablet: rutinas, historias, actividades de agenda y categorías con sus medios.
  async exportMaterials(sel) {
    await this.flush();
    const d = this.data, pick = { routine: d.routines, story: d.stories, agenda: d.agenda, category: d.board.filter(c => !c.core) };
    const items = [];
    for (const [kind, ids] of Object.entries(sel)) for (const id of ids) { const o = pick[kind]?.find(x => x.id === id); if (o) items.push({ kind, data: o }); }
    const media = await this._collectMedia(this.meta.active, items);
    return { format: 'pictomaru-materiales', version: 1, app: APP_VERSION, createdAt: new Date().toISOString(), items, media };
  },
  parseMaterials(obj) {
    if (!obj || obj.format !== 'pictomaru-materiales' || !Array.isArray(obj.items)) return { ok: false, error: 'No es un archivo de materiales de PICTOMARU.' };
    const NORM = { routine: normRoutine, story: normStory, agenda: normAgendaItem, category: c => normBoard([c])[0], tale: normTale };
    const items = obj.items.slice(0, 300).filter(i => i && NORM[i.kind] && i.data && typeof i.data === 'object' && !(i.kind === 'category' && i.data.core)).map(i => ({ kind: i.kind, data: NORM[i.kind](i.data) }));
    const media = {}; let rejected = 0;
    for (const [k, v] of Object.entries(obj.media || {})) { if (refOk(k) && mediaOk(k, v)) media[k] = v; else rejected++; }
    return items.length ? { ok: true, items, media, rejected } : { ok: false, error: 'El archivo no contiene materiales válidos.' };
  },
  // Añade los materiales al perfil activo. Si ya se importaron antes (mismo origen), se actualizan.
  async importMaterials(parsed) {
    const KEY = { routine: 'routines', story: 'stories', agenda: 'agenda', category: 'board', tale: 'tales' }, MAX = { routine: LIMITS.routines, story: LIMITS.stories, agenda: LIMITS.agenda, category: LIMITS.categories, tale: 30 };
    const { data, media } = rekeyMedia(this.meta.active, parsed.items, parsed.media, null);
    let added = 0, updated = 0, full = 0;
    for (const it of data) {
      const list = this.data[KEY[it.kind]], origin = it.data.shared || it.data.id, i = list.findIndex(x => x.shared === origin);
      if (i < 0 && list.length >= MAX[it.kind]) { full++; continue; }
      const copy = { ...it.data, id: i >= 0 ? list[i].id : uid(), shared: origin };
      if (i >= 0) { list[i] = copy; updated++; } else { list.push(copy); added++; }
    }
    if (Object.keys(media).length) await db.batch(media);
    this.save(); await this.flush(); this.emit();
    return { added, updated, full };
  },
  async deleteClass(id) { this.meta.classes = this.meta.classes.filter(c => c.id !== id); await this.saveMeta(); this.emit(); },

  // Medios (fotos y audios) del perfil activo.
  async putMedia(dataURL, kind = 'img', profileId = this.meta.active) {
    if (!mediaOk(kind + ':', dataURL)) throw new Error('Archivo no válido');
    const ref = kind + ':' + profileId + '.' + uid().replace(/-/g, '').slice(0, 20);
    await db.set(ref, dataURL);
    mediaCache.set(ref, dataURL);
    return ref;
  },
  async getMedia(ref) {
    if (!refOk(ref)) return null;
    if (mediaCache.has(ref)) return mediaCache.get(ref);
    const v = await db.get(ref);
    if (typeof v === 'string') { if (mediaCache.size > 400) mediaCache.clear(); mediaCache.set(ref, v); }
    return v || null;
  },
  async _collectMedia(profileId, data) {
    const refs = new Set(JSON.stringify(data).match(/(img|aud|vid):[A-Za-z0-9_.:-]+/g) || []);
    const out = {};
    for (const r of refs) { const v = await db.get(r); if (typeof v === 'string') out[r] = v; }
    return out;
  },
  // Elimina medios que ya no usa ningún dato del perfil activo.
  async cleanupMedia() {
    await this.flush();
    const id = this.meta.active, keys = await db.keys();
    const used = new Set(JSON.stringify(this.data).match(/(img|aud|vid):[A-Za-z0-9_.:-]+/g) || []);
    const meta = this.profile; if (meta?.photo) used.add(meta.photo);
    const dels = keys.filter(k => typeof k === 'string' && ['img:', 'aud:', 'vid:'].some(pre => k.startsWith(pre + id + '.')) && !used.has(k));
    if (dels.length) await db.batch({}, dels);
    return dels.length;
  },

  // Datos de cualquier perfil (para el panel de clase). Si es el activo, se usan los de memoria.
  async loadProfileData(id) {
    if (id === this.meta.active) return this.data;
    return normProfileData((await db.get('p:' + id)) || {});
  },
  async updateProfileData(id, fn) {
    if (id === this.meta.active) { fn(this.data); this.save(); await this.flush(); return; }
    await inTurn(async () => {
      if (id === this.meta.active) { fn(this.data); this.save(); await this.flush(); return; }   // se abrió mientras esperaba
      const d = normProfileData((await db.get('p:' + id)) || {});
      fn(d); await db.set('p:' + id, d);
    });
  },
  log(type, detail = '', ok) {
    this.data.activity.unshift({ at: new Date().toISOString(), type, detail: String(detail).slice(0, 200), ok });
    if (this.data.activity.length > LIMITS.activity) this.data.activity.length = LIMITS.activity;
    this.save();
  },

  // ---------- Copias de seguridad ----------
  async exportBackup(profileIds = this.meta.profiles.map(p => p.id)) {
    await this.flush();
    const profiles = [], media = {};
    for (const id of profileIds) {
      const meta = this.meta.profiles.find(p => p.id === id); if (!meta) continue;
      const data = id === this.meta.active ? this.data : normProfileData(await db.get('p:' + id));
      Object.assign(media, await this._collectMedia(id, { data, photo: meta.photo }));
      profiles.push({ meta, data });
    }
    // Los PIN no se incluyen en la copia.
    const ids = new Set(profiles.map(p => p.meta.id));
    const all = ids.size === this.meta.profiles.length;
    const classes = (this.meta.classes || []).map(c => ({ ...c, students: c.students.filter(s => ids.has(s)) })).filter(c => all || c.students.length);
    return { format: 'pictomaru-backup', version: 3, app: APP_VERSION, createdAt: new Date().toISOString(), profiles, media, classes };
  },
  parseBackup(text) {
    let obj;
    try { obj = JSON.parse(text); } catch { return { ok: false, error: 'El archivo no es un JSON válido.' }; }
    const v = validateBackup(obj, text.length);
    if (v.ok && v.legacy) {
      const profiles = legacyBackupToProfiles(obj);
      if (!profiles.length) return { ok: false, error: 'La copia antigua no contiene datos reconocibles.' };
      const media = {}; for (const p of profiles) Object.assign(media, p.media || {});
      return { ok: true, data: { createdAt: obj.createdAt, profiles: profiles.map(p => ({ meta: p.meta, data: p.data })), media }, legacy: true };
    }
    return v;
  },
  async importBackup(parsed, mode = 'add') {
    if (!parsed?.ok) throw new Error('Copia no válida');
    await this.snapshot('antes de importar una copia');
    await this.flush();
    // Se prepara todo en memoria y se escribe (y se borra lo anterior) en una sola operación: o se importa la copia
    // entera o, si algo falla (por ejemplo, falta espacio), se queda todo como estaba.
    const replace = mode === 'replace', profiles = replace ? [] : [...this.meta.profiles], puts = {}, idMap = {}, added = [];
    for (const p of parsed.data.profiles) {
      if (profiles.length >= LIMITS.profiles) break;
      const n = this._prepareProfile({ ...p.meta, id: replace ? p.meta.id : uid() }, p.data, await mediaFor(p, parsed.data.media), profiles);
      Object.assign(puts, n.puts); profiles.push(n.meta); added.push(n.meta); idMap[p.meta.id] = n.meta.id;
    }
    if (!added.length) throw new Error('No se importó ningún perfil');
    // Las aulas de la copia se recuperan apuntando a los perfiles importados.
    const classes = normClasses([...(replace ? [] : this.meta.classes), ...(parsed.data.classes || []).map(c => ({ ...c, id: replace ? c.id : uid(), students: c.students.map(s => idMap[s]).filter(Boolean) }))], profiles.map(p => p.id));
    const active = replace || !profiles.some(p => p.id === this.meta.active) ? profiles[0].id : this.meta.active;
    const change = { profiles, classes, active, onboarded: true };
    const dels = replace ? (await db.keys()).filter(k => typeof k === 'string' && ['p:', 'img:', 'aud:', 'vid:'].some(pre => k.startsWith(pre))) : [];
    const { firstRun, ...kept } = this.meta, m = this.metaWrite({ ...kept, ...change });
    if (replace) { clearTimeout(saveTimer); pending = false; }   // lo que había en memoria ya no debe escribirse encima
    await db.batch({ ...puts, ...m.puts }, [...dels, ...m.dels]);
    Object.assign(this.meta, change); delete this.meta.firstRun;
    mediaCache.clear(); if (replace) await this._loadActive(); this.emit();
    return added;
  },
  async snapshot(reason = '') {
    const backup = await this.exportBackup();
    backup.reason = reason;
    const key = SNAP_PREFIX + new Date().toISOString();
    await db.set(key, backup);
    const snaps = (await db.keys()).filter(k => typeof k === 'string' && k.startsWith(SNAP_PREFIX)).sort();
    if (snaps.length > MAX_SNAPS) await db.batch({}, snaps.slice(0, snaps.length - MAX_SNAPS));
    this.meta.lastSnapshot = new Date().toISOString(); await this.saveMeta();
    return key;
  },
  async listSnapshots() {
    const keys = (await db.keys()).filter(k => typeof k === 'string' && k.startsWith(SNAP_PREFIX)).sort().reverse();
    const out = [];
    for (const k of keys) { let s; try { s = await db.get(k); } catch { continue; } out.push({ key: k, createdAt: s?.createdAt, reason: s?.reason || '', profiles: (s?.profiles || []).map(p => p.meta?.name).filter(Boolean) }); }
    return out;
  },
  async restoreSnapshot(key) {
    const s = await db.get(key);
    const v = validateBackup(s, 0);
    if (!v.ok) throw new Error(v.error);
    return this.importBackup(v, 'replace');
  },
  async storageEstimate() {
    try { const e = await navigator.storage?.estimate?.(); return e || null; } catch { return null; }
  },
  // Borra las copias internas de este dispositivo. Devuelve cuántas había.
  async deleteSnapshots() {
    const snaps = (await db.keys()).filter(k => typeof k === 'string' && k.startsWith(SNAP_PREFIX));
    if (snaps.length) await db.batch({}, snaps);
    return snaps.length;
  },
  // Restablece la app. Con wipe no queda nada: ni copias internas, ni contraseña, ni los datos de la primera versión.
  async resetAll({ wipe = false } = {}) {
    if (!wipe) await this.snapshot('antes de restablecer la aplicación');
    const vault = wipe ? null : this.meta.vault;   // si se guardan copias internas cifradas, su protección se mantiene
    const keys = (await db.keys()).filter(k => typeof k === 'string' && (wipe || !k.startsWith(SNAP_PREFIX)));
    const fresh = { schema: 1, active: null, profiles: [], pins: {}, legacyMigrated: true, lastSnapshot: null, createdAt: new Date().toISOString(), ...(vault ? { vault } : {}) };
    clearTimeout(saveTimer); pending = false;
    await db.batch(this.metaWrite(fresh).puts, keys);
    if (!vault) vaultKey.set(null);
    if (wipe) try { for (const k of Object.keys(localStorage)) if (k.startsWith('pictomaru')) localStorage.removeItem(k); } catch { /* sin almacenamiento local */ }
    this.meta = null; this.data = null; mediaCache.clear();
    await this.init(); this.emit();
  }
};

// Oculta los pictogramas que no encajan con la edad (p. ej. «colegio» para una persona mayor).
export function applyAgeContent(data, ageGroup) {
  const cfg = AGE_CONTENT[ageGroup]; if (!cfg) return;
  const hide = new Set(cfg.hide);
  for (const c of data.board) for (const it of c.items) if (hide.has(it.id)) it.hidden = true;
}
async function mediaFor(p, media) {
  const refs = new Set(JSON.stringify({ d: p.data, m: p.meta.photo }).match(/(img|aud|vid):[A-Za-z0-9_.:-]+/g) || []);
  const out = {}; for (const r of refs) if (media[r]) out[r] = media[r];
  return out;
}
// Reescribe las referencias "img:<perfilAntiguo>.x" a "img:<perfilNuevo>.x" para mantener la separación.
function rekeyMedia(newId, data, media, meta) {
  const map = {}, outMedia = {};
  for (const [k, v] of Object.entries(media || {})) {
    if (!refOk(k)) continue;
    const kind = k.slice(0, 3);
    const nk = kind + ':' + newId + '.' + k.slice(4).replace(/^[^.]*\./, '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) + Math.random().toString(36).slice(2, 6);
    map[k] = nk; outMedia[nk] = v;
  }
  let json = JSON.stringify(data ?? {});
  json = json.replace(/(img|aud|vid):[A-Za-z0-9_.:-]+/g, m => map[m] || '');
  if (meta && meta.photo) meta.photo = map[meta.photo] || '';
  return { data: JSON.parse(json), media: outMedia };
}

window.addEventListener('pagehide', () => { store.flush(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') store.flush(); });
