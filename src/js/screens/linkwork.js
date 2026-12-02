// Pestañas de trabajo del «Vínculo casa-cole»: objetivos compartidos, tareas para casa, parte del día, fotos del día
// y resumen semanal. Todo se guarda en el perfil y, si hay vínculo, se envía cifrado a las demás tablets.
import { withMic, micRow } from '../core/dictation.js';
import { h, toast, confirmDialog, modal, field, select, fmtDate, uid, todayKey, resizeImage } from '../core/ui.js';
import { store } from '../core/store.js';
import { auth } from '../core/auth.js';
import { shareText, saveFile } from '../core/native.js';
import { makePdf } from '../core/pdf.js';
import { MOODS } from '../core/validate.js';
import { share, placeOf, whoAmI, PLACE_LABEL } from '../core/work.js';

const RESULTS = [['conseguido', '✅ Conseguido'], ['con-apoyo', '🤝 Con apoyo'], ['en-proceso', '⏳ En proceso'], ['no-conseguido', '✖️ No conseguido']];
const RES_LABEL = Object.fromEntries(RESULTS);
const LEVELS = { food: ['Nada', 'Poco', 'Casi todo', 'Todo'], rest: ['No ha descansado', 'Poco', 'Bien', 'Muy bien'] };
const MOOD_LABEL = ['Muy contento', 'Contento', 'Normal', 'Preocupado', 'Mal'];
const TOILET = [['', 'Sin datos'], ['bien', 'Bien'], ['escapes', 'Algún escape'], ['pañal', 'Pañal']];
const GAMES = [['memory', 'Memoria'], ['match', 'Emparejar'], ['sequence', 'Secuencias'], ['categories', 'Categorías'], ['emotions', 'Emociones'], ['reading', 'Lectura'], ['name', 'Mi nombre'], ['syll', 'Sílabas']];
const can = p => auth.can(p);
const fmtDay = k => new Date(k + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });

// Opciones de grupo de botones (accesible: aria-pressed) con un valor elegido.
function choice(label, options, value) {
  let cur = value;
  const btns = options.map(([v, l]) => h('button', { type: 'button', 'aria-pressed': String(v === cur), text: l, onclick: () => { cur = v; btns.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === cur))); } }));
  const el = h('div', { class: 'stack' }, h('span', { class: 'label', text: label }), h('div', { class: 'seg', role: 'group', 'aria-label': label }, btns));
  return { el, value: () => cur };
}

