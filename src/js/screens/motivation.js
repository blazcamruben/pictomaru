// Apoyos de motivación muy usados en CAA y autismo: tablero «Primero / Después» y economía de fichas.
import { h, pageHeader, toast, modal } from '../core/ui.js';
import { store } from '../core/store.js';
import { speech } from '../core/speech.js';
import { pictoImage } from '../core/picto.js';
import { pictoEditor } from '../core/editor.js';
import { vibrate } from '../core/native.js';
import { requestRole } from '../main.js';

let tab = 'primero', cfgOpen = false;
const mini = it => ({ label: it.label, emoji: it.emoji, kw: it.kw || '', img: it.img || '' });

// Elegir un pictograma del tablero (o crear uno nuevo).
async function pickPicto(title) {
  const all = store.data.board.filter(c => !c.hidden).flatMap(c => c.items.filter(i => !i.hidden));
  const q = h('input', { type: 'search', class: 'text', placeholder: 'Buscar…', 'aria-label': 'Buscar pictograma' });
  const grid = h('div', { class: 'picker' });
  let chosen = null, close;
  const draw = () => grid.replaceChildren(...all.filter(i => i.label.toLowerCase().includes(q.value.trim().toLowerCase())).slice(0, 60).map(i =>
    h('button', { type: 'button', 'aria-label': i.label, onclick: () => { chosen = mini(i); close(); } }, pictoImage(i), h('span', { text: i.label }))));
  q.oninput = draw; draw();
  const p = modal(title, h('div', { class: 'stack' }, q, grid, h('button', { type: 'button', class: 'btn', text: '➕ Crear uno nuevo (foto, ARASAAC…)', onclick: () => { chosen = 'new'; close(); } })), [{ label: 'Cancelar', value: null }]);
  close = () => document.querySelector('dialog.modal .modal-actions .btn')?.click();
  await p;
  if (chosen === 'new') { const r = await pictoEditor({}, { title, withText: false, withAudio: false, labelMax: 60 }); return r ? mini(r) : null; }
  return chosen;
}

