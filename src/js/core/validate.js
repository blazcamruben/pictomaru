// Normalización y validación de datos. Se aplica al cargar, al importar copias y al migrar
// datos antiguos: cualquier valor inesperado se descarta o se recorta a límites seguros.
import { defaultBoard, defaultRoutines, defaultAgenda, defaultStories, defaultCore, defaultDrills, defaultSituations, defaultTales, defaultLists, defaultCalm, POS } from '../data/defaults.js';

export const LIMITS = { categories: 40, items: 120, favorites: 100, agenda: 150, routines: 60, steps: 30, goals: 100, logs: 400,
  observations: 500, activity: 3000, moods: 3000, stories: 60, profiles: 20, backupBytes: 200e6, imageBytes: 3e6, videoBytes: 20e6 };

const str = (v, max, def = '') => (typeof v === 'string' ? v : def).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, max);
const num = (v, min, max, def) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def; };
const bool = (v, def = false) => (typeof v === 'boolean' ? v : def);
const arr = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
const idOk = v => typeof v === 'string' && /^[A-Za-z0-9_.:-]{1,80}$/.test(v);
const id = (v, fallback) => (idOk(v) ? v : fallback());
const iso = v => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : new Date().toISOString());
let counter = 0;
const gen = () => 'x' + Date.now().toString(36) + (counter++).toString(36) + Math.random().toString(36).slice(2, 6);
// Referencia a imagen/audio guardados en la base de datos local.
export const refOk = v => typeof v === 'string' && /^(img|aud|vid):[A-Za-z0-9_.:-]{1,120}$/.test(v);
const ref = v => (refOk(v) ? v : '');
const emoji = v => str(v, 16);

export function isImageDataURL(v) { return typeof v === 'string' && v.length <= LIMITS.imageBytes * 1.4 && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*$/.test(v); }
// Vídeo corto de un paso de rutina (hasta 20 MB).
export function isVideoDataURL(v) { return typeof v === 'string' && v.length <= LIMITS.videoBytes * 1.37 + 100 && /^data:video\/(mp4|webm|3gpp|quicktime)(;codecs=[a-z0-9.,]+)?;base64,[A-Za-z0-9+/]+=*$/.test(v); }
export function mediaOk(k, v) { return k.startsWith('img:') ? isImageDataURL(v) : k.startsWith('vid:') ? isVideoDataURL(v) : isAudioDataURL(v); }
export function isAudioDataURL(v) { return typeof v === 'string' && v.length <= 4e6 && /^data:audio\/(webm|ogg|mp4|mpeg|wav|aac|x-m4a)(;codecs=[a-z0-9.,]+)?;base64,[A-Za-z0-9+/]+=*$/.test(v); }

// Módulos que se pueden ocultar por perfil.
const LEVEL0 = ['nucleo-yo', 'nucleo-querer', 'nucleo-mas', 'nucleo-no', 'nucleo-si'];
export const MODULES = ['communicate', 'help', 'agenda', 'routines', 'emotions', 'games', 'timer', 'stories', 'practice', 'choices', 'motivation', 'diary', 'countdown', 'tales', 'lists', 'calm'];
export const DEFAULT_SETTINGS = { columns: 4, rate: 1, pitch: 1, speakOnTap: true, textScale: 1, contrast: false, reduceMotion: false,
  holdMs: 0, scan: false, scanMs: 1500, showLabels: true, upper: false, theme: 'auto', clearAfterSpeak: false, voice: '', home: 'home', simple: false, hiddenModules: [], locked: false, keyboard: true, captions: false, fitzgerald: true, langLevel: 5, keepSlots: true, coreBar: true, conjugate: true, lang: 'es', showSigns: false, gamesLimit: 0, gamesFrom: '', gamesTo: '',
  face: { on: false, mode: 'head', select: 'dwell', dwell: 1500, hold: 600, sens: 3 } };
// Control con la cara: mover con la cabeza, con la mirada o usar un gesto como pulsador.
export const normFace = f => ({ on: bool(f?.on), mode: ['head', 'eyes', 'switch'].includes(f?.mode) ? f.mode : 'head', select: ['dwell', 'blink', 'mouth', 'smile', 'brows'].includes(f?.select) ? f.select : 'dwell',
  dwell: Math.round(num(f?.dwell, 700, 5000, 1500)), hold: Math.round(num(f?.hold, 300, 3000, 600)), sens: Math.round(num(f?.sens, 1, 5, 3)) });

