import { h, toast, confirmDialog, promptDialog, modal, uid } from '../core/ui.js';
import { store } from '../core/store.js';
import { t } from '../core/i18n.js';
import { auth } from '../core/auth.js';
import { speech } from '../core/speech.js';
import { pictoButton, pictoImage, attachActivation, pictoGhost } from '../core/picto.js';
import { inflect, joinWords } from '../core/morphology.js';
import { todayKey } from '../core/ui.js';
import { pictoEditor } from '../core/editor.js';
import { shareText, vibrate, saveFile } from '../core/native.js';
import { bundledFor, downloadByKeyword } from '../core/arasaac.js';
import { requestRole, go } from '../main.js';
import { sceneView, newScene, ensureDemoScene } from '../core/scenes.js';
import { POS, themedBoards, gradeBoards, universalCore } from '../data/defaults.js';
import { normBoard, isImageDataURL } from '../core/validate.js';
import { pickVideo } from '../core/video.js';

let sentence = [];            // se conserva al cambiar de pantalla dentro de la sesión
let currentCat = null;
let lastSlot = '';
// Franja de «tablero según la hora» que incluye la hora hm (admite franjas que pasan de medianoche).
export function timeSlot(rules = [], hm) {
  const r = rules.find(x => x.from <= x.to ? hm >= x.from && hm < x.to : hm >= x.from || hm < x.to);
  return r ? { cat: r.cat, key: r.from + '-' + r.to + '-' + r.cat } : null;
}
let modeling = false;         // modo modelado: el adulto señala pictogramas sin tocar la frase
// Métricas de la frase en curso (para el seguimiento): toques, cambios de categoría e inicio.
let cur = { taps: 0, navs: 0, core: 0, start: 0 };
let view = 'board';           // 'board' (tablero) o 'scenes' (escenas visuales)
let currentScene = null;