// ---------------- Objetivos compartidos ----------------
export function goalsTab(body, redraw) {
  const d = store.data, active = d.goals.filter(g => g.status === 'activo');
  body.append(h('section', { class: 'card stack', 'aria-label': 'Objetivos compartidos' }, h('h2', { text: '🎯 Objetivos que trabajamos juntos' }),
    h('p', { class: 'muted', text: 'Los mismos objetivos en casa y en el cole. Cuando lo practiquéis, apuntad cómo ha ido: cada registro dice si fue en casa, en el cole o en terapia, y llega a las demás tablets.' }),
    h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/panel', text: can('manage-goals') ? '✏️ Crear o editar objetivos' : '📊 Ver el seguimiento completo' }))));
  if (!active.length) { body.append(h('p', { class: 'empty', text: 'Todavía no hay objetivos activos. El profesorado o la familia pueden crearlos en Seguimiento.' })); return; }
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  for (const g of active) {
    const week = g.logs.filter(l => l.at >= since);
    const by = pl => { const ls = week.filter(l => l.place === pl); return ls.length ? ls.length + ' (' + ls.filter(l => l.result === 'conseguido').length + ' conseguidos)' : '0'; };
    const last = g.logs.slice(-8).reverse();
    body.append(h('article', { class: 'card stack', 'aria-label': 'Objetivo: ' + g.title },
      h('h3', { text: g.title }), g.criteria ? h('p', { class: 'muted', text: 'Criterio: ' + g.criteria }) : '',
      h('p', { text: 'Últimos 7 días · 🏡 casa: ' + by('casa') + ' · 🏫 cole: ' + by('cole') + (week.some(l => l.place === 'terapia') ? ' · 🩺 terapia: ' + by('terapia') : '') }),
      last.length ? h('ul', { class: 'plain' }, last.map(l => h('li', { class: 'muted', text: (PLACE_LABEL[l.place] || '·') + ' ' + RES_LABEL[l.result] + ' · ' + fmtDate(l.at) + (l.who ? ' · ' + l.who : '') + (l.note ? ' — ' + l.note : '') }))) : h('p', { class: 'muted', text: 'Sin registros todavía.' }),
      can('add-observation') ? h('div', { class: 'row', role: 'group', 'aria-label': '¿Cómo ha ido hoy en ' + placeOf() + '?' }, RESULTS.map(([k, l]) => h('button', { type: 'button', class: 'btn small', text: l, onclick: async () => {
        const note = h('input', { class: 'text', maxlength: 400, name: 'n', autocomplete: 'off', placeholder: 'Ej.: lo pidió con el pictograma sin ayuda' });
        const r = await modal(l + ' · ' + PLACE_LABEL[placeOf()], field('Nota (opcional)', note), [{ label: 'Cancelar', value: null }, { label: 'Guardar', submit: true, kind: 'primary', collect: () => 'ok' }]);
        if (!r) return;
        const log = { id: uid(), at: new Date().toISOString(), result: k, note: note.value.trim(), by: auth.role, place: placeOf(), who: whoAmI() };
        g.logs.push(log); if (g.logs.length > 400) g.logs.shift(); store.save(); share('goal-log', { goal: g.id, log });
        toast('Apuntado.'); redraw();
      } }))) : ''));
  }
  // Observación rápida compartida
  const ta = h('textarea', { rows: 2, maxlength: 2000, 'aria-label': 'Observación', placeholder: 'Ej.: Hoy ha usado «quiero» + «agua» por primera vez en el comedor.' });
  if (can('add-observation')) body.append(h('section', { class: 'card stack', 'aria-label': 'Observación compartida' }, h('h3', { text: '📝 Apuntar una observación' }), withMic(ta),
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn primary', text: 'Guardar y compartir', onclick: () => {
      const text = ta.value.trim(); if (!text) return;
      const obs = { id: uid(), at: new Date().toISOString(), text, by: auth.role, goal: '', place: placeOf(), who: whoAmI() };
      d.observations.unshift(obs); if (d.observations.length > 500) d.observations.length = 500; store.save(); share('obs', { obs }); toast('Observación guardada.'); redraw();
    } }))));
}

// ---------------- Tareas para casa ----------------
function activityOptions() {
  const d = store.data;
  return [['', '— Sin actividad de la app —'], ['communicate', '💬 Comunicar con pictogramas'], ...GAMES.map(([k, l]) => ['game:' + k, '🎮 Juego: ' + l]),
    ...d.routines.map(r => ['routine:' + r.id, '🪜 Rutina: ' + r.name]), ...d.stories.map(s => ['story:' + s.id, '📖 Historia: ' + s.title]),
    ['tale', '📚 Cuentos'], ['practice', '🎭 Practicar situaciones'], ['calm', '🧘 Rincón de calma'], ['lists', '📝 Listas']];
}
const hrefOf = w => w === 'communicate' ? '#/communicate' : w.startsWith('game:') ? '#/games/' + w.slice(5) : w.startsWith('routine:') ? '#/routines/play/' + w.slice(8)
  : w.startsWith('story:') ? '#/stories/read/' + w.slice(6) : ({ tale: '#/tales', practice: '#/practice', calm: '#/calm', lists: '#/lists/' })[w] || '';