export function normSettings(s = {}) {
  s = s && typeof s === 'object' ? s : {};
  const d = DEFAULT_SETTINGS;
  return {
    columns: num(s.columns, 2, 8, d.columns), rate: num(s.rate, 0.5, 1.6, d.rate), pitch: num(s.pitch, 0.5, 1.6, d.pitch),
    speakOnTap: bool(s.speakOnTap, d.speakOnTap), textScale: num(s.textScale, 0.85, 1.6, d.textScale), contrast: bool(s.contrast),
    reduceMotion: bool(s.reduceMotion), holdMs: [0, 300, 600, 1000, 1500].includes(Number(s.holdMs)) ? Number(s.holdMs) : 0,
    scan: bool(s.scan), scanMs: num(s.scanMs, 600, 5000, d.scanMs), showLabels: bool(s.showLabels, true), upper: bool(s.upper),
    theme: ['auto', 'light', 'dark'].includes(s.theme) ? s.theme : 'auto', clearAfterSpeak: bool(s.clearAfterSpeak), voice: str(s.voice, 200),
    home: ['home', 'communicate'].includes(s.home) ? s.home : 'home', simple: bool(s.simple),
    hiddenModules: arr(s.hiddenModules, 30).filter(m => typeof m === 'string' && MODULES.includes(m)),
    locked: bool(s.locked), keyboard: bool(s.keyboard, true), captions: bool(s.captions),
    lang: ['es', 'ca', 'gl', 'eu', 'en', 'fr', 'pt', 'ro', 'ar', 'uk'].includes(s.lang) ? s.lang : 'es',
    fitzgerald: bool(s.fitzgerald, true), showSigns: bool(s.showSigns), gamesLimit: [0, 10, 15, 20, 30, 45, 60, 90, 120].includes(Number(s.gamesLimit)) ? Number(s.gamesLimit) : 0,
    gamesFrom: /^([01]\d|2[0-3]):[0-5]\d$/.test(s.gamesFrom) ? s.gamesFrom : '', gamesTo: /^([01]\d|2[0-3]):[0-5]\d$/.test(s.gamesTo) ? s.gamesTo : '', langLevel: Math.round(num(s.langLevel, 0, 5, 5)), keepSlots: bool(s.keepSlots, true),
    coreBar: bool(s.coreBar, true), conjugate: bool(s.conjugate, true), face: normFace(s.face)
  };
}
// Contenido repartido a un aula: guarda el id de origen para actualizarlo si se vuelve a repartir.
const shared = v => (idOk(v) ? v : '');
const normItem = it => ({ id: id(it?.id, gen), label: str(it?.label, 40) || 'Sin nombre', text: str(it?.text, 200), emoji: emoji(it?.emoji), kw: str(it?.kw, 60),
  img: ref(it?.img), audio: ref(it?.audio), hidden: bool(it?.hidden), pos: POS[it?.pos] ? it.pos : '', level: Math.round(num(it?.level, 0, 5, 1)), pinned: bool(it?.pinned), rate: it?.rate ? Math.round(num(it.rate, 0.5, 1.5, 1) * 100) / 100 : 0,
  // Idioma propio del pictograma (p. ej. inglés del cole en un perfil en castellano); vacío = el del perfil.
  lang: ['es', 'ca', 'gl', 'eu', 'en', 'fr', 'pt', 'ro', 'ar', 'uk'].includes(it?.lang) ? it.lang : '', sign: ref(it?.sign) });
