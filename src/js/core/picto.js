// Representación visual de un pictograma: foto/imagen propia → ARASAAC incluido → emoji.
import { h } from './ui.js';
import { store } from './store.js';
import { bundledFor } from './arasaac.js';

export function pictoImage(item, { size = '', alt = '' } = {}) {
  const box = h('span', { class: 'pimg ' + size, 'aria-hidden': alt ? null : 'true' });
  const fallback = () => { box.replaceChildren(h('span', { class: 'pemoji', text: item?.emoji || '🔲' })); };
  const setImg = src => {
    const img = h('img', { src, alt, loading: 'lazy', decoding: 'async', draggable: 'false' });
    img.onerror = fallback;
    box.replaceChildren(img);
  };
  if (item?.img) {
    fallback();
    store.getMedia(item.img).then(src => { if (src) setImg(src); });
  } else {
    const b = bundledFor(item?.kw);
    if (b) setImg(b); else fallback();
  }
  return box;
}
// Botón de pictograma accesible.
export function pictoButton(item, onActivate, { extraClass = '', label } = {}) {
  const s = store.settings;
  const text = label ?? item.label;
  const fz = s.fitzgerald && item.pos ? ' pos-' + item.pos : '';
  const extra = item.text && item.text.toLowerCase().replace(/[¿?]/g, '') !== item.label.toLowerCase() ? ': ' + item.text : '';
  const b = h('button', { type: 'button', class: 'picto ' + extraClass + fz, 'aria-label': text + extra, 'data-id': item.id || null },
    pictoImage(item),
    s.showLabels ? h('span', { class: 'plabel', text: s.upper ? text.toUpperCase() : text }) : null,
    item.audio ? h('span', { class: 'pbadge', 'aria-hidden': 'true', text: '🎙️' }) : null);
  attachActivation(b, onActivate);
  return b;
}
// Activación con «pulsación mantenida» opcional para evitar toques accidentales (temblor, motricidad).
// Teclado, TalkBack y activación programática (detail===0) siempre funcionan de forma directa.
export function attachActivation(el, fn) {
  const hold = store.settings.holdMs;
  if (!hold) { el.addEventListener('click', fn); return; }
  let timer = null, fired = false;
  const cancel = () => { clearTimeout(timer); timer = null; el.classList.remove('holding'); };
  el.style.setProperty('--hold', hold + 'ms');
  el.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    fired = false; el.classList.add('holding');
    timer = setTimeout(() => { fired = true; cancel(); fn(e); }, hold);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => el.addEventListener(t, cancel));
  el.addEventListener('click', e => { if (e.detail === 0) fn(e); else if (!fired) e.preventDefault(); fired = false; });
}

// Hueco vacío que conserva la posición de un pictograma oculto por nivel (planificación motora).
export function pictoGhost() { return h('div', { class: 'picto ghost', 'aria-hidden': 'true' }); }
