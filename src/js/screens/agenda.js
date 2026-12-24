import { h, toast, confirmDialog, pageHeader, todayKey, DAYS, DAYS_SHORT, uid, field, modal } from '../core/ui.js';
import { playSamples } from '../core/audio.js';
import { store } from '../core/store.js';
import { speech } from '../core/speech.js';
import { pictoImage } from '../core/picto.js';
import { pictoEditor } from '../core/editor.js';
import { notifications } from '../core/native.js';
import { requestRole } from '../main.js';
import { db } from '../core/db.js';
import { normProfileData } from '../core/validate.js';
import { forDate, onDate, reminderItems } from '../core/agendadate.js';
import { isSchool } from '../core/icalendar.js';
import { pickCalendar, pickHolidays, whenText } from './calimport.js';

export function itemsForDate(date) {
  const key = todayKey(date), dow = date.getDay();
  const at = a => a.time || (a.date ? '00' : '99');   // lo especial de ese día (un festivo, una excursión) va lo primero
  return forDate(store.data.agenda, key, dow).sort((a, b) => at(a).localeCompare(at(b)));
}
export const todayItems = () => itemsForDate(new Date());

export async function syncReminders(silent = false) {
  if (!notifications.available()) return;
  try {
    const groups = [];
    for (const p of store.meta.profiles) {
      const data = p.id === store.meta.active ? store.data : normProfileData(await db.get('p:' + p.id));
      groups.push({ name: p.name, items: reminderItems(data.agenda, todayKey()) });
    }
    const r = await notifications.sync(groups);
    if (!silent) {
      if (r.ok && r.count) toast(r.count + ' recordatorios programados en el dispositivo.');
      else if (r.reason === 'permission') toast('Sin permiso para notificaciones. Actívalo en los ajustes de Android.', 'warn');
    }
  } catch (e) { if (!silent) toast('No se pudieron programar los recordatorios.', 'warn'); console.warn(e); }
}
// Avisos dentro de la app (navegador y Android con la app abierta).
const alerted = new Set();
export function startInAppReminders() {
  const check = () => {
    if (!store.data) return;
    const now = new Date(), hm = now.toTimeString().slice(0, 5), key = todayKey(now);
    for (const it of todayItems()) {
      const id = key + it.id + hm;
      if (it.reminder && it.time === hm && !alerted.has(id)) { alerted.add(id); toast('⏰ ' + it.emoji + ' ' + it.title); speech.speak('Es la hora de: ' + it.title, store.settings); }
      // Aviso de transición: en cualquier momento de la ventana (también si la app se abre dentro de ella), una vez al día.
      if (it.warn && it.time) {
        const [hh, mm] = it.time.split(':').map(Number), at = new Date(now); at.setHours(hh, mm, 0, 0);
        const left = at - now, wkey = 'w' + key + it.id;
        if (left > 0 && left <= it.warn * 60000 && !alerted.has(wkey)) { alerted.add(wkey); showTransition(it, at); }
      }
    }
  };
  setInterval(check, 15000); setTimeout(check, 3000);
}

// Dos notas suaves para avisar sin asustar (no suenan si el audio aún está bloqueado).
function chime() {
  const rate = 22050, n = Math.floor(rate * 0.9), out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / rate, f = t < 0.4 ? 660 : 880, local = t < 0.4 ? t : t - 0.4; out[i] = 0.25 * Math.sin(2 * Math.PI * f * t) * Math.exp(-4 * local); }
  return playSamples(out, rate).catch(() => {});
}
// Aviso de transición: pantalla grande con el pictograma, cuenta atrás y voz.
export async function showTransition(it, at) {
  const end = +at, mins = Math.max(1, Math.round((end - Date.now()) / 60000)), total = end - Date.now();
  const text = mins === 1 ? 'En 1 minuto: ' + it.title : 'En ' + mins + ' minutos: ' + it.title;
  const clock = h('p', { class: 'transition-clock', 'aria-live': 'off' });
  const bar = h('span');
  const tick = () => { const left = Math.max(0, end - Date.now()), m = Math.floor(left / 60000), sec = Math.floor(left / 1000) % 60;
    clock.textContent = m + ':' + String(sec).padStart(2, '0'); bar.style.width = (left / total * 100) + '%'; };
  tick(); const iv = setInterval(tick, 1000);
  await chime();
  setTimeout(() => speech.speak(text, store.settings), 900);
  await modal('⏳ ' + text, h('div', { class: 'transition-box' },
    h('div', { class: 'transition-picto' }, pictoImage(it, { alt: '' })), h('p', { class: 'step-text', text: it.title }), clock,
    h('div', { class: 'progress', 'aria-hidden': 'true' }, bar)), [{ label: 'Entendido', value: true, kind: 'primary' }]);
  clearInterval(iv);
}