export function tasksTab(body, redraw) {
  const d = store.data, today = todayKey();
  const pend = d.tasks.filter(t => !t.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9')), done = d.tasks.filter(t => t.done).sort((a, b) => b.doneAt.localeCompare(a.doneAt));
  const optLabel = Object.fromEntries(activityOptions());
  const item = t => h('article', { class: 'card stack' + (t.done ? ' task-done' : ''), 'aria-label': 'Tarea: ' + t.title },
    h('h3', { text: t.emoji + ' ' + t.title }),
    h('p', { class: 'muted', text: [t.due ? (t.due < today && !t.done ? '⚠️ Era para el ' : 'Para el ') + fmtDay(t.due) : 'Sin fecha', t.who ? 'Mandada por ' + t.who : ''].filter(Boolean).join(' · ') }),
    t.what ? h('p', { text: 'Actividad: ' + (optLabel[t.what] || t.what) }) : '', t.note ? h('p', { text: t.note }) : '',
    t.done ? h('p', { class: 'ok-text', text: '✅ Hecha' + (t.doneWho ? ' por ' + t.doneWho : '') + ' · ' + fmtDate(t.doneAt) + (t.comment ? ' — «' + t.comment + '»' : '') }) : '',
    h('div', { class: 'row' },
      t.what && hrefOf(t.what) && !t.done ? h('a', { class: 'btn primary', href: hrefOf(t.what), text: '▶ Hacerla ahora' }) : '',
      !t.done ? h('button', { type: 'button', class: 'btn', text: '✅ Marcar como hecha', onclick: async () => {
        const c = h('input', { class: 'text', maxlength: 300, name: 'c', autocomplete: 'off', placeholder: 'Ej.: Le ha costado al principio, luego muy bien' });
        const r = await modal('Tarea hecha', field('¿Cómo ha ido? (opcional)', c), [{ label: 'Cancelar', value: null }, { label: 'Guardar', submit: true, kind: 'primary', collect: () => 'ok' }]);
        if (!r) return;
        Object.assign(t, { done: true, doneAt: new Date().toISOString(), doneWho: whoAmI(), comment: c.value.trim() }); store.save();
        share('task-done', { id: t.id, done: true, doneAt: t.doneAt, doneWho: t.doneWho, comment: t.comment }); toast('¡Tarea hecha!'); redraw();
      } }) : h('button', { type: 'button', class: 'btn small', text: 'Deshacer', onclick: () => {
        Object.assign(t, { done: false, doneAt: new Date().toISOString(), doneWho: '', comment: '' }); store.save();
        share('task-done', { id: t.id, done: false, doneAt: t.doneAt }); redraw(); } }),
      can('edit-content') ? h('button', { type: 'button', class: 'btn small danger', text: 'Quitar', onclick: async () => {
        if (!(await confirmDialog('Quitar tarea', 'Se quitará «' + t.title + '» de todas las tablets vinculadas.', 'Quitar', true))) return;
        d.tasks = d.tasks.filter(x => x !== t); store.save(); share('task-del', { id: t.id }); redraw(); } }) : ''));
  body.append(h('section', { class: 'card stack', 'aria-label': 'Tareas para casa' }, h('h2', { text: '🏠 Tareas para casa' }),
    h('p', { class: 'muted', text: 'El cole manda una actividad para practicar en casa (o al revés). Quien la hace la marca y las demás tablets lo ven.' })));
  if (can('edit-content')) body.append(newTaskForm(redraw));
  body.append(h('h3', { text: 'Pendientes (' + pend.length + ')' }), ...(pend.length ? pend.map(item) : [h('p', { class: 'empty', text: 'No hay tareas pendientes.' })]));
  if (done.length) body.append(h('details', { class: 'card' }, h('summary', { text: 'Hechas (' + done.length + ')' }), h('div', { class: 'stack' }, done.slice(0, 30).map(item))));
}
function newTaskForm(redraw) {
  const d = store.data;
  const title = h('input', { class: 'text', maxlength: 120, 'aria-label': 'Tarea', placeholder: 'Ej.: Pedir la merienda con el tablero' });
  const what = select(activityOptions(), '', { 'aria-label': 'Actividad de la app' });
  const due = h('input', { type: 'date', class: 'text', 'aria-label': 'Para el día', value: todayKey(new Date(Date.now() + 864e5)) });
  const note = h('input', { class: 'text', maxlength: 300, 'aria-label': 'Indicaciones', placeholder: 'Ej.: Dejadle 5 segundos antes de ayudar' });
  what.addEventListener('change', () => { if (!title.value.trim() && what.value) title.value = what.selectedOptions[0].textContent.replace(/^\S+\s/, ''); });
  return h('details', { class: 'card' }, h('summary', { text: '➕ Mandar una tarea' }), h('div', { class: 'stack' },
    field('Qué hay que hacer', title), field('Actividad de la app (opcional)', what), field('Para el día', due), field('Indicaciones (opcional)', note),
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn primary', text: '📤 Mandar', onclick: () => {
      if (!title.value.trim()) { title.focus(); return toast('Escribe qué hay que hacer.', 'warn'); }
      if (d.tasks.length >= 100) return toast('Máximo de 100 tareas: quita alguna hecha.', 'warn');
      const t = { id: uid(), title: title.value.trim(), emoji: what.value.startsWith('game:') ? '🎮' : what.value.startsWith('routine:') ? '🪜' : what.value.startsWith('story:') ? '📖' : '🏠',
        what: what.value, due: due.value, note: note.value.trim(), by: auth.role, who: whoAmI(), at: new Date().toISOString(), done: false, doneAt: '', doneWho: '', comment: '' };
      d.tasks.push(t); store.save(); share('task', { task: t }); toast('Tarea mandada.'); redraw();
    } }))));
}

