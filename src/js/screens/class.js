// Panel de clase: varios alumnos en la misma tablet. Resumen de cada uno, registro rápido de objetivos
// y observaciones sin cambiar de perfil, e informes de la clase (PDF y CSV) para tutorías y orientación.
import { h, pageHeader, toast, modal, field, select, fmtDate, todayKey, uid, confirmDialog } from '../core/ui.js';
import { store, APP_VERSION } from '../core/store.js';
import { auth, ROLES } from '../core/auth.js';
import { saveFile } from '../core/native.js';
import { makePdf } from '../core/pdf.js';
import { EMOTIONS, THERMO, AGE_PRESETS } from '../data/defaults.js';
import { itemsForDate } from './agenda.js';

const RESULTS = { 'conseguido': ['Conseguido', '#43a047'], 'con-apoyo': ['Con apoyo', '#7cb342'], 'en-proceso': ['En proceso', '#fbc02d'], 'no-conseguido': ['No conseguido', '#e57373'] };
let days = 7, aula = '';
const CLASS_EMOJIS = ['🏫', '🎒', '🌈', '🐢', '🦉', '🚀', '🌻', '🐬', '⭐', '🎨'];

export function summarize(meta, d, nDays) {
  const since = Date.now() - nDays * 864e5;
  const inP = iso => Date.parse(iso) >= since;
  const m = Object.entries(d.metrics || {}).filter(([k]) => Date.parse(k + 'T23:59:59') >= since).reduce((a, [, x]) => { for (const k in x) a[k] = (a[k] || 0) + x[k]; return a; }, {});
  const act = d.activity.filter(a => inP(a.at));
  const count = t => act.filter(a => a.type === t).length;
  const moods = d.moods.filter(x => inP(x.at));
  const logs = d.goals.flatMap(g => g.logs.filter(l => inP(l.at)).map(l => ({ ...l, goal: g.title })));
  const score = logs.length ? Math.round(logs.reduce((a, l) => a + (l.result === 'conseguido' ? 1 : l.result === 'con-apoyo' ? 0.5 : 0), 0) / logs.length * 100) : null;
  const today = itemsForDateFor(d, new Date()), done = new Set(d.agendaDone[todayKey()] || []);
  const last = d.activity[0]?.at || null;
  return {
    name: meta.name, avatar: meta.avatar, sentences: m.sentences || 0, wps: m.sentences ? (m.words / m.sentences).toFixed(1) : '—',
    core: m.taps ? Math.round(m.core / m.taps * 100) : null, navs: m.sentences ? (m.navs / m.sentences).toFixed(1) : '—',
    agendaToday: today.length ? done.size + '/' + today.length : '—', agendaDone: count('agenda'), routines: count('rutina'), games: count('juego'), practice: count('practica'),
    moods: moods.length, moodAvg: moods.length ? (moods.reduce((a, x) => a + x.level, 0) / moods.length).toFixed(1) : '—', lastMood: d.moods[0] || null,
    goalsActive: d.goals.filter(g => g.status === 'activo').length, goalsDone: d.goals.filter(g => g.status === 'logrado').length, logs: logs.length, score,
    observations: d.observations.filter(o => inP(o.at)).length, last, goals: d.goals, obsList: d.observations.filter(o => inP(o.at)), logList: logs
  };
}
// La agenda de otro perfil se calcula con sus propios datos (itemsForDate usa el perfil activo).
function itemsForDateFor(d, date) {
  if (d === store.data) return itemsForDate(date);
  const key = todayKey(date), dow = date.getDay();
  return d.agenda.filter(a => a.date ? a.date === key : a.days.includes(dow));
}

