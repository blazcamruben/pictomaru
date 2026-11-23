import { h, toast, confirmDialog, promptDialog, modal, uid } from '../core/ui.js';
import { store } from '../core/store.js';
import { auth } from '../core/auth.js';
import { speech } from '../core/speech.js';
import { pictoButton, pictoImage, attachActivation } from '../core/picto.js';
import { pictoEditor } from '../core/editor.js';
import { shareText, vibrate } from '../core/native.js';
import { bundledFor, downloadByKeyword } from '../core/arasaac.js';
import { requestRole } from '../main.js';

let sentence = [];            // se conserva al cambiar de pantalla dentro de la sesión
let currentCat = null;

export function render(root) {
  const d = store.data, s = store.settings;
  let editing = false;
  if (!d.board.some(c => c.id === currentCat)) currentCat = d.board.find(c => !c.hidden)?.id || d.board[0]?.id;

  const sentenceBox = h('div', { class: 'sentence', 'aria-live': 'polite', 'aria-label': 'Frase' });
  const speakBtn = h('button', { type: 'button', class: 'btn speak', 'aria-label': 'Decir la frase', text: '🔊 Hablar', onclick: speakSentence });
  const bar = h('div', { class: 'sentence-bar' }, sentenceBox, h('div', { class: 'sentence-actions' },
    speakBtn,
    h('button', { type: 'button', class: 'btn', 'aria-label': 'Borrar la última palabra', text: '⌫', onclick: () => { sentence.pop(); drawSentence(); } }),
    h('button', { type: 'button', class: 'btn', 'aria-label': 'Borrar toda la frase', text: '✕', onclick: () => { sentence = []; speech.stop(); drawSentence(); } }),
    h('button', { type: 'button', class: 'btn', 'aria-label': 'Guardar la frase como favorita', text: '⭐', onclick: saveFavorite }),
    h('button', { type: 'button', class: 'btn', 'aria-label': 'Compartir la frase', text: '📤', onclick: share })));
  const suggest = h('div', { class: 'suggest', 'aria-label': 'Sugerencias' });
  const favRow = h('div', { class: 'fav-row', 'aria-label': 'Frases favoritas' });
  const cats = h('div', { class: 'cats', role: 'tablist', 'aria-label': 'Categorías' });
  const board = h('div', { class: 'board', role: 'tabpanel', id: 'board' });
  const tools = h('div', { class: 'row no-print', style: { margin: '14px 0' } });

  root.append(h('h1', { class: 'visually-hidden page-title', tabindex: '-1', text: 'Comunicar' }), bar, s.simple ? null : suggest, s.simple ? null : favRow, cats, board, tools);

  const textOf = it => it.text || it.label;
  function drawSentence() {
    sentenceBox.replaceChildren();
    if (!sentence.length) sentenceBox.append(h('span', { class: 'placeholder', text: 'Toca los pictogramas para formar una frase' }));
    sentence.forEach((it, i) => {
      const w = h('button', { type: 'button', class: 'sword', 'aria-label': 'Quitar ' + it.label, title: 'Quitar', onclick: () => { sentence.splice(i, 1); drawSentence(); } }, pictoImage(it), h('span', { text: it.label }));
      sentenceBox.append(w);
    });
    sentenceBox.scrollLeft = sentenceBox.scrollWidth;
    drawSuggestions();
  }
  function choose(it) {
    vibrate();
    sentence.push({ label: it.label, text: textOf(it), emoji: it.emoji, kw: it.kw, img: it.img, audio: it.audio });
    if (sentence.length > 30) sentence.shift();
    if (it.audio) store.getMedia(it.audio).then(a => a && speech.play(a));
    else if (s.speakOnTap) speech.speak(textOf(it), s);
    learn(it);
    drawSentence();
  }
  function learn(it) {
    const key = textOf(it);
    d.usage[key] = Math.min(9999, (d.usage[key] || 0) + 1);
    const prev = sentence.length > 1 ? sentence[sentence.length - 2].text : '';
    if (prev) { d.bigrams[prev] ||= {}; d.bigrams[prev][key] = Math.min(9999, (d.bigrams[prev][key] || 0) + 1); }
    const entries = Object.entries(d.usage); if (entries.length > 400) d.usage = Object.fromEntries(entries.sort((a, b) => b[1] - a[1]).slice(0, 300));
    store.save();
  }
  function allItems() { return d.board.filter(c => !c.hidden).flatMap(c => c.items.filter(i => !i.hidden)); }
  function drawSuggestions() {
    if (s.simple) return;
    const items = allItems(), byText = new Map(items.map(i => [textOf(i), i]));
    const last = sentence[sentence.length - 1]?.text;
    let ranked = [];
    if (last && d.bigrams[last]) ranked = Object.entries(d.bigrams[last]).sort((a, b) => b[1] - a[1]).map(([t]) => byText.get(t)).filter(Boolean);
    const freq = Object.entries(d.usage).sort((a, b) => b[1] - a[1]).map(([t]) => byText.get(t)).filter(Boolean);
    const seen = new Set(); const out = [];
    for (const it of [...ranked, ...freq]) { if (!seen.has(it.id) && out.length < 8) { seen.add(it.id); out.push(it); } }
    suggest.replaceChildren();
    if (!out.length) { suggest.append(h('span', { class: 'muted', text: 'Las sugerencias aparecerán según uses los pictogramas.' })); return; }
    suggest.append(h('span', { class: 'visually-hidden', text: last ? 'Sugerencias para continuar' : 'Más usados' }));
    for (const it of out) { const c = h('button', { type: 'button', class: 'chip', 'aria-label': 'Sugerencia: ' + it.label }, pictoImage(it), h('span', { text: it.label })); attachActivation(c, () => choose(it)); suggest.append(c); }
  }
  function drawFavorites() {
    if (s.simple) return;
    favRow.replaceChildren();
    if (!d.favorites.length) return;
    for (const f of d.favorites) {
      const b = h('button', { type: 'button', class: 'btn small', text: '⭐ ' + f.text, 'aria-label': 'Frase favorita: ' + f.text });
      attachActivation(b, () => speech.speak(f.text, s));
      favRow.append(b);
      if (editing) favRow.append(h('button', { type: 'button', class: 'btn small danger', 'aria-label': 'Eliminar favorita ' + f.text, text: '✕', onclick: async () => {
        if (await confirmDialog('Eliminar frase favorita', '«' + f.text + '»', 'Eliminar', true)) { d.favorites = d.favorites.filter(x => x.id !== f.id); store.save(); drawFavorites(); } } }));
    }
  }
  function drawCats() {
    cats.replaceChildren();
    d.board.forEach((c, i) => {
      if (c.hidden && !editing) return;
      const b = h('button', { type: 'button', role: 'tab', class: 'cat', 'aria-selected': String(c.id === currentCat), 'aria-controls': 'board', id: 'tab-' + c.id,
        onclick: () => { currentCat = c.id; drawCats(); drawBoard(); } }, h('span', { class: 'pemoji', 'aria-hidden': 'true', text: c.emoji }), h('span', { text: c.name + (c.hidden ? ' (oculta)' : '') }));
      b.addEventListener('keydown', e => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const tabs = [...cats.querySelectorAll('[role=tab]')]; const j = tabs.indexOf(b) + (e.key === 'ArrowRight' ? 1 : -1);
        tabs[(j + tabs.length) % tabs.length]?.focus();
      });
      cats.append(b);
      void i;
    });
    if (editing) cats.append(h('button', { type: 'button', class: 'cat', text: '➕ Categoría', onclick: addCategory }));
  }
  function drawBoard() {
    const cat = d.board.find(c => c.id === currentCat);
    board.replaceChildren();
    board.classList.toggle('edit', editing);
    board.setAttribute('aria-labelledby', 'tab-' + currentCat);
    board.style.setProperty('--cols', s.simple ? Math.min(s.columns, 3) : s.columns);
    if (!cat) { board.append(h('p', { class: 'empty', text: 'No hay categorías. Entra en modo edición para crear una.' })); return; }
    const items = cat.items.filter(i => editing || !i.hidden);
    if (!items.length && !editing) board.append(h('p', { class: 'empty', style: { gridColumn: '1/-1' }, text: 'Esta categoría está vacía.' }));
    for (const it of items) {
      if (editing) {
        board.append(pictoButton(it, () => editItem(cat, it), { extraClass: it.hidden ? 'hidden-item' : '', label: '✏️ ' + it.label }));
      } else board.append(pictoButton(it, () => choose(it)));
    }
    if (editing) board.append(h('button', { type: 'button', class: 'picto add', onclick: () => addItem(cat) }, h('span', { class: 'pemoji', text: '➕' }), h('span', { class: 'plabel', text: 'Añadir' })));
  }
  function drawTools() {
    tools.replaceChildren();
    if (!editing) {
      tools.append(
        h('button', { type: 'button', class: 'btn', text: s.simple ? '🔲 Ver tablero completo' : '🔳 Modo sencillo', onclick: () => { s.simple = !s.simple; store.save(); root.replaceChildren(); render(root); } }),
        h('button', { type: 'button', class: 'btn', text: '✏️ Editar tablero', onclick: async () => { if (await requestRole('edit-content')) { editing = true; redraw(); } } }));
      return;
    }
    const cat = d.board.find(c => c.id === currentCat);
    tools.append(h('strong', { text: 'Modo edición' }),
      h('button', { type: 'button', class: 'btn primary', text: '✓ Terminar edición', onclick: () => { editing = false; store.save(); redraw(); } }),
      cat ? h('button', { type: 'button', class: 'btn', text: '✏️ Categoría', onclick: () => editCategory(cat) }) : null,
      cat ? h('button', { type: 'button', class: 'btn', text: '◀ Mover', 'aria-label': 'Mover categoría a la izquierda', onclick: () => moveCat(-1) }) : null,
      cat ? h('button', { type: 'button', class: 'btn', text: 'Mover ▶', 'aria-label': 'Mover categoría a la derecha', onclick: () => moveCat(1) }) : null,
      h('button', { type: 'button', class: 'btn', text: '⬇️ Descargar pictogramas', onclick: downloadMissing }));
  }
  function redraw() { drawCats(); drawBoard(); drawTools(); drawFavorites(); drawSuggestions(); }

  async function speakSentence() {
    if (!sentence.length) return speech.speak('Selecciona un pictograma', s);
    const text = sentence.map(w => w.text).join(' ');
    // Si hay un único mensaje grabado, se reproduce la grabación.
    if (sentence.length === 1 && sentence[0].audio) { const a = await store.getMedia(sentence[0].audio); if (a) speech.play(a); }
    else speech.speak(text, s);
    store.log('frase', text);
    if (s.clearAfterSpeak) setTimeout(() => { sentence = []; drawSentence(); }, 400);
  }
  function saveFavorite() {
    const text = sentence.map(w => w.text).join(' ').trim();
    if (!text) return toast('Primero forma una frase.');
    if (d.favorites.some(f => f.text === text)) return toast('Esa frase ya es favorita.');
    if (d.favorites.length >= 100) return toast('Máximo de 100 frases favoritas.');
    d.favorites.unshift({ id: uid(), text }); store.save(); drawFavorites(); toast('Frase guardada en favoritas ⭐');
  }
  async function share() {
    const text = sentence.map(w => w.text).join(' ').trim();
    if (!text) return toast('Primero forma una frase.');
    try { if (!(await shareText(text))) { await navigator.clipboard?.writeText(text); toast('Frase copiada.'); } } catch (e) { if (e?.name !== 'AbortError') toast('No se pudo compartir.'); }
  }
  async function addItem(cat) {
    if (cat.items.length >= 120) return toast('Máximo de 120 pictogramas por categoría.');
    const r = await pictoEditor({}, { title: 'Nuevo pictograma' });
    if (!r) return;
    cat.items.push({ id: uid(), label: r.label, text: r.text, emoji: r.emoji, kw: r.kw, img: r.img, audio: r.audio, hidden: false });
    store.save(); drawBoard(); toast('Pictograma añadido.');
  }
  async function editItem(cat, it) {
    const idx = cat.items.indexOf(it);
    const extra = h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn', text: '◀ Antes', onclick: () => { if (idx > 0) { [cat.items[idx - 1], cat.items[idx]] = [cat.items[idx], cat.items[idx - 1]]; store.save(); close(); } } }),
      h('button', { type: 'button', class: 'btn', text: 'Después ▶', onclick: () => { if (idx < cat.items.length - 1) { [cat.items[idx + 1], cat.items[idx]] = [cat.items[idx], cat.items[idx + 1]]; store.save(); close(); } } }),
      h('button', { type: 'button', class: 'btn', text: it.hidden ? '👁️ Mostrar' : '🙈 Ocultar', onclick: () => { it.hidden = !it.hidden; store.save(); close(); } }),
      h('button', { type: 'button', class: 'btn danger', text: '🗑️ Eliminar', onclick: async () => { close(); if (await confirmDialog('Eliminar pictograma', '¿Eliminar «' + it.label + '»?', 'Eliminar', true)) { cat.items.splice(cat.items.indexOf(it), 1); store.save(); drawBoard(); } } }));
    const close = () => { document.querySelector('dialog.modal .modal-actions .btn')?.click(); setTimeout(drawBoard, 50); };
    const r = await pictoEditor(it, { title: 'Editar pictograma', extra });
    if (!r) return;
    Object.assign(it, { label: r.label, text: r.text, emoji: r.emoji, kw: r.kw, img: r.img, audio: r.audio });
    store.save(); drawBoard();
  }
  async function addCategory() {
    if (d.board.length >= 40) return toast('Máximo de 40 categorías.');
    const name = await promptDialog('Nueva categoría', 'Nombre', '', { maxlength: 40 });
    if (!name) return;
    const c = { id: uid(), name, emoji: '📁', img: '', hidden: false, items: [] };
    d.board.push(c); currentCat = c.id; store.save(); redraw();
  }
  async function editCategory(cat) {
    const name = h('input', { maxlength: 40, value: cat.name, name: 'n' });
    const emoji = h('input', { maxlength: 8, value: cat.emoji, name: 'e', style: { maxWidth: '120px' } });
    const res = await modal('Editar categoría', h('div', { class: 'stack' },
      h('label', { class: 'field' }, 'Nombre', name), h('label', { class: 'field' }, 'Emoji', emoji)), [
      { label: 'Eliminar', value: 'delete', kind: 'danger' }, { label: cat.hidden ? 'Mostrar' : 'Ocultar', value: 'toggle' },
      { label: 'Cancelar', value: null }, { label: 'Guardar', value: 'save', kind: 'primary', submit: true, collect: () => 'save' }]);
    if (res === 'save') { cat.name = name.value.trim().slice(0, 40) || cat.name; cat.emoji = emoji.value.trim().slice(0, 8) || cat.emoji; }
    if (res === 'toggle') cat.hidden = !cat.hidden;
    if (res === 'delete') {
      if (!(await confirmDialog('Eliminar categoría', 'Se eliminará «' + cat.name + '» con sus ' + cat.items.length + ' pictogramas.', 'Eliminar', true))) return;
      d.board = d.board.filter(c => c !== cat); currentCat = d.board[0]?.id;
    }
    store.save(); redraw();
  }
  function moveCat(dir) {
    const i = d.board.findIndex(c => c.id === currentCat), j = i + dir;
    if (i < 0 || j < 0 || j >= d.board.length) return;
    [d.board[i], d.board[j]] = [d.board[j], d.board[i]]; store.save(); drawCats();
  }
  async function downloadMissing() {
    const missing = d.board.flatMap(c => c.items).filter(i => !i.img && !bundledFor(i.kw) && i.kw);
    if (!missing.length) return toast('Todos los pictogramas tienen imagen disponible sin conexión.');
    if (!(await confirmDialog('Descargar pictogramas', 'Se descargarán ' + missing.length + ' pictogramas de ARASAAC para usarlos sin conexión. Necesitas Internet.', 'Descargar'))) return;
    let ok = 0;
    for (const it of missing) { try { const ref = await downloadByKeyword(it.kw); if (ref) { it.img = ref; ok++; } } catch { /* sigue */ } }
    store.save(); drawBoard();
    toast(ok ? ok + ' pictogramas descargados.' : 'No se pudo descargar. Comprueba la conexión.', ok ? 'info' : 'warn');
  }
  redraw(); drawSentence();
  void auth;
}
