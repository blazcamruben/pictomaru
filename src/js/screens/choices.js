import { h, pageHeader, toast } from '../core/ui.js';
import { store } from '../core/store.js';
import { speech } from '../core/speech.js';
import { pictoImage } from '../core/picto.js';

// Tablero de elección: el adulto prepara 2–4 opciones con pictogramas del tablero y la persona elige.
let options = [];
export function render(root) {
  const s = store.settings;
  const all = store.data.board.filter(c => !c.hidden).flatMap(c => c.items.filter(i => !i.hidden));
  const stage = h('div');
  const q = h('input', { class: 'text', maxlength: 80, placeholder: '¿Qué quieres? (pregunta opcional)', 'aria-label': 'Pregunta' });
  const search = h('input', { class: 'text', type: 'search', placeholder: 'Buscar pictograma…', 'aria-label': 'Buscar pictograma para las opciones' });
  const results = h('div', { class: 'picker' });
  const draw = () => {
    stage.replaceChildren();
    if (options.length < 2) { stage.append(h('p', { class: 'empty', text: 'Elige al menos 2 opciones abajo.' })); return; }
    stage.append(h('div', { class: 'choice-grid' }, options.map(o => h('button', { type: 'button', class: 'picto', style: { minHeight: '220px' }, 'aria-label': o.label, onclick: () => {
      speech.speak(o.text || o.label, s); store.log('eleccion', o.label); toast('Elegido: ' + o.label);
    } }, pictoImage(o), h('span', { class: 'plabel', style: { fontSize: '1.5rem' }, text: o.label })))));
  };
  const drawResults = () => {
    const term = search.value.trim().toLowerCase();
    results.replaceChildren(...all.filter(i => !term || i.label.toLowerCase().includes(term)).slice(0, 40).map(i => h('button', { type: 'button', 'aria-pressed': String(options.some(o => o.id === i.id)), onclick: () => {
      if (options.some(o => o.id === i.id)) options = options.filter(o => o.id !== i.id);
      else if (options.length >= 4) return toast('Máximo 4 opciones.'); else options.push(i);
      draw(); drawResults();
    } }, pictoImage(i), h('span', { text: i.label }))));
  };
  search.oninput = drawResults;
  root.append(pageHeader('Elegir', 'Ofrece 2, 3 o 4 opciones claras'),
    h('div', { class: 'card stack' }, h('div', { class: 'row' }, q, h('button', { type: 'button', class: 'btn', text: '🔊 Preguntar', onclick: () => speech.speak(q.value.trim() || '¿Qué eliges?', s) })), stage),
    h('details', { class: 'card', open: options.length < 2 }, h('summary', { text: 'Preparar opciones' }), h('div', { class: 'stack', style: { marginTop: '10px' } }, search, results,
      h('button', { type: 'button', class: 'btn', text: 'Vaciar opciones', onclick: () => { options = []; draw(); drawResults(); } }))));
  draw(); drawResults();
}