export function render(root) {
  if (aula && !store.meta.classes.some(c => c.id === aula)) aula = '';
  const cur = () => store.meta.classes.find(c => c.id === aula) || null;
  const students = () => cur() ? store.meta.profiles.filter(p => cur().students.includes(p.id)) : store.meta.profiles;
  const canManage = auth.can('manage-classes');
  const tabs = h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Aulas' },
    [['', '👥 Todos'], ...store.meta.classes.map(c => [c.id, c.emoji + ' ' + c.name])].map(([id, l]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(id === aula), text: l,
      onclick: () => { aula = id; root.replaceChildren(); render(root); } })));
  const aulaBar = h('div', { class: 'card row', style: { alignItems: 'center' } },
    store.meta.classes.length ? h('div', { class: 'grow' }, tabs) : h('p', { class: 'grow muted', style: { margin: 0 }, text: canManage ? 'Aún no hay aulas. Crea una para agrupar a tus alumnos.' : 'Aún no hay aulas.' }),
    canManage ? h('button', { type: 'button', class: 'btn primary', text: '➕ Crear aula', onclick: () => editClass(null) }) : null,
    canManage && cur() ? h('button', { type: 'button', class: 'btn', text: '✏️ Editar aula', onclick: () => editClass(cur()) }) : null,
    cur() && auth.can('edit-content') ? h('button', { type: 'button', class: 'btn', text: '📤 Repartir al aula', onclick: () => shareToClass(cur()) }) : null);
  const grid = h('div', { class: 'tiles', style: { gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))' } });
  const per = select([[1, 'Hoy'], [7, 'Últimos 7 días'], [30, 'Últimos 30 días'], [90, 'Trimestre (90 días)']], days, { 'aria-label': 'Periodo', onchange: e => { days = Number(e.target.value); draw(); } });
  root.append(pageHeader(cur() ? cur().emoji + ' ' + cur().name : 'Panel de clase', students().length + ' alumnos · rol: ' + ROLES[auth.role].icon + ' ' + ROLES[auth.role].label,
    per, h('button', { type: 'button', class: 'btn', text: '📄 Informe de la clase (PDF)', onclick: () => classReport('pdf') }),
    h('button', { type: 'button', class: 'btn', text: '📊 CSV', onclick: () => classReport('csv') }),
    null), aulaBar, grid);
  async function draw() {
    grid.replaceChildren(h('p', { class: 'muted', text: 'Cargando…' }));
    const cards = [];
    if (!students().length) return grid.replaceChildren(h('p', { class: 'empty', text: 'Esta aula no tiene alumnos todavía. Pulsa «Editar aula» para añadirlos.' }));
    for (const p of students()) {
      const d = await store.loadProfileData(p.id), s = summarize(p, d, days);
      const em = s.lastMood ? EMOTIONS.find(e => e.id === s.lastMood.emotion) : null;
      const current = p.id === store.meta.active;
      cards.push(h('article', { class: 'card stack', style: { marginBottom: 0 }, 'aria-label': 'Alumno ' + p.name },
        h('div', { class: 'row' }, h('span', { class: 'avatar big', 'aria-hidden': 'true', text: p.avatar }),
          h('div', { class: 'grow' }, h('h2', { style: { margin: 0 }, text: p.name }), h('span', { class: 'muted', text: s.last ? 'Último uso: ' + fmtDate(s.last) : 'Sin actividad' })),
          current ? h('span', { class: 'badge ok', text: 'En uso' }) : null),
        h('table', { class: 'data' }, h('tbody', {},
          h('tr', {}, h('td', { text: '💬 Frases' }), h('td', { text: s.sentences + (s.sentences ? ' · ' + s.wps + ' palabras/frase' : '') })),
          h('tr', {}, h('td', { text: '🎯 Núcleo' }), h('td', { text: s.core === null ? '—' : s.core + ' % de los toques' })),
          h('tr', {}, h('td', { text: '📅 Agenda hoy' }), h('td', { text: s.agendaToday })),
          h('tr', {}, h('td', { text: '🪜 Rutinas · 🧩 Juegos' }), h('td', { text: s.routines + ' · ' + s.games })),
          h('tr', {}, h('td', { text: '😊 Última emoción' }), h('td', { text: em ? em.emoji + ' ' + em.label + ' (' + THERMO[s.lastMood.level - 1].label.toLowerCase() + ') · ' + fmtDate(s.lastMood.at) : '—' })),
          h('tr', {}, h('td', { text: '📈 Objetivos' }), h('td', { text: s.goalsActive + ' activos · ' + s.logs + ' registros' + (s.score === null ? '' : ' · logro ' + s.score + ' %') })))),
        h('div', { class: 'row' },
          !current ? h('button', { type: 'button', class: 'btn small', text: 'Usar este perfil', onclick: async () => { await store.switchProfile(p.id); toast('Perfil: ' + p.name); } }) : null,
          auth.can('evaluate-goals') || auth.can('add-observation') ? h('button', { type: 'button', class: 'btn small primary', text: '✍️ Registro rápido', onclick: () => quickLog(p, d) }) : null,
          h('a', { class: 'btn small', href: '#/diary/' + p.id, text: '📒 Cuaderno', 'aria-label': 'Cuaderno de ' + p.name }),
          h('button', { type: 'button', class: 'btn small', text: '📄 Informe PDF', 'aria-label': 'Informe PDF de ' + p.name, onclick: () => studentPdf(p, d) }))));
    }
    grid.replaceChildren(...cards);
  }
  // Registro de un objetivo o una observación de cualquier alumno, sin cambiar el perfil activo.
  async function quickLog(p, d) {
    const active = d.goals.filter(g => g.status === 'activo');
    let result = null;
    const goalSel = select([['', active.length ? '— Elige un objetivo —' : 'Este alumno no tiene objetivos activos'], ...active.map(g => [g.id, g.title])], '');
    const resBtns = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Resultado' }, Object.entries(RESULTS).map(([k, [l]]) => h('button', { type: 'button', role: 'radio', 'aria-checked': 'false', text: l,
      onclick: e => { result = k; resBtns.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(b === e.currentTarget))); } })));
    const note = h('textarea', { rows: 3, maxlength: 2000, name: 'nota' });
    const ok = await modal('Registro rápido · ' + p.name, h('div', { class: 'stack' },
      auth.can('evaluate-goals') ? field('Objetivo', goalSel) : null, auth.can('evaluate-goals') ? h('div', { class: 'field' }, h('span', { class: 'field-label', text: 'Resultado' }), resBtns) : null,
      field('Nota u observación', note, 'Si eliges objetivo y resultado, la nota acompaña al registro. Si no, se guarda como observación.')),
      [{ label: 'Cancelar', value: null }, { label: 'Guardar', submit: true, kind: 'primary', collect: () => 'ok' }]);
    if (!ok) return;
    const text = note.value.trim(), by = auth.role;
    if (goalSel.value && result) {
      await store.updateProfileData(p.id, data => { const g = data.goals.find(x => x.id === goalSel.value); if (g) { g.logs.push({ at: new Date().toISOString(), result, note: text, by }); if (g.logs.length > 400) g.logs.shift(); } });
      toast('Registro guardado para ' + p.name + '.');
    } else if (text) {
      await store.updateProfileData(p.id, data => { data.observations.unshift({ id: uid(), at: new Date().toISOString(), text, by, goal: goalSel.value }); });
      toast('Observación guardada para ' + p.name + '.');
    } else return toast('Elige objetivo y resultado, o escribe una observación.', 'warn');
    draw();
  }
  function header(title) {
    return [{ text: title, style: 'h1' }, { text: 'Periodo: ' + ({ 1: 'hoy', 7: 'últimos 7 días', 30: 'últimos 30 días', 90: 'últimos 90 días' })[days] + ' · Fecha: ' + new Date().toLocaleString('es-ES') + ' · Generado por: ' + ROLES[auth.role].label + ' · PICTOMARU ' + APP_VERSION, style: 'small' }];
  }
  function studentBlocks(s) {
    const b = [{ text: s.name, style: 'h2' },
      { text: 'Comunicación: ' + s.sentences + ' frases con pictogramas' + (s.sentences ? ', ' + s.wps + ' palabras por frase, ' + s.navs + ' cambios de categoría por frase' : '') + (s.core !== null ? ', núcleo ' + s.core + ' % de los toques' : '') + '.', style: 'p' },
      { text: 'Autonomía y aprendizaje: ' + s.agendaDone + ' actividades de agenda hechas, ' + s.routines + ' rutinas completadas, ' + s.games + ' partidas, ' + s.practice + ' prácticas.', style: 'p' },
      { text: 'Emociones: ' + s.moods + ' registros' + (s.moods ? ', termómetro medio ' + s.moodAvg + ' (1 muy bien – 5 muy mal)' : '') + '.', style: 'p' },
      { text: 'Objetivos: ' + s.goalsActive + ' activos, ' + s.goalsDone + ' logrados, ' + s.logs + ' registros en el periodo' + (s.score !== null ? ', índice de logro ' + s.score + ' %' : '') + '.', style: 'p' }];
    for (const g of s.goals.filter(g => g.status !== 'pausado')) {
      const logs = s.logList.filter(l => l.goal === g.title);
      b.push({ text: '• ' + g.title + (g.area ? ' (' + g.area + ')' : '') + ' — ' + g.status + (g.criteria ? '. Criterio: ' + g.criteria : ''), style: 'h3' });
      if (logs.length) b.push({ text: logs.slice(-8).map(l => fmtDate(l.at) + ': ' + RESULTS[l.result][0] + (l.note ? ' (' + l.note + ')' : '') + ' [' + (ROLES[l.by]?.label || l.by) + ']').join(' · '), style: 'small' });
    }
    if (s.obsList.length) { b.push({ text: 'Observaciones', style: 'h3' }); for (const o of s.obsList.slice(0, 15)) b.push({ text: fmtDate(o.at) + ' (' + (ROLES[o.by]?.label || o.by) + '): ' + o.text, style: 'p' }); }
    return b;
  }
  const stamp = () => new Date().toISOString().slice(0, 10);
  const fail = e => { if (!/cancel/i.test(e?.message || '')) toast('No se pudo guardar el archivo.', 'error'); };
  async function studentPdf(p, d) {
    const s = summarize(p, d, days);
    const blocks = [...header('Informe de seguimiento · ' + p.name), ...studentBlocks(s),
      { text: 'Documento generado localmente. Contiene datos personales: custódialo de forma confidencial.', style: 'small' }];
    await saveFile('informe-' + p.name.replace(/[^\w-]+/g, '_') + '-' + stamp() + '.pdf', makePdf(blocks, { title: 'Informe ' + p.name, footer: 'PICTOMARU · ' + p.name }), 'application/pdf').catch(fail);
  }
  async function classReport(kind) {
    const rows = [];
    for (const p of students()) rows.push(summarize(p, await store.loadProfileData(p.id), days));
    const label = cur() ? cur().name : 'clase', slug = label.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-');
    if (kind === 'csv') {
      const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
      const head = ['alumno', 'frases', 'palabras_por_frase', 'cambios_categoria_por_frase', 'nucleo_%', 'agenda_hechas', 'rutinas', 'juegos', 'practicas', 'registros_emocion', 'termometro_medio', 'objetivos_activos', 'objetivos_logrados', 'registros_objetivos', 'indice_logro_%', 'observaciones'];
      const lines = rows.map(s => [s.name, s.sentences, s.wps, s.navs, s.core ?? '', s.agendaDone, s.routines, s.games, s.practice, s.moods, s.moodAvg, s.goalsActive, s.goalsDone, s.logs, s.score ?? '', s.observations]);
      return saveFile('clase-' + slug + '-' + stamp() + '.csv', '﻿' + [head, ...lines].map(r => r.map(q).join(';')).join('\r\n'), 'text/csv').catch(fail);
    }
    const blocks = [...header(cur() ? 'Informe del aula ' + cur().name : 'Informe de la clase'), { text: 'Resumen (' + rows.length + ' alumnos)', style: 'h2' }];
    for (const s of rows) blocks.push({ text: '• ' + s.name + ': ' + s.sentences + ' frases · ' + s.agendaDone + ' agenda · ' + s.routines + ' rutinas · ' + s.goalsActive + ' objetivos activos' + (s.score !== null ? ' · logro ' + s.score + ' %' : '') + (s.moods ? ' · termómetro ' + s.moodAvg : ''), style: 'p' });
    for (const s of rows) blocks.push(...studentBlocks(s));
    blocks.push({ text: 'Documento generado localmente. Contiene datos personales de varios alumnos: compártelo solo con el equipo docente y las familias autorizadas.', style: 'small' });
    await saveFile('informe-' + slug + '-' + stamp() + '.pdf', makePdf(blocks, { title: 'Informe ' + label, footer: 'PICTOMARU · ' + label }), 'application/pdf').catch(fail);
  }
  // Repartir una rutina, historia, actividad de agenda o categoría del perfil en uso a todos los alumnos del aula.
  async function shareToClass(c) {
    const src = store.data, KINDS = { routine: ['🪜 Rutina', src.routines, x => x.emoji + ' ' + x.name], story: ['📖 Historia social', src.stories, x => x.emoji + ' ' + x.title],
      agenda: ['📅 Actividad de la agenda', src.agenda, x => x.emoji + ' ' + x.title + (x.time ? ' · ' + x.time : '')], category: ['🗂️ Categoría del tablero', src.board.filter(b => !b.core), x => x.emoji + ' ' + x.name + ' (' + x.items.length + ')'] };
    const kindSel = select(Object.entries(KINDS).map(([k, [l]]) => [k, l]), 'routine', { 'aria-label': 'Qué repartir' });
    const itemSel = h('select', { 'aria-label': 'Contenido' });
    const fill = () => { const [, list, lab] = KINDS[kindSel.value]; itemSel.replaceChildren(...(list.length ? list.map(x => h('option', { value: x.id, text: lab(x) })) : [h('option', { value: '', text: 'No hay contenido de este tipo' })])); };
    kindSel.onchange = fill; fill();
    const targets = c.students.filter(s => s !== store.meta.active);
    const ok = await modal('Repartir al aula ' + c.name, h('div', { class: 'stack' },
      h('p', { class: 'muted', text: 'Se copia desde el perfil en uso (' + store.profile.name + ') a ' + targets.length + ' alumnos del aula, con sus fotos y audios. Si ya se repartió antes, se actualiza.' }),
      field('Qué', kindSel), field('Contenido', itemSel)), [{ label: 'Cancelar', value: null }, { label: '📤 Repartir', submit: true, kind: 'primary', collect: () => 'ok' }]);
    if (!ok || !itemSel.value) return;
    if (!targets.length) return toast('No hay otros alumnos en esta aula.', 'warn');
    const obj = KINDS[kindSel.value][1].find(x => x.id === itemSel.value);
    try {
      const r = await store.shareContent(targets, kindSel.value, obj);
      toast('Repartido a ' + r.n + (r.n === 1 ? ' alumno' : ' alumnos') + (r.full ? ' (' + r.full + ' sin espacio)' : '') + '.');
      draw();
    } catch (e) { toast(e.message || 'No se pudo repartir.', 'error'); }
  }
  // Crear o editar un aula: nombre, icono, alumnos existentes y alta rápida de alumnos nuevos (uno por línea).
  async function editClass(c) {
    const st = { emoji: c?.emoji || '🏫' };
    const name = h('input', { maxlength: 40, required: true, name: 'aula', autocomplete: 'off', value: c?.name || '' });
    const em = h('div', { class: 'emoji-pick', role: 'group', 'aria-label': 'Icono del aula' }, CLASS_EMOJIS.map(e => h('button', { type: 'button', text: e, 'aria-label': 'Icono ' + e, 'aria-pressed': String(st.emoji === e),
      onclick: ev => { st.emoji = e; em.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === ev.currentTarget))); } })));
    const checks = store.meta.profiles.map(p => { const i = h('input', { type: 'checkbox', value: p.id }); i.checked = !!c?.students.includes(p.id);
      return h('label', { class: 'switch' }, i, h('span', { class: 'switch-ui', 'aria-hidden': 'true' }), h('span', { text: p.avatar + ' ' + p.name })); });
    const canCreate = auth.can('create-profiles');
    const news = h('textarea', { rows: 4, maxlength: 1200, name: 'nuevos', placeholder: 'Lucía\nMarco\nAisha' });
    const age = select(Object.entries(AGE_PRESETS).map(([k, v]) => [k, v.label]), 'infantil', { 'aria-label': 'Grupo de edad de los alumnos nuevos' });
    const r = await modal(c ? 'Editar aula' : 'Crear aula', h('div', { class: 'stack' }, field('Nombre del aula', name, 'Por ejemplo: 2º B, Aula TEA, Taller de mañana.'),
      h('div', { class: 'field' }, h('span', { class: 'field-label', text: 'Icono' }), em),
      h('fieldset', { class: 'stack' }, h('legend', { text: 'Alumnos de esta tablet' }), ...checks),
      canCreate ? field('Alumnos nuevos (uno por línea)', news, 'Se crea un perfil para cada uno, con los datos separados.') : null, canCreate ? field('Grupo de edad de los nuevos', age) : null),
      [...(c ? [{ label: '🗑️ Eliminar aula', value: 'del', kind: 'danger' }] : []), { label: 'Cancelar', value: null }, { label: 'Guardar', submit: true, kind: 'primary', collect: () => 'ok' }]);
    if (r === 'del') {
      if (await confirmDialog('Eliminar aula', 'Se elimina el aula «' + c.name + '». Los perfiles de los alumnos y sus datos NO se borran.', 'Eliminar aula', true)) { await store.deleteClass(c.id); aula = ''; toast('Aula eliminada.'); }
      return;
    }
    if (r !== 'ok') return;
    if (!name.value.trim()) return toast('Escribe el nombre del aula.', 'warn');
    const ids = checks.map(l => l.querySelector('input')).filter(i => i.checked).map(i => i.value);
    const toCreate = canCreate ? [...new Set(news.value.split('\n').map(x => x.trim().slice(0, 40)).filter(Boolean))] : [];
    let made = 0;
    for (const n of toCreate) {
      try { const m = await store.createProfile({ name: n, avatar: '🙂', ageGroup: age.value }); ids.push(m.id); made++; }
      catch (e) { toast(e.message || 'No se pudo crear el alumno ' + n, 'warn'); break; }
    }
    const saved = await store.saveClass({ id: c?.id || uid(), name: name.value.trim(), emoji: st.emoji, students: ids, createdBy: c?.createdBy || auth.role, createdAt: c?.createdAt });
    aula = saved.id;
    toast((c ? 'Aula guardada' : 'Aula creada') + ': ' + saved.name + ' · ' + saved.students.length + ' alumnos' + (made ? ' (' + made + ' nuevos)' : '') + '.');
  }
  draw();
}