// ---------------- Parte del día ----------------
export function reportTab(body, redraw) {
  const d = store.data;
  const date = h('input', { type: 'date', class: 'text', value: todayKey(), max: todayKey(), 'aria-label': 'Día' });
  const form = h('div', { class: 'stack' });
  const fill = () => {
    const r = d.reports.find(x => x.date === date.value) || {};
    const food = choice('🍽️ Comida', [[-1, 'Sin datos'], ...LEVELS.food.map((l, i) => [i, l])], r.food ?? -1);
    const rest = choice('😴 Descanso', [[-1, 'Sin datos'], ...LEVELS.rest.map((l, i) => [i, l])], r.rest ?? -1);
    const mood = choice('🙂 Ánimo', [[-1, 'Sin datos'], ...MOODS.map((m, i) => [i, m + ' ' + MOOD_LABEL[i]])], r.mood ?? -1);
    const toilet = select(TOILET, r.toilet || '', { 'aria-label': 'Baño' });
    const did = h('textarea', { rows: 2, maxlength: 400, 'aria-label': 'Qué ha hecho' }); did.value = r.did || '';
    const bring = h('input', { class: 'text', maxlength: 200, 'aria-label': 'Qué hay que traer', value: r.bring || '' }); bring.value = r.bring || '';
    const note = h('textarea', { rows: 2, maxlength: 500, 'aria-label': 'Otras notas' }); note.value = r.note || '';
    form.replaceChildren(r.at ? h('p', { class: 'muted', text: 'Último cambio: ' + (r.who || '') + ' · ' + fmtDate(r.at) }) : '',
      food.el, rest.el, mood.el, field('🚽 Baño', toilet), field('⭐ Qué ha hecho / logros', did), micRow(did), field('🎒 Qué hay que traer', bring), field('📝 Otras notas', note), micRow(note),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn primary', text: '💾 Guardar y enviar', onclick: () => {
        const rep = { date: date.value, at: new Date().toISOString(), who: whoAmI(), by: auth.role, food: food.value(), rest: rest.value(), mood: mood.value(), toilet: toilet.value, did: did.value.trim(), bring: bring.value.trim(), note: note.value.trim() };
        const i = d.reports.findIndex(x => x.date === rep.date);
        if (i >= 0) d.reports[i] = rep; else { d.reports.push(rep); d.reports.sort((a, b) => b.date.localeCompare(a.date)); if (d.reports.length > 90) d.reports.length = 90; }
        store.save(); share('report', { report: rep }); toast('Parte guardado.'); redraw();
      } })));
  };
  date.addEventListener('change', fill); fill();
  body.append(h('section', { class: 'card stack', 'aria-label': 'Parte del día' }, h('h2', { text: '📋 Parte del día' }),
    h('p', { class: 'muted', text: 'En unos toques: cómo ha comido, descansado y estado, y qué hay que traer. Lo rellena quien está con ' + store.profile.name + ' y llega a las demás tablets.' }),
    can('add-observation') ? h('div', { class: 'stack' }, field('Día', date), form) : h('p', { class: 'muted', text: 'Para rellenarlo hace falta entrar como adulto.' })));
  const recent = d.reports.slice(0, 14);
  body.append(h('section', { class: 'card stack', 'aria-label': 'Partes anteriores' }, h('h3', { text: 'Últimos partes' }),
    ...(recent.length ? recent.map(r => h('article', { class: 'list-item' }, h('div', { class: 'grow' },
      h('strong', { text: fmtDay(r.date) }), h('p', { text: reportLine(r) }), h('p', { class: 'muted', text: (r.who || '') + ' · ' + fmtDate(r.at) })))) : [h('p', { class: 'empty', text: 'Sin partes todavía.' })])));
}
export function reportLine(r) {
  return [r.mood >= 0 ? MOODS[r.mood] + ' ' + MOOD_LABEL[r.mood] : '', r.food >= 0 ? 'Comida: ' + LEVELS.food[r.food].toLowerCase() : '', r.rest >= 0 ? 'Descanso: ' + LEVELS.rest[r.rest].toLowerCase() : '',
    r.toilet ? 'Baño: ' + TOILET.find(t => t[0] === r.toilet)[1].toLowerCase() : '', r.did ? 'Ha hecho: ' + r.did : '', r.bring ? '🎒 Traer: ' + r.bring : '', r.note].filter(Boolean).join(' · ');
}

