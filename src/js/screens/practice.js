import { h, pageHeader } from '../core/ui.js';
import { store } from '../core/store.js';
import { speech } from '../core/speech.js';
import { SITUATIONS } from '../data/defaults.js';
import { vibrate } from '../core/native.js';
import { pictoImage } from '../core/picto.js';
import { auth } from '../core/auth.js';
import { confirmDialog } from '../core/ui.js';

export function render(root, [id]) {
  const sit = SITUATIONS.find(x => x.id === id);
  if (sit) return play(root, sit);
  root.append(pageHeader('Practicar situaciones', 'Ensayar situaciones cotidianas eligiendo qué hacer en cada momento'),
    h('div', { class: 'tiles' }, SITUATIONS.map(x => h('a', { class: 'tile', href: '#/practice/' + x.id, style: { '--c': 'var(--orange)' } },
      h('span', { class: 'ti', 'aria-hidden': 'true', text: x.emoji }), h('span', {}, h('strong', { text: x.title }), h('br'), h('small', { text: x.steps.length + ' momentos' }))))),
    h('p', { class: 'muted', style: { marginTop: '14px' }, text: 'Para situaciones personalizadas, crea una historia social con los pasos de la situación real.' }),
    drillsSection());
}
// Frases para practicar con el tablero real: se hacen en Comunicar, con las mismas posiciones de siempre.
function drillsSection() {
  const d = store.data;
  const find = id => { for (const c of d.board) for (const i of c.items) if (i.id === id) return i; return null; };
  const list = d.drills.filter(dr => dr.ids.every(find));
  return h('section', { style: { marginTop: '22px' } }, h('h2', { text: '🎯 Frases con mi tablero' }),
    h('p', { class: 'muted', text: 'Se practican en Comunicar, tocando los pictogramas en su sitio habitual. Si te equivocas, se resalta dónde está el siguiente. Para crear una nueva: forma la frase en Comunicar y pulsa «Practicar esta frase».' }),
    list.length ? h('ul', { class: 'list' }, list.map(dr => h('li', { class: 'list-item' },
      h('div', { class: 'row', style: { gap: '6px' } }, dr.ids.map(find).map(it => h('span', { style: { width: '44px', height: '44px', display: 'block' } }, pictoImage(it)))),
      h('strong', { class: 'grow', text: dr.title }),
      h('a', { class: 'btn primary', href: '#/communicate/practicar/' + dr.id, text: '▶ Practicar' }),
      auth.can('edit-content') ? h('button', { type: 'button', class: 'btn small danger', text: 'Eliminar', 'aria-label': 'Eliminar ' + dr.title, onclick: async e => {
        if (await confirmDialog('Eliminar frase de práctica', '«' + dr.title + '»', 'Eliminar', true)) { d.drills = d.drills.filter(x => x !== dr); store.save(); e.target.closest('li').remove(); } } }) : null)))
      : h('p', { class: 'empty', text: 'No hay frases de práctica disponibles.' }));
}
function play(root, sit) {
  const s = store.settings;
  let i = 0, errors = 0;
  const box = h('div', { class: 'card player' });
  root.append(pageHeader(sit.emoji + ' ' + sit.title, '', h('a', { class: 'btn', href: '#/practice', text: 'Salir' })), box);
  function draw() {
    box.replaceChildren();
    if (i >= sit.steps.length) {
      store.log('practica', sit.title, errors === 0);
      if (errors === 0) { store.data.games.stars++; store.save(); }
      box.append(h('div', { style: { fontSize: '4rem' }, 'aria-hidden': 'true', text: '🎉' }), h('p', { class: 'step-text', text: '¡Has practicado «' + sit.title + '»!' }),
        h('p', { class: 'muted', text: errors ? 'Lo has vuelto a intentar ' + errors + ' veces. ¡Practicar ayuda!' : 'Todo a la primera ⭐' }),
        h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', text: '↺ Repetir', onclick: () => { i = 0; errors = 0; draw(); } }), h('a', { class: 'btn primary', href: '#/practice', text: 'Otras situaciones' })));
      speech.speak('¡Muy bien!', s);
      return;
    }
    const step = sit.steps[i];
    const fb = h('p', { class: 'feedback', 'aria-live': 'polite' });
    box.append(h('p', { class: 'muted', text: 'Momento ' + (i + 1) + ' de ' + sit.steps.length }), h('p', { class: 'step-text', text: step.q }),
      h('button', { type: 'button', class: 'btn', text: '🔊 Escuchar', onclick: () => speech.speak(step.q, s) }),
      h('div', { class: 'stack', style: { width: '100%', maxWidth: '640px' } }, step.options.map(([text, ok]) => h('button', { type: 'button', class: 'btn big', style: { justifyContent: 'flex-start' }, text, onclick: e => {
        speech.speak(text, s);
        if (ok) { fb.textContent = '¡Bien hecho!'; fb.className = 'feedback ok'; vibrate(); setTimeout(() => { i++; draw(); }, 1300); }
        else { errors++; e.currentTarget.disabled = true; fb.textContent = 'Mejor prueba otra opción.'; fb.className = 'feedback no'; }
      } }))), fb);
    speech.speak(step.q, s);
  }
  draw();
}
