// Cuenta atrás de eventos especiales (cumpleaños, excursión, vacaciones…) con un calendario de bolitas.
import { h, toast, confirmDialog, pageHeader, todayKey, uid, field } from '../core/ui.js';
import { store } from '../core/store.js';
import { speech } from '../core/speech.js';
import { pictoImage } from '../core/picto.js';
import { pictoEditor } from '../core/editor.js';
import { requestRole } from '../main.js';
import { auth } from '../core/auth.js';

const DAY = 864e5;
const dayNum = key => Math.round(Date.parse(key + 'T12:00:00') / DAY);
// Días que faltan desde hoy (0 = hoy, negativo = ya pasó).
export const daysLeft = (ev, today = todayKey()) => dayNum(ev.date) - dayNum(today);
export function phrase(ev, today) {
  const n = daysLeft(ev, today);
  return n === 0 ? '¡Hoy es ' + ev.title + '!' : n === 1 ? 'Mañana: ' + ev.title : n < 0 ? ev.title + ' ya pasó' : 'Faltan ' + n + ' días para ' + ev.title;
}
// Próximos eventos (también el de hoy), ordenados por fecha.
export const upcoming = (today = todayKey()) => (store.data.events || []).filter(e => daysLeft(e, today) >= 0).sort((a, b) => a.date.localeCompare(b.date));

export function render(root) {
  const d = store.data, s = store.settings;
  const list = h('div', { class: 'stack' });
  root.append(pageHeader('Cuenta atrás', 'Cuántos días faltan para lo que espero',
    h('button', { type: 'button', class: 'btn primary', text: '➕ Nuevo evento', onclick: () => editEvent() })), list);
  function draw() {
    list.replaceChildren();
    const today = todayKey(), up = upcoming(today), past = d.events.filter(e => daysLeft(e, today) < 0);
    if (!up.length) list.append(h('p', { class: 'empty', text: 'No hay eventos. Un adulto puede añadir uno con «Nuevo evento».' }));
    for (const ev of up) {
      const n = daysLeft(ev, today), created = ev.createdAt ? dayNum(ev.createdAt) : dayNum(today);
      const total = Math.max(n, dayNum(ev.date) - created), shown = Math.min(total, 31), crossed = Math.max(0, Math.min(shown, shown - n));
      const text = phrase(ev, today);
      list.append(h('section', { class: 'card countdown', 'aria-label': ev.title },
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'countdown-picto', 'aria-label': 'Escuchar: ' + text, onclick: () => speech.speak(text, s) }, pictoImage(ev, { alt: '' })),
          h('div', { class: 'grow' },
            h('p', { class: 'countdown-num', text: n === 0 ? '🎉 ¡Hoy!' : n === 1 ? 'Mañana' : String(n) }),
            h('p', { class: 'step-text', text: n > 1 ? 'días para ' + ev.title : ev.title }),
            h('p', { class: 'muted', text: new Date(ev.date + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }) }))),
        shown > 0 ? h('div', { class: 'beads', role: 'img', 'aria-label': crossed + ' días pasados de ' + shown + (total > 31 ? ' (se muestran los últimos 31)' : '') },
          Array.from({ length: shown }, (_, i) => h('span', { class: 'bead' + (i < crossed ? ' done' : '') }))) : null,
        auth.role !== 'usuario' ? h('div', { class: 'row' },
          h('button', { type: 'button', class: 'btn small', text: '✏️ Editar', onclick: () => editEvent(ev) }),
          h('button', { type: 'button', class: 'btn small danger', 'aria-label': 'Eliminar ' + ev.title, text: '🗑️', onclick: () => remove(ev) })) : null));
    }
    if (past.length && auth.role !== 'usuario') list.append(h('details', { class: 'card' }, h('summary', { text: 'Eventos pasados (' + past.length + ')' }),
      h('div', { class: 'stack' }, past.map(ev => h('div', { class: 'list-item' }, h('span', { class: 'grow', text: ev.title + ' · ' + ev.date }),
        h('button', { type: 'button', class: 'btn small danger', text: 'Eliminar', onclick: () => remove(ev) }))))));
  }
  async function remove(ev) {
    if (!(await requestRole('edit-content'))) return;
    if (await confirmDialog('Eliminar evento', '¿Eliminar «' + ev.title + '»?', 'Eliminar', true)) { d.events = d.events.filter(x => x !== ev); store.save(); draw(); }
  }
  async function editEvent(ev) {
    if (!(await requestRole('edit-content'))) return;
    const date = h('input', { type: 'date', value: ev?.date || '', min: todayKey(), required: true });
    const r = await pictoEditor({ label: ev?.title || '', emoji: ev?.emoji || '🎉', kw: ev?.kw || '', img: ev?.img || '' },
      { title: ev ? 'Editar evento' : 'Nuevo evento', withText: false, withAudio: false, labelMax: 60, labelText: 'Qué va a pasar', extra: field('Fecha', date) });
    if (!r) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date.value)) return toast('Elige la fecha del evento.', 'warn');
    const out = { title: r.label, emoji: r.emoji, kw: r.kw, img: r.img, date: date.value };
    if (ev) Object.assign(ev, out);
    else { if (d.events.length >= 30) return toast('Máximo de 30 eventos.', 'warn'); d.events.push({ id: uid(), createdAt: todayKey(), ...out }); }
    store.save(); draw();
  }
  draw();
}