// ---------------- Fotos del día ----------------
export function photosTab(body, redraw) {
  const d = store.data;
  const file = h('input', { type: 'file', accept: 'image/*', capture: 'environment', 'aria-label': 'Elegir o hacer una foto' });
  const caption = h('input', { class: 'text', maxlength: 140, 'aria-label': 'Pie de foto', placeholder: 'Ej.: Hoy hemos plantado semillas 🌱' });
  const grid = h('div', { class: 'photo-grid' }, d.photos.map(p => h('figure', { class: 'photo' }, h('img', { src: p.img, alt: p.caption || 'Foto del ' + fmtDay(p.date), loading: 'lazy' }),
    h('figcaption', {}, h('span', { text: p.caption }), h('small', { class: 'muted', text: fmtDay(p.date) + (p.who ? ' · ' + p.who : '') })),
    can('edit-content') ? h('button', { type: 'button', class: 'btn small danger', text: 'Quitar', 'aria-label': 'Quitar la foto ' + (p.caption || fmtDay(p.date)), onclick: async () => {
      if (!(await confirmDialog('Quitar foto', 'Se quitará de todas las tablets vinculadas.', 'Quitar', true))) return;
      d.photos = d.photos.filter(x => x !== p); store.save(); share('photo-del', { id: p.id }); redraw(); } }) : '')));
  body.append(h('section', { class: 'card stack', 'aria-label': 'Fotos del día' }, h('h2', { text: '📷 Fotos del día' }),
    h('p', { class: 'muted', text: 'Una foto de lo que ha hecho para poder hablar de ello en casa (o en el cole). Se reduce de tamaño y viaja cifrada. Con ntfy.sh, las demás tablets deben conectarse en las 3 horas siguientes para recibirla.' }),
    can('edit-content') ? h('div', { class: 'stack' }, field('Foto', file), field('Pie de foto', caption),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn primary', text: '📤 Enviar foto', onclick: async e => {
        const f = file.files?.[0]; if (!f) return toast('Elige o haz una foto.', 'warn');
        e.currentTarget.disabled = true;
        try {
          let img = await resizeImage(f, 1024, 0.78); if (img.length > 560e3) img = await resizeImage(f, 720, 0.7);
          const p = { id: uid(), date: todayKey(), at: new Date().toISOString(), who: whoAmI(), caption: caption.value.trim(), img };
          d.photos.unshift(p); if (d.photos.length > 40) d.photos.length = 40; store.save(); share('photo', { photo: p }); toast('Foto guardada.'); redraw();
        } catch (err) { toast(err.message || 'No se pudo usar la foto.', 'error'); e.currentTarget.disabled = false; }
      } }))) : '',
    d.photos.length ? grid : h('p', { class: 'empty', text: 'Todavía no hay fotos.' })));
}

