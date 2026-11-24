// Selector de pictogramas del tablero del perfil (con buscador) y opción de crear uno nuevo.
import { h, modal } from './ui.js';
import { store } from './store.js';
import { pictoImage } from './picto.js';
import { pictoEditor } from './editor.js';

export const mini = it => ({ label: it.label, emoji: it.emoji, kw: it.kw || '', img: it.img || '', text: it.text || it.label, pos: it.pos || '', ref: it.id || '' });

export async function pickPicto(title, { allowNew = true } = {}) {
  const all = store.data.board.filter(c => !c.hidden).flatMap(c => c.items.filter(i => !i.hidden));
  const q = h('input', { type: 'search', class: 'text', placeholder: 'Buscar…', 'aria-label': 'Buscar pictograma' });
  const grid = h('div', { class: 'picker' });
  let chosen = null, close;
  const draw = () => {
    const t = q.value.trim().toLowerCase(), seen = new Set();
    grid.replaceChildren(...all.filter(i => (i.label + ' ' + i.text).toLowerCase().includes(t) && !seen.has(i.label) && seen.add(i.label)).slice(0, 60).map(i =>
      h('button', { type: 'button', 'aria-label': i.label, onclick: () => { chosen = mini(i); close(); } }, pictoImage(i), h('span', { text: i.label }))));
  };
  q.oninput = draw; draw();
  const p = modal(title, h('div', { class: 'stack' }, q, grid,
    allowNew ? h('button', { type: 'button', class: 'btn', text: '➕ Crear uno nuevo (foto, ARASAAC…)', onclick: () => { chosen = 'new'; close(); } }) : null), [{ label: 'Cancelar', value: null }]);
  close = () => document.querySelector('dialog.modal .modal-actions .btn')?.click();
  await p;
  if (chosen === 'new') { const r = await pictoEditor({}, { title, withAudio: false, labelMax: 60, withGrammar: true }); return r ? mini({ ...r, id: '' }) : null; }
  return chosen;
}
