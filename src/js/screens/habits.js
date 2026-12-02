// Registro de hábitos (familia y profesionales): sueño, comidas y control de esfínteres, con resumen de 14 días.
// Solo se guarda en esta tablet. No es un diagnóstico: sirve para llevar datos a la consulta.
import { h, toast, confirmDialog, field, select, todayKey, fmtDate, uid } from '../core/ui.js';
import { store } from '../core/store.js';
import { auth } from '../core/auth.js';
import { chartCard, line, hbars, table } from './stats.js';

export const MEALS = [['desayuno', 'Desayuno'], ['comida', 'Comida'], ['merienda', 'Merienda'], ['cena', 'Cena']];
export const AMOUNTS = ['Nada', 'Poco', 'La mitad', 'Todo'];
export const TOILET = [['vater', 'En el váter u orinal'], ['escape', 'Escape'], ['panal', 'En el pañal']];
const DAY = 864e5;
const hm = () => new Date().toTimeString().slice(0, 5);
const keyOf = iso => todayKey(new Date(iso));
// Horas dormidas entre acostarse y levantarse (si se levanta «antes» que se acuesta, pasa la medianoche).
export const sleepHours = r => { const [a, b] = [r.bed, r.up].map(t => { const [x, y] = t.split(':').map(Number); return x * 60 + y; }); return Math.round(((b - a + 1440) % 1440) / 6) / 10; };

