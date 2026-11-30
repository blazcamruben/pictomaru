// Gráficas del aula: frases por día (toda el aula), y por alumno frases, asistencia, índice de logro y emociones.
// SVG hecho a mano (sin bibliotecas), con tooltip al pasar/tocar y tabla de datos accesible debajo de cada gráfica.
import { h, pageHeader, select, todayKey } from '../core/ui.js';
import { store } from '../core/store.js';
import { EMOTIONS } from '../data/defaults.js';

const NS = 'http://www.w3.org/2000/svg', BLUE = '#257de0';
const svg = (tag, attrs = {}, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); e.append(...kids); return e; };
let days = 14;

export function table(head, rows) {
  return h('details', {}, h('summary', { text: 'Ver los datos en tabla' }),
    h('table', { class: 'data' }, h('thead', {}, h('tr', {}, head.map(t => h('th', { text: t })))), h('tbody', {}, rows.map(r => h('tr', {}, r.map(c => h('td', { text: String(c) })))))));
}
export function chartCard(title, sub, chart, tbl) { return h('section', { class: 'card stack', 'aria-label': title }, h('h2', { style: { margin: 0 }, text: title }), sub ? h('p', { class: 'muted', style: { margin: 0 }, text: sub }) : null, chart, tbl); }
// Barras horizontales (una medida, un color): nombre a la izquierda, valor al final de la barra.
export function hbars(rows, { max, unit = '' }) {
  const W = 640, row = 34, L = 150, R = 60, H = rows.length * row + 10;
  const top = max ?? Math.max(1, ...rows.map(r => r[1]));
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', role: 'img', 'aria-label': rows.map(r => r[0] + ' ' + r[1] + unit).join(', ') });
  rows.forEach(([name, v], i) => {
    const y = 5 + i * row, w = Math.max(v > 0 ? 3 : 0, (W - L - R) * (v / top));
    const g = svg('g', {}, svg('title', {}, document.createTextNode(name + ': ' + v + unit)));
    g.append(svg('rect', { x: L, y: y + 6, width: W - L - R, height: row - 12, fill: 'transparent' }),
      svg('rect', { x: L, y: y + 8, width: w, height: row - 16, rx: 4, fill: BLUE }),
      svg('text', { x: L - 8, y: y + row / 2 + 5, 'text-anchor': 'end', 'font-size': 15, fill: 'currentColor' }, document.createTextNode(name.length > 18 ? name.slice(0, 17) + '…' : name)),
      svg('text', { x: L + w + 6, y: y + row / 2 + 5, 'font-size': 14, fill: 'currentColor', opacity: 0.75 }, document.createTextNode(v + unit)));
    s.append(g);
  });
  return s;
}
// Línea de una serie con puntos (≥ 8 px) y tooltip por punto.
export function line(points, label = 'Frases por día', unit = ' frases') {
  const W = 640, H = 220, L = 40, B = 30, T = 14, R = 14, max = Math.max(1, ...points.map(p => p[1] || 0));
  const x = i => L + (W - L - R) * (points.length === 1 ? 0.5 : i / (points.length - 1)), y = v => T + (H - T - B) * (1 - v / max);
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', role: 'img', 'aria-label': label + ': ' + points.map(p => p[0] + ' ' + (p[1] ?? 'sin dato')).join(', ') });
  for (const f of [0, 0.5, 1]) s.append(svg('line', { x1: L, x2: W - R, y1: y(max * f), y2: y(max * f), stroke: 'currentColor', 'stroke-opacity': 0.12 }),
    svg('text', { x: L - 6, y: y(max * f) + 4, 'text-anchor': 'end', 'font-size': 12, fill: 'currentColor', opacity: 0.6 }, document.createTextNode(String(Math.round(max * f)))));
  s.append(svg('polyline', { points: points.map((p, i) => p[1] == null ? '' : x(i) + ',' + y(p[1])).filter(Boolean).join(' '), fill: 'none', stroke: BLUE, 'stroke-width': 2, 'stroke-linejoin': 'round' }));
  points.forEach((p, i) => {
    if (p[1] == null) { if (i % Math.ceil(points.length / 7) === 0 || i === points.length - 1) s.append(svg('text', { x: x(i), y: H - 8, 'text-anchor': 'middle', 'font-size': 12, fill: 'currentColor', opacity: 0.6 }, document.createTextNode(p[0]))); return; }
    const g = svg('g', {}, svg('title', {}, document.createTextNode(p[0] + ': ' + p[1] + unit)));
    g.append(svg('circle', { cx: x(i), cy: y(p[1]), r: 12, fill: 'transparent' }), svg('circle', { cx: x(i), cy: y(p[1]), r: 4, fill: BLUE, stroke: 'var(--bg, #fff)', 'stroke-width': 2 }));
    s.append(g);
    if (i % Math.ceil(points.length / 7) === 0 || i === points.length - 1) s.append(svg('text', { x: x(i), y: H - 8, 'text-anchor': 'middle', 'font-size': 12, fill: 'currentColor', opacity: 0.6 }, document.createTextNode(p[0])));
  });
  return s;
}

