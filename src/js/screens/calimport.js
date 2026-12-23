// Importar un calendario (.ics) a la agenda: se elige qué entra y qué días son sin cole antes de guardar nada.
import { h, toast, modal, field, select, todayKey, DAYS_SHORT } from '../core/ui.js';
import { store } from '../core/store.js';
import { pictoImage } from '../core/picto.js';
import { bundledFor, downloadByKeyword } from '../core/arasaac.js';
import { normAgendaItem, LIMITS } from '../core/validate.js';
import { readCalendar, toAgenda, look, isDayOff, isSchool, isAdult } from '../core/icalendar.js';

const nice = k => new Date(k + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
export const whenText = a => (a.date ? (a.until ? 'Del ' + nice(a.date) + ' al ' + nice(a.until) : nice(a.date))
  : (a.days.length === 7 ? 'Todos los días' : a.days.map(x => DAYS_SHORT[x]).join(' ')) + (a.from ? ' desde el ' + nice(a.from) : '') + (a.until ? ' hasta el ' + nice(a.until) : ''));

// Festivos de la comunidad autónoma, sin buscar ningún archivo. Al cambiar de comunidad se quitan los que ya no tocan.
export async function pickHolidays() {
  const { REGIONS, ISLANDS, LAST_YEAR, holidays } = await import('../data/holidays.js'), was = store.meta.region || {};
  const region = select([['', 'Elige tu comunidad…'], ...REGIONS], was.id || ''), island = select([['', 'Elige tu isla…'], ...ISLANDS], was.island || ''), isl = field('Isla', island);
  const show = () => { island.required = region.value === 'canarias'; isl.hidden = !island.required; }; region.required = true; region.addEventListener('change', show); show();
  const ok = await modal('🎉 Añadir festivos', h('div', { class: 'stack' }, field('Comunidad o ciudad autónoma', region), isl,
    h('p', { class: 'muted', text: 'Festivos nacionales y autonómicos hasta diciembre de ' + LAST_YEAR + ', según el BOE. No incluye los dos festivos de tu localidad ni los días sin clase de tu centro: añádelos a mano o importa el calendario del cole.' })),
    [{ label: 'Cancelar', value: null }, { label: 'Ver festivos', submit: true, kind: 'primary', collect: () => ({ id: region.value, island: island.required ? island.value : '' }) }]);
  if (!ok) return 0;
  const list = holidays(ok.id, ok.island, todayKey());
  if (!list.length) { toast('Esta versión no trae festivos más allá de ' + LAST_YEAR + '. Actualiza la app.', 'warn'); return 0; }
  const n = await review(list, { title: '🎉 Festivos', note: 'Marca los que quieras. En los días «Sin cole» no salen en la agenda las actividades del cole.' });
  if (!n) return 0;
  const keep = new Set(list.map(a => a.id)), today = todayKey(), gone = store.data.agenda.filter(a => a.id.startsWith('fest-') && a.date >= today && !keep.has(a.id));
  if (gone.length) { store.data.agenda = store.data.agenda.filter(a => !gone.includes(a)); store.save(); const { emit } = await import('../core/sync.js'); for (const a of gone) emit(store.meta.active, 'agenda-del', { id: a.id }).catch(() => {}); }
  store.meta.region = ok; await store.saveMeta();
  return n;
}

// Pide el archivo y enseña lo que trae. Devuelve cuántas actividades se han guardado (0 si se cancela).
export function pickCalendar() {
  return new Promise(resolve => {
    const input = h('input', { type: 'file', accept: '.ics,.zip,text/calendar,application/zip', class: 'visually-hidden', 'aria-label': 'Archivo de calendario' });
    input.addEventListener('cancel', () => { input.remove(); resolve(0); });
    input.addEventListener('change', async () => {
      const f = input.files?.[0]; input.remove(); if (!f) return resolve(0);
      try {
        if (f.size > 10e6) throw new Error('el archivo es demasiado grande (máximo 10 MB).');
        const seen = new Set(), found = (await readCalendar(new Uint8Array(await f.arrayBuffer()))).flatMap(c => toAgenda(c, { today: todayKey() })).filter(a => !seen.has(a.id) && seen.add(a.id)).slice(0, 400);
        if (!found.length) { toast('El calendario no tiene nada desde hoy en adelante.', 'warn'); return resolve(0); }
        resolve(await review(found, { title: '📥 Importar calendario', note: 'Esto es lo que trae desde hoy y durante un año. Las reuniones de adultos vienen sin marcar. Después podrás cambiar el pictograma de cada una.' }));
      } catch (e) { toast('No se pudo leer el calendario: ' + e.message, 'error'); resolve(0); }
    });
    document.body.append(input); input.click();
  });
}

async function review(found, { title, note }) {
  const d = store.data;
  const old = new Map(d.agenda.map(a => [a.id, a]));
  const rows = found.map(a => ({ a: { ...look(a.title), ...a }, on: !isAdult(a), off: old.has(a.id) ? !!old.get(a.id).hides?.length : a.id.startsWith('fest-') || isDayOff(a) }));
  const weekly = d.agenda.filter(a => !a.date && a.days.length && !a.id.startsWith('ics-')), school = new Set(weekly.filter(isSchool).map(a => a.id));
  const count = h('p', { role: 'status', class: 'muted' }), offBox = h('fieldset', { class: 'stack cal-off' });
  const room = LIMITS.agenda - d.agenda.length;
  const paint = () => {
    const on = rows.filter(r => r.on), fresh = on.filter(r => !old.has(r.a.id)).length;
    count.textContent = on.length + ' de ' + rows.length + ' elegidas' + (on.length - fresh ? ' · ' + (on.length - fresh) + ' ya estaban y se actualizan' : '') + (fresh > room ? ' · ⚠️ Solo caben ' + room + ' nuevas (máximo ' + LIMITS.agenda + ')' : '');
    offBox.hidden = !weekly.length || !on.some(r => r.off);
  };
  offBox.append(h('legend', { text: 'Los días sin cole, quitar de la agenda:' }), ...weekly.map(w => { const c = h('input', { type: 'checkbox', onchange: e => (e.target.checked ? school.add(w.id) : school.delete(w.id)) }); c.checked = school.has(w.id); return h('label', { class: 'check' }, c, h('span', { text: w.emoji + ' ' + w.title + (w.time ? ' · ' + w.time : '') })); }));
  const list = h('ul', { class: 'list cal-list' }, rows.map(r => {
    const on = h('input', { type: 'checkbox', 'aria-label': 'Importar ' + r.a.title, onchange: e => { r.on = e.target.checked; paint(); } }); on.checked = r.on;
    const off = h('input', { type: 'checkbox', onchange: e => { r.off = e.target.checked; paint(); } }); off.checked = r.off;
    return h('li', { class: 'list-item' }, on, h('span', { class: 'cal-pic' }, pictoImage(r.a)), h('div', { class: 'grow' }, h('strong', { text: r.a.title }), h('div', { class: 'muted', text: whenText(r.a) + (r.a.time ? ' · ' + r.a.time : '') }),
      r.a.date && !r.a.time ? h('label', { class: 'check small' }, off, h('span', { text: '🏠 Sin cole' })) : ''));
  }));
  paint();
  const all = v => { rows.forEach((r, i) => { r.on = v; list.children[i].querySelector('input').checked = v; }); paint(); };
  const ok = await modal(title, h('div', { class: 'stack' }, h('p', { class: 'muted', text: note }),
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn small', text: 'Marcar todo', onclick: () => all(true) }), h('button', { type: 'button', class: 'btn small', text: 'Desmarcar todo', onclick: () => all(false) })), count, list, offBox),
    [{ label: 'Cancelar', value: null }, { label: 'Importar', value: 'ok', kind: 'primary' }]);
  const chosen = rows.filter(r => r.on);
  if (!ok || !chosen.length) return 0;
  const now = new Date().toISOString(); let n = 0, full = 0; const done = [];
  for (const { a, off } of chosen) {
    const prev = d.agenda.find(x => x.id === a.id), hides = a.date && off ? [...school] : [];
    // Al volver a importar cambian la fecha y la hora; el pictograma, el aviso y la rutina que se hayan puesto, no.
    const item = normAgendaItem(prev ? { ...prev, title: a.title, time: a.time, date: a.date, until: a.until, days: a.days, from: a.from, skip: a.skip, hides, updatedAt: now } : { ...a, hides, updatedAt: now });
    if (prev) Object.assign(prev, item); else if (d.agenda.length < LIMITS.agenda) d.agenda.push(item); else { full++; continue; }
    done.push(prev || item); n++;
  }
  store.save(); await store.flush();
  toast(n + (n === 1 ? ' actividad importada.' : ' actividades importadas.') + (full ? ' ' + full + ' no caben: borra las antiguas.' : ''), full ? 'warn' : 'info');
  // Pictogramas que no vienen con la app: se buscan en ARASAAC si hay internet, sin hacer esperar.
  (async () => {
    const id = store.meta.active, got = new Map();
    for (const it of done) {
      if (!it.kw || it.img || bundledFor(it.kw) || navigator.onLine === false) continue;
      if (!got.has(it.kw)) got.set(it.kw, await downloadByKeyword(it.kw).catch(() => ''));
      if (store.meta.active !== id) return;
      if (got.get(it.kw)) it.img = got.get(it.kw);
    }
    if ([...got.values()].some(Boolean)) store.save();
  })().catch(() => {});
  import('../core/sync.js').then(m => m.shareAgenda(store.meta.active)).catch(() => {});
  return n;
}
