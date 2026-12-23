import { h, pageHeader, toast, confirmDialog, promptDialog, uid } from '../core/ui.js';
import { store } from '../core/store.js';
import { speech } from '../core/speech.js';
import { pictoImage } from '../core/picto.js';
import { pictoEditor } from '../core/editor.js';
import { requestRole, go } from '../main.js';
import { auth } from '../core/auth.js';
import { normStory } from '../core/validate.js';
import { storyLibrary, GROUPS } from '../data/stories.js';

export function render(root, [mode, id]) {
  const d = store.data;
  const story = d.stories.find(x => x.id === id);
  if (mode === 'read' && story) return read(root, story);
  if (mode === 'edit' && story) return edit(root, story);
  if (mode === 'check') return check(root);
  root.append(pageHeader('Historias sociales', 'Explican paso a paso qué va a pasar y cómo puedo actuar',
    h('button', { type: 'button', class: 'btn primary', text: '➕ Nueva historia', onclick: async () => {
      if (!(await requestRole('edit-content'))) return;
      if (d.stories.length >= 60) return toast('Máximo de 60 historias.');
      const title = await promptDialog('Nueva historia social', 'Título', '', { maxlength: 100 });
      if (!title) return;
      const st = { id: uid(), title, emoji: '📖', steps: [] }; d.stories.push(st); store.save(); go('stories/edit/' + st.id);
    } })));
  if (!d.stories.length) root.append(h('p', { class: 'empty', text: 'No hay historias.' }));
  root.append(h('div', { class: 'tiles' }, d.stories.map(st => h('div', { class: 'card stack', style: { marginBottom: 0 } },
    h('div', { class: 'row' }, h('span', { style: { fontSize: '2.4rem' }, 'aria-hidden': 'true', text: st.emoji }), h('div', {}, h('h2', { text: st.title }), h('span', { class: 'muted', text: st.steps.length + ' páginas' }))),
    h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/stories/read/' + st.id, text: '📖 Leer' }),
      h('button', { type: 'button', class: 'btn', text: '✏️ Editar', onclick: async () => { if (await requestRole('edit-content')) go('stories/edit/' + st.id); } }))))));
  if (auth.role !== 'usuario') root.append(h('div', { class: 'row', style: { marginTop: '18px' } }, h('a', { class: 'btn', href: '#/stories/check', text: '🖼️ Repasar pictogramas' })), library(d));
}

// Repaso: cada historia con todos sus pictogramas a la vista, para cambiar de un toque el que no pegue con su frase.
function check(root) {
  const d = store.data, box = h('div', { class: 'stack' });
  root.append(pageHeader('Repasar pictogramas', 'Mira si cada dibujo pega con su frase. Toca uno para cambiarlo.', h('a', { class: 'btn', href: '#/stories', text: 'Hecho' })), box);
  const card = (st, mine) => h('section', { class: 'card stack', 'aria-label': st.title }, h('div', { class: 'row' }, h('h2', { class: 'grow', text: st.emoji + ' ' + st.title }),
    mine ? '' : h('button', { type: 'button', class: 'btn small', text: '➕ Añadir para cambiarla', 'aria-label': 'Añadir ' + st.title + ' para cambiarla', onclick: () => { if (addStory(d, st)) { store.emit(); toast('Añadida. Ya puedes cambiar sus dibujos.'); draw(); } } })),
    h('div', { class: 'check-grid' }, st.steps.map((p, i) => h(mine ? 'button' : 'div', { class: 'check-item', ...(mine ? { type: 'button', 'aria-label': 'Página ' + (i + 1) + ': ' + p.text + ' Cambiar', onclick: async () => {
      const r = await pictoEditor({ label: p.text, emoji: p.emoji, kw: p.kw, img: p.img, audio: p.audio }, { title: 'Cambiar pictograma', withText: false, withAudio: true, labelMax: 300, labelText: 'Texto de la página' });
      if (r) { Object.assign(p, { text: r.label, emoji: r.emoji, kw: r.kw, img: r.img, audio: r.audio }); store.save(); draw(); } } } : {}) }, h('span', { class: 'check-img' }, pictoImage(p)), h('span', { text: p.text })))));
  function draw() {
    const rest = storyLibrary().filter(x => !hasStory(d, x));
    box.replaceChildren(h('h2', { text: 'Tus historias (' + d.stories.length + ')' }), ...d.stories.map(x => card(x, true)), rest.length ? h('h2', { text: '📚 Sin añadir (' + rest.length + ')' }) : '', ...rest.map(x => card(x, false)));
  }
  draw();
}

