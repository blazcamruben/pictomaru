// Registro ABC de conducta: Antecedente (qué pasó antes), Conducta (qué hizo) y Consecuencia (qué pasó después).
// Sirve para entender a qué responde una conducta; no evalúa a la persona. Solo se guarda en esta tablet.
import { withMic, micRow } from '../core/dictation.js';
import { h, toast, confirmDialog, field, select, fmtDate, uid } from '../core/ui.js';
import { store } from '../core/store.js';
import { auth, ROLES } from '../core/auth.js';
import { chartCard, hbars, table } from './stats.js';

export const ANTECEDENTS = ['Cambio de actividad', 'Se le dice que no', 'Tiene que esperar', 'Ruido o mucha gente', 'Tarea difícil', 'Sin atención de un adulto', 'Cansancio, hambre o sueño', 'Le quitan algo', 'No se le entiende'];
export const CONSEQUENCES = ['Se le da tiempo y espacio', 'Se le ayuda con pictogramas', 'Se le ofrece elegir', 'Se retira o cambia la tarea', 'Se le da lo que pedía', 'Atención de un adulto', 'Se espera sin intervenir', 'Se le lleva a un sitio tranquilo'];
export const PLACES = ['Clase', 'Recreo', 'Comedor', 'Casa', 'Calle', 'Transporte', 'Terapia'];
const BANDS = [['Mañana (antes de 12:00)', 0, 12], ['Mediodía (12:00-16:00)', 12, 16], ['Tarde (16:00-20:00)', 16, 20], ['Noche (después de 20:00)', 20, 24]];
const count = list => { const c = {}; for (const x of list) if (x) c[x] = (c[x] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1]); };

// Etiquetas que se pueden marcar y además un texto libre.
function chips(options, chosen) {
  return h('div', { class: 'abc-chips', role: 'group' }, options.map(o => h('button', { type: 'button', class: 'abc-chip', 'aria-pressed': String(chosen.includes(o)), text: o,
    onclick: e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(on)); } })));
}
const picked = box => [...box.querySelectorAll('[aria-pressed="true"]')].map(b => b.textContent);

export function abcTab(body, redraw) {
  const d = store.data;
  if (auth.can('add-observation')) {
    const now = new Date(), local = new Date(now - now.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
    const when = h('input', { type: 'datetime-local', value: local, max: local });
    const place = select([['', '—'], ...PLACES.map(p => [p, p])], '');
    const ant = chips(ANTECEDENTS, []), antText = h('input', { class: 'text', maxlength: 200, 'aria-label': 'Otro antecedente o detalle', placeholder: 'Otro antecedente o detalle' });
    const beh = h('textarea', { rows: 2, maxlength: 300, 'aria-label': 'Conducta observada', placeholder: 'Describe lo que se ve y se oye, sin interpretar. Ej.: «tira el material al suelo y grita».' });
    const intensity = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Intensidad' }, [1, 2, 3, 4, 5].map(n => h('button', { type: 'button', role: 'radio', 'aria-checked': String(n === 2), text: String(n),
      onclick: e => { intensity.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', 'false')); e.currentTarget.setAttribute('aria-checked', 'true'); } })));
    const minutes = h('input', { type: 'number', min: 0, max: 600, value: '', inputmode: 'numeric', placeholder: 'min' });
    const cons = chips(CONSEQUENCES, []), consText = h('input', { class: 'text', maxlength: 200, 'aria-label': 'Otra consecuencia o detalle', placeholder: 'Otra consecuencia o detalle' });
    const note = h('textarea', { rows: 2, maxlength: 500, 'aria-label': 'Nota', placeholder: 'Qué ayudó, qué conviene probar la próxima vez (opcional)' });
    body.append(h('div', { class: 'card stack' }, h('h2', { text: 'Nuevo registro ABC' }),
      h('div', { class: 'grid-2' }, field('Cuándo', when), field('Dónde', place)),
      h('fieldset', { class: 'abc-step' }, h('legend', { text: 'A · Antecedente: qué pasó justo antes' }), ant, antText),
      h('fieldset', { class: 'abc-step' }, h('legend', { text: 'B · Conducta: qué hizo' }), withMic(beh),
        h('div', { class: 'grid-2' }, h('div', { class: 'field' }, h('span', { class: 'field-label', text: 'Intensidad (1 leve – 5 muy intensa)' }), intensity), field('Duración (minutos)', minutes))),
      h('fieldset', { class: 'abc-step' }, h('legend', { text: 'C · Consecuencia: qué pasó después' }), cons, consText),
      field('Nota', note), micRow(note),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn primary', text: 'Guardar registro', onclick: () => {
        if (!beh.value.trim()) return toast('Describe la conducta (B).', 'warn');
        const at = Date.parse(when.value); if (!Number.isFinite(at) || at > Date.now() + 6e4) return toast('Revisa la fecha y la hora.', 'warn');
        d.abc.unshift({ id: uid(), at: new Date(at).toISOString(), place: place.value, antecedents: picked(ant), antecedent: antText.value.trim(), behavior: beh.value.trim(),
          intensity: Number(intensity.querySelector('[aria-checked="true"]').textContent), minutes: Math.max(0, Math.min(600, Math.round(Number(minutes.value) || 0))),
          consequences: picked(cons), consequence: consText.value.trim(), note: note.value.trim(), by: auth.role });
        d.abc.sort((a, b) => b.at.localeCompare(a.at)); if (d.abc.length > 1000) d.abc.length = 1000;
        store.save(); toast('Registro ABC guardado.'); redraw();
      } }))));
  }
  body.append(abcSummary(d.abc, 30));
  if (!d.abc.length) return;
  body.append(h('h2', { text: 'Registros' }), h('ul', { class: 'list' }, d.abc.slice(0, 100).map(r => h('li', { class: 'list-item' }, h('div', { class: 'grow' },
    h('div', { class: 'muted', text: fmtDate(r.at) + (r.place ? ' · ' + r.place : '') + ' · intensidad ' + r.intensity + (r.minutes ? ' · ' + r.minutes + ' min' : '') + ' · ' + (ROLES[r.by]?.label || r.by) }),
    h('p', { class: 'abc-line' }, h('b', { text: 'A: ' }), [...r.antecedents, r.antecedent].filter(Boolean).join('; ') || '—'),
    h('p', { class: 'abc-line' }, h('b', { text: 'B: ' }), r.behavior),
    h('p', { class: 'abc-line' }, h('b', { text: 'C: ' }), [...r.consequences, r.consequence].filter(Boolean).join('; ') || '—'),
    r.note ? h('p', { class: 'abc-line muted', text: r.note }) : null),
    (auth.can('manage-goals') || r.by === auth.role) ? h('button', { type: 'button', class: 'btn small danger', text: 'Borrar', onclick: async () => {
      if (await confirmDialog('Borrar registro', '¿Seguro?', 'Borrar', true)) { d.abc = d.abc.filter(x => x !== r); store.save(); redraw(); } } }) : null))));
}

