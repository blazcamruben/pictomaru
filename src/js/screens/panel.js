import { h, pageHeader, toast, confirmDialog, modal, field, select, fmtDate, uid } from '../core/ui.js';
import { withMic } from '../core/dictation.js';
import { store, APP_VERSION } from '../core/store.js';
import { auth, ROLES } from '../core/auth.js';
import { saveFile, isNative } from '../core/native.js';
import { makePdf } from '../core/pdf.js';
import { EMOTIONS, THERMO, GOAL_BANK } from '../data/defaults.js';
import { requestRole } from '../main.js';
import { pictoImage } from '../core/picto.js';
import { abcTab, abcStats } from './abc.js';
import { habitsTab, habitsStats } from './habits.js';
import { share, placeOf, whoAmI, PLACE_LABEL } from '../core/work.js';
import { line as lineChart, hbars, chartCard, table as dataTable } from './stats.js';

const RESULTS = { 'conseguido': ['Conseguido', '#43a047'], 'con-apoyo': ['Con apoyo', '#7cb342'], 'en-proceso': ['En proceso', '#fbc02d'], 'no-conseguido': ['No conseguido', '#e57373'] };
const TYPES = { frase: 'Frases dichas', agenda: 'Actividades de agenda hechas', rutina: 'Rutinas completadas', juego: 'Partidas jugadas', emocion: 'Emociones registradas',
  estrategia: 'Estrategias de calma', historia: 'Historias leídas', practica: 'Situaciones practicadas', ayuda: 'Peticiones de ayuda', eleccion: 'Elecciones', modelado: 'Modelado', temporizador: 'Temporizadores', teclado: 'Frases escritas con teclado', 'primero-despues': 'Primero/después completados', ficha: 'Fichas ganadas', recompensa: 'Recompensas conseguidas' };
// Selector del banco de objetivos: al elegir uno rellena título, área y criterio (se pueden cambiar).
export function bankPicker(onPick) {
  const opts = [['', '— Escribir uno nuevo —'], ...Object.entries(GOAL_BANK).flatMap(([a, list]) => list.map((g, i) => [a + '|' + i, a + ' · ' + g.title]))];
  const sel = select(opts, '', { 'aria-label': 'Banco de objetivos', onchange: e => { if (!e.target.value) return; const [a, i] = e.target.value.split('|'); const g = GOAL_BANK[a][i]; onPick(g.title, a, g.criteria); } });
  return field('📚 Banco de objetivos', sel, 'Elige uno ya redactado y adáptalo si hace falta.');
}
export const AREAS = ['Comunicación', 'Autonomía', 'Emociones', 'Habilidades sociales', 'Aprendizaje', 'Conducta', 'Motricidad', 'Otra'];
let tab = 'objetivos';