export function render(root, params = []) {
  const d = store.data, s = store.settings;
  let editing = false, sceneEditing = false;
  // Práctica de frases con el tablero real: #/communicate/practicar/<id>
  let drill = params[0] === 'practicar' ? d.drills.find(x => x.id === params[1]) : null, drillIdx = 0;
  if (drill) { sentence = []; view = 'board'; }
  // Tablero según la hora: se aplica al entrar en una franja nueva; dentro de la franja manda la elección de la persona.
  const slot = timeSlot(d.timeBoards, new Date().toTimeString().slice(0, 5));
  if (slot) slot.key += new Date().toDateString();
  if (slot && slot.key !== lastSlot && d.board.some(c => c.id === slot.cat && !c.hidden)) { currentCat = slot.cat; view = 'board'; }
  lastSlot = slot?.key || '';
  if (!d.board.some(c => c.id === currentCat)) currentCat = d.board.find(c => !c.hidden)?.id || d.board[0]?.id;

  const sentenceBox = h('div', { class: 'sentence', 'aria-live': 'polite', 'aria-label': 'Frase' });
  const speakBtn = h('button', { type: 'button', class: 'btn speak', 'aria-label': t('Decir la frase'), text: t('🔊 Hablar'), onclick: speakSentence });
  const bar = h('div', { class: 'sentence-bar' }, sentenceBox, h('div', { class: 'sentence-actions' },
    speakBtn,
    h('button', { type: 'button', class: 'btn', 'aria-label': t('Borrar la última palabra'), text: '⌫', onclick: () => { sentence.pop(); drawSentence(); } }),
    h('button', { type: 'button', class: 'btn', 'aria-label': t('Borrar toda la frase'), text: '✕', onclick: () => { sentence = []; cur = { taps: 0, navs: 0, core: 0, start: 0 }; speech.stop(); drawSentence(); } }),
    h('button', { type: 'button', class: 'btn', 'aria-label': 'Guardar la frase como favorita', text: '⭐', onclick: saveFavorite }),
    h('button', { type: 'button', class: 'btn', 'aria-label': 'Compartir la frase', text: '📤', onclick: share }),
    h('button', { type: 'button', class: 'btn', 'aria-label': 'Frases recientes', text: '🕘', onclick: showRecent })));
  const suggest = h('div', { class: 'suggest', 'aria-label': 'Sugerencias' });
  const favRow = h('div', { class: 'fav-row', 'aria-label': 'Frases favoritas' });
  const cats = h('div', { class: 'cats', role: 'tablist', 'aria-label': 'Categorías' });
  const board = h('div', { class: 'board', role: 'tabpanel', id: 'board' });
  const corebar = h('div', { class: 'corebar', role: 'group', 'aria-label': 'Palabras núcleo fijas' });
  const scenesBox = h('div', { hidden: true });
  const drillBanner = h('div', { class: 'drill-banner', role: 'status', hidden: !drill });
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
    s.keyboard ? h('button', { type: 'button', class: 'btn', 'aria-expanded': 'false', text: t('⌨️ Escribir'), onclick: e => { kbPanel.hidden = !kbPanel.hidden; e.currentTarget.setAttribute('aria-expanded', String(!kbPanel.hidden)); if (!kbPanel.hidden) kbPanel.querySelector('textarea').focus(); } }) : null,
    h('button', { type: 'button', class: 'btn', 'aria-pressed': String(view === 'scenes'), text: t('🖼️ Escenas'), onclick: e => { view = view === 'scenes' ? 'board' : 'scenes'; e.currentTarget.setAttribute('aria-pressed', String(view === 'scenes')); redraw(); } }),
    h('button', { type: 'button', class: 'btn', text: t('👍 Sí / 👎 No'), onclick: yesNo }));
  buildKeyboard();
  root.append(h('h1', { class: 'visually-hidden page-title', tabindex: '-1', text: 'Comunicar' }),
    ...[modelBanner, drillBanner, bar, quick, kbPanel, s.simple ? null : suggest, s.simple ? null : favRow, cats, corebar, scenesBox, board, tools].filter(Boolean));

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
        const pc = s.fitzgerald && POS[it.pos] ? POS[it.pos].color : '#333';
        body += '<div class="p" style="border-color:' + pc + ';background:' + pc + '22">' + (imgOk ? '<img src="' + src + '" alt="">' : '<span class="e">' + esc(it.emoji || '■') + '</span>') + '<b>' + esc(it.label) + '</b></div>';
      }
      body += '</div></section>';
    }
    const html = '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Tablero de ' + esc(store.profile.name) + '</title><style>body{font-family:system-ui,sans-serif;margin:12mm}h1{font-size:18pt}h2{font-size:14pt;margin:8mm 0 3mm}section{break-inside:avoid}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:3mm}.p{border:4px solid #333;-webkit-print-color-adjust:exact;print-color-adjust:exact;border-radius:3mm;padding:2mm;text-align:center;break-inside:avoid}.p img{width:100%;height:32mm;object-fit:contain}.e{display:block;font-size:30pt;height:32mm;line-height:32mm}.p b{display:block;font-size:12pt}footer{margin-top:8mm;font-size:8pt;color:#555}</style></head><body><h1>Tablero de comunicación de ' + esc(store.profile.name) + '</h1>' + body +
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
  const forms = () => (s.conjugate && (s.lang || 'es') === 'es' ? inflect(sentence) : sentence.map(w => w.text));
  const sentenceText = () => joinWords(forms());
  function drawSentence() {
    sentenceBox.replaceChildren();
    if (!sentence.length) sentenceBox.append(h('span', { class: 'placeholder', text: t('Toca los pictogramas para formar una frase') }));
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
      if (it.audio) store.getMedia(it.audio).then(a => a && speech.play(a)); else speech.speak(textOf(it), it.rate ? { ...s, rate: it.rate } : s);
      const target = el?.closest?.('.picto'); if (target) { target.classList.remove('modeled'); void target.offsetWidth; target.classList.add('modeled'); }
      metric({ model: 1 });
      return;
    }
    if (drill) {
      const expected = drill.ids[drillIdx], itId = it.ref || it.id;
      if (itId !== expected) {
        vibrate(300);
        const exp = findItem(expected);
        speech.speak('Busca: ' + (exp ? textOf(exp) : ''), s);
        drawDrill(true);
        return;
      }
      drillIdx++;
    }
    if (!cur.start) cur.start = Date.now();
    cur.taps++; if (isCore(it)) cur.core++;
    sentence.push({ label: it.label, text: textOf(it), emoji: it.emoji, kw: it.kw, img: it.img, audio: it.audio, pos: it.pos, ref: it.ref || it.id, lang: it.lang || '' });
    if (sentence.length > 30) sentence.shift();
    if (it.audio) store.getMedia(it.audio).then(a => a && speech.play(a));
    else if (s.speakOnTap) speech.speak(textOf(it), { ...s, ...(it.rate ? { rate: it.rate } : {}), ...(it.lang ? { lang: it.lang } : {}) });
    if (it.sign && s.showSigns) showSign(it);
    learn(it);
    drawSentence();
    if (drill) {
      if (drillIdx >= drill.ids.length) {
        store.log('practica', 'Frase: ' + drill.title, true); store.data.games.stars++; store.save();
        setTimeout(() => speech.speak('¡Muy bien! ' + sentenceText(), s), 500);
        drillBanner.replaceChildren(h('span', { text: '🎉 ¡Frase conseguida! ⭐' }),
          h('button', { type: 'button', class: 'btn small', text: '↺ Otra vez', onclick: () => { sentence = []; drillIdx = 0; drawSentence(); drawDrill(); } }),
          h('a', { class: 'btn small', href: '#/practice', text: 'Más frases' }),
          h('button', { type: 'button', class: 'btn small ghost', text: 'Salir', onclick: () => { drill = null; drillBanner.hidden = true; go('communicate'); } }));
      } else drawDrill();
    }
  }
  function findItem(id) { for (const c of d.board) for (const i of c.items) if (i.id === id) return i; return null; }
  // Muestra la frase objetivo y resalta dónde está el siguiente pictograma (si está en la página visible).
  function drawDrill(hint = false) {
    if (!drill) return;
    drillBanner.hidden = false;
    const steps = drill.ids.map(findItem);
    drillBanner.replaceChildren(h('span', { text: '🎯 Practica: «' + drill.title + '»' }),
      h('div', { class: 'drill-steps' }, steps.map((it, i) => it ? h('span', { class: 'sword' + (i < drillIdx ? ' done' : i === drillIdx ? ' next' : '') }, pictoImage(it), h('span', { text: it.label })) : null)),
      h('button', { type: 'button', class: 'btn small ghost', text: 'Salir', onclick: () => { drill = null; drillBanner.hidden = true; go('communicate'); } }));
    root.querySelectorAll('.picto.expected').forEach(e => e.classList.remove('expected'));
    if (hint) {
      const exp = drill.ids[drillIdx];
      const el = root.querySelector('.picto[data-id="' + CSS.escape(exp) + '"]');
      if (el) { el.classList.add('expected'); el.scrollIntoView({ block: 'nearest' }); }
      else { const cat = d.board.find(c => c.items.some(i => i.id === exp)); if (cat) toast('Está en la categoría «' + cat.name + '»'); }
    }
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
  const visibleLevel = it => (it.level ?? 1) <= s.langLevel;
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
    corebar.hidden = !s.coreBar || s.simple || !pinned.length || editing || (cc && currentCat === cc.id && view === 'board') || !!query;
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
  // Frases recientes (las últimas dichas en este perfil): tocar para repetirla; ⭐ para guardarla.
  async function showRecent() {
    const seen = new Set(), list = [];
    for (const a of d.activity) { if (a.type !== 'frase' || !a.detail || seen.has(a.detail.toLowerCase())) continue; seen.add(a.detail.toLowerCase()); list.push(a); if (list.length >= 20) break; }
    const body = h('div', { class: 'stack' }, !list.length ? h('p', { class: 'muted', text: 'Todavía no hay frases. Las que digas con «Hablar» aparecerán aquí.' }) : '',
      ...list.map(a => h('div', { class: 'list-item' },
        h('button', { type: 'button', class: 'btn grow recent-phrase', style: { justifyContent: 'flex-start', textAlign: 'left' }, 'aria-label': 'Repetir: ' + a.detail, onclick: () => { speech.speak(a.detail, s); store.log('frase', a.detail); } }, '🔊 ' + a.detail),
        h('span', { class: 'muted', text: new Date(a.at).toLocaleString('es-ES', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) }),
        d.favorites.some(f => f.text === a.detail) ? h('span', { 'aria-label': 'Ya es favorita', text: '⭐' })
          : h('button', { type: 'button', class: 'btn small', 'aria-label': 'Guardar como favorita: ' + a.detail, text: '☆', onclick: e => { if (d.favorites.length >= 100) return toast('Máximo de 100 frases favoritas.'); d.favorites.unshift({ id: uid(), text: a.detail }); store.save(); drawFavorites(); e.currentTarget.replaceWith(h('span', { text: '⭐' })); } }))));
    await modal('🕘 Frases recientes', body);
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
    if (editing) cats.append(h('button', { type: 'button', class: 'cat', text: '➕ Categoría', onclick: addCategory }), h('button', { type: 'button', class: 'cat', text: '📚 Tableros temáticos', onclick: addThemed }), h('button', { type: 'button', class: 'cat', text: '🎓 Por cursos y niveles', onclick: addGrades }));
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
        b.append(h('span', { class: 'lvl', text: 'N' + (it.level ?? 1) + (it.pinned ? ' 📌' : ''), 'aria-hidden': 'true' }));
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
        h('button', { type: 'button', class: 'btn', text: '🎯 Practicar esta frase', onclick: async () => {
          const ids = sentence.map(w => w.ref).filter(Boolean);
          if (ids.length < 1 || ids.length !== sentence.length) return toast('Forma primero una frase con pictogramas del tablero.');
          if (!(await requestRole('edit-content'))) return;
          if (d.drills.length >= 50) return toast('Máximo de 50 frases de práctica.');
          const dr = { id: uid(), title: sentenceText(), ids }; d.drills.push(dr); store.save(); toast('Frase añadida a Practicar.'); go('communicate/practicar/' + dr.id);
        } }),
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
      cat ? h('button', { type: 'button', class: 'btn', text: '📤 Compartir como imagen', onclick: e => shareBoard(cat, e.currentTarget) }) : null,
      h('button', { type: 'button', class: 'btn', text: '📥 Importar tablero (OBF/OBZ)', onclick: importObf }),
      cat ? h('button', { type: 'button', class: 'btn', text: '📤 Exportar categoría (OBF)', onclick: e => exportObf([cat], e.currentTarget) }) : null,
      h('button', { type: 'button', class: 'btn', text: '📦 Exportar todo (OBZ)', onclick: e => exportObf(d.board.filter(c => !c.hidden), e.currentTarget) }),
      h('button', { type: 'button', class: 'btn', text: '⬇️ Descargar pictogramas', onclick: downloadMissing }));
  }
  // Formato abierto OBF/OBZ para intercambiar tableros con otras apps de CAA.
  async function exportObf(cats, btn) {
    btn.disabled = true;
    try {
      const { categoryToObf, categoriesToObz } = await import('../core/obf.js');
      const toData = async it => {
        if (it.img) { const v = await store.getMedia(it.img); if (v) return { data: v, arasaac: false }; }
        const b = bundledFor(it.kw);
        if (b) { const blob = await (await fetch(b)).blob(); return { data: await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); }), arasaac: true }; }
        return null;
      };
      const obfs = [];
      for (const c of cats) { const imgs = new Map(); for (const it of c.items.filter(i => !i.hidden)) { const v = await toData(it); if (v) imgs.set(it.id, v); } obfs.push(categoryToObf(c, imgs, Math.min(6, store.settings.columns || 4))); }
      const base = 'pictomaru-' + (cats.length === 1 ? cats[0].name : 'tablero').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 30);
      if (cats.length === 1) await saveFile(base + '.obf', JSON.stringify(obfs[0]), 'application/json');
      else await saveFile(base + '.obz', categoriesToObz(obfs), 'application/zip');
    } catch (e) { if (!/cancel/i.test(e?.message || '')) toast('No se pudo exportar: ' + e.message, 'error'); }
    finally { btn.disabled = false; }
  }
  function importObf() {
    const input = h('input', { type: 'file', accept: '.obf,.obz,application/json,application/zip', class: 'visually-hidden' });
    input.addEventListener('change', async () => {
      const f = input.files?.[0]; input.remove(); if (!f) return;
      if (f.size > 60e6) return toast('El archivo es demasiado grande (máx. 60 MB).', 'error');
      try {
        const { readBoards } = await import('../core/obf.js');
        const { boards, skipped } = await readBoards(new Uint8Array(await f.arrayBuffer()), f.name);
        const room = 40 - d.board.length;
        if (room <= 0) return toast('Máximo de 40 categorías. Borra alguna antes de importar.', 'warn');
        let n = 0, imgs = 0, big = 0;
        for (const b of boards.slice(0, room)) {
          const items = [];
          for (const it of b.items) {
            let img = '';
            if (it.img) { if (isImageDataURL(it.img)) { img = await store.putMedia(it.img, 'img'); imgs++; } else big++; }
            items.push({ label: it.label, text: it.text, emoji: it.emoji || (img ? '' : '🔲'), img, pos: it.pos });
          }
          const [cat] = normBoard([{ id: uid(), name: b.name, emoji: '📥', items }]);
          d.board.push(cat); currentCat = cat.id; n++;
        }
        store.save(); redraw();
        toast('Importado: ' + n + (n === 1 ? ' categoría' : ' categorías') + ' con ' + imgs + ' imágenes.' + (skipped + big ? ' ' + (skipped + big) + ' imágenes no se pudieron traer (enlaces de internet, SVG o muy grandes).' : '') + (boards.length > n ? ' No cabían ' + (boards.length - n) + ' tableros.' : ''), skipped + big ? 'warn' : 'ok');
      } catch (e) { toast('No se pudo importar: ' + e.message, 'error'); }
    }, { once: true });
    document.body.append(input); input.click();
  }
  // Imagen JPG de la categoría (con la atribución de ARASAAC) para enviarla por WhatsApp, correo, etc.
  async function shareBoard(cat, btn) {
    const items = cat.items.filter(i => !i.hidden);
    if (!items.length) return toast('La categoría está vacía.', 'warn');
    btn.disabled = true;
    try {
      const { renderSheets } = await import('./print.js');
      const [img] = await renderSheets(cat.name, items, { cols: items.length > 16 ? 5 : 4, compact: true, colors: store.settings.fitzgerald, upper: store.settings.upper });
      const name = 'pictomaru-' + cat.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 30) + '.jpg';
      await saveFile(name, img.bytes, 'image/jpeg');
      if (items.length > (items.length > 16 ? 60 : 48)) toast('La imagen incluye los primeros pictogramas. Para todos, usa «Imprimir tableros».', 'warn');
    } catch (e) { if (!/cancel/i.test(e?.message || '')) toast('No se pudo crear la imagen.', 'error'); }
    finally { btn.disabled = false; }
  }
  function redraw() { drawCats(); drawBoard(); drawScenes(); drawTools(); drawFavorites(); drawSuggestions(); }
  async function drawScenes() {
    const on = view === 'scenes';
    scenesBox.hidden = !on; board.hidden = on; cats.hidden = on;
    drawCoreBar();
    if (!on) return;
    await ensureDemoScene();
    if (!d.scenes.some(x => x.id === currentScene)) currentScene = d.scenes[0]?.id || null;
    const sc = d.scenes.find(x => x.id === currentScene);
    scenesBox.replaceChildren(
      h('div', { class: 'cats', role: 'tablist', 'aria-label': 'Escenas' }, d.scenes.map(x => h('button', { type: 'button', role: 'tab', class: 'cat', 'aria-selected': String(x.id === currentScene), text: '🖼️ ' + x.name, onclick: () => { currentScene = x.id; drawScenes(); } }))),
      sc ? sceneView(sc, { editing: sceneEditing, onChange: drawScenes, onChoose: (item, el) => { el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 500); choose(item, null); } })
        : h('p', { class: 'empty', text: 'Todavía no hay escenas. Crea una con una foto.' }),
      sceneEditing ? h('p', { class: 'muted', text: 'Arrastra sobre la foto para dibujar una zona y elige qué dirá. Toca una zona para eliminarla.' }) : null,
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn', text: '➕ Nueva escena (foto)', onclick: async () => { if (!(await requestRole('edit-content'))) return; const n = await newScene(); if (n) { currentScene = n.id; sceneEditing = true; drawScenes(); } } }),
        sc ? h('button', { type: 'button', class: 'btn' + (sceneEditing ? ' primary' : ''), text: sceneEditing ? '✓ Terminar zonas' : '✏️ Editar zonas', onclick: async () => { if (!sceneEditing && !(await requestRole('edit-content'))) return; sceneEditing = !sceneEditing; drawScenes(); } }) : null,
        sc && sceneEditing ? h('button', { type: 'button', class: 'btn danger', text: '🗑️ Eliminar escena', onclick: async () => { if (await confirmDialog('Eliminar escena', '¿Eliminar «' + sc.name + '»?', 'Eliminar', true)) { d.scenes = d.scenes.filter(x => x !== sc); store.save(); sceneEditing = false; drawScenes(); } } }) : null));
  }

  async function speakSentence() {
    if (!sentence.length) return speech.speak('Selecciona un pictograma', s);
    const text = sentenceText();
    metric({ sentences: 1, words: sentence.length, taps: cur.taps, navs: cur.navs, core: cur.core, ms: cur.start ? Math.min(600000, Date.now() - cur.start) : 0 });
    cur = { taps: 0, navs: 0, core: 0, start: 0 };
    // Si hay un único mensaje grabado, se reproduce la grabación.
    if (sentence.length === 1 && sentence[0].audio) { const a = await store.getMedia(sentence[0].audio); if (a) speech.play(a); }
    else if (sentence.some(w => w.lang && w.lang !== s.lang)) {
      // Frase con palabras en otro idioma (p. ej. inglés): se dice por trozos, cada uno con su voz.
      const chunks = []; for (const w of sentence) { const L = w.lang || s.lang; if (chunks.length && chunks.at(-1).lang === L) chunks.at(-1).words.push(w.text); else chunks.push({ lang: L, words: [w.text] }); }
      for (const c of chunks) await speech.speak(c.words.join(' '), { ...s, lang: c.lang });
    } else speech.speak(text, s);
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
    cat.items.push({ id: uid(), label: r.label, text: r.text, emoji: r.emoji, kw: r.kw, img: r.img, audio: r.audio, hidden: false, pos: r.pos, level: r.level, pinned: r.pinned, rate: r.rate });
    store.save(); drawBoard(); toast('Pictograma añadido.');
  }
  // Signo de la lengua de signos del pictograma: vídeo en bucle sin sonido (o foto) en una esquina; se cierra solo.
  let signBox = null, signUrl = '', signTimer = null;
  function closeSign() { clearTimeout(signTimer); signBox?.remove(); signBox = null; if (signUrl) URL.revokeObjectURL(signUrl); signUrl = ''; }
  async function showSign(it) {
    closeSign();
    const data = await store.getMedia(it.sign); if (!data) return;
    let media;
    if (it.sign.startsWith('vid:')) {
      signUrl = URL.createObjectURL(await (await fetch(data)).blob());
      media = h('video', { src: signUrl, autoplay: true, loop: true, playsinline: true, 'aria-hidden': 'true' }); media.muted = true;
    } else media = h('img', { src: data, alt: '' });
    signBox = h('div', { class: 'sign-box', role: 'status', 'aria-label': 'Signo de ' + it.label }, media,
      h('div', { class: 'row' }, h('strong', { text: '🤟 ' + it.label }), h('button', { type: 'button', class: 'btn small', 'aria-label': 'Cerrar el signo', text: '✕', onclick: closeSign })));
    document.body.append(signBox);
    signTimer = setTimeout(closeSign, 10000);
  }
  async function editItem(cat, it) {
    const idx = cat.items.indexOf(it);
    const extra = h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn', text: '◀ Antes', onclick: () => { if (idx > 0) { [cat.items[idx - 1], cat.items[idx]] = [cat.items[idx], cat.items[idx - 1]]; store.save(); close(); } } }),
      h('button', { type: 'button', class: 'btn', text: 'Después ▶', onclick: () => { if (idx < cat.items.length - 1) { [cat.items[idx + 1], cat.items[idx]] = [cat.items[idx], cat.items[idx + 1]]; store.save(); close(); } } }),
      h('button', { type: 'button', class: 'btn', text: it.hidden ? '👁️ Mostrar' : '🙈 Ocultar', onclick: () => { it.hidden = !it.hidden; store.save(); close(); } }),
      h('button', { type: 'button', class: 'btn danger', text: '🗑️ Eliminar', onclick: async () => { close(); if (await confirmDialog('Eliminar pictograma', '¿Eliminar «' + it.label + '»?', 'Eliminar', true)) { cat.items.splice(cat.items.indexOf(it), 1); store.save(); drawBoard(); } } }));
    // Idioma propio (inglés del cole…) y signo de lengua de signos (vídeo o foto grabados por la familia o el centro).
    let sign = it.sign || '';
    const langSel = h('select', { 'aria-label': 'Idioma de este pictograma' }, [['', 'El del perfil'], ['es', 'Castellano'], ['en', 'Inglés'], ['ca', 'Catalán'], ['gl', 'Gallego'], ['eu', 'Euskera'], ['fr', 'Francés'], ['pt', 'Portugués'], ['ro', 'Rumano'], ['ar', 'Árabe'], ['uk', 'Ucraniano']].map(([v, l]) => h('option', { value: v, text: l })));
    langSel.value = it.lang || '';
    const signInfo = h('span', { class: 'muted' });
    const drawSign = () => { signInfo.textContent = sign ? (sign.startsWith('vid:') ? '🤟 Tiene vídeo del signo' : '🤟 Tiene foto del signo') : 'Sin signo'; };
    drawSign();
    const signRow = h('div', { class: 'stack' }, h('span', { class: 'field-label', text: '🤟 Signo (lengua de signos)' }), signInfo,
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn small', text: '📹 Grabar signo', onclick: async () => { const v = await pickVideo(true); if (v) { sign = v; drawSign(); } } }),
        h('button', { type: 'button', class: 'btn small', text: '🖼️ Vídeo o foto de la galería', onclick: async () => { const v = await pickVideo(false, true); if (v) { sign = v; drawSign(); } } }),
        h('button', { type: 'button', class: 'btn small', text: 'Quitar', onclick: () => { sign = ''; drawSign(); } })),
      h('p', { class: 'muted', text: 'Graba el signo como lo usa la persona (los signos cambian según la zona). Se ve al tocar el pictograma si «Mostrar signos» está activado en Ajustes → Voz y tablero.' }));
    const extraAll = h('div', { class: 'stack' }, extra, h('label', { class: 'field' }, h('span', { class: 'field-label', text: 'Idioma de este pictograma' }), langSel), signRow);
    const close = () => { document.querySelector('dialog.modal .modal-actions .btn')?.click(); setTimeout(drawBoard, 50); };
    const r = await pictoEditor(it, { title: 'Editar pictograma', extra: extraAll, withGrammar: true, withPin: !!cat.core });
    if (!r) return;
    Object.assign(it, { label: r.label, text: r.text, emoji: r.emoji, kw: r.kw, img: r.img, audio: r.audio, pos: r.pos, level: r.level, pinned: r.pinned, rate: r.rate, lang: langSel.value, sign });
    store.save(); drawBoard();
  }
  async function addCategory() {
    if (d.board.length >= 40) return toast('Máximo de 40 categorías.');
    const name = await promptDialog('Nueva categoría', 'Nombre', '', { maxlength: 40 });
    if (!name) return;
    const c = { id: uid(), name, emoji: '📁', img: '', hidden: false, items: [] };
    d.board.push(c); currentCat = c.id; store.save(); redraw();
  }
  // Tableros temáticos listos (dentista, peluquería, piscina…): se añaden como categorías normales y se pueden cambiar.
  async function addThemed() {
    const list = themedBoards(), has = t => d.board.some(c => c.id === t.id);
    const body = h('div', { class: 'stack' }, h('p', { class: 'muted', text: 'Frases listas para situaciones concretas. Se añaden como una categoría más y puedes cambiarlas.' }),
      list.map(tb => h('div', { class: 'list-item' }, h('span', { style: { fontSize: '2rem' }, 'aria-hidden': 'true', text: tb.emoji }),
        h('div', { class: 'grow' }, h('strong', { text: tb.name }), h('div', { class: 'muted', text: tb.items.map(i => i.label).join(' · ') })),
        has(tb) ? h('span', { class: 'badge ok', text: '✔ Añadido' }) : h('button', { type: 'button', class: 'btn small primary', text: '➕ Añadir', 'aria-label': 'Añadir ' + tb.name, onclick: e => {
          if (d.board.length >= 40) return toast('Máximo de 40 categorías.', 'warn');
          d.board.push(normBoard([tb])[0]); store.save(); e.currentTarget.replaceWith(h('span', { class: 'badge ok', text: '✔ Añadido' })); currentCat = tb.id; toast('«' + tb.name + '» añadido.');
        } }))));
    await modal('📚 Tableros temáticos', body);
    redraw();
  }
  // Vocabulario por cursos (Infantil y ciclos de Primaria, por áreas del currículo) y núcleo universal de 36 palabras.
  let gradeStage = 'inf';
  async function addGrades() {
    const stages = gradeBoards(), has = b => d.board.some(c => c.id === b.id);
    const add = b => { if (has(b)) return true; if (d.board.length >= 40) { toast('Máximo de 40 categorías. Borra alguna antes.', 'warn'); return false; } d.board.push(normBoard([b])[0]); currentCat = b.id; return true; };
    const badge = () => h('span', { class: 'badge ok', text: '✔ Añadido' });
    const list = h('div', { class: 'stack' });
    const drawList = () => {
      const st = stages.find(x => x.id === gradeStage);
      list.replaceChildren(h('div', { class: 'row' }, h('strong', { class: 'grow', text: st.stage }),
        h('button', { type: 'button', class: 'btn small primary', text: '➕ Añadir todo el curso', onclick: () => { let n = 0; for (const b of st.boards) { if (!has(b) && add(b)) n++; } store.save(); drawList(); if (n) toast('Añadidas ' + n + ' categorías.'); } })),
        ...st.boards.map(b => h('div', { class: 'list-item' }, h('span', { style: { fontSize: '2rem' }, 'aria-hidden': 'true', text: b.emoji }),
          h('div', { class: 'grow' }, h('strong', { text: b.name }), h('div', { class: 'muted', text: b.items.map(i => i.label).join(' · ') })),
          has(b) ? badge() : h('button', { type: 'button', class: 'btn small', text: '➕ Añadir', 'aria-label': 'Añadir ' + b.name, onclick: e => { if (add(b)) { store.save(); e.currentTarget.replaceWith(badge()); } } }))));
    };
    const seg = h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Etapa' }, stages.map(st => h('button', { type: 'button', role: 'tab', 'aria-selected': String(st.id === gradeStage), text: st.stage.replace('Primaria · ', ''),
      onclick: e => { gradeStage = st.id; seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', String(b === e.currentTarget))); drawList(); } })));
    drawList();
    const uc = universalCore();
    const body = h('div', { class: 'stack' },
      h('h3', { text: '🎓 Por cursos' }),
      h('p', { class: 'muted', text: 'Vocabulario de aula organizado por las áreas del currículo (Infantil; Primaria por ciclos: Lengua, Matemáticas, Conocimiento del Medio, Educación Artística, Educación Física, Inglés (con voz inglesa) y, en 5.º-6.º, Valores Cívicos y Éticos). Se añade como categorías normales que puedes cambiar o repartir al aula.' }),
      seg, list,
      h('h3', { text: '📈 Por nivel de lenguaje' }),
      h('p', { class: 'muted', text: 'El núcleo de PICTOMARU ya crece por niveles (Ajustes → Voz y tablero → Nivel de lenguaje: del 0, con 5 palabras, al 5, con todo). Como alternativa, puedes añadir el núcleo universal de 36 palabras, muy útiles para hablar de cualquier tema.' }),
      h('div', { class: 'list-item' }, h('span', { style: { fontSize: '2rem' }, 'aria-hidden': 'true', text: uc.emoji }),
        h('div', { class: 'grow' }, h('strong', { text: uc.name }), h('div', { class: 'muted', text: uc.items.map(i => i.label).join(' · ') }),
          h('small', { class: 'muted', text: 'Adaptación al castellano del «Universal Core vocabulary» (Center for Literacy and Disability Studies, Universidad de Carolina del Norte).' })),
        has(uc) ? badge() : h('button', { type: 'button', class: 'btn small', text: '➕ Añadir', 'aria-label': 'Añadir ' + uc.name, onclick: e => { if (add(uc)) { store.save(); e.currentTarget.replaceWith(badge()); } } })),
      h('h3', { text: '🤝 Por apoyo que necesita' }),
      h('p', { class: 'muted', text: 'En Ajustes → Accesibilidad → «Tablero según el apoyo» hay cuatro configuraciones (de muchísimo a poco apoyo) que ajustan a la vez el tamaño, el número de pictogramas y las opciones.' }));
    await modal('🎓 Pictogramas por cursos y niveles', body);
    redraw();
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
  redraw(); drawSentence(); drawDrill();
  void auth;
  return closeSign;
}