// Resumen de los últimos n días: cuántas veces, cuándo, antecedentes y consecuencias más frecuentes.
export function abcStats(list, days) {
  const since = Date.now() - days * 864e5, rs = list.filter(r => Date.parse(r.at) >= since);
  return {
    rs, total: rs.length, avg: rs.length ? (rs.reduce((a, r) => a + r.intensity, 0) / rs.length).toFixed(1) : '0',
    bands: BANDS.map(([l, a, b]) => [l, rs.filter(r => { const hh = new Date(r.at).getHours(); return hh >= a && hh < b; }).length]),
    ant: count(rs.flatMap(r => r.antecedents)).slice(0, 6), cons: count(rs.flatMap(r => r.consequences)).slice(0, 6), places: count(rs.map(r => r.place)).slice(0, 6)
  };
}
function abcSummary(list, days) {
  const st = abcStats(list, days), wrap = h('div', { class: 'stack' });
  wrap.append(h('div', { class: 'card' }, h('h2', { style: { margin: 0 }, text: 'Últimos ' + days + ' días' }),
    h('p', { text: st.total ? st.total + (st.total === 1 ? ' registro' : ' registros') + ' · intensidad media ' + st.avg + ' de 5' : 'Sin registros en los últimos ' + days + ' días.' }),
    h('p', { class: 'muted', text: 'Con varios registros se ven patrones: en qué momento pasa, qué suele haber antes y qué la mantiene. Compártelo con el equipo o la orientadora.' })));
  if (!st.total) return wrap;
  wrap.append(chartCard('¿Cuándo pasa?', 'Registros por franja del día', hbars(st.bands, {}), table(['Franja', 'Registros'], st.bands)));
  if (st.ant.length) wrap.append(chartCard('Antecedentes más frecuentes', 'Lo que pasó justo antes', hbars(st.ant, {}), table(['Antecedente', 'Veces'], st.ant)));
  if (st.cons.length) wrap.append(chartCard('Consecuencias más frecuentes', 'Lo que pasó después', hbars(st.cons, {}), table(['Consecuencia', 'Veces'], st.cons)));
  return wrap;
}