function seg(options, value, label) {
  const g = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': label }, options.map(([v, l]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(v === value), 'data-v': v, text: l,
    onclick: e => { g.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', 'false')); e.currentTarget.setAttribute('aria-checked', 'true'); } })));
  g.value = () => g.querySelector('[aria-checked="true"]')?.dataset.v;
  return g;
}

export function habitsTab(body, redraw) {
  const d = store.data, H = d.habits, can = auth.can('add-observation');
  if (can) {
    // Sueño: la noche que empieza en la fecha indicada.
    const night = h('input', { type: 'date', value: todayKey(new Date(Date.now() - DAY)), max: todayKey() });
    const bed = h('input', { type: 'time', value: '21:30' }), up = h('input', { type: 'time', value: '07:30' });
    const wakes = h('input', { type: 'number', min: 0, max: 20, value: '0', inputmode: 'numeric' });
    const sNote = h('input', { class: 'text', maxlength: 200, 'aria-label': 'Nota del sueño', placeholder: 'Nota (opcional)' });
    const meal = seg(MEALS, guessMeal(), 'Comida del día'), amount = seg(AMOUNTS.map((l, i) => [String(i), l]), '3', 'Cuánto ha comido');
    const mNote = h('input', { class: 'text', maxlength: 200, 'aria-label': 'Qué ha comido o nota', placeholder: 'Qué ha comido o nota (opcional)' });
    const kind = seg([['pis', '💧 Pis'], ['caca', '💩 Caca']], 'pis', 'Tipo'), result = seg(TOILET, 'vater', 'Dónde');
    const tTime = h('input', { type: 'time', value: hm() });
    body.append(h('div', { class: 'habit-forms' },
      h('div', { class: 'card stack' }, h('h2', { text: '🌙 Sueño' }),
        h('div', { class: 'grid-2' }, field('Noche del', night), field('Despertares', wakes), field('Se acostó', bed), field('Se levantó', up)), sNote,
        h('button', { type: 'button', class: 'btn primary', text: 'Guardar noche', onclick: () => {
          if (!night.value || !bed.value || !up.value) return toast('Faltan la fecha o las horas.', 'warn');
          H.sleep = H.sleep.filter(r => r.date !== night.value);
          H.sleep.unshift({ date: night.value, bed: bed.value, up: up.value, wakes: Math.max(0, Math.min(20, Math.round(Number(wakes.value) || 0))), note: sNote.value.trim() });
          H.sleep.sort((a, b) => b.date.localeCompare(a.date)); H.sleep.length = Math.min(H.sleep.length, 400);
          store.save(); toast('Noche guardada: ' + sleepHours(H.sleep.find(r => r.date === night.value)) + ' horas.'); redraw();
        } })),
      h('div', { class: 'card stack' }, h('h2', { text: '🍽️ Comidas' }), meal, h('span', { class: 'field-label', text: 'Cuánto ha comido' }), amount, mNote,
        h('button', { type: 'button', class: 'btn primary', text: 'Guardar comida', onclick: () => {
          H.meals.unshift({ at: new Date().toISOString(), meal: meal.value(), amount: Number(amount.value()), note: mNote.value.trim() }); H.meals.length = Math.min(H.meals.length, 1500);
          store.save(); toast('Comida guardada.'); redraw();
        } })),
      h('div', { class: 'card stack' }, h('h2', { text: '🚽 Baño' }), kind, result, field('Hora', tTime),
        h('button', { type: 'button', class: 'btn primary', text: 'Guardar', onclick: () => {
          const at = new Date(); const [x, y] = (tTime.value || hm()).split(':').map(Number); at.setHours(x, y, 0, 0);
          H.toilet.unshift({ at: at.toISOString(), kind: kind.value(), result: result.value() }); H.toilet.sort((a, b) => b.at.localeCompare(a.at)); H.toilet.length = Math.min(H.toilet.length, 3000);
          store.save(); toast('Guardado.'); redraw();
        } }))));
  }
  body.append(...habitsSummary(H, 14), recent(H, redraw));
}
const guessMeal = () => { const x = new Date().getHours(); return x < 11 ? 'desayuno' : x < 16 ? 'comida' : x < 19 ? 'merienda' : 'cena'; };

export function habitsStats(H, days) {
  const keys = []; for (let i = days - 1; i >= 0; i--) keys.push(todayKey(new Date(Date.now() - i * DAY)));
  const label = k => k.slice(8) + '/' + k.slice(5, 7);
  const sleep = keys.map(k => { const r = H.sleep.find(x => x.date === k); return [label(k), r ? sleepHours(r) : null, r]; });
  const nights = sleep.filter(x => x[1] != null);
  const avgSleep = nights.length ? (nights.reduce((a, x) => a + x[1], 0) / nights.length).toFixed(1) : null;
  const since = Date.now() - days * DAY, meals = H.meals.filter(m => Date.parse(m.at) >= since), toilet = H.toilet.filter(t => Date.parse(t.at) >= since);
  const mealRows = MEALS.map(([k, l]) => { const ms = meals.filter(m => m.meal === k); return [l, ms.length, ms.length ? Math.round(ms.reduce((a, m) => a + m.amount, 0) / ms.length / 3 * 100) : null]; });
  const toiletRows = TOILET.map(([k, l]) => [l, toilet.filter(t => t.result === k).length]);
  const perDay = keys.map(k => { const ts = toilet.filter(t => keyOf(t.at) === k); return [label(k), ts.filter(t => t.result === 'vater').length, ts.filter(t => t.result === 'escape').length, ts.filter(t => t.result === 'panal').length]; });
  const done = toiletRows[0][1], all = toilet.length;
  return { sleep, nights: nights.length, avgSleep, wakes: nights.length ? (nights.reduce((a, x) => a + x[2].wakes, 0) / nights.length).toFixed(1) : null, mealRows, meals: meals.length, toiletRows, perDay, toiletPct: all ? Math.round(done / all * 100) : null, toilet: all };
}

function habitsSummary(H, days) {
  const st = habitsStats(H, days), out = [h('h2', { text: 'Últimos ' + days + ' días' })];
  if (!st.nights && !st.meals && !st.toilet) return [...out, h('p', { class: 'empty', text: 'Todavía no hay registros. Empieza por la noche de ayer o la próxima comida.' })];
  if (st.nights) out.push(chartCard('Horas de sueño', st.nights + ' noches registradas · media ' + st.avgSleep + ' h · ' + st.wakes + ' despertares de media',
    line(st.sleep.map(x => [x[0], x[1]]), 'Horas de sueño por noche', ' h'), table(['Noche', 'Horas', 'Despertares'], st.sleep.filter(x => x[2]).map(x => [x[0], x[1], x[2].wakes]))));
  if (st.meals) out.push(chartCard('Comidas', st.meals + ' registros · cuánto come de media en cada comida', hbars(st.mealRows.filter(r => r[2] != null).map(r => [r[0], r[2]]), { unit: '%', max: 100 }),
    table(['Comida', 'Registros', 'Media (% de «Todo»)'], st.mealRows.map(r => [r[0], r[1], r[2] == null ? '—' : r[2] + ' %']))));
  if (st.toilet) out.push(chartCard('Baño', st.toilet + ' registros · ' + st.toiletPct + ' % en el váter u orinal', hbars(st.toiletRows, {}),
    table(['Día', 'Váter u orinal', 'Escapes', 'Pañal'], st.perDay.filter(r => r[1] + r[2] + r[3]))));
  return out;
}

function recent(H, redraw) {
  const rows = [...H.sleep.slice(0, 10).map(r => ({ t: r.date + 'T23:59', txt: '🌙 Noche del ' + new Date(r.date + 'T12:00').toLocaleDateString('es-ES') + ': ' + r.bed + '–' + r.up + ' (' + sleepHours(r) + ' h, ' + r.wakes + ' despertares)' + (r.note ? ' · ' + r.note : ''), del: () => { H.sleep = H.sleep.filter(x => x !== r); } })),
    ...H.meals.slice(0, 15).map(m => ({ t: m.at, txt: '🍽️ ' + fmtDate(m.at) + ' · ' + (MEALS.find(x => x[0] === m.meal)?.[1] || m.meal) + ': ' + AMOUNTS[m.amount] + (m.note ? ' · ' + m.note : ''), del: () => { H.meals = H.meals.filter(x => x !== m); } })),
    ...H.toilet.slice(0, 15).map(t => ({ t: t.at, txt: '🚽 ' + fmtDate(t.at) + ' · ' + (t.kind === 'caca' ? 'Caca' : 'Pis') + ': ' + (TOILET.find(x => x[0] === t.result)?.[1] || t.result), del: () => { H.toilet = H.toilet.filter(x => x !== t); } }))]
    .sort((a, b) => b.t.localeCompare(a.t)).slice(0, 25);
  if (!rows.length) return '';
  return h('details', { class: 'card' }, h('summary', { text: 'Últimos registros (' + rows.length + ')' }), h('ul', { class: 'list' }, rows.map(r => h('li', { class: 'list-item' }, h('span', { class: 'grow', text: r.txt }),
    auth.can('add-observation') ? h('button', { type: 'button', class: 'btn small danger', text: 'Borrar', onclick: async () => { if (await confirmDialog('Borrar registro', '¿Seguro?', 'Borrar', true)) { r.del(); store.save(); redraw(); } } }) : null))));
}