// Biblioteca de historias ya escritas: solo la ven los adultos; añadir una no cambia las que ya hay.
export const hasStory = (d, s) => d.stories.find(x => x.id === s.id || x.shared === s.id);
export function addStory(d, s) {
  if (hasStory(d, s)) return hasStory(d, s);
  if (d.stories.length >= 60) { toast('Máximo de 60 historias.', 'warn'); return null; }
  const n = normStory(s); d.stories.push(n); store.save(); return n;
}
let libOpen = false;
function library(d) {
  const all = storyLibrary(), box = h('details', { class: 'card', 'data-lib': 'stories', style: { marginTop: '18px' }, ontoggle: e => { libOpen = e.target.open; } });
  box.open = libOpen;
  box.append(h('summary', { style: { fontWeight: 700, cursor: 'pointer', minHeight: '44px', display: 'flex', alignItems: 'center' }, text: '📚 Historias ya escritas (' + all.length + ')' }),
    h('p', { class: 'muted', text: 'Para situaciones habituales. Son borradores hechos con ayuda de IA: léelas antes y cámbialas para que cuenten lo que va a pasar de verdad: pon fotos del sitio y el nombre de quien acompaña.' }),
    ...GROUPS.map((g, i) => h('section', { class: 'stack', style: { marginTop: '14px' }, 'aria-label': g }, h('h3', { text: g }), all.filter(s => s.group === i).map(s => h('div', { class: 'list-item' },
      h('span', { style: { fontSize: '2rem' }, 'aria-hidden': 'true', text: s.emoji }),
      h('div', { class: 'grow' }, h('strong', { text: s.title }), h('div', { class: 'muted', text: s.steps.map(x => x.text).join(' ') })),
      hasStory(d, s) ? h('span', { class: 'badge ok', text: '✔ Añadida' }) : h('button', { type: 'button', class: 'btn small', text: '➕ Añadir', 'aria-label': 'Añadir ' + s.title, onclick: async () => {
        if (!(await requestRole('edit-content')) || !addStory(d, s)) return;
        store.emit(); toast('Historia añadida.'); } }))))));
  return box;
}

function read(root, st) {
  const s = store.settings;
  let i = 0;
  const page = h('div', { class: 'card story-page' });
  root.append(pageHeader(st.emoji + ' ' + st.title, '', h('a', { class: 'btn', href: '#/stories', text: 'Salir' })), page);
  function draw() {
    page.replaceChildren();
    if (!st.steps.length) { page.append(h('p', { class: 'empty', text: 'Esta historia no tiene páginas.' })); return; }
    const step = st.steps[i];
    page.append(h('p', { class: 'muted', style: { fontSize: '1rem' }, text: 'Página ' + (i + 1) + ' de ' + st.steps.length }), pictoImage(step), h('p', { 'aria-live': 'polite', text: step.text }),
      h('div', { class: 'row', style: { justifyContent: 'center' } },
        h('button', { type: 'button', class: 'btn big', disabled: i === 0, text: '◀ Anterior', onclick: () => { i--; draw(); } }),
        h('button', { type: 'button', class: 'btn big', text: step.audio ? '🎙️ Escuchar' : '🔊 Leer', onclick: () => narrate(step) }),
        i < st.steps.length - 1 ? h('button', { type: 'button', class: 'btn big primary', text: 'Siguiente ▶', onclick: () => { i++; draw(); } })
          : h('button', { type: 'button', class: 'btn big primary', text: '✓ Terminar', onclick: () => { store.log('historia', st.title, true); toast('¡Historia terminada!'); go('stories'); } })));
    narrate(step);
  }
  // Narración: la grabación de una persona de confianza si existe; si no, la voz del dispositivo.
  async function narrate(step) { const a = step.audio ? await store.getMedia(step.audio) : null; if (a) speech.play(a); else speech.speak(step.text, s); }
  draw();
}

