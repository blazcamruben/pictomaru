// Lee calendarios .ics (Google Calendar, Outlook, el del cole) y los convierte en actividades de la agenda. Todo en la
// tablet: el archivo no se envía a ningún sitio. Sin pantalla, para poder probarlo solo (tests/unit).
const pad = n => String(n).padStart(2, '0');
const key = d => d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());   // las fechas se manejan «planas», en UTC
const day = k => new Date(k + 'T00:00:00Z');
const plus = (k, n) => { const d = day(k); d.setUTCDate(d.getUTCDate() + n); return key(d); };
const diff = (a, b) => Math.round((day(b) - day(a)) / 864e5);
const DOW = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
const HORIZON = 370, MAX_REPEATS = 60;

const unescape = s => String(s).replace(/\\([nN,;\\])/g, (_, c) => (/n/i.test(c) ? ' ' : c)).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
function lines(text) {   // las líneas largas vienen partidas: la continuación empieza por espacio o tabulador
  return String(text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n');
}
function prop(line) {
  const m = line.match(/^([A-Za-z0-9-]+)((?:;[^:;=]+=(?:"[^"]*"|[^;:]*))*):(.*)$/); if (!m) return null;
  const params = {}; for (const p of m[2].matchAll(/;([^=]+)=("[^"]*"|[^;]*)/g)) params[p[1].toUpperCase()] = p[2].replace(/^"|"$/g, '');
  return { name: m[1].toUpperCase(), params, value: m[3] };
}
// Hora de un lugar en otro momento: cuánto se adelanta respecto a UTC.
function wall(ms, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(ms).map(x => [x.type, x.value]));
  return { date: p.year + '-' + p.month + '-' + p.day, time: p.hour + ':' + p.minute };
}
function fromZone(date, time, tz) {   // hora del lugar → instante
  const want = Date.parse(date + 'T' + time + ':00Z'); let ms = want;
  for (let i = 0; i < 2; i++) { const w = wall(ms, tz); ms += want - Date.parse(w.date + 'T' + w.time + ':00Z'); }
  return ms;
}
// DTSTART/DTEND → { date, time } en la hora de la tablet (time vacío = todo el día).
export function when(p, zone) {
  const m = String(p?.value || '').trim().match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?$/); if (!m) return null;
  const date = m[1] + '-' + m[2] + '-' + m[3]; if (Number.isNaN(+day(date)) || key(day(date)) !== date) return null;
  if (!m[4]) return { date, time: '' };
  const time = m[4] + ':' + m[5]; if (Number(m[4]) > 23 || Number(m[5]) > 59) return null;
  const tz = m[7] ? 'UTC' : p.params?.TZID;
  if (!tz || tz === zone) return { date, time };
  try { return wall(fromZone(date, time, tz), zone); } catch { return { date, time }; }   // zona desconocida: se deja tal cual
}
function duration(v) {   // en minutos
  const m = String(v || '').match(/^\+?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:\d+S)?)?$/); if (!m) return null;
  return (Number(m[1] || 0) * 7 + Number(m[2] || 0)) * 1440 + Number(m[3] || 0) * 60 + Number(m[4] || 0);
}

export function parse(text, zone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error('No es un archivo de calendario (.ics).');
  const events = []; let cur = null, skip = 0, name = '';
  for (const l of lines(text)) {
    const p = prop(l); if (!p) continue;
    if (p.name === 'BEGIN') { if (cur) skip++; else if (p.value.trim().toUpperCase() === 'VEVENT') cur = { ex: [] }; continue; }
    if (p.name === 'END') { if (skip) skip--; else if (cur) { events.push(cur); cur = null; if (events.length > 5000) break; } continue; }
    if (!cur) { if (p.name === 'X-WR-CALNAME') name = unescape(p.value).slice(0, 80); continue; }
    if (skip) continue;   // alarmas dentro del evento
    if (p.name === 'EXDATE') for (const v of p.value.split(',')) { const w = when({ value: v, params: p.params }, zone); if (w) cur.ex.push(w.date); }
    else if (['DTSTART', 'DTEND', 'RECURRENCE-ID'].includes(p.name)) cur[p.name] = when(p, zone);
    else if (['SUMMARY', 'UID', 'RRULE', 'STATUS', 'DURATION'].includes(p.name)) cur[p.name] = p.value;
  }
  return { name, events };
}

function rule(text, zone) {
  const r = Object.fromEntries(String(text || '').split(';').map(x => x.split('=')).filter(x => x.length === 2).map(([k, v]) => [k.toUpperCase(), v]));
  if (!['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(r.FREQ)) return null;
  const by = (r.BYDAY || '').split(',').map(x => x.match(/^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/)).filter(Boolean).map(m => ({ n: Number(m[1] || 0), d: DOW[m[2]] }));
  const nums = k => (r[k] || '').split(',').map(Number).filter(Number.isInteger).filter(Boolean);
  return { freq: r.FREQ, every: Math.max(1, Number(r.INTERVAL) || 1), count: Number(r.COUNT) || 0, until: r.UNTIL ? when({ value: r.UNTIL, params: {} }, zone)?.date || '' : '', by, md: nums('BYMONTHDAY'), mo: nums('BYMONTH') };
}
function matches(r, start, k) {
  const a = day(start), b = day(k), dow = b.getUTCDay(), dom = b.getUTCDate(), last = new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth() + 1, 0)).getUTCDate();
  if (r.mo.length && !r.mo.includes(b.getUTCMonth() + 1)) return false;
  if (r.freq === 'DAILY') return diff(start, k) % r.every === 0 && (!r.by.length || r.by.some(x => x.d === dow));
  if (r.freq === 'WEEKLY') { const monday = d => plus(d, -((day(d).getUTCDay() + 6) % 7)); return (diff(monday(start), monday(k)) / 7) % r.every === 0 && (r.by.length ? r.by.some(x => x.d === dow) : dow === a.getUTCDay()); }
  const months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
  if (r.freq === 'MONTHLY' ? months % r.every : (b.getUTCFullYear() - a.getUTCFullYear()) % r.every) return false;
  if (r.freq === 'YEARLY' && !r.mo.length && b.getUTCMonth() !== a.getUTCMonth()) return false;
  if (r.md.length) return r.md.some(n => (n > 0 ? n : last + 1 + n) === dom);
  if (r.by.length) return r.by.some(x => x.d === dow && (!x.n || (x.n > 0 ? Math.ceil(dom / 7) === x.n : Math.ceil((last - dom + 1) / 7) === -x.n)));
  return dom === a.getUTCDate();
}

// Identificador fijo: si se vuelve a importar el mismo calendario, las actividades se actualizan en vez de repetirse.
function hash(s) { let a = 0x811c9dc5, b = 5381; for (const c of new TextEncoder().encode(s)) { a = Math.imul(a ^ c, 16777619) >>> 0; b = (Math.imul(b, 33) + c) >>> 0; } return a.toString(36) + b.toString(36); }

// Eventos → actividades desde hoy y durante un año. Las clases de cada semana quedan como una sola actividad que se repite.
export function toAgenda({ events }, { today = key(new Date(Date.now() - new Date().getTimezoneOffset() * 6e4)), zone = Intl.DateTimeFormat().resolvedOptions().timeZone } = {}) {
  const end = plus(today, HORIZON), out = [], moved = new Map();
  for (const e of events) if (e['RECURRENCE-ID'] && e.UID) moved.set(e.UID, [...(moved.get(e.UID) || []), e['RECURRENCE-ID'].date]);
  for (const e of events) {
    const s = e.DTSTART, title = unescape(e.SUMMARY || '').slice(0, 80);
    if (!s || !title || /^CANCELLED$/i.test((e.STATUS || '').trim())) continue;
    // Último día: en los eventos de todo el día el final no cuenta; en los de hora, solo si ocupan más de un día.
    let span = 0;
    const mins = e.DURATION ? duration(e.DURATION) : null;
    if (!s.time) span = mins !== null ? Math.max(0, Math.ceil(mins / 1440) - 1) : e.DTEND ? Math.max(0, diff(s.date, e.DTEND.date) - 1) : 0;
    else if (mins !== null ? mins >= 1440 : e.DTEND && (diff(s.date, e.DTEND.date) > 1 || (diff(s.date, e.DTEND.date) === 1 && e.DTEND.time >= s.time))) span = mins !== null ? Math.floor(mins / 1440) : diff(s.date, e.DTEND.date);
    span = Math.min(span, 366);
    const uid = (e.UID || title) + (e['RECURRENCE-ID'] ? '|' + e['RECURRENCE-ID'].date : '');
    const one = (date, tag = '') => { const until = span ? plus(date, span) : ''; if ((until || date) >= today && date <= end) out.push({ id: 'ics-' + hash(uid + tag), title: tidy(title), time: s.time, date, until, days: [], from: '', skip: [] }); };
    const r = e.RRULE && !e['RECURRENCE-ID'] ? rule(e.RRULE, zone) : null;
    if (!r) { one(s.date); continue; }
    const ex = new Set([...e.ex, ...(moved.get(e.UID) || [])]), stop = r.until && r.until < end ? r.until : end;
    const dates = []; let n = 0, lastDate = '';
    for (let k = s.date, i = 0; k <= stop && i < 20000; k = plus(k, 1), i++) {
      if (k !== s.date && !matches(r, s.date, k)) continue;
      n++; lastDate = k; if (!ex.has(k) && (span ? plus(k, span) : k) >= today) dates.push(k);
      if (r.count && n >= r.count) break;
    }
    if (!dates.length) continue;
    const simple = !span && !r.mo.length && r.every === 1 && (r.freq === 'WEEKLY' || r.freq === 'DAILY') && dates.length > 1;
    if (simple) {
      const days = r.by.length ? [...new Set(r.by.map(x => x.d))].sort() : r.freq === 'DAILY' ? [0, 1, 2, 3, 4, 5, 6] : [day(s.date).getUTCDay()];
      const finite = (r.count && n >= r.count) || (r.until && r.until <= end);
      out.push({ id: 'ics-' + hash(uid), title: tidy(title), time: s.time, date: '', until: finite ? lastDate : '', days, from: s.date > today ? s.date : '', skip: [...ex].filter(k => k >= today && k <= end).sort().slice(0, 60) });
    } else for (const k of dates.slice(0, MAX_REPEATS)) one(k, '|' + k);
  }
  const seen = new Set();
  return out.filter(a => !seen.has(a.id) && seen.add(a.id)).sort((a, b) => (a.date || a.from || today).localeCompare(b.date || b.from || today) || a.time.localeCompare(b.time));
}
// Los calendarios de los centros suelen venir en mayúsculas: cuesta más leerlo y la voz deletrea.
const tidy = t => (t.length > 4 && t === t.toUpperCase() && /[A-ZÁÉÍÓÚÑ]{4}/.test(t) ? t.charAt(0) + t.slice(1).toLowerCase() : t);

// Pictograma para cada actividad, por las palabras del título.
const plain = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const LOOK = [
  [/cumple/, '🎂', 'cumpleaños'], [/navidad|nochebuena|villancic/, '🎄', 'navidad'], [/reyes mag|dia de reyes/, '👑', 'reyes magos'], [/semana santa/, '🏖️', 'vacaciones'], [/carnaval|disfraz/, '🎭', 'disfraz'], [/halloween/, '🎃', 'calabaza'],
  [/vacacion/, '🏖️', 'vacaciones'], [/excursion|visita|granja|museo|zoo/, '🚌', 'excursión'], [/piscina|natacion/, '🏊', 'piscina'], [/medic|pediatr|hospital|revision/, '🩺', 'médico'], [/dentista/, '🦷', 'dentista'], [/logoped/, '🗣️', 'logopeda'],
  [/fisio/, '🤸', 'fisioterapeuta'], [/terap/, '🧩', 'terapia'], [/deporte|gimnasia|futbol|baloncesto|educacion fisica/, '⚽', 'deporte'], [/musica|coro/, '🎵', 'música'], [/teatro|funcion|festival/, '🎭', 'teatro'], [/cine|pelicula/, '🎬', 'cine'],
  [/fiesta (nacional|local)/, '🏠', 'casa'], [/examen|control de|evaluacion/, '📝', 'examen'], [/foto/, '📷', 'foto'], [/fiesta|graduacion/, '🎉', 'fiesta'], [/festivo|puente|no lectiv|sin clase|sin cole|libre disposicion|fiesta (nacional|local)|constitucion|inmaculada|todos los santos|trabajador/, '🏠', 'casa'], [/comienzo|inicio|vuelta al cole|primer dia|clase|cole/, '🏫', 'colegio'], [/reunion|tutoria|claustro/, '👥', 'reunión']
];
export const CALENDAR_KWS = [...new Set(LOOK.map(x => x[2]))];   // para que vayan dentro de la app
export function look(title) { const t = plain(title), m = LOOK.find(([re]) => re.test(t)); return m ? { emoji: m[1], kw: m[2] } : { emoji: '📌', kw: '' }; }
// Días sin cole, y actividades de la semana que son del cole: solo es una propuesta, se puede cambiar antes de importar.
export const isDayOff = a => !a.days.length && !a.time && /festivo|vacacion|no lectiv|puente|sin clase|sin cole|no hay (clase|cole)|semana santa|dia de reyes|navidad|libre disposicion|fiesta (nacional|local)|constitucion|inmaculada|todos los santos|dia del trabaj/.test(plain(a.title)) && !/fiesta de navidad|festival/.test(plain(a.title));
export const isSchool = a => /cole|clase|escuela|instituto|recreo|patio|comedor|asamblea|mochila|aula/.test(plain(a.title + ' ' + (a.kw || '')));
// Cosas de adultos, que normalmente no van en la agenda del alumno.
export const isAdult = a => /reunion|claustro|tutoria|sesion de evaluacion|ampa|consejo escolar|matricula|entrega de notas|boletin/.test(plain(a.title));

// Archivo .ics, o el .zip que da Google Calendar al exportar (lleva dentro uno o varios .ics).
export async function readCalendar(bytes) {
  const dec = b => { try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); } };
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    const files = await (await import('./obf.js')).unzip(bytes), list = (files instanceof Map ? [...files] : Object.entries(files)).filter(([n]) => /\.ics$/i.test(n));
    if (!list.length) throw new Error('En ese .zip no hay ningún calendario (.ics).');
    return list.map(([n, b]) => { const c = parse(dec(b)); return { ...c, name: c.name || n.replace(/^.*\//, '').replace(/\.ics$/i, '') }; });
  }
  return [parse(dec(bytes))];
}
