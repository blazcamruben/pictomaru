import { h, toast, confirmDialog, promptDialog, modal, uid } from '../core/ui.js';
import { store } from '../core/store.js';
import { auth } from '../core/auth.js';
import { speech } from '../core/speech.js';
import { pictoButton, pictoImage, attachActivation, pictoGhost } from '../core/picto.js';
import { inflect, joinWords } from '../core/morphology.js';
import { todayKey } from '../core/ui.js';
import { pictoEditor } from '../core/editor.js';
import { shareText, vibrate, saveFile } from '../core/native.js';
import { bundledFor, downloadByKeyword } from '../core/arasaac.js';
import { requestRole } from '../main.js';

let sentence = [];            // se conserva al cambiar de pantalla dentro de la sesión
let currentCat = null;
let modeling = false;         // modo modelado: el adulto señala pictogramas sin tocar la frase
// Métricas de la frase en curso (para el seguimiento): toques, cambios de categoría e inicio.
let cur = { taps: 0, navs: 0, core: 0, start: 0 };

export function render(root) {
  const d = store.data, s = store.settings;
  let editing = false;
  if (!d.board.some(c => c.id === currentCat)) currentCat = d.board.find(c => !c.hidden)?.id || d.board[0]?.id;

  const sentenceBox = h('div', { class: 'sentence', 'aria-live': 'polite', 'aria-label': 'Frase' });
  const speakBtn = h('button', { type: 'button', class: 'btn speak', 'aria-label': 'Decir la frase', text: '🔊 Hablar', onclick: speakSentence });
  const bar = h('div', { class: 'sentence-bar' }, sentenceBox, h('div', { class: 'sentence-actions' },
    speakBtn,
    h('button', { type: 'button', class: 'btn', 'aria-label': 'Borrar la última palabra', text: '⌫', onclick: () => { sentence.pop(); drawSentence(); } }),
    h('button', { type: 'button', class: 'btn', 'aria-label': 'Borrar toda la frase', text: '✕', onclick: () => { sentence = []; cur = { taps: 0, navs: 0, core: 0, start: 0 }; speech.stop(); drawSentence(); } }),
    h('button', { type: 'button', class: 'btn', 'aria-label': 'Guardar la frase como favorita', text: '⭐', onclick: saveFavorite }),
    h('button', { type: 'button', class: 'btn', 'aria-label': 'Compartir la frase', text: '📤', onclick: share })));
  const suggest = h('div', { class: 'suggest', 'aria-label': 'Sugerencias' });
  const favRow = h('div', { class: 'fav-row', 'aria-label': 'Frases favoritas' });
  const cats = h('div', { class: 'cats', role: 'tablist', 'aria-label': 'Categorías' });
  const board = h('div', { class: 'board', role: 'tabpanel', id: 'board' });
  const corebar = h('div', { class: 'corebar', role: 'group', 'aria-label': 'Palabras núcleo fijas' });
  const modelBanner = h('div', { class: 'model-banner', hidden: !modeling },
    h('span', { text: '🧑‍🏫 Modo modelado: lo que toques se dirá y se resaltará, pero no cambia la frase.' }),
    h('button', { type: 'button', class: 'btn small', text: 'Salir del modo modelado', onclick: () => { modeling = false; modelBanner.hidden = true; drawTools(); } }));
  const tools = h('div', { class: 'row no-print', style: { margin: '14px 0' } });

  // Barra rápida: buscar pictograma, escribir con teclado y respuesta Sí/No.
  let query = '';
  const search = h('input', { type: 'search', class: 'text', placeholder: '🔎 Buscar pictograma', 'aria-label': 'Buscar pictograma en todas las categorías', maxlength: 40,
    oninput: e => { query = e.target.value.trim().toLowerCase(); drawBoard(); } });
  const kbPanel = h('div', { class: 'card stack', hidden: true });
  const quick = h('div', { class: 'row quickbar' }, s.simple ? null : h('div', { style: { flex: '1 1 220px' } }, search),
    s.keyboard ? h('button', { type: 'button', class: 'btn', 'aria-expanded': 'false', text: '⌨️ Escribir', onclick: e => { kbPanel.hidden = !kbPanel.hidden; e.currentTarget.setAttribute('aria-expanded', String(!kbPanel.hidden)); if (!kbPanel.hidden) kbPanel.querySelector('textarea').focus(); } }) : null,
    h('button', { type: 'button', class: 'btn', text: '👍 Sí / 👎 No', onclick: yesNo }));
  buildKeyboard();
  root.append(h('h1', { class: 'visually-hidden page-title', tabindex: '-1', text: 'Comunicar' }),
    modelBanner, bar, quick, kbPanel, s.simple ? null : suggest, s.simple ? null : favRow, cats, corebar, board, tools);

  function buildKeyboard() {
    const ta = h('textarea', { rows: 2, maxlength: 300, 'aria-label': 'Escribe lo que quieres decir', placeholder: 'Escribe aquí lo que quieres decir…', style: { fontSize: '1.3rem' } });
    const pred = h('div', { class: 'suggest', 'aria-label': 'Palabras sugeridas' });
    // Vocabulario para predecir: textos del tablero, favoritas y lo escrito antes.
    const vocab = () => {
      const words = new Map();
      const add = (t, w = 1) => { for (const x of String(t).toLowerCase().match(/[a-záéíóúüñ¿?¡!]+/gi) || []) if (x.length > 1) words.set(x, (words.get(x) || 0) + w); };
      for (const c of d.board) for (const i of c.items) add(i.text || i.label);
      for (const f of d.favorites) add(f.text, 2);
      for (const [k, v] of Object.entries(d.usage)) add(k, v);
      return words;
    };
    const update = () => {
      const m = ta.value.match(/([a-záéíóúüñ]+)$/i), prefix = m ? m[1].toLowerCase() : '';
      pred.replaceChildren();
      if (!prefix) return;
      const list = [...vocab().entries()].filter(([w]) => w.startsWith(prefix) && w !== prefix).sort((a, b) => b[1] - a[1]).slice(0, 6);
      for (const [w] of list) pred.append(h('button', { type: 'button', class: 'chip', text: w, onclick: () => { ta.value = ta.value.slice(0, ta.value.length - prefix.length) + w + ' '; ta.focus(); update(); } }));
    };
    ta.addEventListener('input', update);
    const sayTyped = () => { const t = ta.value.trim(); if (!t) return; speech.speak(t, s); d.usage[t] = Math.min(9999, (d.usage[t] || 0) + 1); store.log('teclado', t); store.save(); };
    kbPanel.append(ta, pred, h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn primary', text: '🔊 Decir lo escrito', onclick: sayTyped }),
      h('button', { type: 'button', class: 'btn', text: '➕ Añadir a la frase', onclick: () => { const t = ta.value.trim(); if (!t) return; sentence.push({ label: t.slice(0, 40), text: t, emoji: '✍️' }); ta.value = ''; update(); drawSentence(); } }),
      h('button', { type: 'button', class: 'btn', text: '⭐ Guardar como favorita', onclick: () => { const t = ta.value.trim(); if (!t) return; if (!d.favorites.some(f => f.text === t)) { d.favorites.unshift({ id: uid(), text: t }); store.save(); drawFavorites(); toast('Guardada en favoritas ⭐'); } } }),
      h('button', { type: 'button', class: 'btn ghost', text: 'Borrar', onclick: () => { ta.value = ''; update(); ta.focus(); } })));
  }
  // Tablero imprimible (HTML autocontenido con las imágenes) para cuando no hay dispositivo o batería.
  async function printable() {
    toast('Preparando el tablero…');
    const toData = async it => {
      if (it.img) return store.getMedia(it.img);
      const b = bundledFor(it.kw); if (!b) return null;
      try { const blob = await (await fetch(b)).blob(); return await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); }); } catch { return null; }
    };
    const esc = t => String(t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
    let body = '';
    for (const c of d.board.filter(c => !c.hidden)) {
      body += '<section><h2>' + esc(c.emoji + ' ' + c.name) + '</h2><div class="g">';
      for (const it of c.items.filter(i => !i.hidden)) {
        const src = await toData(it);
        const imgOk = src && /^data:image\/(png|jpeg|webp|gif);base64,/.test(src);
        body += '<div class="p">' + (imgOk ? '<img src="' + src + '" alt="">' : '<span class="e">' + esc(it.emoji || '■') + '</span>') + '<b>' + esc(it.label) + '</b></div>';
      }
      body += '</div></section>';
    }
    const html = '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Tablero de ' + esc(store.profile.name) + '</title><style>body{font-family:system-ui,sans-serif;margin:12mm}h1{font-size:18pt}h2{font-size:14pt;margin:8mm 0 3mm}section{break-inside:avoid}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:3mm}.p{border:2px solid #333;border-radius:3mm;padding:2mm;text-align:center;break-inside:avoid}.p img{width:100%;height:32mm;object-fit:contain}.e{display:block;font-size:30pt;height:32mm;line-height:32mm}.p b{display:block;font-size:12pt}footer{margin-top:8mm;font-size:8pt;color:#555}</style></head><body><h1>Tablero de comunicación de ' + esc(store.profile.name) + '</h1>' + body +
      '<footer>Pictogramas: Sergio Palao. Origen: ARASAAC (https://arasaac.org). Licencia: CC BY-NC-SA. Propiedad: Gobierno de Aragón. Generado con PICTOMARU.</footer></body></html>';
    try { await saveFile('tablero-' + store.profile.name.replace(/[^\w-]+/g, '_') + '.html', html, 'text/html'); } catch (e) { if (!/cancel/i.test(e?.message)) toast('No se pudo guardar el tablero.', 'error'); }
  }
  function yesNo() {
    const big = (label, emoji, color) => h('button', { type: 'button', class: 'picto', style: { minHeight: 'min(40vh, 320px)', borderColor: color, borderWidth: '6px' }, 'aria-label': label,
      onclick: () => { speech.speak(label, s); store.log('frase', label); } }, h('span', { class: 'pimg' }, h('span', { class: 'pemoji', text: emoji })), h('span', { class: 'plabel', style: { fontSize: '2rem' }, text: label }));
    modal('Respuesta rápida', h('div', { class: 'choice-grid' }, big('Sí', '👍', 'var(--green)'), big('No', '👎', 'var(--red)'), big('No lo sé', '🤷', 'var(--muted)')), [{ label: 'Cerrar', value: null }]);
  }

  const textOf = it => it.text || it.label;
  // Textos de la frase con la conjugación básica aplicada (si está activada).
  const forms = () => (s.conjugate ? inflect(sentence) : sentence.map(w => w.text));
  const sentenceText = () => joinWords(forms());
  function drawSentence() {
    sentenceBox.replaceChildren();
    if (!sentence.length) sentenceBox.append(h('span', { class: 'placeholder', text: 'Toca los pictogramas para formar una frase' }));
    const f = forms();
    sentence.forEach((it, i) => {
      const shown = f[i] && f[i].toLowerCase() !== it.text.toLowerCase() ? f[i] : it.label;
      const w = h('button', { type: 'button', class: 'sword' + (s.fitzgerald && it.pos ? ' pos-' + it.pos : ''), 'aria-label': 'Quitar ' + it.label, title: 'Quitar', onclick: () => { sentence.splice(i, 1); drawSentence(); } },
        pictoImage(it), h('span', { text: f[i] === '' ? '·' : shown }));
      sentenceBox.append(w);
    });
    sentenceBox.scrollLeft = sentenceBox.scrollWidth;
    drawSuggestions();
  }
  function choose(it, el) {
    vibrate();
    if (modeling) {
      // Modelado: se dice y se resalta, sin añadir a la frase de la persona usuaria.
      if (it.audio) store.getMedia(it.audio).then(a => a && speech.play(a)); else speech.speak(textOf(it), s);
      const target = el?.closest?.('.picto'); if (target) { target.classList.remove('modeled'); void target.offsetWidth; target.classList.add('modeled'); }
      metric({ model: 1 });
      return;
    }
    if (!cur.start) cur.start = Date.now();
    cur.taps++; if (isCore(it)) cur.core++;
    sentence.push({ label: it.label, text: textOf(it), emoji: it.emoji, kw: it.kw, img: it.img, audio: it.audio, pos: it.pos });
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
  function allItems() { return d.board.filter(c => !c.hidden).flatMap(c => c.items.filter(i => !i.hidden && visibleLevel(i))); }
  const coreCat = () => d.board.find(c => c.core && !c.hidden);
  const coreIds = () => new Set(coreCat()?.items.map(i => i.id) || []);
  function isCore(it) { return !!it && coreIds().has(it.id); }
  const visibleLevel = it => (it.level || 1) <= s.langLevel;
  function metric(add) {
    const k = todayKey(); const m = d.metrics[k] ||= { sentences: 0, words: 0, taps: 0, navs: 0, core: 0, ms: 0, model: 0 };
    for (const [a, v] of Object.entries(add)) m[a] = (m[a] || 0) + v;
    const days = Object.keys(d.metrics).sort(); while (days.length > 90) delete d.metrics[days.shift()];
    store.save();
  }
  // Barra con las palabras núcleo fijadas, siempre en la misma posición, en todas las categorías.
  function drawCoreBar() {
    corebar.replaceChildren();
    const cc = coreCat();
    const pinned = cc ? cc.items.filter(i => i.pinned && !i.hidden) : [];
    corebar.hidden = !s.coreBar || s.simple || !pinned.length || editing || (cc && currentCat === cc.id) || !!query;
    if (corebar.hidden) return;
    corebar.style.setProperty('--corecols', Math.min(8, pinned.length));
    for (const it of pinned.slice(0, 8)) corebar.append(visibleLevel(it) ? pictoButton(it, e => choose(it, e?.target)) : pictoGhost());
  }
  function drawSuggestions() {
    if (s.simple) return;
    const items = allItems(), byText = new Map(items.map(i => [textOf(i), i]));
    const last = sentence[sentence.length - 1]?.text;
    let ranked = [];
    if (last && d.bigrams[last]) ranked = Object.entries(d.bigrams[last]).sort((a, b) => b[1] - a[1]).map(([t]) => byText.get(t)).filter(Boolean);
    // Frecuencia personal con peso extra para el vocabulario núcleo (más reutilizable en cualquier frase).
    const freq = Object.entries(d.usage).map(([t, n]) => [t, n * (isCore(byText.get(t)) ? 1.5 : 1)]).sort((a, b) => b[1] - a[1]).map(([t]) => byText.get(t)).filter(Boolean);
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
        onclick: () => { if (currentCat !== c.id && cur.start) cur.navs++; currentCat = c.id; query = ''; search.value = ''; drawCats(); drawBoard(); } }, h('span', { class: 'pemoji', 'aria-hidden': 'true', text: c.emoji }), h('span', { text: c.name + (c.hidden ? ' (oculta)' : '') }));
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
    // El tablero núcleo es más denso (6+ columnas) para que quepan las palabras de alta frecuencia sin desplazarse.
    board.classList.toggle('core', !!cat?.core && !query);
    board.style.setProperty('--cols', s.simple ? Math.min(s.columns, 3) : cat?.core ? Math.max(6, s.columns) : s.columns);
    if (query && !editing) {
      const seen = new Set();
      const found = d.board.filter(c => !c.hidden).flatMap(c => c.items.filter(i => !i.hidden && (i.label + ' ' + i.text).toLowerCase().includes(query))).filter(i => !seen.has(i.id) && seen.add(i.id));
      board.removeAttribute('aria-labelledby'); board.setAttribute('aria-label', found.length + ' resultados para ' + query);
      if (!found.length) board.append(h('p', { class: 'empty', style: { gridColumn: '1/-1' }, text: 'Ningún pictograma contiene «' + query + '».' }));
      for (const it of found.filter(visibleLevel).slice(0, 60)) board.append(pictoButton(it, e => choose(it, e?.target)));
      drawCoreBar();
      return;
    }
    board.removeAttribute('aria-label');
    if (!cat) { board.append(h('p', { class: 'empty', text: 'No hay categorías. Entra en modo edición para crear una.' })); return; }
    const items = cat.items.filter(i => editing || !i.hidden);
    if (!items.length && !editing) board.append(h('p', { class: 'empty', style: { gridColumn: '1/-1' }, text: 'Esta categoría está vacía.' }));
    for (const it of items) {
      if (editing) {
        const b = pictoButton(it, () => editItem(cat, it), { extraClass: it.hidden ? 'hidden-item' : '', label: '✏️ ' + it.label });
        b.append(h('span', { class: 'lvl', text: 'N' + (it.level || 1) + (it.pinned ? ' 📌' : ''), 'aria-hidden': 'true' }));
        board.append(b);
      } else if (!visibleLevel(it)) {
        // Lenguaje progresivo: el pictograma aún no se muestra, pero su hueco se conserva para no mover los demás.
        if (s.keepSlots) board.append(pictoGhost());
      } else board.append(pictoButton(it, e => choose(it, e?.target)));
    }
    if (editing) board.append(h('button', { type: 'button', class: 'picto add', onclick: () => addItem(cat) }, h('span', { class: 'pemoji', text: '➕' }), h('span', { class: 'plabel', text: 'Añadir' })));
    drawCoreBar();
  }
  function drawTools() {
    tools.replaceChildren();
    if (!editing) {
      tools.append(
        h('button', { type: 'button', class: 'btn', text: s.simple ? '🔲 Ver tablero completo' : '🔳 Modo sencillo', onclick: () => { s.simple = !s.simple; store.save(); root.replaceChildren(); render(root); } }),
        h('button', { type: 'button', class: 'btn', text: '✏️ Editar tablero', onclick: async () => { if (await requestRole('edit-content')) { editing = true; redraw(); } } }),
        h('button', { type: 'button', class: 'btn', text: '🖨️ Tablero en papel', onclick: printable }),
        h('button', { type: 'button', class: 'btn', 'aria-pressed': String(modeling), text: modeling ? '🧑‍🏫 Modelando…' : '🧑‍🏫 Modelar',
          onclick: () => { modeling = !modeling; modelBanner.hidden = !modeling; drawTools(); if (modeling) toast('Modo modelado: toca pictogramas mientras hablas.'); } }));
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
    const text = sentenceText();
    metric({ sentences: 1, words: sentence.length, taps: cur.taps, navs: cur.navs, core: cur.core, ms: cur.start ? Math.min(600000, Date.now() - cur.start) : 0 });
    cur = { taps: 0, navs: 0, core: 0, start: 0 };
    // Si hay un único mensaje grabado, se reproduce la grabación.
    if (sentence.length === 1 && sentence[0].audio) { const a = await store.getMedia(sentence[0].audio); if (a) speech.play(a); }
    else speech.speak(text, s);
    store.log('frase', text);
    if (s.clearAfterSpeak) setTimeout(() => { sentence = []; drawSentence(); }, 400);
  }
  function saveFavorite() {
    const text = sentenceText();
    if (!text) return toast('Primero forma una frase.');
    if (d.favorites.some(f => f.text === text)) return toast('Esa frase ya es favorita.');
    if (d.favorites.length >= 100) return toast('Máximo de 100 frases favoritas.');
    d.favorites.unshift({ id: uid(), text }); store.save(); drawFavorites(); toast('Frase guardada en favoritas ⭐');
  }
  async function share() {
    const text = sentenceText();
    if (!text) return toast('Primero forma una frase.');
    try { if (!(await shareText(text))) { await navigator.clipboard?.writeText(text); toast('Frase copiada.'); } } catch (e) { if (e?.name !== 'AbortError') toast('No se pudo compartir.'); }
  }
  async function addItem(cat) {
    if (cat.items.length >= 120) return toast('Máximo de 120 pictogramas por categoría.');
    const r = await pictoEditor({ pos: cat.core ? 'verbo' : (cat.items.find(i => i.pos)?.pos || ''), level: 1 }, { title: 'Nuevo pictograma', withGrammar: true, withPin: !!cat.core });
    if (!r) return;
    cat.items.push({ id: uid(), label: r.label, text: r.text, emoji: r.emoji, kw: r.kw, img: r.img, audio: r.audio, hidden: false, pos: r.pos, level: r.level, pinned: r.pinned });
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
    const r = await pictoEditor(it, { title: 'Editar pictograma', extra, withGrammar: true, withPin: !!cat.core });
    if (!r) return;
    Object.assign(it, { label: r.label, text: r.text, emoji: r.emoji, kw: r.kw, img: r.img, audio: r.audio, pos: r.pos, level: r.level, pinned: r.pinned });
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