function edit(root, st) {
  const d = store.data;
  const list = h('ol', { class: 'list' });
  root.append(pageHeader('Editar historia', '', h('a', { class: 'btn primary', href: '#/stories/read/' + st.id, text: '📖 Leer' }), h('a', { class: 'btn', href: '#/stories', text: 'Hecho' })),
    h('div', { class: 'card row' },
      h('input', { class: 'text', maxlength: 8, value: st.emoji, style: { maxWidth: '100px' }, 'aria-label': 'Emoji', onchange: e => { st.emoji = e.target.value.trim() || '📖'; store.save(); } }),
      h('input', { class: 'text', maxlength: 100, value: st.title, style: { flex: 1 }, 'aria-label': 'Título', onchange: e => { st.title = e.target.value.trim() || st.title; store.save(); } })),
    h('div', { class: 'card' }, h('h2', { text: 'Páginas' }), list, h('div', { class: 'row', style: { marginTop: '12px' } },
      h('button', { type: 'button', class: 'btn primary', text: '➕ Añadir página', onclick: async () => {
        if (st.steps.length >= 30) return toast('Máximo de 30 páginas.');
        const r = await pictoEditor({}, { title: 'Nueva página', withText: false, withAudio: true, labelMax: 300, labelText: 'Texto de la página' });
        if (r) { st.steps.push({ text: r.label, emoji: r.emoji, kw: r.kw, img: r.img, audio: r.audio }); store.save(); draw(); } } }),
      h('button', { type: 'button', class: 'btn danger', text: '🗑️ Eliminar historia', onclick: async () => {
        if (await confirmDialog('Eliminar historia', '¿Eliminar «' + st.title + '»?', 'Eliminar', true)) { d.stories = d.stories.filter(x => x !== st); store.save(); go('stories'); } } }))),
    h('p', { class: 'muted', text: 'Consejo: escribe frases cortas en primera persona, describe lo que pasará y qué puedo hacer si me siento mal.' }));
  function draw() {
    list.replaceChildren();
    st.steps.forEach((p, i) => list.append(h('li', { class: 'list-item' }, h('span', { style: { width: '56px', height: '56px', display: 'block' } }, pictoImage(p)),
      h('div', { class: 'grow', text: (i + 1) + '. ' + p.text + (p.audio ? ' 🎙️' : '') }),
      h('button', { type: 'button', class: 'btn small', text: '▲', 'aria-label': 'Subir página', disabled: i === 0, onclick: () => { [st.steps[i - 1], st.steps[i]] = [st.steps[i], st.steps[i - 1]]; store.save(); draw(); } }),
      h('button', { type: 'button', class: 'btn small', text: 'Editar', onclick: async () => {
        const r = await pictoEditor({ label: p.text, emoji: p.emoji, kw: p.kw, img: p.img, audio: p.audio }, { title: 'Editar página', withText: false, withAudio: true, labelMax: 300, labelText: 'Texto de la página' });
        if (r) { Object.assign(p, { text: r.label, emoji: r.emoji, kw: r.kw, img: r.img, audio: r.audio }); store.save(); draw(); } } }),
      h('button', { type: 'button', class: 'btn small danger', text: '✕', 'aria-label': 'Eliminar página', onclick: () => { st.steps.splice(i, 1); store.save(); draw(); } }))));
    if (!st.steps.length) list.append(h('li', { class: 'empty', text: 'Añade la primera página.' }));
  }
  draw();
}