let usageCat = '', evoWeeks = 8;
export function render(root) {
  const d = store.data;
  const tabs = h('div', { class: 'seg no-print', role: 'tablist', 'aria-label': 'Secciones del panel' });
  const body = h('div', { style: { marginTop: '14px' } });
  root.append(pageHeader('Seguimiento · ' + store.profile.name, 'Rol actual: ' + ROLES[auth.role].icon + ' ' + ROLES[auth.role].label + '. Los datos solo están en este dispositivo.'), tabs, body);
  function draw() {
    tabs.replaceChildren(...[['objetivos', '🎯 Objetivos'], ['observaciones', '📝 Observaciones'], ['abc', '🧭 Registro ABC'], ['habitos', '🌙 Hábitos'], ['actividad', '📊 Actividad'], ['evolucion', '📈 Evolución'], ['informe', '🖨️ Informe']].map(([v, l]) =>
      h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === v), text: l, onclick: () => { tab = v; draw(); } })));
    body.replaceChildren();
    ({ objetivos, observaciones, abc: () => abcTab(body, draw), habitos: () => habitsTab(body, draw), actividad, evolucion, informe })[tab]();
  }
  // ---------- Objetivos ----------
  function objetivos() {
    const canManage = auth.can('manage-goals'), canEval = auth.can('evaluate-goals');
    body.append(h('div', { class: 'row', style: { marginBottom: '12px' } },
      canManage ? h('button', { type: 'button', class: 'btn primary', text: '➕ Nuevo objetivo', onclick: () => editGoal() }) : h('p', { class: 'muted', text: 'Solo el rol profesional puede crear y evaluar objetivos.' })));
    if (!d.goals.length) { body.append(h('p', { class: 'empty', text: 'Todavía no hay objetivos individuales.' })); return; }
    for (const g of d.goals) {
      const last = g.logs.slice(-20), ok = g.logs.filter(l => l.result === 'conseguido').length;
      const pct = g.logs.length ? Math.round((ok + 0.5 * g.logs.filter(l => l.result === 'con-apoyo').length) / g.logs.length * 100) : 0;
      body.append(h('article', { class: 'card stack' },
        h('div', { class: 'row', style: { justifyContent: 'space-between' } }, h('div', {}, h('h2', { text: g.title }),
          h('div', { class: 'row' }, g.area ? h('span', { class: 'badge info', text: g.area }) : null, h('span', { class: 'badge ' + (g.status === 'logrado' ? 'ok' : g.status === 'pausado' ? 'warn' : ''), text: g.status }),
            h('span', { class: 'muted', text: g.logs.length + ' registros · índice de logro ' + pct + '%' }))),
          canManage ? h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn small', text: 'Editar', onclick: () => editGoal(g) }),
            h('button', { type: 'button', class: 'btn small danger', text: 'Eliminar', onclick: async () => { if (await confirmDialog('Eliminar objetivo', 'Se borrará «' + g.title + '» con todos sus registros.', 'Eliminar', true)) { d.goals = d.goals.filter(x => x !== g); store.save(); share('goal-del', { id: g.id }); draw(); } } })) : null),
        g.criteria ? h('p', {}, h('strong', { text: 'Criterio: ' }), g.criteria) : null,
        g.notes ? h('p', { class: 'muted', text: g.notes }) : null,
        h('div', { class: 'row', 'aria-label': 'Últimos registros' }, last.map(l => h('span', { title: fmtDate(l.at) + ' · ' + RESULTS[l.result][0] + (l.note ? ' · ' + l.note : ''), style: { width: '18px', height: '18px', borderRadius: '50%', background: RESULTS[l.result][1], display: 'inline-block' } })),
          last.length ? h('span', { class: 'visually-hidden', text: last.map(l => RESULTS[l.result][0]).join(', ') }) : h('span', { class: 'muted', text: 'Sin registros' })),
        canEval && g.status === 'activo' ? h('div', { class: 'row' }, Object.entries(RESULTS).map(([k, [label, color]]) => h('button', { type: 'button', class: 'btn small', style: { borderColor: color, borderWidth: '3px' }, text: label, onclick: async () => {
          const note = h('input', { maxlength: 400, name: 'n', autocomplete: 'off' });
          const r = await modal('Registrar: ' + label, field('Nota (opcional)', note), [{ label: 'Cancelar', value: null }, { label: 'Guardar', submit: true, kind: 'primary', collect: () => 'ok' }]);
          if (!r) return;
          const log = { id: uid(), at: new Date().toISOString(), result: k, note: note.value.trim(), by: auth.role, place: placeOf(), who: whoAmI() };
          g.logs.push(log); if (g.logs.length > 400) g.logs.shift();
          store.save(); share('goal-log', { goal: g.id, log }); toast('Registro guardado.'); draw();
        } }))) : null,
        g.logs.length ? h('details', {}, h('summary', { text: 'Historial (' + g.logs.length + ')' }), h('table', { class: 'data' }, h('thead', {}, h('tr', {}, h('th', { text: 'Fecha' }), h('th', { text: 'Resultado' }), h('th', { text: 'Nota' }), h('th', { text: 'Rol' }))),
          h('tbody', {}, g.logs.slice().reverse().map(l => h('tr', {}, h('td', { text: fmtDate(l.at) }), h('td', { text: RESULTS[l.result][0] }), h('td', { text: l.note }), h('td', { text: (PLACE_LABEL[l.place] ? PLACE_LABEL[l.place] + ' · ' : '') + (l.who || l.by) })))))) : null));
    }
  }
  async function editGoal(g) {
    const st = g || { title: '', area: '', notes: '', criteria: '', status: 'activo' };
    const title = h('input', { maxlength: 140, required: true, value: st.title, name: 't' });
    const area = select([['', '—'], ...AREAS.map(a => [a, a])], st.area);
    const criteria = h('input', { maxlength: 400, value: st.criteria, name: 'c', placeholder: 'Ej.: pide ayuda con pictograma en 4 de 5 ocasiones' });
    const notes = h('textarea', { maxlength: 1000, name: 'n', rows: 3 }); notes.value = st.notes;
    const status = select([['activo', 'Activo'], ['logrado', 'Logrado'], ['pausado', 'Pausado']], st.status);
    const bank = g ? null : bankPicker((t, a, c) => { title.value = t; area.value = a; criteria.value = c; });
    const r = await modal(g ? 'Editar objetivo' : 'Nuevo objetivo', h('div', { class: 'stack' }, bank, field('Objetivo', title), field('Área', area), field('Criterio de logro', criteria), field('Notas', notes), field('Estado', status)),
      [{ label: 'Cancelar', value: null }, { label: 'Guardar', submit: true, kind: 'primary', collect: () => 'ok' }]);
    if (!r || !title.value.trim()) return;
    const v = { title: title.value.trim(), area: area.value, criteria: criteria.value.trim(), notes: notes.value.trim(), status: status.value };
    v.updatedAt = new Date().toISOString();
    if (g) Object.assign(g, v); else { if (d.goals.length >= 100) return toast('Máximo de 100 objetivos.'); d.goals.push(g = { id: uid(), ...v, createdAt: v.updatedAt, createdBy: auth.role, logs: [] }); }
    store.save(); const { logs, ...def } = g; share('goal', { goal: def }); draw();
  }
  // ---------- Observaciones ----------
  function observaciones() {
    if (auth.can('add-observation')) {
      const text = h('textarea', { maxlength: 2000, rows: 3, 'aria-label': 'Nueva observación', placeholder: 'Qué ha pasado, qué ha funcionado, qué conviene probar…' });
      const goal = select([['', 'Sin objetivo concreto'], ...d.goals.map(g => [g.id, g.title])], '', { 'aria-label': 'Objetivo relacionado' });
      body.append(h('div', { class: 'card stack' }, h('h2', { text: 'Nueva observación' }), withMic(text), h('div', { class: 'row' }, goal,
        h('button', { type: 'button', class: 'btn primary', text: 'Guardar observación', onclick: () => {
          if (!text.value.trim()) return;
          const obs = { id: uid(), at: new Date().toISOString(), text: text.value.trim(), by: auth.role, goal: goal.value, place: placeOf(), who: whoAmI() };
          d.observations.unshift(obs); share('obs', { obs });
          if (d.observations.length > 500) d.observations.length = 500;
          store.save(); toast('Observación guardada.'); draw(); } }))));
    }
    if (!d.observations.length) { body.append(h('p', { class: 'empty', text: 'Sin observaciones.' })); return; }
    body.append(h('ul', { class: 'list' }, d.observations.map(o => h('li', { class: 'list-item' }, h('div', { class: 'grow' },
      h('div', { class: 'muted', text: fmtDate(o.at) + ' · ' + (PLACE_LABEL[o.place] ? PLACE_LABEL[o.place] + ' · ' : '') + (o.who || ROLES[o.by]?.label || o.by) + (o.goal ? ' · 🎯 ' + (d.goals.find(g => g.id === o.goal)?.title || '') : '') }), h('p', { style: { margin: '4px 0 0', whiteSpace: 'pre-wrap' }, text: o.text })),
      (auth.can('manage-goals') || o.by === auth.role) ? h('button', { type: 'button', class: 'btn small danger', text: 'Borrar', onclick: async () => { if (await confirmDialog('Borrar observación', '¿Seguro?', 'Borrar', true)) { d.observations = d.observations.filter(x => x !== o); store.save(); draw(); } } }) : null))));
  }
  // ---------- Actividad ----------
  function actividad() {
    const since = Date.now() - 30 * 864e5;
    const recent = d.activity.filter(a => Date.parse(a.at) >= since);
    const counts = {}; for (const a of recent) counts[a.type] = (counts[a.type] || 0) + 1;
    // Métricas de comunicación (para pruebas con usuarios y seguimiento logopédico). Solo locales.
    const mdays = Object.entries(d.metrics || {}).filter(([k]) => Date.parse(k) >= since - 864e5);
    const tot = mdays.reduce((a, [, m]) => { for (const k in m) a[k] = (a[k] || 0) + m[k]; return a; }, {});
    const per = (a, b) => (b ? (a / b).toFixed(1) : '—');
    body.append(h('div', { class: 'card' }, h('h2', { text: 'Métricas de comunicación (30 días)' }),
      tot.sentences ? h('table', { class: 'data' }, h('tbody', {},
        h('tr', {}, h('td', { text: 'Frases dichas con pictogramas' }), h('td', { text: String(tot.sentences) })),
        h('tr', {}, h('td', { text: 'Palabras por frase (media)' }), h('td', { text: per(tot.words, tot.sentences) })),
        h('tr', {}, h('td', { text: 'Cambios de categoría por frase (carga de navegación)' }), h('td', { text: per(tot.navs, tot.sentences) })),
        h('tr', {}, h('td', { text: 'Uso de vocabulario núcleo' }), h('td', { text: tot.taps ? Math.round(tot.core / tot.taps * 100) + ' %' : '—' })),
        h('tr', {}, h('td', { text: 'Palabras por minuto (aprox.)' }), h('td', { text: tot.ms ? (tot.words / (tot.ms / 60000)).toFixed(1) : '—' })),
        h('tr', {}, h('td', { text: 'Pictogramas modelados por el adulto' }), h('td', { text: String(tot.model || 0) }))))
        : h('p', { class: 'empty', text: 'Aún no hay frases registradas.' }),
      h('p', { class: 'muted', text: 'Menos cambios de categoría por frase y más palabras por minuto suelen indicar una comunicación más fluida.' })));
    const usage = Object.entries(d.usage).sort((a, b) => b[1] - a[1]);
    const boardTexts = d.board.flatMap(c => c.items.filter(i => !i.hidden).map(i => i.text || i.label));
    const unused = boardTexts.filter(t => !d.usage[t]).length;
    body.append(h('div', { class: 'card' }, h('h2', { text: 'Vocabulario' }),
      h('p', { class: 'muted', text: usage.length + ' expresiones distintas usadas · ' + unused + ' de ' + boardTexts.length + ' pictogramas del tablero aún no se han usado' }),
      usage.length ? h('table', { class: 'data' }, h('thead', {}, h('tr', {}, h('th', { text: 'Más usado' }), h('th', { text: 'Veces' }))),
        h('tbody', {}, usage.slice(0, 20).map(([t, n]) => h('tr', {}, h('td', { text: t }), h('td', { text: String(n) }))))) : h('p', { class: 'empty', text: 'Aún no hay uso registrado.' })));
    body.append(usageMap(d));
    body.append(h('div', { class: 'card' }, h('h2', { text: 'Últimos 30 días' }), h('table', { class: 'data' }, h('tbody', {},
      Object.keys(TYPES).map(t => h('tr', {}, h('td', { text: TYPES[t] }), h('td', { text: String(counts[t] || 0) })))))),
      h('div', { class: 'card' }, h('h2', { text: 'Registro reciente' }), d.activity.length ? h('table', { class: 'data' }, h('tbody', {}, d.activity.slice(0, 80).map(a => h('tr', {},
        h('td', { text: fmtDate(a.at) }), h('td', { text: TYPES[a.type] || a.type }), h('td', { text: a.detail + (a.ok === true ? ' ✓' : a.ok === false ? ' ✗' : '') }))))) : h('p', { class: 'empty', text: 'Sin actividad registrada.' })));
  }
  // Mapa de uso: el tablero tal cual, cada pictograma coloreado por las veces que se ha usado (un solo tono, de claro a oscuro).
  function usageMap(d) {
    const BANDS = [[0, 'Sin usar', 'u0'], [1, '1-2 veces', 'u1'], [3, '3-9 veces', 'u2'], [10, '10-29 veces', 'u3'], [30, '30 o más', 'u4']];
    const band = n => [...BANDS].reverse().find(b => n >= b[0]);
    const cats = d.board.filter(c => !c.hidden && c.items.some(i => !i.hidden));
    const sel = h('select', { 'aria-label': 'Categoría del mapa' }, cats.map(c => h('option', { value: c.id, text: c.emoji + ' ' + c.name })));
    sel.value = usageCat && cats.some(c => c.id === usageCat) ? usageCat : cats[0]?.id;
    const grid = h('div', { class: 'usage-map' }), summary = h('p', { class: 'muted' }), tbl = h('details', {});
    const drawMap = () => {
      usageCat = sel.value;
      const c = cats.find(x => x.id === sel.value); if (!c) return;
      const items = c.items.filter(i => !i.hidden), n = i => d.usage[i.text || i.label] || 0;
      grid.style.setProperty('--cols', Math.min(8, store.settings.columns || 5));
      grid.replaceChildren(...items.map(i => { const v = n(i), b = band(v); return h('div', { class: 'usage-cell ' + b[2], role: 'img', 'aria-label': i.label + ': ' + (v === 1 ? '1 vez' : v + ' veces') },
        h('span', { class: 'pimg-wrap' }, pictoImage(i)), h('span', { class: 'usage-label', text: i.label }), h('span', { class: 'usage-n', text: String(v) })); }));
      const used = items.filter(i => n(i) > 0).length;
      summary.textContent = used + ' de ' + items.length + ' pictogramas de «' + c.name + '» se han usado alguna vez (desde el principio).';
      tbl.replaceChildren(h('summary', { text: 'Ver los datos en tabla' }), h('table', { class: 'data' }, h('thead', {}, h('tr', {}, h('th', { text: 'Pictograma' }), h('th', { text: 'Veces' }))),
        h('tbody', {}, [...items].sort((a, b) => n(b) - n(a)).map(i => h('tr', {}, h('td', { text: i.label }), h('td', { text: String(n(i)) }))))));
    };
    sel.addEventListener('change', drawMap); drawMap();
    return h('section', { class: 'card stack', 'aria-label': 'Mapa de uso del tablero' }, h('h2', { text: '🗺️ Mapa de uso del tablero' }),
      h('p', { class: 'muted', text: 'Cada pictograma, en su sitio del tablero, con más color cuanto más se usa. Ayuda a ver qué vocabulario falta modelar y qué está mal colocado.' }),
      field('Categoría', sel), h('div', { class: 'usage-legend', 'aria-hidden': 'true' }, BANDS.map(b => h('span', { class: 'usage-key' }, h('span', { class: 'usage-swatch ' + b[2] }), b[1]))),
      grid, summary, tbl);
  }
  // ---------- Evolución ----------
  function evolucion() {
    const weeks = []; const now = new Date(); now.setHours(0, 0, 0, 0);
    const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    const nW = evoWeeks;
    body.append(h('div', { class: 'row no-print' }, field('Periodo', select([['8', 'Últimas 8 semanas'], ['12', 'Últimas 12 semanas'], ['26', 'Últimos 6 meses']], String(nW), { onchange: e => { evoWeeks = Number(e.target.value); draw(); } }))));
    for (let i = nW - 1; i >= 0; i--) { const s = new Date(monday); s.setDate(monday.getDate() - i * 7); weeks.push(s); }
    const weekOf = iso => { const t = Date.parse(iso); for (let i = weeks.length - 1; i >= 0; i--) if (t >= weeks[i].getTime()) return i; return -1; };
    const goalRows = weeks.map(() => ({ 'conseguido': 0, 'con-apoyo': 0, 'en-proceso': 0, 'no-conseguido': 0 }));
    for (const g of d.goals) for (const l of g.logs) { const w = weekOf(l.at); if (w >= 0) goalRows[w][l.result]++; }
    const actRows = weeks.map(() => ({ rutina: 0, agenda: 0, juego: 0 }));
    for (const a of d.activity) { const w = weekOf(a.at); if (w >= 0 && a.type in actRows[w]) actRows[w][a.type]++; }
    const moodRows = weeks.map(() => []);
    for (const m of d.moods) { const w = weekOf(m.at); if (w >= 0) moodRows[w].push(m.level); }
    const labels = weeks.map(w => w.getDate() + '/' + (w.getMonth() + 1));
    // Comunicación: frases y palabras con pictogramas por semana (de las métricas diarias del tablero)
    const comm = weeks.map(() => ({ s: 0, w: 0 }));
    for (const [k, m] of Object.entries(d.metrics || {})) { const w = weekOf(k + 'T12:00:00'); if (w >= 0) { comm[w].s += m.sentences || 0; comm[w].w += m.words || 0; } }
    const commPts = labels.map((l, i) => [l, comm[i].s]), wpsPts = labels.map((l, i) => [l, comm[i].s ? Math.round(comm[i].w / comm[i].s * 10) / 10 : null]);
    // Juegos: porcentaje de aciertos por semana y resumen por juego
    const gw = weeks.map(() => ({ ok: 0, n: 0 })), perGame = {};
    for (const a of d.activity) {
      if (a.type !== 'juego') continue; const w = weekOf(a.at); if (w < 0) continue;
      gw[w].n++; if (a.ok) gw[w].ok++;
      const m = /^(.*) nivel (\d+)$/.exec(a.detail) || [null, a.detail, '']; const g = perGame[m[1]] ||= { n: 0, ok: 0, lvl: '', at: '' };
      g.n++; if (a.ok) g.ok++; if (a.at >= g.at) { g.at = a.at; g.lvl = m[2]; }
    }
    const accPts = labels.map((l, i) => [l, gw[i].n ? Math.round(gw[i].ok / gw[i].n * 100) : null]);
    const gameRows = Object.entries(perGame).sort((a, b) => b[1].n - a[1].n);
    body.append(
      chartCard('💬 Frases con pictogramas por semana', 'Frases dichas con el tablero cada semana', lineChart(commPts, 'Frases por semana', ' frases'), dataTable(['Semana del', 'Frases', 'Palabras por frase'], labels.map((l, i) => [l, comm[i].s, wpsPts[i][1] ?? '—']))),
      chartCard('🧩 Palabras por frase', 'Media de cada semana: si sube, las frases son más largas', lineChart(wpsPts, 'Palabras por frase', ' palabras'), null),
      chartCard('🎮 Aciertos en los juegos por semana', 'Porcentaje de ejercicios acertados a la primera', lineChart(accPts, 'Aciertos', ' %'), dataTable(['Semana del', 'Ejercicios', 'Aciertos'], labels.map((l, i) => [l, gw[i].n, gw[i].n ? Math.round(gw[i].ok / gw[i].n * 100) + ' %' : '—']))),
      gameRows.length ? chartCard('🎮 Juegos en el periodo', 'Aciertos de cada juego (y su nivel actual)', hbars(gameRows.map(([t, g]) => [t + (g.lvl ? ' · nivel ' + g.lvl : ''), Math.round(g.ok / g.n * 100)]), { max: 100, unit: ' %' }),
        dataTable(['Juego', 'Ejercicios', 'Aciertos', 'Nivel actual'], gameRows.map(([t, g]) => [t, g.n, Math.round(g.ok / g.n * 100) + ' %', g.lvl || '—']))) : null,

      h('div', { class: 'card' }, h('h2', { text: 'Registros de objetivos por semana' }), stacked(goalRows, labels, Object.fromEntries(Object.entries(RESULTS).map(([k, [l, c]]) => [k, [l, c]])))),
      h('div', { class: 'card' }, h('h2', { text: 'Autonomía y juego por semana' }), stacked(actRows, labels, { rutina: ['Rutinas', '#168ae8'], agenda: ['Agenda', '#0fb5b9'], juego: ['Juegos', '#8a4bd0'] })),
      h('div', { class: 'card' }, h('h2', { text: 'Termómetro emocional medio por semana' }), h('table', { class: 'data' }, h('tbody', {}, moodRows.map((v, i) => h('tr', {}, h('td', { text: 'Semana del ' + labels[i] }),
        h('td', { text: v.length ? (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) + ' (' + THERMO[Math.round(v.reduce((a, b) => a + b, 0) / v.length) - 1].label + ') · ' + v.length + ' registros' : '—' })))))));
  }
  function stacked(rows, labels, keys) {
    const W = 720, H = 200, max = Math.max(1, ...rows.map(r => Object.values(r).reduce((a, b) => a + b, 0)));
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H + 28}`); svg.setAttribute('class', 'chart'); svg.setAttribute('role', 'img');
    const bw = W / rows.length;
    const desc = [];
    rows.forEach((r, i) => {
      let y = H;
      for (const [k, [label, color]] of Object.entries(keys)) {
        const v = r[k] || 0; if (!v) continue;
        const hh = v / max * H; y -= hh;
        const rect = document.createElementNS(ns, 'rect');
        rect.setAttribute('x', i * bw + 8); rect.setAttribute('width', bw - 16); rect.setAttribute('y', y); rect.setAttribute('height', hh); rect.setAttribute('fill', color);
        const t = document.createElementNS(ns, 'title'); t.textContent = labels[i] + ' · ' + label + ': ' + v; rect.append(t); svg.append(rect);
      }
      const tx = document.createElementNS(ns, 'text');
      tx.setAttribute('x', i * bw + bw / 2); tx.setAttribute('y', H + 20); tx.setAttribute('text-anchor', 'middle'); tx.setAttribute('font-size', '14'); tx.setAttribute('fill', 'currentColor'); tx.textContent = labels[i]; svg.append(tx);
      desc.push(labels[i] + ': ' + Object.entries(keys).map(([k, [l]]) => l + ' ' + (r[k] || 0)).join(', '));
    });
    svg.setAttribute('aria-label', desc.join('. '));
    return h('div', {}, svg, h('div', { class: 'legend' }, Object.values(keys).map(([l, c]) => h('span', {}, h('i', { style: { background: c } }), l))));
  }
  // ---------- Informe ----------
  function informe() {
    if (!auth.can('export-report')) { body.append(h('p', { class: 'empty', text: 'Tu rol no puede exportar informes.' })); return; }
    const period = select([['30', 'Últimos 30 días'], ['90', 'Últimos 90 días'], ['365', 'Último año'], ['0', 'Todo']], '30');
    const incl = { goals: true, obs: true, abc: true, habits: true, act: true, moods: true };
    const checks = h('div', { class: 'stack' }, [['goals', 'Objetivos y registros'], ['obs', 'Observaciones'], ['abc', 'Registro ABC de conducta'], ['habits', 'Hábitos (sueño, comidas, baño)'], ['act', 'Resumen de actividad'], ['moods', 'Emociones']].map(([k, l]) => {
      const c = h('input', { type: 'checkbox', onchange: e => (incl[k] = e.target.checked) }); c.checked = true;
      return h('label', { class: 'switch' }, c, h('span', { class: 'switch-ui', 'aria-hidden': 'true' }), h('span', { text: l }));
    }));
    const preview = h('div', { class: 'card', id: 'report-preview' });
    const build = () => buildReport(Number(period.value), incl);
    const pdf = () => makePdf([...[...build().node.children].map(el => ({ text: el.textContent.trim(), style: el.dataset.style || (el.tagName === 'P' ? 'p' : el.tagName.toLowerCase()) })),
      { text: 'Documento generado localmente. Contiene datos personales: custódialo de forma confidencial.', style: 'small' }], { title: 'Informe ' + store.profile.name, footer: 'PICTOMARU · ' + store.profile.name });
    const refresh = () => { preview.replaceChildren(build().node); };
    period.onchange = refresh; checks.addEventListener('change', refresh);
    const stamp = new Date().toISOString().slice(0, 10), name = 'pictomaru-informe-' + slugName(store.profile.name) + '-' + stamp;
    body.append(h('div', { class: 'card stack no-print' }, h('h2', { text: 'Generar informe' }), field('Periodo', period), checks,
      h('p', { class: 'muted', text: 'El informe contiene datos personales. Guárdalo y compártelo solo con personas autorizadas.' }),
      h('div', { class: 'row' },
        isNative() ? null : h('button', { type: 'button', class: 'btn primary', text: '🖨️ Imprimir', onclick: () => window.print() }),
        h('button', { type: 'button', class: 'btn' + (isNative() ? ' primary' : ''), text: '📄 Guardar informe (HTML imprimible)', onclick: () => saveFile(name + '.html', build().html, 'text/html').catch(err) }),
        h('button', { type: 'button', class: 'btn', text: '📄 PDF', onclick: () => saveFile(name + '.pdf', pdf(), 'application/pdf').catch(err) }),
        h('button', { type: 'button', class: 'btn', text: '📝 Texto (TXT)', onclick: () => saveFile(name + '.txt', build().text, 'text/plain').catch(err) }),
        h('button', { type: 'button', class: 'btn', text: '📊 Registros (CSV)', onclick: () => saveFile(name + '.csv', csv(), 'text/csv').catch(err) }))),
      preview);
    refresh();
  }
  const err = e => { if (e?.message !== 'Share canceled') toast('No se pudo guardar el archivo.', 'error'); };
  function csv() {
    const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const rows = [['tipo', 'fecha', 'objetivo/actividad', 'resultado', 'nota', 'rol']];
    for (const g of d.goals) for (const l of g.logs) rows.push(['objetivo', l.at, g.title, RESULTS[l.result][0], l.note, l.by]);
    for (const o of d.observations) rows.push(['observacion', o.at, d.goals.find(g => g.id === o.goal)?.title || '', '', o.text, o.by]);
    for (const r of d.habits.sleep) rows.push(['sueño', r.date, r.bed + '-' + r.up, '', r.wakes + ' despertares' + (r.note ? ' · ' + r.note : ''), '']);
    for (const m of d.habits.meals) rows.push(['comida', m.at, m.meal, ['Nada', 'Poco', 'La mitad', 'Todo'][m.amount], m.note, '']);
    for (const t of d.habits.toilet) rows.push(['baño', t.at, t.kind, t.result, '', '']);
    for (const r of d.abc) rows.push(['abc', r.at, r.behavior + ' (intensidad ' + r.intensity + (r.minutes ? ', ' + r.minutes + ' min' : '') + (r.place ? ', ' + r.place : '') + ')', [...r.consequences, r.consequence].filter(Boolean).join(' / '), 'Antes: ' + [...r.antecedents, r.antecedent].filter(Boolean).join(' / ') + (r.note ? ' · ' + r.note : ''), r.by]);
    for (const a of d.activity) rows.push(['actividad', a.at, TYPES[a.type] || a.type, a.ok === true ? 'ok' : a.ok === false ? 'fallo' : '', a.detail, '']);
    for (const m of d.moods) rows.push(['emocion', m.at, EMOTIONS.find(e => e.id === m.emotion)?.label || m.emotion, THERMO[m.level - 1].label, m.need + (m.note ? ' ' + m.note : ''), '']);
    return '﻿' + rows.map(r => r.map(q).join(';')).join('\r\n');
  }
  function buildReport(days, incl) {
    const since = days ? Date.now() - days * 864e5 : 0;
    const inP = iso => Date.parse(iso) >= since;
    const p = store.profile;
    const lines = [], node = h('div', { class: 'report' });
    // En pantalla el título del informe es un h2 (la pantalla ya tiene su h1); en el PDF sigue siendo el título principal.
    const add = (tag, text) => { node.append(tag === 'h1' ? h('h2', { class: 'report-title', 'data-style': 'h1', text }) : h(tag, { text })); lines.push(tag === 'h1' || tag === 'h2' ? '\n' + text.toUpperCase() : text); };
    add('h1', 'Informe de seguimiento · ' + p.name);
    add('p', 'Fecha: ' + new Date().toLocaleString('es-ES') + ' · Periodo: ' + (days ? 'últimos ' + days + ' días' : 'todo el historial') + ' · Generado por: ' + ROLES[auth.role].label + ' · PICTOMARU ' + APP_VERSION);
    if (incl.goals) {
      add('h2', 'Objetivos');
      if (!d.goals.length) add('p', 'Sin objetivos definidos.');
      for (const g of d.goals) {
        const logs = g.logs.filter(l => inP(l.at));
        const c = Object.fromEntries(Object.keys(RESULTS).map(k => [k, logs.filter(l => l.result === k).length]));
        add('h3', g.title + (g.area ? ' (' + g.area + ')' : '') + ' — ' + g.status);
        if (g.criteria) add('p', 'Criterio: ' + g.criteria);
        add('p', 'Registros en el periodo: ' + logs.length + ' · ' + Object.entries(RESULTS).map(([k, [l]]) => l + ': ' + c[k]).join(' · '));
        for (const l of logs.slice(-15)) add('p', '  • ' + fmtDate(l.at) + ' — ' + RESULTS[l.result][0] + (l.note ? ': ' + l.note : '') + (l.by ? ' [' + (ROLES[l.by]?.label || l.by) + ']' : ''));
      }
    }
    if (incl.obs) {
      add('h2', 'Observaciones');
      const obs = d.observations.filter(o => inP(o.at));
      if (!obs.length) add('p', 'Sin observaciones en el periodo.');
      for (const o of obs) add('p', fmtDate(o.at) + ' (' + (ROLES[o.by]?.label || o.by) + '): ' + o.text);
    }
    if (incl.abc) {
      add('h2', 'Registro ABC de conducta');
      const st = abcStats(d.abc, days || 36500);
      if (!st.total) add('p', 'Sin registros ABC en el periodo.');
      else {
        add('p', 'Registros: ' + st.total + ' · intensidad media ' + st.avg + ' de 5 · por franja: ' + st.bands.map(([l, n]) => l + ' ' + n).join(', '));
        if (st.ant.length) add('p', 'Antecedentes más frecuentes: ' + st.ant.map(([l, n]) => l + ' (' + n + ')').join(', '));
        if (st.cons.length) add('p', 'Consecuencias más frecuentes: ' + st.cons.map(([l, n]) => l + ' (' + n + ')').join(', '));
        for (const r of st.rs.slice(0, 15)) add('p', '  • ' + fmtDate(r.at) + (r.place ? ' · ' + r.place : '') + ' — A: ' + ([...r.antecedents, r.antecedent].filter(Boolean).join('; ') || '—') + ' · B: ' + r.behavior + ' (int. ' + r.intensity + ') · C: ' + ([...r.consequences, r.consequence].filter(Boolean).join('; ') || '—'));
      }
    }
    if (incl.habits) {
      const hs = habitsStats(d.habits, Math.min(days || 30, 90));
      if (hs.nights || hs.meals || hs.toilet) {
        add('h2', 'Hábitos (últimos ' + Math.min(days || 30, 90) + ' días)');
        if (hs.nights) add('p', 'Sueño: ' + hs.nights + ' noches registradas, media ' + hs.avgSleep + ' h y ' + hs.wakes + ' despertares por noche.');
        if (hs.meals) add('p', 'Comidas: ' + hs.mealRows.filter(r => r[1]).map(r => r[0] + ' ' + r[2] + ' % (' + r[1] + ')').join(', ') + ' — porcentaje medio de «Todo».');
        if (hs.toilet) add('p', 'Baño: ' + hs.toilet + ' registros; ' + hs.toiletRows.map(r => r[0].toLowerCase() + ' ' + r[1]).join(', ') + ' (' + hs.toiletPct + ' % en el váter u orinal).');
      }
    }
    if (incl.act) {
      add('h2', 'Actividad');
      const c = {}; for (const a of d.activity) if (inP(a.at)) c[a.type] = (c[a.type] || 0) + 1;
      for (const t of Object.keys(TYPES)) if (c[t]) add('p', TYPES[t] + ': ' + c[t]);
      if (!Object.keys(c).length) add('p', 'Sin actividad registrada en el periodo.');
      const mt = Object.entries(d.metrics || {}).filter(([k]) => Date.parse(k + 'T23:59:59') >= since).reduce((a, [, m]) => { for (const k in m) a[k] = (a[k] || 0) + m[k]; return a; }, {});
      if (mt.sentences) add('p', 'Comunicación con pictogramas: ' + mt.sentences + ' frases · ' + (mt.words / mt.sentences).toFixed(1) + ' palabras por frase · ' + (mt.navs / mt.sentences).toFixed(1) + ' cambios de categoría por frase · núcleo ' + (mt.taps ? Math.round(mt.core / mt.taps * 100) : 0) + ' % de los toques' + (mt.model ? ' · ' + mt.model + ' pictogramas modelados por adultos' : '') + '.');
      add('p', 'Nivel de lenguaje actual: ' + store.settings.langLevel + ' de 5.');
      const pg = {}; for (const a of d.activity) if (a.type === 'juego' && inP(a.at)) { const m = /^(.*) nivel (\d+)$/.exec(a.detail) || [null, a.detail, '']; const g = pg[m[1]] ||= { n: 0, ok: 0, lvl: '', at: '' }; g.n++; if (a.ok) g.ok++; if (a.at >= g.at) { g.at = a.at; g.lvl = m[2]; } }
      const gl = Object.entries(pg).sort((a, b) => b[1].n - a[1].n);
      add('p', gl.length ? 'Juegos (aciertos a la primera y nivel actual): ' + gl.map(([t, g]) => t + ' ' + Math.round(g.ok / g.n * 100) + ' %' + (g.lvl ? ' (nivel ' + g.lvl + ')' : '')).join(' · ') + '. Estrellas: ' + store.data.games.stars + '.' : 'Sin juegos en el periodo. Estrellas: ' + store.data.games.stars + '.');
    }
    if (incl.moods) {
      add('h2', 'Emociones');
      const ms = d.moods.filter(m => inP(m.at));
      if (!ms.length) add('p', 'Sin registros emocionales en el periodo.');
      else {
        const c = {}; for (const m of ms) c[m.emotion] = (c[m.emotion] || 0) + 1;
        add('p', 'Registros: ' + ms.length + ' · Termómetro medio: ' + (ms.reduce((a, b) => a + b.level, 0) / ms.length).toFixed(1) + ' (1 muy bien – 5 muy mal)');
        add('p', Object.entries(c).sort((a, b) => b[1] - a[1]).map(([e, n]) => (EMOTIONS.find(x => x.id === e)?.label || e) + ': ' + n).join(' · '));
      }
    }
    const text = lines.join('\n');
    const esc = s => s.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
    const html = '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc('Informe ' + p.name) +
      '</title><style>body{font-family:system-ui,sans-serif;max-width:820px;margin:24px auto;padding:0 16px;line-height:1.45;color:#111}h1{font-size:1.5rem}h2{margin-top:1.6em;border-bottom:2px solid #0fb5b9}h3{margin-bottom:.2em}p{margin:.3em 0}@media print{body{margin:0}}</style></head><body>' +
      [...node.children].map(el => '<' + el.tagName.toLowerCase() + '>' + esc(el.textContent) + '</' + el.tagName.toLowerCase() + '>').join('\n') +
      '<p style="margin-top:2em;color:#555;font-size:.85em">Documento generado localmente. Contiene datos personales: custódialo de forma confidencial.</p></body></html>';
    return { node, text, html };
  }
  draw();
  void requestRole;
}
const slugName = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 30);
