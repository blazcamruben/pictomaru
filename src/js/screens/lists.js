// Listas con pictogramas (la compra, recoger el cuarto…): la persona las sigue y va tachando; un adulto las prepara.
import { h, toast, confirmDialog, pageHeader, uid, field } from '../core/ui.js';
import { store } from '../core/store.js';
import { speech } from '../core/speech.js';
import { pictoImage } from '../core/picto.js';
import { pictoEditor } from '../core/editor.js';
import { requestRole } from '../main.js';
import { auth } from '../core/auth.js';
import { textToPictos } from '../core/text2picto.js';
import { dictForProfile } from './textpicto.js';
import { vibrate } from '../core/native.js';

let current = null;

// «leche, pan, 2 yogures» → elementos con el pictograma de la palabra principal que se encuentre.
export function itemsFromText(text, dict) {
  return text.split(/[,;\n]+/).map(x => x.trim()).filter(Boolean).slice(0, 40).map(label => {
    const toks = textToPictos(label, dict).filter(t => t.entry);
    const e = toks.find(t => t.entry.img || t.entry.kw) || toks[0];
    return { id: uid(), label: label.slice(0, 60), emoji: e?.entry.emoji || '📝', kw: e?.entry.kw || '', img: e?.entry.img || '', done: false };
  });
}

export function render(root, [id, editId]) {
  const d = store.data, s = store.settings;
  if (id === 'edit') { const l = d.lists.find(x => x.id === editId); if (l) { current = l.id; edit(root, l); return; } id = ''; }
  if (id) current = id;
  const list = d.lists.find(l => l.id === current);
  if (!list) return overview();
  const grid = h('div', { class: 'list-grid', role: 'list' });
  const status = h('p', { class: 'step-text', 'aria-live': 'polite', style: { textAlign: 'center' } });
  const draw = () => {
    grid.replaceChildren(...list.items.map(it => h('button', { type: 'button', role: 'listitem', class: 'list-card' + (it.done ? ' done' : ''), 'aria-pressed': String(it.done), 'aria-label': it.label + (it.done ? ', hecho' : ''),
      onclick: () => { it.done = !it.done; store.save(); if (it.done) { vibrate(); speech.speak(it.label, s); } draw(); } },
      pictoImage(it), h('span', { class: 'plabel', text: it.label }), it.done ? h('span', { class: 'list-check', 'aria-hidden': 'true', text: '✓' }) : null)));
    const left = list.items.filter(i => !i.done).length;
    status.textContent = !list.items.length ? 'La lista está vacía.' : left ? 'Quedan ' + left : '¡Lista terminada! 🎉';
    if (list.items.length && !left) speech.speak('¡Lista terminada!', s);
  };
  root.append(pageHeader(list.emoji + ' ' + list.name, 'Toca cada cosa cuando la tengas o la hagas',
    h('button', { type: 'button', class: 'btn', text: '↺ Empezar de nuevo', onclick: () => { list.items.forEach(i => { i.done = false; }); store.save(); draw(); } }),
    auth.role !== 'usuario' ? h('a', { class: 'btn', href: '#/lists/edit/' + list.id, text: '✏️ Editar' }) : null,
    h('a', { class: 'btn', href: '#/lists/', text: 'Listas', onclick: () => { current = null; } })), status, grid);
  draw();

  function overview() {
    current = null;
    root.append(pageHeader('Listas', 'La compra, tareas de casa…',
      h('button', { type: 'button', class: 'btn primary', text: '➕ Nueva lista', onclick: async () => {
        if (!(await requestRole('edit-content'))) return;
        if (d.lists.length >= 20) return toast('Máximo de 20 listas.', 'warn');
        const l = { id: uid(), name: 'Nueva lista', emoji: '📝', items: [] }; d.lists.push(l); store.save(); location.hash = '#/lists/edit/' + l.id;
      } })));
    if (!d.lists.length) return root.append(h('p', { class: 'empty', text: 'No hay listas.' }));
    root.append(h('div', { class: 'tiles' }, d.lists.map(l => h('a', { class: 'tile', href: '#/lists/' + l.id },
      h('span', { class: 'ti', text: l.emoji }), h('span', {}, h('strong', { text: l.name }), h('br'), h('small', { text: l.items.filter(i => i.done).length + ' de ' + l.items.length + ' hechas' }))))));
  }
}