// ---------------- Resumen semanal ----------------
export function weekRange(offset = 0, now = new Date()) {
  const m = new Date(now); m.setHours(12, 0, 0, 0); m.setDate(m.getDate() - ((m.getDay() + 6) % 7) - 7 * offset);
  const s = new Date(m); s.setDate(s.getDate() + 6);
  return [todayKey(m), todayKey(s)];
}
export function weekSummary(d, offset = 0, now = new Date()) {
  const [from, to] = weekRange(offset, now), inW = iso => { const k = todayKey(new Date(iso)); return k >= from && k <= to; }, inD = k => k >= from && k <= to;
  const lines = [];
  const tasks = d.tasks.filter(t => (t.due && inD(t.due)) || inW(t.at)), tdone = tasks.filter(t => t.done);
  const reps = d.reports.filter(r => inD(r.date)), moods = reps.filter(r => r.mood >= 0).map(r => r.mood);
  const foods = reps.filter(r => r.food >= 0).map(r => r.food);
  const msgs = (d.link?.msgs || []).filter(m => inW(m.at)).length;
  const diaryDays = Object.entries(d.diary || {}).filter(([k, e]) => inD(k) && (e.note || e.home)).length;
  lines.push(['h2', 'Semana del ' + fmtDay(from) + ' al ' + fmtDay(to)]);
  lines.push(['p', '🏠 Tareas para casa: ' + tdone.length + ' hechas de ' + tasks.length + '.' + tdone.filter(t => t.comment).map(t => ' «' + t.title + '»: ' + t.comment + '.').join('')]);
  lines.push(['p', '📋 Parte del día: ' + reps.length + ' días.' + (moods.length ? ' Ánimo más frecuente: ' + MOODS[mode(moods)] + ' ' + MOOD_LABEL[mode(moods)].toLowerCase() + '.' : '') + (foods.length ? ' Comida: ' + LEVELS.food[Math.round(foods.reduce((a, b) => a + b, 0) / foods.length)].toLowerCase() + ' de media.' : '')]);
  const ach = reps.filter(r => r.did).map(r => r.did); if (ach.length) lines.push(['p', '⭐ Logros: ' + ach.join(' · ')]);
  lines.push(['h3', '🎯 Objetivos']);
  const goals = d.goals.filter(g => g.status === 'activo' || g.logs.some(l => inW(l.at)));
  if (!goals.length) lines.push(['p', 'Sin objetivos activos.']);
  for (const g of goals) {
    const ls = g.logs.filter(l => inW(l.at));
    const part = pl => { const x = ls.filter(l => l.place === pl); return x.length ? PLACE_LABEL[pl] + ': ' + x.length + ' (' + x.filter(l => l.result === 'conseguido').length + ' conseguidos, ' + x.filter(l => l.result === 'con-apoyo').length + ' con apoyo)' : ''; };
    const other = ls.filter(l => !l.place).length;
    lines.push(['p', g.title + ' — ' + (ls.length ? [part('casa'), part('cole'), part('terapia'), other ? 'Otros: ' + other : ''].filter(Boolean).join(' · ') : 'sin registros esta semana')]);
  }
  const obs = d.observations.filter(o => inW(o.at)); if (obs.length) { lines.push(['h3', '📝 Observaciones']); for (const o of obs.slice(0, 15)) lines.push(['p', (PLACE_LABEL[o.place] || '') + ' ' + o.text]); }
  lines.push(['p', '💬 Mensajes: ' + msgs + ' · 📒 Días con notas en el cuaderno: ' + diaryDays + ' · 📷 Fotos: ' + d.photos.filter(p => inD(p.date)).length]);
  return { from, to, lines };
}
const mode = a => { const c = {}; for (const x of a) c[x] = (c[x] || 0) + 1; return Number(Object.entries(c).sort((x, y) => y[1] - x[1] || x[0] - y[0])[0][0]); };

export function summaryTab(body) {
  const d = store.data;
  const which = select([['0', 'Esta semana'], ['1', 'La semana pasada'], ['2', 'Hace dos semanas']], '0', { 'aria-label': 'Semana' });
  const out = h('div', { class: 'stack', 'aria-live': 'polite' });
  const build = () => weekSummary(d, Number(which.value));
  const draw = () => out.replaceChildren(...build().lines.map(([t, x]) => h(t, { text: x })));
  which.addEventListener('change', draw); draw();
  const text = () => 'Resumen de ' + store.profile.name + '\n' + build().lines.map(([t, x]) => (t === 'p' ? '' : '\n') + x).join('\n');
  body.append(h('section', { class: 'card stack', 'aria-label': 'Resumen semanal' }, h('h2', { text: '📊 Resumen de la semana' }),
    h('p', { class: 'muted', text: 'Para la tutoría o para comentar en casa: une tareas, partes, objetivos y observaciones de todas las tablets vinculadas.' }),
    field('Semana', which), out,
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn primary', text: '📤 Compartir', onclick: async () => { try { if (!(await shareText(text()))) { await navigator.clipboard?.writeText(text()); toast('Resumen copiado.'); } } catch (e) { if (e?.name !== 'AbortError') toast('No se pudo compartir.', 'error'); } } }),
      h('button', { type: 'button', class: 'btn', text: '📄 Guardar en PDF', onclick: async () => {
        const s = build();
        const pdf = makePdf([{ text: 'Resumen semanal · ' + store.profile.name, style: 'h1' }, ...s.lines.map(([t, x]) => ({ text: x, style: t })),
          { text: 'Documento generado en la tablet. Contiene datos personales: custódialo de forma confidencial.', style: 'small' }], { title: 'Resumen ' + store.profile.name, footer: 'PICTOMARU · ' + store.profile.name });
        await saveFile('resumen-' + s.from + '.pdf', pdf, 'application/pdf'); } }))));
}
