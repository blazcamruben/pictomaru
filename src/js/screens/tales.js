// Cuentos adaptados: cada palabra con su pictograma encima. Se leen enteros o palabra a palabra (resaltando la que suena).
import { h, toast, confirmDialog, pageHeader, uid, field } from '../core/ui.js';
import { store } from '../core/store.js';
import { speech } from '../core/speech.js';
import { pictoImage } from '../core/picto.js';
import { pictoEditor } from '../core/editor.js';
import { requestRole } from '../main.js';
import { auth } from '../core/auth.js';
import { textToPictos } from '../core/text2picto.js';
import { wordCell, dictForProfile } from './textpicto.js';
import { taleLibrary, songLibrary } from '../data/defaults.js';

let stopReading = null;
const clean = t => t.replace(/[¿?¡!.,;:«»"]/g, '');

export function render(root, [mode, id]) {
  const d = store.data, s = store.settings;
  if (mode === 'read') { const t = d.tales.find(x => x.id === id); if (t) return read(root, t); }
  if (mode === 'lib') { const t = [...taleLibrary(), ...songLibrary()].find(x => x.id === id); if (t) return read(root, t, true); }
  if (mode === 'edit' && auth.can('edit-content')) { const t = d.tales.find(x => x.id === id); if (t) return edit(root, t); }
  root.append(pageHeader('Cuentos', 'Cuentos con pictogramas para leer juntos',
    h('button', { type: 'button', class: 'btn primary', text: '➕ Nuevo cuento', onclick: async () => {
      if (!(await requestRole('edit-content'))) return;
      if (d.tales.length >= 30) return toast('Máximo de 30 cuentos.', 'warn');
      const t = { id: uid(), title: 'Mi cuento', emoji: '📖', kw: '', img: '', pages: [{ text: 'Había una vez…', emoji: '📖', kw: '', img: '' }] };
      d.tales.push(t); store.save(); location.hash = '#/tales/edit/' + t.id;
    } })));
  const tile = (t, href, extra) => h('a', { class: 'tile', href },
    h('span', { class: 'ti' }, pictoImage(t)), h('span', {}, h('strong', { text: t.title }), h('br'), h('small', { text: (extra ? extra + ' · ' : '') + t.pages.length + (t.pages.length === 1 ? ' página' : ' páginas') })));
  root.append(h('h2', { text: '📖 Mis cuentos' }));
  if (!d.tales.length) root.append(h('p', { class: 'empty', text: 'No hay cuentos propios. Crea uno con «Nuevo cuento» o copia uno de la biblioteca.' }));
  else root.append(h('div', { class: 'tiles' }, d.tales.map(t => tile(t, '#/tales/read/' + t.id))));
  const mine = new Set(d.tales.map(t => t.id)), lib = taleLibrary().filter(t => !mine.has(t.id));
  if (lib.length) root.append(h('h2', { text: '📚 Más cuentos de PICTOMARU' }), h('p', { class: 'muted', text: 'Cuentos cortos para situaciones del día a día: ir al médico, esperar turno, la tormenta, cortarse el pelo…' }),
    h('div', { class: 'tiles', 'aria-label': 'Biblioteca de cuentos' }, lib.map(t => tile(t, '#/tales/lib/' + t.id, t.theme))));
  const songs = songLibrary().filter(t => !mine.has(t.id));
  if (songs.length) root.append(h('h2', { text: '🎵 Canciones populares' }), h('p', { class: 'muted', text: 'Canciones infantiles de siempre con un pictograma en cada palabra. Con «👆 Palabra a palabra» se van resaltando para cantarlas juntos.' }),
    h('div', { class: 'tiles', 'aria-label': 'Canciones populares' }, songs.map(t => tile(t, '#/tales/lib/' + t.id, 'Canción'))));
}

function read(root, t, fromLib = false) {
  const s = store.settings, dict = dictForProfile();
  let page = 0;
  const art = h('div', { class: 'tale-art' }), words = h('div', { class: 't2p tale-text' }), counter = h('p', { class: 'muted', style: { textAlign: 'center' } });
  const prev = h('button', { type: 'button', class: 'btn big', text: '◀ Anterior', onclick: () => go(page - 1) });
  const next = h('button', { type: 'button', class: 'btn big', text: 'Siguiente ▶', onclick: () => go(page + 1) });
  const byWord = h('button', { type: 'button', class: 'btn big', text: '👆 Palabra a palabra', onclick: wordByWord });
  function go(n) {
    stop(); page = Math.max(0, Math.min(t.pages.length - 1, n)); const p = t.pages[page];
    art.replaceChildren(p.img || p.kw || p.emoji ? pictoImage(p, { alt: '' }) : '');
    words.replaceChildren(...textToPictos(p.text, dict).map(tok => wordCell(tok, s)));
    counter.textContent = 'Página ' + (page + 1) + ' de ' + t.pages.length;
    prev.disabled = page === 0; next.disabled = page === t.pages.length - 1;
  }
  // Lee cada palabra y la resalta mientras suena; se para al cambiar de página o al pulsar de nuevo.
  async function wordByWord() {
    if (stopReading) return stop();
    let stopped = false; stopReading = () => { stopped = true; }; byWord.textContent = '⏹ Parar';
    for (const cell of words.querySelectorAll('.t2p-cell')) {
      if (stopped) break;
      cell.classList.add('reading'); cell.scrollIntoView?.({ block: 'nearest' });
      const w = clean(cell.getAttribute('aria-label')); if (w) await speech.speak(w, s);
      await new Promise(r => setTimeout(r, 250)); cell.classList.remove('reading');
    }
    stop();
  }
  function stop() { stopReading?.(); stopReading = null; byWord.textContent = '👆 Palabra a palabra'; words.querySelectorAll('.reading').forEach(c => c.classList.remove('reading')); }
  const copyBtn = h('button', { type: 'button', class: 'btn', text: '📥 Copiar a mis cuentos', onclick: async () => {
    if (!(await requestRole('edit-content'))) return;
    const d = store.data; if (d.tales.length >= 30) return toast('Máximo de 30 cuentos.', 'warn');
    const { theme, song, ...copy } = structuredClone(t); void song; d.tales.push(copy); store.save(); toast('Copiado a «Mis cuentos». Ya puedes cambiarlo.'); location.hash = '#/tales/read/' + t.id;
  } });
  root.append(pageHeader(t.title, '', fromLib ? copyBtn : auth.can('edit-content') ? h('a', { class: 'btn', href: '#/tales/edit/' + t.id, text: '✏️ Editar' }) : null, h('a', { class: 'btn', href: '#/tales', text: 'Cuentos' })),
    h('div', { class: 'card stack tale' }, art, words,
      h('div', { class: 'row', style: { justifyContent: 'center' } }, h('button', { type: 'button', class: 'btn big primary', text: '🔊 Leer la página', onclick: () => { stop(); speech.speak(t.pages[page].text, s); } }), byWord),
      h('div', { class: 'row', style: { justifyContent: 'space-between' } }, prev, counter, next)));
  go(0);
  return () => stop();
}

function edit(root, t) {
  const d = store.data;
  const title = h('input', { maxlength: 60, value: t.title, 'aria-label': 'Título del cuento', onchange: e => { t.title = e.target.value.trim() || 'Cuento'; store.save(); } });
  title.value = t.title;
  const list = h('div', { class: 'stack' });
  const draw = () => list.replaceChildren(...t.pages.map((p, i) => {
    const ta = h('textarea', { rows: 2, maxlength: 300, 'aria-label': 'Texto de la página ' + (i + 1), onchange: e => { p.text = e.target.value.trim(); store.save(); } }); ta.value = p.text;
    return h('div', { class: 'card row tale-page' },
      h('button', { type: 'button', class: 'tale-thumb', 'aria-label': 'Cambiar el dibujo de la página ' + (i + 1), onclick: async () => {
        const r = await pictoEditor({ label: p.text.slice(0, 40) || 'Dibujo', emoji: p.emoji, kw: p.kw, img: p.img }, { title: 'Dibujo de la página ' + (i + 1), withText: false, withAudio: false });
        if (r) { Object.assign(p, { emoji: r.emoji, kw: r.kw, img: r.img }); store.save(); draw(); } } }, pictoImage(p, { alt: '' })),
      h('div', { class: 'grow' }, h('strong', { text: 'Página ' + (i + 1) }), ta),
      h('div', { class: 'stack' },
        h('button', { type: 'button', class: 'btn small', 'aria-label': 'Subir página ' + (i + 1), text: '▲', disabled: i === 0, onclick: () => { [t.pages[i - 1], t.pages[i]] = [t.pages[i], t.pages[i - 1]]; store.save(); draw(); } }),
        h('button', { type: 'button', class: 'btn small danger', 'aria-label': 'Borrar página ' + (i + 1), text: '🗑️', disabled: t.pages.length === 1, onclick: () => { t.pages.splice(i, 1); store.save(); draw(); } })));
  }));
  draw();
  root.append(pageHeader('Editar cuento', 'El texto se convierte solo en pictogramas al leerlo', h('a', { class: 'btn primary', href: '#/tales/read/' + t.id, text: '▶ Leer' })),
    h('div', { class: 'card stack' }, field('Título', title),
      h('div', { class: 'row' }, h('span', { class: 'tale-thumb small' }, pictoImage(t, { alt: '' })), h('button', { type: 'button', class: 'btn', text: '🖼️ Portada', onclick: async () => {
        const r = await pictoEditor({ label: t.title, emoji: t.emoji, kw: t.kw, img: t.img }, { title: 'Portada', withText: false, withAudio: false });
        if (r) { Object.assign(t, { emoji: r.emoji, kw: r.kw, img: r.img }); store.save(); root.replaceChildren(); edit(root, t); } } }),
        h('button', { type: 'button', class: 'btn danger', text: '🗑️ Borrar cuento', onclick: async () => {
          if (await confirmDialog('Borrar cuento', '¿Borrar «' + t.title + '»?', 'Borrar', true)) { d.tales = d.tales.filter(x => x !== t); store.save(); location.hash = '#/tales'; } } }))),
    list, h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', text: '➕ Añadir página', onclick: () => {
      if (t.pages.length >= 20) return toast('Máximo de 20 páginas.', 'warn');
      t.pages.push({ text: '', emoji: '📖', kw: '', img: '' }); store.save(); draw(); list.lastElementChild?.querySelector('textarea')?.focus(); } })));
}