export function normBoard(b) {
  if (!Array.isArray(b)) return defaultBoard();
  return b.slice(0, LIMITS.categories).filter(c => c && typeof c === 'object').map(c => {
    // Ids repetidos dentro de una categoría (versiones antiguas tenían «El» y «Él» con el mismo id): se corrigen.
    const seen = new Set();
    const items = arr(c.items, LIMITS.items).filter(x => x && typeof x === 'object').map(normItem).map(it => {
      if (seen.has(it.id)) it.id = it.id === 'nucleo-el' ? 'nucleo-el-pron' : gen();
      seen.add(it.id); return it;
    });
    return { id: id(c.id, gen), name: str(c.name, 40) || 'Categoría', emoji: emoji(c.emoji) || '📁', img: ref(c.img), hidden: bool(c.hidden), core: bool(c.core), shared: shared(c.shared), items };
  });
}
const normStep = s => ({ id: id(s?.id, gen), text: str(s?.text, 160) || 'Paso', emoji: emoji(s?.emoji), kw: str(s?.kw, 60), img: ref(s?.img), video: ref(s?.video), seconds: Math.round(num(s?.seconds, 0, 7200, 0)) });
// Vínculo casa-cole (sincronización cifrada). El código es el secreto del vínculo.
// Trabajo compartido casa-cole: tareas para casa, parte del día y fotos del día.
export const TASK_WHAT = /^(|game:[a-z]{2,20}|routine:[A-Za-z0-9_.:-]{1,80}|story:[A-Za-z0-9_.:-]{1,80}|tale|practice|calm|lists|communicate)$/;
const isoOr = v => (typeof v === 'string' && v && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : '');
export function normTask(t) {
  if (!t || typeof t !== 'object' || !idOk(t.id)) return null;
  return { id: t.id, title: str(t.title, 120) || 'Tarea', emoji: emoji(t.emoji) || '🏠', what: TASK_WHAT.test(t.what || '') ? (t.what || '') : '', due: /^\d{4}-\d{2}-\d{2}$/.test(t.due) ? t.due : '',
    note: str(t.note, 300), by: str(t.by, 20), who: str(t.who, 40), at: iso(t.at),
    done: bool(t.done), doneAt: isoOr(t.doneAt), doneWho: str(t.doneWho, 40), comment: str(t.comment, 300) };
}
export const MOODS = ['😄', '🙂', '😐', '😟', '😣'];
export function normReport(r) {
  if (!r || typeof r !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return null;
  const lv = v => Math.round(num(v, -1, 3, -1));
  return { date: r.date, at: iso(r.at), who: str(r.who, 40), by: str(r.by, 20), food: lv(r.food), rest: lv(r.rest), mood: Math.round(num(r.mood, -1, MOODS.length - 1, -1)),
    toilet: ['', 'bien', 'escapes', 'pañal'].includes(r.toilet) ? r.toilet : '', did: str(r.did, 400), bring: str(r.bring, 200), note: str(r.note, 500) };
}
export function normPhoto(x) {
  if (!x || typeof x !== 'object' || !idOk(x.id) || !(isImageDataURL(x.img) && x.img.length <= 600e3)) return null;
  return { id: x.id, date: /^\d{4}-\d{2}-\d{2}$/.test(x.date) ? x.date : iso(x.at).slice(0, 10), at: iso(x.at), who: str(x.who, 40), caption: str(x.caption, 140), img: x.img };
}
// Estado local de la cuenta vinculada (v2). No guarda claves, códigos de recuperación ni el secreto PM-…
// El vínculo v1 sigue en `link` y no cambia de forma.
export function normAccountLink(a) {
  if (!a || typeof a !== 'object') return null;
  const uuid = v => (typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v) ? v.toLowerCase() : '');
  if (!uuid(a.studentId)) return null;
  const roles = ['familia', 'profesor', 'profesional', 'dispositivo_alumno'];
  const statuses = ['local', 'pending', 'active', 'revoked'];
  const ev = e => e && typeof e === 'object' && uuid(e.id) && typeof e.payload === 'string' && e.payload.length <= 2_000_000 && !/^\s*[{"]/.test(e.payload) && !/^data:/i.test(e.payload);
  return {
    studentId: uuid(a.studentId),
    publicCode: str(a.publicCode, 64),
    status: statuses.includes(a.status) ? a.status : 'local',
    role: roles.includes(a.role) ? a.role : 'familia',
    dekVersion: Math.round(num(a.dekVersion, 1, 1000, 1)),
    legacyRetired: bool(a.legacyRetired),
    deviceId: uuid(a.deviceId),
    cursor: Math.round(num(a.cursor, 0, 1e15, 0)),
    overflow: bool(a.overflow),
    outbox: arr(a.outbox, 2000).filter(ev)
  };
}
function normLink(l) {
  if (!l || typeof l !== 'object' || !/^PM-[A-Z0-9]{5}(-[A-Z0-9]{5}){4}$/.test(l.code)) return null;
  const okEv = e => e && typeof e === 'object' && typeof e.type === 'string' && typeof e.id === 'string';
  return { code: l.code, joinedAt: iso(l.joinedAt), last: Math.max(0, Math.round(Number(l.last) || 0)), syncedAt: typeof l.syncedAt === 'string' ? l.syncedAt.slice(0, 40) : '', error: str(l.error, 120),
    unread: Math.round(num(l.unread, 0, 999, 0)),
    members: arr(l.members, 20).filter(m => m && typeof m === 'object').map(m => ({ device: str(m.device, 40), name: str(m.name, 40), role: str(m.role, 20), at: iso(m.at),
      pub: m.pub && typeof m.pub.x === 'string' && typeof m.pub.y === 'string' ? { x: str(m.pub.x, 60), y: str(m.pub.y, 60) } : null, ro: bool(m.ro), until: DAYKEY.test(m.until) ? m.until : '', by: str(m.by, 40), since: isoOr(m.since) || iso(m.at) })),
    me: { role: str(l.me?.role, 20), ro: bool(l.me?.ro), until: DAYKEY.test(l.me?.until) ? l.me.until : '', by: str(l.me?.by, 40), pubSent: bool(l.me?.pubSent) },
    revoked: ['out', 'qr', 'expired'].includes(l.revoked) ? l.revoked : '',
    msgs: arr(l.msgs, 300).filter(m => m && typeof m === 'object' && typeof m.text === 'string').map(m => ({ id: str(m.id, 60), at: iso(m.at), from: str(m.from, 40), role: str(m.role, 20), text: str(m.text, 1000), mine: bool(m.mine) })),
    seen: arr(l.seen, 600).filter(x => typeof x === 'string').map(x => x.slice(0, 40)), removed: arr(l.removed, 300).filter(x => typeof x === 'string').map(x => x.slice(0, 60)),
    msgsAt: isoOr(l.msgsAt),
    stateAt: typeof l.stateAt === 'string' ? l.stateAt.slice(0, 40) : '',
    reads: Object.fromEntries(Object.entries(l.reads && typeof l.reads === 'object' ? l.reads : {}).filter(([k, v]) => /^[A-Za-z0-9]{1,40}$/.test(k) && typeof v === 'string').slice(0, 20).map(([k, v]) => [k, iso(v)])),
    readSent: isoOr(l.readSent),
    outbox: arr(l.outbox, 200).filter(okEv), pending: arr(l.pending, 20).filter(x => x && typeof x === 'object' && x.materials && typeof x.materials === 'object') };
}
const HM = /^([01]\d|2[0-3]):[0-5]\d$/, DAYKEY = /^\d{4}-\d{2}-\d{2}$/;
function normHabits(x) {
  x = x && typeof x === 'object' ? x : {};
  return {
    sleep: arr(x.sleep, 400).filter(r => r && DAYKEY.test(r.date) && HM.test(r.bed) && HM.test(r.up)).map(r => ({ date: r.date, bed: r.bed, up: r.up, wakes: Math.round(num(r.wakes, 0, 20, 0)), note: str(r.note, 200) })),
    meals: arr(x.meals, 1500).filter(m => m && ['desayuno', 'comida', 'merienda', 'cena'].includes(m.meal)).map(m => ({ at: iso(m.at), meal: m.meal, amount: Math.round(num(m.amount, 0, 3, 3)), note: str(m.note, 200) })),
    toilet: arr(x.toilet, 3000).filter(t => t && ['pis', 'caca'].includes(t.kind) && ['vater', 'escape', 'panal'].includes(t.result)).map(t => ({ at: iso(t.at), kind: t.kind, result: t.result }))
  };
}
// Cuento adaptado: título, portada y hasta 20 páginas de texto con dibujo opcional.
export function normTale(t) {
  const pic = x => ({ emoji: emoji(x?.emoji) || '📖', kw: str(x?.kw, 60), img: ref(x?.img) });
  const pages = arr(t.pages, 20).filter(x => x && typeof x === 'object').map(x => ({ text: str(x.text, 300), ...pic(x) }));
  return { id: id(t.id, gen), title: str(t.title, 60) || 'Cuento', shared: shared(t.shared), ...pic(t), pages: pages.length ? pages : [{ text: '', emoji: '📖', kw: '', img: '' }] };
}
export function normRoutine(r) { return { id: id(r?.id, gen), name: str(r?.name, 80) || 'Rutina', emoji: emoji(r?.emoji) || '🪜', shared: shared(r?.shared), steps: arr(r?.steps, LIMITS.steps).map(normStep) }; }
const DAY1 = /^\d{4}-\d{2}-\d{2}$/, day1 = v => (DAY1.test(v) ? v : '');
export function normAgendaItem(a) {
  const days = arr(a?.days, 7).map(Number).filter(d => Number.isInteger(d) && d >= 0 && d <= 6);
  return { id: id(a?.id, gen), title: str(a?.title, 80) || 'Actividad', emoji: emoji(a?.emoji) || '📌', kw: str(a?.kw, 60), img: ref(a?.img),
    time: /^([01]\d|2[0-3]):[0-5]\d$/.test(a?.time) ? a.time : '', days: [...new Set(days)].sort(),
    date: /^\d{4}-\d{2}-\d{2}$/.test(a?.date) ? a.date : '', reminder: bool(a?.reminder), warn: [5, 10, 15].includes(Number(a?.warn)) ? Number(a.warn) : 0, routine: idOk(a?.routine) ? a.routine : '', shared: shared(a?.shared), updatedAt: isoOr(a?.updatedAt),
    // Varios días seguidos o final de lo que se repite, principio, días sueltos sin ella y actividades que quita (días sin cole).
    until: day1(a?.until), from: day1(a?.from), skip: arr(a?.skip, 60).filter(k => DAY1.test(k)), hides: arr(a?.hides, 60).filter(idOk) };
}
const RESULTS = ['conseguido', 'con-apoyo', 'en-proceso', 'no-conseguido'];
export const PLACES = ['casa', 'cole', 'terapia'];
export function normGoal(g) {
  return { id: id(g?.id, gen), title: str(g?.title, 140) || 'Objetivo', area: str(g?.area, 40), notes: str(g?.notes, 1000), criteria: str(g?.criteria, 400),
    status: ['activo', 'logrado', 'pausado'].includes(g?.status) ? g.status : 'activo', createdAt: iso(g?.createdAt), createdBy: str(g?.createdBy, 20), group: idOk(g?.group) ? g.group : '',
    updatedAt: typeof g?.updatedAt === 'string' ? iso(g.updatedAt) : iso(g?.createdAt),
    logs: arr(g?.logs, LIMITS.logs).map((l, i) => ({ id: idOk(l?.id) ? l.id : 'l' + (g?.id || '') + i + Date.parse(iso(l?.at)).toString(36), at: iso(l?.at), result: RESULTS.includes(l?.result) ? l.result : 'en-proceso', note: str(l?.note, 400), by: str(l?.by, 20),
      place: PLACES.includes(l?.place) ? l.place : '', who: str(l?.who, 40) })) };
}
export function normStory(s) {
  return { id: id(s?.id, gen), title: str(s?.title, 100) || 'Historia', emoji: emoji(s?.emoji) || '📖', shared: shared(s?.shared),
    steps: arr(s?.steps, LIMITS.steps).map(x => ({ text: str(typeof x === 'string' ? x : x?.text, 300), emoji: emoji(x?.emoji), kw: str(x?.kw, 60), img: ref(x?.img), audio: ref(x?.audio) })).filter(x => x.text) };
}
export function normProfileData(p = {}) {
  p = p && typeof p === 'object' ? p : {};
  const usage = {}; if (p.usage && typeof p.usage === 'object') for (const [k, v] of Object.entries(p.usage).slice(0, 400)) if (k.length <= 200 && Number.isFinite(v)) usage[k] = Math.min(9999, Math.max(0, Math.round(v)));
  const bigrams = {}; if (p.bigrams && typeof p.bigrams === 'object') for (const [a, nexts] of Object.entries(p.bigrams).slice(0, 300)) {
    if (a.length > 200 || !nexts || typeof nexts !== 'object') continue; const o = {};
    for (const [b, v] of Object.entries(nexts).slice(0, 30)) if (b.length <= 200 && Number.isFinite(v)) o[b] = Math.min(9999, Math.round(v)); bigrams[a] = o; }
  const done = {}; if (p.agendaDone && typeof p.agendaDone === 'object') for (const [d, ids] of Object.entries(p.agendaDone).slice(-120)) if (/^\d{4}-\d{2}-\d{2}$/.test(d)) done[d] = arr(ids, 200).filter(idOk);
  const g = p.games && typeof p.games === 'object' ? p.games : {};
  const lvl = v => Math.round(num(v, 1, 200, 1));
  // Perfiles anteriores a la 1.2 reciben el vocabulario núcleo una sola vez (si después lo borran, no vuelve).
  const board = normBoard(p.board);
  if (!p.coreInit && !board.some(c => c.core)) board.unshift(normBoard([defaultCore()])[0]);
  // Nivel 0 (1.4): las 5 primeras palabras del núcleo pasan a nivel 0 en perfiles anteriores (sin mover posiciones).
  if (!p.level0Init) for (const c of board) if (c.core) for (const it of c.items) if (LEVEL0.includes(it.id) && it.level === 1) it.level = 0;
  // Tableros por situaciones: se añaden una vez a perfiles anteriores a la 1.3.
  if (!p.sitInit && Array.isArray(p.board)) for (const sc of normBoard(defaultSituations())) if (!board.some(c => c.id === sc.id) && board.length < LIMITS.categories) board.push(sc);
  // Cuaderno casa-colegio: nota del adulto y mensaje desde casa por día (últimos 120 días).
  const diary = {};
  if (p.diary && typeof p.diary === 'object') for (const [d, e] of Object.entries(p.diary).slice(-120)) if (/^\d{4}-\d{2}-\d{2}$/.test(d) && e && typeof e === 'object')
    diary[d] = { note: str(e.note, 1000), by: str(e.by, 20), at: iso(e.at), home: str(e.home, 500),
      noteAt: Number.isFinite(Date.parse(e.noteAt)) ? new Date(e.noteAt).toISOString() : '', homeAt: Number.isFinite(Date.parse(e.homeAt)) ? new Date(e.homeAt).toISOString() : '' };
  const attendance = {};
  if (p.attendance && typeof p.attendance === 'object') for (const [d, v] of Object.entries(p.attendance).slice(-200)) if (/^\d{4}-\d{2}-\d{2}$/.test(d) && ATTENDANCE.includes(v)) attendance[d] = v;
  const metrics = {};
  if (p.metrics && typeof p.metrics === 'object') for (const [d, m] of Object.entries(p.metrics).slice(-90)) if (/^\d{4}-\d{2}-\d{2}$/.test(d) && m && typeof m === 'object')
    metrics[d] = Object.fromEntries(['sentences', 'words', 'taps', 'navs', 'core', 'ms', 'model'].map(k => [k, Math.round(num(m[k], 0, 1e9, 0))]));
  return {
    settings: normSettings(p.settings),
    board, coreInit: true, sitInit: true, level0Init: true, metrics, demoSceneDone: bool(p.demoSceneDone), demoScenesV: Math.round(num(p.demoScenesV, 0, 99, 0)),
    scenes: arr(p.scenes, 20).filter(x => x && typeof x === 'object').map(normScene).filter(x => x.img),
    drills: Array.isArray(p.drills) ? p.drills.slice(0, 50).map(d => ({ id: id(d?.id, gen), title: str(d?.title, 80) || 'Frase', ids: arr(d?.ids, 12).filter(idOk) })).filter(d => d.ids.length) : defaultDrills(),
    favorites: arr(p.favorites, LIMITS.favorites).map(f => ({ id: id(f?.id, gen), text: str(typeof f === 'string' ? f : f?.text, 300) })).filter(f => f.text),
    usage, bigrams,
    agenda: Array.isArray(p.agenda) ? p.agenda.slice(0, LIMITS.agenda).map(normAgendaItem) : defaultAgenda(),
    agendaDone: done, diary, attendance,
    passport: Object.fromEntries(['comunica', 'si_no', 'gestos', 'gusta', 'agobia', 'calma', 'ayuda', 'importante'].map(k => [k, str(p.passport?.[k], 500)])),
    habits: normHabits(p.habits),
    link: normLink(p.link),
    accountLink: normAccountLink(p.accountLink),
    gameTime: Object.fromEntries(Object.entries(p.gameTime && typeof p.gameTime === 'object' ? p.gameTime : {}).filter(([k, v]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isFinite(v)).slice(-14).map(([k, v]) => [k, Math.round(num(v, 0, 86400, 0))])),
    gameExtra: Object.fromEntries(Object.entries(p.gameExtra && typeof p.gameExtra === 'object' ? p.gameExtra : {}).filter(([k, v]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isFinite(v)).slice(-3).map(([k, v]) => [k, Math.round(num(v, 0, 240, 0))])),
    calm: Array.isArray(p.calm) ? arr(p.calm, 16).filter(i => i && typeof i === 'object').map(i => ({ id: id(i.id, gen), label: str(i.label, 40) || 'Calma', text: str(i.text, 200), emoji: emoji(i.emoji) || '🧸', kw: str(i.kw, 60), img: ref(i.img) })) : defaultCalm(),
    lists: Array.isArray(p.lists) ? arr(p.lists, 20).filter(l => l && typeof l === 'object').map(l => ({ id: id(l.id, gen), name: str(l.name, 60) || 'Lista', emoji: emoji(l.emoji) || '📝',
      items: arr(l.items, 40).filter(i => i && typeof i === 'object').map(i => ({ id: id(i.id, gen), label: str(i.label, 60) || 'Cosa', emoji: emoji(i.emoji), kw: str(i.kw, 60), img: ref(i.img), done: bool(i.done) })) })) : defaultLists(),
    abc: arr(p.abc, 1000).filter(r => r && typeof r === 'object' && typeof r.behavior === 'string' && r.behavior.trim()).map(r => ({ id: id(r.id, gen), at: iso(r.at), place: str(r.place, 40),
      antecedents: arr(r.antecedents, 12).filter(x => typeof x === 'string').map(x => str(x, 60)), antecedent: str(r.antecedent, 200), behavior: str(r.behavior, 300),
      intensity: Math.round(num(r.intensity, 1, 5, 2)), minutes: Math.round(num(r.minutes, 0, 600, 0)),
      consequences: arr(r.consequences, 12).filter(x => typeof x === 'string').map(x => str(x, 60)), consequence: str(r.consequence, 200), note: str(r.note, 500), by: str(r.by, 20) })),
    timeBoards: arr(p.timeBoards, 12).filter(r => r && typeof r === 'object' && /^([01]\d|2[0-3]):[0-5]\d$/.test(r.from) && /^([01]\d|2[0-3]):[0-5]\d$/.test(r.to) && idOk(r.cat)).map(r => ({ from: r.from, to: r.to, cat: r.cat })),
    events: arr(p.events, 30).filter(e => e && typeof e === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(e.date)).map(e => ({ id: id(e.id, gen), title: str(e.title, 60) || 'Evento', emoji: emoji(e.emoji) || '🎉', kw: str(e.kw, 60), img: ref(e.img),
      date: e.date, createdAt: /^\d{4}-\d{2}-\d{2}$/.test(e.createdAt) ? e.createdAt : e.date })),
    routines: Array.isArray(p.routines) ? p.routines.slice(0, LIMITS.routines).map(normRoutine) : defaultRoutines(),
    goals: arr(p.goals, LIMITS.goals).map(normGoal),
    observations: arr(p.observations, LIMITS.observations).map(o => ({ id: id(o?.id, gen), at: iso(o?.at), text: str(o?.text, 2000), by: str(o?.by, 20), goal: idOk(o?.goal) ? o.goal : '', place: PLACES.includes(o?.place) ? o.place : '', who: str(o?.who, 40) })).filter(o => o.text),
    tasks: arr(p.tasks, 100).map(normTask).filter(Boolean),
    reports: arr(p.reports, 90).map(normReport).filter(Boolean),
    photos: arr(p.photos, 40).map(normPhoto).filter(Boolean),
    activity: arr(p.activity, LIMITS.activity).map(a => ({ at: iso(a?.at), type: str(a?.type, 30), detail: str(a?.detail, 200), ok: typeof a?.ok === 'boolean' ? a.ok : undefined })).filter(a => a.type),
    moods: arr(p.moods, LIMITS.moods).map(m => ({ at: iso(m?.at), emotion: str(m?.emotion, 30), level: Math.round(num(m?.level, 1, 5, 3)), need: str(m?.need, 120), note: str(m?.note, 500) })),
    stories: Array.isArray(p.stories) ? p.stories.slice(0, LIMITS.stories).map(normStory) : defaultStories(),
    tales: Array.isArray(p.tales) ? p.tales.slice(0, 30).filter(t => t && typeof t === 'object').map(normTale) : defaultTales(),
    card: normCard(p.card),
    tokens: normTokens(p.tokens),
    firstThen: { first: p.firstThen?.first ? normMini(p.firstThen.first) : null, then: p.firstThen?.then ? normMini(p.firstThen.then) : null },
    games: { memory: lvl(g.memory), match: lvl(g.match), sequence: lvl(g.sequence), categories: lvl(g.categories), emotions: lvl(g.emotions), reading: lvl(g.reading), name: lvl(g.name), sort: lvl(g.sort), missing: lvl(g.missing), letter: lvl(g.letter), syll: lvl(g.syll), count: lvl(g.count), odd: lvl(g.odd), simon: lvl(g.simon), shadow: lvl(g.shadow), puzzle: lvl(g.puzzle), opposite: lvl(g.opposite), sound: lvl(g.sound), stars: Math.round(num(g.stars, 0, 99999, 0)),
      streak: { memory: num(g.streak?.memory, -5, 5, 0), match: num(g.streak?.match, -5, 5, 0), sequence: num(g.streak?.sequence, -5, 5, 0), categories: num(g.streak?.categories, -5, 5, 0), emotions: num(g.streak?.emotions, -5, 5, 0), reading: num(g.streak?.reading, -5, 5, 0), name: num(g.streak?.name, -5, 5, 0), sort: num(g.streak?.sort, -5, 5, 0), missing: num(g.streak?.missing, -5, 5, 0), letter: num(g.streak?.letter, -5, 5, 0), syll: num(g.streak?.syll, -5, 5, 0), count: num(g.streak?.count, -5, 5, 0), odd: num(g.streak?.odd, -5, 5, 0), simon: num(g.streak?.simon, -5, 5, 0), shadow: num(g.streak?.shadow, -5, 5, 0), puzzle: num(g.streak?.puzzle, -5, 5, 0), opposite: num(g.streak?.opposite, -5, 5, 0), sound: num(g.streak?.sound, -5, 5, 0) },
      badges: arr(g.badges, 300).filter(x => typeof x === 'string' && x.length < 90) }
  };
}
// Escena visual: foto + zonas táctiles (x, y, w, h en % de la imagen) que dicen un pictograma.
function normScene(sc) {
  const pct = v => Math.round(num(v, 0, 100, 0) * 10) / 10;
  return { id: id(sc.id, gen), name: str(sc.name, 60) || 'Escena', img: ref(sc.img),
    spots: arr(sc.spots, 24).filter(z => z && typeof z === 'object').map(z => ({ id: id(z.id, gen), x: pct(z.x), y: pct(z.y), w: Math.max(3, pct(z.w)), h: Math.max(3, pct(z.h)),
      item: { ...normMini(z.item), text: str(z.item?.text, 200), pos: POS[z.item?.pos] ? z.item.pos : '', ref: idOk(z.item?.ref) ? z.item.ref : '' } })) };
}
// Pictograma reducido (para Primero/Después y recompensas).
function normMini(m) { return { label: str(m?.label, 60) || '—', emoji: emoji(m?.emoji) || '⭐', kw: str(m?.kw, 60), img: ref(m?.img) }; }
// Ficha para personas que ayudan (se muestra en «Pedir ayuda» si se activa).
function normCard(c) {
  c = c && typeof c === 'object' ? c : {};
  return { name: str(c.name, 80), contactName: str(c.contactName, 80), phone: str(c.phone, 30).replace(/[^0-9+ ()-]/g, ''),
    phone2: str(c.phone2, 30).replace(/[^0-9+ ()-]/g, ''), notes: str(c.notes, 600), show: bool(c.show) };
}
function normTokens(t) {
  t = t && typeof t === 'object' ? t : {};
  return { goal: Math.round(num(t.goal, 3, 10, 5)), count: Math.round(num(t.count, 0, 10, 0)), reward: t.reward ? normMini(t.reward) : null,
    earned: Math.round(num(t.earned, 0, 99999, 0)) };
}
export const AGE_GROUPS = ['infantil', 'adolescente', 'adulto', 'mayor'];
export function normProfileMeta(m) {
  return { id: id(m?.id, gen), name: str(m?.name, 40).trim() || 'Perfil', avatar: emoji(m?.avatar) || '🙂', photo: ref(m?.photo),
    ageGroup: AGE_GROUPS.includes(m?.ageGroup) ? m.ageGroup : 'adulto', createdAt: iso(m?.createdAt) };
}

// Aulas: grupos de alumnos creados por el profesorado. Solo guardan nombre e ids de perfiles existentes.
export function normClasses(list, profileIds) {
  const valid = new Set(profileIds);
  return arr(list, 30).filter(c => c && typeof c === 'object').map(c => ({ id: id(c.id, gen), name: str(c.name, 40).trim() || 'Aula', emoji: emoji(c.emoji) || '🏫',
    students: [...new Set(arr(c.students, 100).filter(s => valid.has(s)))], createdBy: str(c.createdBy, 20), createdAt: iso(c.createdAt),
    rules: arr(c.rules, 20).filter(r => r && typeof r === 'object').map(r => ({ text: str(r.text, 80) || 'Norma', emoji: emoji(r.emoji) || '⭐', kw: str(r.kw, 60) })),
    days: normClassDays(c.days) }));
}
// Asamblea de cada día del aula: tiempo y menú (últimos 40 días).
function normClassDays(v) {
  const out = {};
  if (v && typeof v === 'object') for (const [d, e] of Object.entries(v).slice(-40)) if (/^\d{4}-\d{2}-\d{2}$/.test(d) && e && typeof e === 'object')
    out[d] = { weather: str(e.weather, 20), menu: arr(e.menu, 6).filter(m => m && typeof m === 'object').map(m => ({ label: str(m.label, 60) || 'Comida', emoji: emoji(m.emoji) || '🍽️', kw: str(m.kw, 60) })) };
  return out;
}
export const ATTENDANCE = ['presente', 'ausente', 'retraso'];

// Validación de una copia de seguridad (formato v3). Devuelve {ok, error, data}.
export function validateBackup(obj, rawLength = 0) {
  if (rawLength > LIMITS.backupBytes) return { ok: false, error: 'El archivo supera el tamaño máximo (200 MB).' };
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, error: 'El archivo no tiene un formato válido.' };
  if (obj.format !== 'pictomaru-backup') return { ok: false, error: 'No es una copia de PICTOMARU.' };
  if (obj.version === 1 || obj.version === 2) return { ok: true, legacy: true, data: obj };
  if (obj.version !== 3) return { ok: false, error: 'Versión de copia no compatible.' };
  if (!Array.isArray(obj.profiles) || obj.profiles.length < 1 || obj.profiles.length > LIMITS.profiles) return { ok: false, error: 'La copia no contiene perfiles válidos.' };
  const profiles = [], media = {};
  const srcMedia = obj.media && typeof obj.media === 'object' && !Array.isArray(obj.media) ? obj.media : {};
  let rejected = 0;
  for (const [k, v] of Object.entries(srcMedia)) {
    if (!refOk(k)) { rejected++; continue; }
    if (mediaOk(k, v)) media[k] = v; else rejected++;
  }
  for (const p of obj.profiles) {
    if (!p || typeof p !== 'object' || !p.meta) return { ok: false, error: 'Hay un perfil dañado en la copia.' };
    profiles.push({ meta: normProfileMeta(p.meta), data: normProfileData(p.data) });
  }
  return { ok: true, data: { createdAt: iso(obj.createdAt), profiles, media, classes: normClasses(obj.classes, obj.profiles.map(p => p?.meta?.id)) }, rejected };
}