export function render(root) {
  const s = store.settings, d = store.data;
  const tabs = h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Motivación' });
  const body = h('div', { style: { marginTop: '14px' } });
  root.append(pageHeader('Motivación', 'Anticipar qué viene después y conseguir recompensas'), tabs, body);
  function draw() {
    tabs.replaceChildren(...[['primero', '1️⃣ Primero / Después'], ['fichas', '🪙 Economía de fichas']].map(([v, l]) =>
      h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === v), text: l, onclick: () => { tab = v; draw(); } })));
    body.replaceChildren();
    (tab === 'primero' ? primero : fichas)();
  }
  function primero() {
    const ft = d.firstThen;
    const slot = (key, title, color) => {
      const it = ft[key];
      return h('div', { class: 'card stack', style: { textAlign: 'center', borderTop: '8px solid ' + color, marginBottom: 0 } },
        h('h2', { text: title }),
        it ? h('div', { style: { height: 'min(40vw, 240px)' } }, pictoImage(it)) : h('p', { class: 'empty', text: 'Sin elegir' }),
        it ? h('p', { class: 'step-text', style: { margin: 0 }, text: it.label }) : null,
        h('button', { type: 'button', class: 'btn', text: it ? 'Cambiar' : 'Elegir', onclick: async () => {
          if (!(await requestRole('edit-content'))) return;
          const r = await pickPicto(title); if (r) { ft[key] = r; ft.done = false; store.save(); draw(); } } }));
    };
    const say = () => { if (ft.first && ft.then) speech.speak('Primero ' + ft.first.label + '. Después ' + ft.then.label, s); };
    body.append(h('div', { class: 'grid-2' }, slot('first', 'Primero', 'var(--blue)'), slot('then', 'Después', 'var(--green)')),
      h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '16px' } },
        h('button', { type: 'button', class: 'btn big', text: '🔊 Decir', disabled: !(ft.first && ft.then), onclick: say }),
        h('button', { type: 'button', class: 'btn big primary', text: '✓ «Primero» terminado', disabled: !(ft.first && ft.then), onclick: () => {
          store.log('primero-despues', ft.first.label + ' → ' + ft.then.label, true); vibrate();
          speech.speak('¡Muy bien! Ahora toca: ' + ft.then.label, s); toast('¡Ahora toca: ' + ft.then.label + '!'); } })));
  }
  function fichas() {
    const t = d.tokens;
    const tokenRow = h('div', { class: 'row', style: { justifyContent: 'center', gap: '12px' }, role: 'img', 'aria-label': t.count + ' de ' + t.goal + ' fichas' },
      Array.from({ length: t.goal }, (_, i) => h('span', { 'aria-hidden': 'true', style: { width: 'clamp(48px, 9vw, 84px)', height: 'clamp(48px, 9vw, 84px)', borderRadius: '50%', display: 'grid', placeItems: 'center',
        fontSize: 'clamp(1.6rem, 5vw, 2.8rem)', border: '4px dashed var(--line)', background: i < t.count ? 'var(--yellow)' : 'transparent', borderStyle: i < t.count ? 'solid' : 'dashed' }, text: i < t.count ? '⭐' : '' })));
    const done = t.count >= t.goal;
    body.append(h('div', { class: 'card stack', style: { textAlign: 'center' } },
      h('h2', { text: 'Estoy trabajando para conseguir:' }),
      t.reward ? h('div', { style: { height: '180px' } }, pictoImage(t.reward)) : h('p', { class: 'empty', text: 'Elige una recompensa' }),
      t.reward ? h('p', { class: 'step-text', style: { margin: 0 }, text: t.reward.label }) : null,
      tokenRow,
      h('p', { class: 'feedback ' + (done ? 'ok' : ''), 'aria-live': 'polite', text: done ? '¡Conseguido! 🎉' : 'Faltan ' + (t.goal - t.count) + ' fichas' }),
      h('div', { class: 'row', style: { justifyContent: 'center' } },
        !done ? h('button', { type: 'button', class: 'btn big primary', text: '⭐ Dar una ficha', disabled: !t.reward, onclick: async () => {
          if (!(await requestRole('edit-content'))) return;
          t.count++; vibrate(); store.log('ficha', (t.reward?.label || '') + ' ' + t.count + '/' + t.goal);
          if (t.count >= t.goal) { t.earned++; store.data.games.stars++; speech.speak('¡Conseguido! Ahora toca: ' + t.reward.label, s); store.log('recompensa', t.reward.label, true); }
          else speech.speak('¡Muy bien! Llevas ' + t.count + ' fichas', s);
          store.save(); draw(); } })
          : h('button', { type: 'button', class: 'btn big', text: '↺ Empezar otra vez', onclick: async () => { if (!(await requestRole('edit-content'))) return; t.count = 0; store.save(); draw(); } })),
      h('p', { class: 'muted', text: 'Recompensas conseguidas: ' + t.earned + '. Las fichas las da un adulto (modo familia o profesional).' })),
      h('details', { class: 'card', open: cfgOpen || !t.reward, ontoggle: e => (cfgOpen = e.currentTarget.open) }, h('summary', { text: 'Configurar (adulto)' }), h('div', { class: 'row', style: { marginTop: '10px' } },
        h('button', { type: 'button', class: 'btn', text: '🎁 Elegir recompensa', onclick: async () => {
          if (!(await requestRole('edit-content'))) return;
          const r = await pickPicto('Recompensa'); if (r) { t.reward = r; t.count = 0; store.save(); draw(); } } }),
        h('label', { class: 'field', style: { minWidth: '200px' } }, 'Número de fichas', h('select', { onchange: async e => {
          if (!(await requestRole('edit-content'))) { e.target.value = t.goal; return; }
          t.goal = Number(e.target.value); t.count = Math.min(t.count, t.goal); store.save(); draw(); } },
          [3, 4, 5, 6, 8, 10].map(n => { const o = h('option', { value: n, text: n + ' fichas' }); if (n === t.goal) o.selected = true; return o; }))))));
  }
  draw();
}