async function edit(root, list) {
  if (!(await requestRole('edit-content'))) { location.hash = '#/lists/' + list.id; return; }
  const d = store.data;
  const name = h('input', { maxlength: 60, value: list.name, 'aria-label': 'Nombre de la lista', onchange: e => { list.name = e.target.value.trim() || 'Lista'; store.save(); } }); name.value = list.name;
  const quick = h('textarea', { rows: 2, maxlength: 600, placeholder: 'Escribe varias cosas separadas por comas: leche, pan, plátanos, yogures', 'aria-label': 'Añadir varias cosas' });
  const items = h('ul', { class: 'list' });
  const draw = () => items.replaceChildren(...list.items.map((it, i) => h('li', { class: 'list-item' }, h('span', { style: { width: '56px', height: '56px', display: 'block' } }, pictoImage(it)),
    h('span', { class: 'grow', text: it.label }),
    h('button', { type: 'button', class: 'btn small', 'aria-label': 'Cambiar ' + it.label, text: '✏️', onclick: async () => {
      const r = await pictoEditor({ label: it.label, emoji: it.emoji, kw: it.kw, img: it.img }, { title: 'Cambiar', withText: false, withAudio: false, labelMax: 60 });
      if (r) { Object.assign(it, { label: r.label, emoji: r.emoji, kw: r.kw, img: r.img }); store.save(); draw(); } } }),
    h('button', { type: 'button', class: 'btn small', 'aria-label': 'Subir ' + it.label, text: '▲', disabled: i === 0, onclick: () => { [list.items[i - 1], list.items[i]] = [list.items[i], list.items[i - 1]]; store.save(); draw(); } }),
    h('button', { type: 'button', class: 'btn small danger', 'aria-label': 'Quitar ' + it.label, text: '✕', onclick: () => { list.items.splice(i, 1); store.save(); draw(); } }))));
  draw();
  root.append(pageHeader('Editar lista', '', h('a', { class: 'btn primary', href: '#/lists/' + list.id, text: '✓ Hecho' })),
    h('div', { class: 'card stack' }, field('Nombre', name),
      field('Añadir varias cosas a la vez', quick, 'Cada cosa recibe el pictograma de su palabra principal si está en el tablero o en la app.'),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn primary', text: '➕ Añadir', onclick: () => {
          const add = itemsFromText(quick.value, dictForProfile()).slice(0, 40 - list.items.length);
          if (!add.length) return toast(list.items.length >= 40 ? 'Máximo de 40 cosas por lista.' : 'Escribe algo para añadir.', 'warn');
          list.items.push(...add); quick.value = ''; store.save(); draw(); toast('Añadidas ' + add.length + '.');
        } }),
        h('button', { type: 'button', class: 'btn', text: '🖼️ Añadir con pictograma', onclick: async () => {
          if (list.items.length >= 40) return toast('Máximo de 40 cosas por lista.', 'warn');
          const r = await pictoEditor({ label: '', emoji: '📝' }, { title: 'Nueva cosa', withText: false, withAudio: false, labelMax: 60 });
          if (r) { list.items.push({ id: uid(), label: r.label, emoji: r.emoji, kw: r.kw, img: r.img, done: false }); store.save(); draw(); }
        } }),
        h('button', { type: 'button', class: 'btn danger', text: '🗑️ Borrar lista', onclick: async () => {
          if (await confirmDialog('Borrar lista', '¿Borrar «' + list.name + '»?', 'Borrar', true)) { d.lists = d.lists.filter(l => l !== list); store.save(); current = null; location.hash = '#/lists/'; }
        } }))),
    items);
}