export async function collect(ids, nDays) {
  const keys = []; for (let i = nDays - 1; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); keys.push(todayKey(d)); }
  const since = Date.now() - nDays * 864e5, per = [];
  const perDay = Object.fromEntries(keys.map(k => [k, 0]));
  for (const id of ids) {
    const p = store.meta.profiles.find(x => x.id === id); if (!p) continue;
    const d = await store.loadProfileData(id);
    let frases = 0; for (const k of keys) { const n = d.metrics[k]?.sentences || 0; frases += n; perDay[k] += n; }
    const att = keys.map(k => d.attendance[k]).filter(Boolean), pres = att.filter(v => v !== 'ausente').length;
    const logs = d.goals.flatMap(g => g.logs).filter(l => Date.parse(l.at) >= since);
    const logro = logs.length ? Math.round(logs.reduce((a, l) => a + (l.result === 'conseguido' ? 1 : l.result === 'con-apoyo' ? 0.5 : 0), 0) / logs.length * 100) : null;
    const moods = {}; for (const m of d.moods.filter(m => Date.parse(m.at) >= since)) moods[m.emotion] = (moods[m.emotion] || 0) + 1;
    per.push({ name: p.name, frases, asistencia: att.length ? Math.round(pres / att.length * 100) : null, diasLista: att.length, logro, registros: logs.length, moods });
  }
  return { keys, perDay, per };
}

export function render(root, [cid]) {
  const c = store.meta.classes.find(x => x.id === cid);
  const ids = c ? c.students : store.meta.profiles.map(p => p.id);
  const body = h('div', { class: 'stack' });
  const per = select([[7, 'Últimos 7 días'], [14, 'Últimos 14 días'], [30, 'Últimos 30 días'], [90, 'Últimos 90 días']], days, { 'aria-label': 'Periodo', onchange: e => { days = Number(e.target.value); draw(); } });
  root.append(pageHeader('📈 Gráficas · ' + (c ? c.emoji + ' ' + c.name : 'todos los alumnos'), ids.length + (ids.length === 1 ? ' alumno' : ' alumnos'), per, h('a', { class: 'btn', href: '#/class', text: 'Panel de clase' })), body);
  async function draw() {
    body.replaceChildren(h('p', { class: 'muted', text: 'Calculando…' }));
    const { keys, perDay, per: rows } = await collect(ids, days);
    if (!rows.length) return body.replaceChildren(h('p', { class: 'empty', text: 'No hay alumnos en esta aula.' }));
    const lab = k => { const d = new Date(k + 'T12:00'); return d.getDate() + '/' + (d.getMonth() + 1); };
    const pts = keys.map(k => [lab(k), perDay[k]]);
    const att = rows.filter(r => r.asistencia !== null), lg = rows.filter(r => r.logro !== null);
    const emoIds = EMOTIONS.filter(e => rows.some(r => r.moods[e.id])).map(e => e);
    body.replaceChildren(
      chartCard('Frases con pictogramas por día', 'Suma de toda el aula', line(pts), table(['Día', 'Frases'], pts)),
      chartCard('Frases por alumno', 'Total del periodo', hbars(rows.map(r => [r.name, r.frases]), {}), table(['Alumno', 'Frases'], rows.map(r => [r.name, r.frases]))),
      chartCard('Asistencia', att.length ? 'Porcentaje de días con lista pasada en que vino (o llegó tarde)' : 'Todavía no se ha pasado lista en este periodo', att.length ? hbars(att.map(r => [r.name, r.asistencia]), { max: 100, unit: ' %' }) : null, att.length ? table(['Alumno', 'Asistencia', 'Días con lista'], att.map(r => [r.name, r.asistencia + ' %', r.diasLista])) : null),
      chartCard('Índice de logro de objetivos', lg.length ? 'Conseguido = 100, con apoyo = 50, en proceso o no conseguido = 0' : 'Sin registros de objetivos en este periodo', lg.length ? hbars(lg.map(r => [r.name, r.logro]), { max: 100, unit: ' %' }) : null, lg.length ? table(['Alumno', 'Logro', 'Registros'], lg.map(r => [r.name, r.logro + ' %', r.registros])) : null),
      chartCard('Emociones registradas', emoIds.length ? 'Número de veces en el periodo' : 'Sin emociones registradas en este periodo', emoIds.length ? h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'data' },
        h('thead', {}, h('tr', {}, h('th', { text: 'Alumno' }), ...emoIds.map(e => h('th', { text: e.emoji + ' ' + e.label })))),
        h('tbody', {}, rows.map(r => h('tr', {}, h('td', { text: r.name }), ...emoIds.map(e => h('td', { text: String(r.moods[e.id] || 0) }))))))) : null, null));
  }
  draw();
}