let view = 'hoy', monthOff = 0, monthSel = '';
export function render(root) {
  const d = store.data, s = store.settings;
  const body = h('div');
  const tabs = h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Vista de agenda' });
  const setView = v => { view = v; draw(); };
  root.append(pageHeader('Agenda', 'Actividades del día y de la semana', h('button', { type: 'button', class: 'btn', text: '✏️ Editar agenda', onclick: async () => { if (await requestRole('edit-content')) setView('editar'); } })), tabs, h('div', { style: { height: '14px' } }), body);

  function draw() {
    tabs.replaceChildren(...[['hoy', '📅 Hoy'], ['semana', '🗓️ Semana'], ['mes', '📆 Mes'], ['editar', '✏️ Editar']].map(([v, l]) =>
      h('button', { type: 'button', role: 'tab', 'aria-selected': String(view === v), text: l, onclick: async () => { if (v === 'editar' && !(await requestRole('edit-content'))) return; setView(v); } })));
    body.replaceChildren();
    if (view === 'hoy') drawToday(); else if (view === 'semana') drawWeek(); else if (view === 'mes') drawMonth(); else drawEdit();
  }
  function drawToday() {
    const key = todayKey(), done = new Set(d.agendaDone[key] || []);
    const items = todayItems();
    const now = new Date().toTimeString().slice(0, 5);
    const nextIdx = items.findIndex(i => !done.has(i.id) && (!i.time || i.time >= now));
    body.append(h('p', { class: 'muted', text: DAYS[new Date().getDay()] + ' · ' + done.size + ' de ' + items.length + ' hechas' }),
      h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': items.length, 'aria-valuenow': done.size, 'aria-label': 'Actividades hechas' },
        h('span', { style: { width: (items.length ? done.size / items.length * 100 : 0) + '%' } })), h('div', { style: { height: '12px' } }));
    if (!items.length) { body.append(h('p', { class: 'empty', text: 'No hay actividades para hoy.' })); return; }
    const list = h('div', { class: 'stack' });
    items.forEach((it, i) => {
      const isDone = done.has(it.id);
      list.append(h('article', { class: 'agenda-item' + (isDone ? ' done' : '') + (i === nextIdx ? ' now' : '') },
        pictoImage(it),
        h('div', {}, h('div', { class: 'agenda-time', text: it.time || 'Sin hora' }), h('strong', { style: { fontSize: '1.25rem' }, text: it.title }),
          i === nextIdx ? h('div', {}, h('span', { class: 'badge info', text: 'Ahora / a continuación' })) : null,
          it.routine ? h('div', {}, h('a', { href: '#/routines/play/' + it.routine, class: 'btn small', text: '🪜 Ver pasos' })) : null),
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'btn', 'aria-label': 'Escuchar ' + it.title, text: '🔊', onclick: () => speech.speak(it.title, s) }),
          h('button', { type: 'button', class: 'btn ' + (isDone ? '' : 'primary'), 'aria-pressed': String(isDone), text: isDone ? '↺ Deshacer' : '✓ Hecho', onclick: () => {
            const arr = new Set(d.agendaDone[key] || []);
            if (isDone) arr.delete(it.id); else { arr.add(it.id); store.log('agenda', it.title, true); speech.speak('¡Muy bien! ' + it.title + ' terminado', s); }
            d.agendaDone[key] = [...arr];
            const days = Object.keys(d.agendaDone).sort(); if (days.length > 120) delete d.agendaDone[days[0]];
            store.save(); draw();
          } }))));
    });
    body.append(list);
  }
  function drawWeek() {
    const start = new Date(); start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    const grid = h('div', { class: 'week' });
    for (let i = 0; i < 7; i++) {
      const date = new Date(start); date.setDate(start.getDate() + i);
      const isToday = todayKey(date) === todayKey();
      const done = new Set(d.agendaDone[todayKey(date)] || []);
      grid.append(h('section', { class: 'week-day' + (isToday ? ' today' : ''), 'aria-label': DAYS[date.getDay()] + (isToday ? ', hoy' : '') },
        h('h3', { text: DAYS[date.getDay()] + ' ' + date.getDate() }),
        itemsForDate(date).map(it => h('div', { class: 'mini' }, pictoImage(it, { size: 'sm' }), h('span', { text: (it.time ? it.time + ' ' : '') + it.title + (done.has(it.id) ? ' ✓' : '') })))));
    }
    body.append(h('div', { style: { overflowX: 'auto' } }, grid));
  }
  // Mes: días especiales (actividades con fecha y eventos de la cuenta atrás); al tocar un día se ve su agenda completa.
  function drawMonth() {
    const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + monthOff);
    const y = base.getFullYear(), m = base.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, nDays = new Date(y, m + 1, 0).getDate();
    const t0 = base.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }), title = t0.charAt(0).toUpperCase() + t0.slice(1);
    const special = date => { const k = todayKey(date); return [...d.agenda.filter(a => a.date && onDate(a, k)), ...(d.events || []).filter(e => e.date === k)]; };
    const grid = h('div', { class: 'month', role: 'group', 'aria-label': title });
    grid.append(h('div', { class: 'month-row', 'aria-hidden': 'true' }, ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(x => h('span', { class: 'month-head', text: x }))));
    let row = h('div', { class: 'month-row' });
    for (let i = 0; i < first; i++) row.append(h('span', { class: 'month-cell empty', 'aria-hidden': 'true' }));
    for (let n = 1; n <= nDays; n++) {
      const date = new Date(y, m, n), k = todayKey(date), sp = special(date), all = itemsForDate(date).length, isToday = k === todayKey();
      row.append(h('button', { type: 'button', 'aria-pressed': String(k === monthSel), class: 'month-cell' + (isToday ? ' today' : '') + (k === monthSel ? ' selected' : '') + (sp.length ? ' special' : ''),
        'aria-label': DAYS[date.getDay()] + ' ' + n + (isToday ? ', hoy' : '') + (sp.length ? ': ' + sp.map(x => x.title).join(', ') : '') + (all ? ', ' + all + (all === 1 ? ' actividad' : ' actividades') : ''),
        onclick: () => { monthSel = k; draw(); } },
        h('span', { class: 'month-num', text: String(n) }), h('span', { class: 'month-pics' }, sp.slice(0, 2).map(x => pictoImage(x, { size: 'sm' })))));
      if ((first + n) % 7 === 0) { grid.append(row); row = h('div', { class: 'month-row' }); }
    }
    if (row.children.length) { while (row.children.length < 7) row.append(h('span', { class: 'month-cell empty', 'aria-hidden': 'true' })); grid.append(row); }
    body.append(h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'center' } },
      h('button', { type: 'button', class: 'btn', 'aria-label': 'Mes anterior', text: '◀', onclick: () => { monthOff--; monthSel = ''; draw(); } }),
      h('h2', { class: 'month-title', text: title }),
      h('button', { type: 'button', class: 'btn', 'aria-label': 'Mes siguiente', text: '▶', onclick: () => { monthOff++; monthSel = ''; draw(); } })), grid);
    if (monthSel) {
      const date = new Date(monthSel + 'T12:00:00'), sp = (d.events || []).filter(e => e.date === monthSel), its = itemsForDate(date);
      body.append(h('section', { class: 'card stack', 'aria-live': 'polite' }, h('h3', { text: date.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }) }),
        ...sp.map(e => h('div', { class: 'mini' }, pictoImage(e, { size: 'sm' }), h('strong', { text: '🎉 ' + e.title }))),
        ...its.map(it => h('div', { class: 'mini' }, pictoImage(it, { size: 'sm' }), h('span', { text: (it.time ? it.time + ' ' : '') + it.title + (it.date ? (it.until ? ' (hasta el ' + it.until.slice(8) + '/' + it.until.slice(5, 7) + ')' : ' (solo este día)') : '') }))),
        !sp.length && !its.length ? h('p', { class: 'muted', text: 'Sin actividades.' }) : null,
        h('button', { type: 'button', class: 'btn small', text: '🔊 Escuchar', onclick: () => speech.speak(date.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }) + '. ' + [...sp.map(e => e.title), ...its.map(i => i.title)].join('. '), s) })));
    }
  }
  function drawEdit() {
    body.append(h('div', { class: 'row', style: { marginBottom: '12px' } },
      h('button', { type: 'button', class: 'btn primary', text: '➕ Nueva actividad', onclick: () => editItem() }),
      h('button', { type: 'button', class: 'btn', text: '🎉 Añadir festivos', onclick: async () => { if (await pickHolidays()) { draw(); syncReminders(true); } } }),
      h('button', { type: 'button', class: 'btn', text: '📥 Importar calendario', onclick: async () => { if (await pickCalendar()) { draw(); syncReminders(true); } } }),
      notifications.available() ? h('button', { type: 'button', class: 'btn', text: '🔔 Reprogramar recordatorios', onclick: () => syncReminders() }) : null),
      notifications.available() ? null : h('p', { class: 'muted', text: 'En el navegador los recordatorios solo aparecen con la app abierta. En la app Android se programan como notificaciones del sistema.' }));
    const list = h('ul', { class: 'list' });
    for (const it of [...d.agenda].sort((a, b) => (a.time || '99').localeCompare(b.time || '99'))) {
      list.append(h('li', { class: 'list-item' }, h('span', { style: { width: '48px', height: '48px', display: 'block' } }, pictoImage(it)),
        h('div', { class: 'grow' }, h('strong', { text: it.title }), h('div', { class: 'muted', text: (it.time || 'Sin hora') + ' · ' + whenText(it) + (it.hides?.length ? ' · 🏠 sin cole' : '') + (it.reminder ? ' · 🔔' : '') })),
        h('button', { type: 'button', class: 'btn small', text: 'Editar', onclick: () => editItem(it) }),
        h('button', { type: 'button', class: 'btn small danger', text: 'Eliminar', 'aria-label': 'Eliminar ' + it.title, onclick: async () => {
          if (await confirmDialog('Eliminar actividad', '¿Eliminar «' + it.title + '»?', 'Eliminar', true)) { d.agenda = d.agenda.filter(x => x !== it); store.save(); syncReminders(true); draw(); import('../core/sync.js').then(m => m.emit(store.meta.active, 'agenda-del', { id: it.id })).catch(() => {}); } } })));
    }
    if (!d.agenda.length) list.append(h('li', { class: 'empty', text: 'Sin actividades.' }));
    body.append(list);
  }
  async function editItem(it) {
    const st = it ? structuredClone(it) : { id: uid(), title: '', emoji: '📌', kw: '', img: '', time: '', days: [0, 1, 2, 3, 4, 5, 6], date: '', reminder: false, routine: '' };
    const time = h('input', { type: 'time', value: st.time });
    const dayBtns = h('div', { class: 'seg', role: 'group', 'aria-label': 'Días' }, [1, 2, 3, 4, 5, 6, 0].map(n => h('button', { type: 'button', 'aria-pressed': String(st.days.includes(n)), 'aria-label': DAYS[n], text: DAYS_SHORT[n],
      onclick: e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(on)); } })));
    const date = h('input', { type: 'date', value: st.date });
    const until = h('input', { type: 'date', value: st.until || '' });
    const off = h('input', { type: 'checkbox' }); off.checked = !!st.hides?.length;
    const rem = h('input', { type: 'checkbox' }); rem.checked = st.reminder;
    const warn = h('select', {}, [[0, 'Sin aviso'], [5, '5 minutos antes'], [10, '10 minutos antes'], [15, '15 minutos antes']].map(([v, t]) => h('option', { value: String(v), text: t })));
    warn.value = String(st.warn || 0);
    const routine = h('select', {}, h('option', { value: '', text: '— Ninguna —' }), d.routines.map(r => h('option', { value: r.id, text: r.emoji + ' ' + r.name })));
    routine.value = st.routine || '';
    const extra = h('div', { class: 'stack' }, field('Hora', time), h('div', { class: 'field' }, h('span', { class: 'field-label', text: 'Se repite' }), dayBtns),
      field('O solo un día concreto', date, 'Si eliges fecha, no se repite.'), field('Hasta el día (opcional)', until, 'Para vacaciones de varios días, o para algo que se repite y termina.'),
      h('label', { class: 'switch' }, off, h('span', { class: 'switch-ui', 'aria-hidden': 'true' }), h('span', { text: 'Sin cole: ese día (o esos días) se quitan de la agenda las actividades del cole' })), field('Rutina asociada', routine),
      h('label', { class: 'switch' }, rem, h('span', { class: 'switch-ui', 'aria-hidden': 'true' }), h('span', { text: 'Recordatorio a esa hora' })),
      field('Aviso de transición', warn, 'Pantalla con el pictograma, sonido y voz: «En 5 minutos: …». Ayuda a cambiar de actividad.'));
    const r = await pictoEditor({ label: st.title, emoji: st.emoji, kw: st.kw, img: st.img }, { title: it ? 'Editar actividad' : 'Nueva actividad', withText: false, withAudio: false, extra, labelMax: 80, labelText: 'Actividad' });
    if (!r) return;
    const days = [...dayBtns.querySelectorAll('button')].map((b, i) => b.getAttribute('aria-pressed') === 'true' ? [1, 2, 3, 4, 5, 6, 0][i] : null).filter(x => x !== null);
    const out = { ...st, title: r.label, emoji: r.emoji, kw: r.kw, img: r.img, time: time.value, date: date.value, days: date.value ? [] : days, reminder: rem.checked, warn: Number(warn.value), routine: routine.value, until: until.value, from: date.value ? '' : st.from || '', skip: date.value ? [] : st.skip || [],
      hides: date.value && off.checked ? (st.hides?.length ? st.hides : d.agenda.filter(a => !a.date && a.id !== st.id && isSchool(a)).map(a => a.id)) : [], updatedAt: new Date().toISOString() };
    if (!out.date && !out.days.length) return toast('Elige al menos un día o una fecha.', 'warn');
    if (out.until && out.until < (out.date || out.from || '')) return toast('El último día no puede ser anterior al primero.', 'warn');
    if ((out.reminder || out.warn) && !out.time) return toast('Para el recordatorio o el aviso hace falta una hora.', 'warn');
    if (it) Object.assign(it, out); else { if (d.agenda.length >= 150) return toast('Máximo de 150 actividades.'); d.agenda.push(out); }
    store.save(); draw(); if (out.reminder || out.warn || it?.reminder || it?.warn || out.hides.length) syncReminders(!out.reminder && !out.warn);
    // Vínculo casa-cole: la actividad llega a las demás tablets del alumno (sin fotos propias, que no viajan).
    const sent = it || d.agenda.at(-1);
    import('../core/sync.js').then(m => m.emit(store.meta.active, 'agenda', { item: { ...sent, img: '' } })).catch(() => {});
  }
  draw();
  // Al salir de la agenda se actualiza el widget de Android (si lo hay).
  return () => { import('../core/widget.js').then(m => m.update()).catch(() => {}); };
}
