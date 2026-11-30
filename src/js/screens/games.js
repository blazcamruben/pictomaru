import { h, pageHeader, toast } from '../core/ui.js';
import { store } from '../core/store.js';
import { speech } from '../core/speech.js';
import { syllables } from '../core/syllables.js';
import { pictoImage } from '../core/picto.js';
import { bundledFor } from '../core/arasaac.js';
import { vibrate } from '../core/native.js';
import { EMOTIONS, EMOTION_SITUATIONS } from '../data/defaults.js';

const GAMES = {
  memory: { title: 'Memoria', emoji: '🃏', desc: 'Encuentra las parejas' },
  match: { title: 'Asociación', emoji: '🔗', desc: 'Escucha y elige el pictograma' },
  sequence: { title: 'Secuencias', emoji: '🔢', desc: 'Ordena los pasos de una rutina' },
  categories: { title: 'Categorías', emoji: '🗂️', desc: '¿A qué grupo pertenece?' },
  emotions: { title: 'Emociones', emoji: '😊', desc: 'Reconocer cómo se siente alguien' },
  reading: { title: 'Leer', emoji: '📖', desc: 'Palabras, sílabas y letras' },
  name: { title: 'Mi nombre', emoji: '✍️', desc: 'Escribe tu nombre con letras' },
  sort: { title: 'Clasificar', emoji: '📦', desc: 'Lleva cada pictograma a su caja' },
  missing: { title: '¿Qué falta?', emoji: '🔍', desc: 'Mira, recuerda y encuentra el que falta' }
};
const BADGES = [[1, '🥉 Primera estrella'], [10, '🥈 10 estrellas'], [25, '🥇 25 estrellas'], [50, '🏆 50 estrellas'], [100, '🌟 100 estrellas']];
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Lo que se ve en pantalla: foto propia, pictograma ARASAAC o emoji. Dos opciones con el mismo dibujo
// harían que una respuesta «bien vista» se diera por mala, así que nunca coinciden en una misma ronda.
export const visualKey = i => i.img || bundledFor(i.kw) || (i.kw ? 'kw:' + i.kw.toLowerCase() : '') || 'e:' + (i.emoji || i.label);
// Tableros con palabras abstractas o frases (núcleo, básico, conversar, necesidades y situaciones) no sirven para «¿dónde está…?».
const ABSTRACT = new Set(['basico', 'necesidades', 'social']);
export const concreteBoards = board => board.filter(c => !c.hidden && !c.core && !ABSTRACT.has(c.id) && !String(c.id).startsWith('sit-') && !String(c.id).startsWith('tema-'));
export function uniqueVisual(items) {
  const seenL = new Set(), seenV = new Set(), out = [];
  for (const i of items) { const v = visualKey(i); if (seenL.has(i.label) || seenV.has(v)) continue; seenL.add(i.label); seenV.add(v); out.push(i); }
  return out;
}
function pool() {
  const all = c => c.flatMap(b => b.items.filter(i => !i.hidden));
  let out = uniqueVisual(all(concreteBoards(store.data.board)));
  if (out.length < 8) out = uniqueVisual(all(store.data.board.filter(c => !c.hidden)));
  const withImg = out.filter(i => i.img || bundledFor(i.kw));
  return withImg.length >= 12 ? withImg : out;
}
const TRY_AGAIN = ['Casi. Mira otra vez.', 'Prueba con otro.', 'Mira bien, tú puedes.'];
const tryAgain = () => TRY_AGAIN[Math.floor(Math.random() * TRY_AGAIN.length)];
// Ajuste progresivo: 2 aciertos seguidos suben nivel, 2 fallos seguidos lo bajan.
function result(game, ok) {
  const g = store.data.games;
  const st = g.streak[game] || 0;
  g.streak[game] = ok ? Math.max(0, st) + 1 : Math.min(0, st) - 1;
  let msg = '';
  if (g.streak[game] >= 2 && g[game] < 5) { g[game]++; g.streak[game] = 0; msg = 'Subes al nivel ' + g[game] + ' 🚀'; }
  if (g.streak[game] <= -2 && g[game] > 1) { g[game]--; g.streak[game] = 0; msg = 'Probamos el nivel ' + g[game] + ' 💪'; }
  if (ok) {
    g.stars++;
    for (const [n, b] of BADGES) if (g.stars >= n && !g.badges.includes(b)) { g.badges.push(b); msg = (msg ? msg + ' · ' : '') + 'Nuevo logro: ' + b; }
  }
  store.log('juego', GAMES[game].title + ' nivel ' + g[game], ok);
  store.save();
  if (msg) toast(msg);
}

export function render(root, [game]) {
  if (GAMES[game]) return play(root, game);
  const g = store.data.games;
  root.append(pageHeader('Juegos', 'Se adaptan solos al nivel de cada persona y usan los pictogramas de su tablero'),
    h('div', { class: 'card row' }, h('span', { class: 'stars', text: '⭐ ' + g.stars + ' estrellas' }), g.badges.map(b => h('span', { class: 'badge ok', text: b }))),
    h('div', { class: 'tiles' }, Object.entries(GAMES).map(([id, x]) => h('a', { class: 'tile', href: '#/games/' + id, style: { '--c': 'var(--purple)' } },
      h('span', { class: 'ti', 'aria-hidden': 'true', text: x.emoji }), h('span', {}, h('strong', { text: x.title }), h('br'), h('small', { text: x.desc + ' · Nivel ' + g[id] }))))));
}

function play(root, game) {
  const s = store.settings, g = store.data.games;
  const area = h('div');
  const levelSel = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Nivel' });
  const drawLevels = () => levelSel.replaceChildren(...[1, 2, 3, 4, 5].map(n => h('button', { type: 'button', role: 'radio', 'aria-checked': String(g[game] === n), text: 'Nivel ' + n,
    onclick: () => { g[game] = n; g.streak[game] = 0; store.save(); drawLevels(); start(); } })));
  root.append(pageHeader(GAMES[game].emoji + ' ' + GAMES[game].title, GAMES[game].desc, h('a', { class: 'btn', href: '#/games', text: 'Salir' })), levelSel, h('div', { style: { height: '14px' } }), area);
  let cleanupTimer = null;
  // Voz de los juegos: se guarda la última frase para no pasar al siguiente ejercicio mientras aún se está diciendo.
  let lastSpeech = Promise.resolve(), lastText = '', nextToken = 0;
  const say = t => { lastText = String(t || ''); lastSpeech = Promise.resolve(speech.speak(t, s)).catch(() => {}); return lastSpeech; };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  // Pasa al siguiente ejercicio cuando termina la voz y tras una pausa para ver el acierto. Si la voz no avisa de cuándo
  // termina (voz del navegador), se calcula un tiempo según la longitud de la frase y la velocidad elegida.
  const after = fn => {
    const my = ++nextToken, est = Math.max(2200, lastText.length * 85 / (s.rate || 1));
    Promise.all([lastSpeech, wait(est)]).then(() => wait(1200)).then(() => { if (my === nextToken) fn(); });
  };
  function start() {
    clearTimeout(cleanupTimer); nextToken++;
    area.replaceChildren();
    const items = pool();
    if (game === 'name') return writeName(g[game]);
    if (items.length < 4) { area.append(h('p', { class: 'empty', text: 'Hacen falta al menos 4 pictogramas en el tablero para jugar.' })); return; }
    ({ memory, match, sequence, categories, emotions, reading, sort, missing })[game](items, g[game]);
  }
  function memory(items, lvl) {
    const pairs = [3, 4, 6, 8, 10][lvl - 1];
    const chosen = shuffle(items).slice(0, pairs);
    const cards = shuffle([...chosen, ...chosen].map((it, i) => ({ it, key: it.id, i })));
    let open = [], matched = 0, moves = 0;
    const board = h('div', { class: 'game-board', style: { '--gcols': pairs <= 3 ? 3 : pairs <= 6 ? 4 : 5 } });
    const fb = h('p', { class: 'feedback', 'aria-live': 'polite' });
    cards.forEach(c => {
      const b = h('button', { type: 'button', class: 'mcard back', 'aria-label': 'Carta oculta' }, '?');
      c.el = b;
      b.onclick = () => {
        if (open.length === 2 || c.open || c.done) return;
        c.open = true; b.className = 'mcard'; b.replaceChildren(pictoImage(c.it)); b.setAttribute('aria-label', c.it.label);
        say(c.it.label); open.push(c);
        if (open.length === 2) {
          moves++;
          const [a, b2] = open;
          if (a.key === b2.key) {
            a.done = b2.done = true; a.el.classList.add('matched'); b2.el.classList.add('matched'); matched++; open = []; vibrate();
            if (matched === pairs) { const ok = moves <= pairs * 2; fb.textContent = '¡Conseguido en ' + moves + ' intentos! ⭐'; fb.className = 'feedback ok'; say('¡Muy bien!'); result('memory', ok); again(); }
          } else cleanupTimer = setTimeout(() => { for (const x of open) { x.open = false; x.el.className = 'mcard back'; x.el.textContent = '?'; x.el.setAttribute('aria-label', 'Carta oculta'); } open = []; }, 1100);
        }
      };
      board.append(b);
    });
    area.append(board, fb);
  }
  function match(items, lvl) {
    const n = [2, 3, 4, 4, 6][lvl - 1];
    const opts = shuffle(items).slice(0, n), target = opts[Math.floor(Math.random() * n)];
    const fb = h('p', { class: 'feedback', 'aria-live': 'polite' });
    const showLabels = lvl < 4;
    let tries = 0, done = false, grid;
    area.append(h('div', { class: 'card player' }, h('p', { class: 'step-text', text: '¿Dónde está…?' }),
      h('button', { type: 'button', class: 'btn big', text: '🔊 ' + (lvl < 5 ? target.label : 'Escuchar'), onclick: () => say(target.label) })),
      grid = h('div', { class: 'choice-grid' }, opts.map(o => h('button', { type: 'button', class: 'picto', 'aria-label': o.label, 'data-key': o.id, onclick: e => {
        if (done) return;
        tries++;
        if (o === target) { done = true; e.currentTarget.classList.add('right'); fb.textContent = tries === 1 ? '¡Correcto! ⭐' : '¡Eso es! ' + o.label; fb.className = 'feedback ok'; say((tries === 1 ? '¡Correcto! ' : '¡Eso es! ') + o.label); vibrate(); result('match', tries === 1); after(start); }
        else { miss(e.currentTarget, fb, target, grid); }
      } }, pictoImage(o), showLabels ? h('span', { class: 'plabel', text: o.label }) : null))), fb);
    setTimeout(() => say('¿Dónde está ' + target.label + '?'), 300);
  }
  function sequence(_, lvl) {
    const n = [3, 3, 4, 5, 6][lvl - 1];
    const candidates = store.data.routines.filter(r => r.steps.length >= 3);
    if (!candidates.length) { area.append(h('p', { class: 'empty', text: 'Crea una rutina con al menos 3 pasos para jugar a secuencias.' })); return; }
    const r = candidates[Math.floor(Math.random() * candidates.length)];
    const start0 = Math.max(0, Math.floor(Math.random() * Math.max(1, r.steps.length - n + 1)));
    const steps = r.steps.slice(start0, start0 + n);
    const placed = [];
    let errors = 0;
    const slots = h('div', { class: 'choice-grid' });
    const pieces = h('div', { class: 'choice-grid' });
    const fb = h('p', { class: 'feedback', 'aria-live': 'polite' });
    function draw() {
      slots.replaceChildren(...steps.map((st, i) => h('div', { class: 'seq-slot', 'aria-label': 'Posición ' + (i + 1) + (placed[i] ? ': ' + placed[i].text : ' vacía') },
        placed[i] ? h('div', { class: 'stack', style: { justifyItems: 'center' } }, h('span', { style: { width: '80px', height: '80px', display: 'block' } }, pictoImage(placed[i])), h('strong', { text: (i + 1) + '. ' + placed[i].text }))
          : h('span', { class: 'muted', text: lvl === 1 ? (i + 1) + '. ' + st.text : String(i + 1) }))));
      const rest = shuffle(steps.filter(st => !placed.includes(st)));
      pieces.replaceChildren(...rest.map(st => h('button', { type: 'button', class: 'picto', 'aria-label': st.text, onclick: () => {
        const pos = placed.length;
        if (steps[pos] === st || steps[pos].text.trim().toLowerCase() === st.text.trim().toLowerCase()) {
          if (steps[pos] !== st) st = steps[pos]; placed.push(st); say(st.text); vibrate(); if (placed.length === steps.length) { fb.textContent = '¡Secuencia correcta! ⭐'; fb.className = 'feedback ok'; say('¡Muy bien!'); result('sequence', errors <= 1); after(start); } draw(); }
        else { errors++; fb.textContent = '¿Qué va antes? ' + tryAgain(); fb.className = 'feedback no'; say('¿Qué va antes?');
          if (errors % 2 === 0) { const want = [...pieces.children].find(b => b.getAttribute('aria-label') === steps[pos].text); want?.classList.add('hint'); fb.textContent = 'Ahora va: ' + steps[pos].text; say('Ahora va ' + steps[pos].text); } }
      } }, pictoImage(st), h('span', { class: 'plabel', text: st.text }))));
    }
    area.append(h('p', { class: 'step-text', text: r.emoji + ' ' + r.name + ': ¿en qué orden van?' }), slots, h('div', { style: { height: '14px' } }), h('p', { class: 'muted', text: 'Toca el paso que va a continuación:' }), pieces, fb);
    draw();
  }
  function categories(_, lvl) {
    const nCats = [2, 2, 3, 3, 4][lvl - 1], rounds = 6, showLabel = lvl < 4;
    let usable = concreteBoards(store.data.board).filter(c => c.items.filter(i => !i.hidden).length >= 3);
    if (usable.length < 2) usable = store.data.board.filter(c => !c.hidden && !c.core && c.items.filter(i => !i.hidden).length >= 3);
    const cats = shuffle(usable).slice(0, nCats);
    if (cats.length < 2) { area.append(h('p', { class: 'empty', text: 'Hacen falta al menos 2 categorías con 3 pictogramas.' })); return; }
    // Un mismo texto o dibujo puede estar en varias categorías: cualquiera de ellas vale.
    const valid = new Map(), add = (k, id) => { if (!valid.has(k)) valid.set(k, new Set()); valid.get(k).add(id); };
    for (const c of cats) for (const i of c.items) { add('l:' + i.label.toLowerCase(), c.id); add('v:' + visualKey(i), c.id); }
    const okFor = (i, id) => valid.get('l:' + i.label.toLowerCase())?.has(id) || valid.get('v:' + visualKey(i))?.has(id);
    // Se evitan los que encajan en más de un grupo de la ronda: no hay una única respuesta clara.
    const pool2 = shuffle(uniqueVisual(shuffle(cats.flatMap(c => c.items.filter(i => !i.hidden)))).filter(i => cats.filter(c => okFor(i, c.id)).length === 1)).slice(0, rounds);
    let r = 0, errors = 0;
    const box = h('div');
    area.append(box);
    function draw() {
      box.replaceChildren();
      if (r >= pool2.length) {
        const ok = errors <= 1; result('categories', ok);
        box.append(h('p', { class: 'feedback ok', text: ok ? '¡Muy bien clasificado! ⭐' : '¡Terminado! Seguimos practicando.' })); say('¡Terminado!'); again(); return;
      }
      const it = pool2[r]; let answered = false, wrong = 0;
      const fb = h('p', { class: 'feedback', 'aria-live': 'polite' });
      box.append(h('p', { class: 'muted', text: (r + 1) + ' de ' + pool2.length }),
        h('div', { class: 'card player' }, pictoImage(it), showLabel ? h('p', { class: 'step-text', text: it.label }) : null,
          h('button', { type: 'button', class: 'btn', text: '🔊', 'aria-label': 'Escuchar', onclick: () => say(it.label) })),
        h('p', { class: 'step-text', style: { textAlign: 'center' }, text: '¿En qué grupo va?' }),
        h('div', { class: 'choice-grid' }, cats.map(c => h('button', { type: 'button', class: 'btn big', text: c.emoji + ' ' + c.name, 'data-ok': okFor(it, c.id) ? '1' : null, onclick: e => {
          if (answered) return;
          if (okFor(it, c.id)) { answered = true; vibrate(); say('¡Sí! ' + it.label + ' va en ' + c.name); r++; after(draw); fb.textContent = '¡Correcto! ' + it.label + ' va en ' + c.name + '.'; fb.className = 'feedback ok'; }
          else { errors++; wrong++; e.currentTarget.disabled = true; fb.textContent = 'Prueba otro grupo.'; fb.className = 'feedback no'; say('Prueba otro grupo');
            if (wrong >= 2) { e.currentTarget.parentElement.querySelector('[data-ok]')?.classList.add('hint'); fb.textContent = 'Mira: va en el grupo que brilla.'; } }
        } }))), fb);
      say(it.label);
    }
    draw();
  }
  // Niveles 1-3: reconocer la emoción por su pictograma. Niveles 4-5: deducirla a partir de una situación.
  function emotions(_, lvl) {
    const n = [2, 3, 4, 4, 6][lvl - 1];
    const pool = EMOTIONS.filter(e => e.id !== 'nose');
    let target, prompt, also = [];
    if (lvl >= 4) {
      const [text, id, alt = []] = EMOTION_SITUATIONS[Math.floor(Math.random() * EMOTION_SITUATIONS.length)];
      target = pool.find(e => e.id === id); also = alt; prompt = text + ' ¿Cómo se siente?';
    } else { target = pool[Math.floor(Math.random() * pool.length)]; prompt = target.id === 'miedo' || target.id === 'dolor' ? '¿Quién tiene ' + target.label.slice(4).toLowerCase() + '?' : '¿Quién está ' + target.label.toLowerCase() + '?'; }
    // Las otras emociones razonables para esa situación no se ofrecen como «incorrectas».
    const opts = shuffle([target, ...shuffle(pool.filter(e => e !== target && !also.includes(e.id))).slice(0, n - 1)]);
    const fb = h('p', { class: 'feedback', 'aria-live': 'polite' });
    let tries = 0, done = false, grid;
    area.append(h('div', { class: 'card player' }, h('p', { class: 'step-text', text: prompt }),
      h('button', { type: 'button', class: 'btn', text: '🔊 Escuchar', onclick: () => say(prompt) })),
      grid = h('div', { class: 'choice-grid' }, opts.map(o => h('button', { type: 'button', class: 'picto', 'aria-label': o.label, 'data-key': o.id, style: { borderColor: o.color }, onclick: e => {
        if (done) return;
        tries++;
        if (o === target) { done = true; e.currentTarget.classList.add('right'); fb.textContent = '¡Sí! ' + o.label + ' ⭐'; fb.className = 'feedback ok'; say('¡Muy bien! ' + o.label); vibrate(); result('emotions', tries === 1); after(start); }
        else miss(e.currentTarget, fb, target, grid, lvl < 4 ? 'Fíjate bien en la cara.' : null);
      } }, pictoImage(o), lvl < 3 ? h('span', { class: 'plabel', text: o.label }) : null))), fb);
    setTimeout(() => say(prompt), 300);
  }
  // Clasificar: todos los pictogramas a la vez en 2-4 cajas. Se arrastra con el dedo o se toca el pictograma y luego la caja.
  function sort(_, lvl) {
    const nCats = [2, 2, 3, 3, 4][lvl - 1], per = [2, 3, 3, 4, 3][lvl - 1], showLabel = lvl < 4;
    let usable = concreteBoards(store.data.board).filter(c => c.items.filter(i => !i.hidden).length >= per);
    if (usable.length < 2) usable = store.data.board.filter(c => !c.hidden && !c.core && c.items.filter(i => !i.hidden).length >= per);
    const cats = shuffle(usable).slice(0, nCats);
    if (cats.length < 2) { area.append(h('p', { class: 'empty', text: 'Hacen falta al menos 2 categorías con ' + per + ' pictogramas.' })); return; }
    // Solo pictogramas que encajan en una única caja de la ronda (si un dibujo está en dos, no hay respuesta clara).
    const owner = new Map();
    for (const c of cats) for (const i of c.items.filter(x => !x.hidden)) for (const k of ['l:' + i.label.toLowerCase(), 'v:' + visualKey(i)]) owner.set(k, owner.has(k) && owner.get(k) !== c.id ? null : c.id);
    const catOf = i => { const a = owner.get('l:' + i.label.toLowerCase()), b = owner.get('v:' + visualKey(i)); return a && a === b ? a : null; };
    const pieces = shuffle(cats.flatMap(c => shuffle(uniqueVisual(c.items.filter(i => !i.hidden && catOf(i) === c.id))).slice(0, per).map(it => ({ it, cat: c.id }))));
    let selected = null, errors = 0, placed = 0;
    const fb = h('p', { class: 'feedback', 'aria-live': 'polite' });
    const tray = h('div', { class: 'sort-tray', role: 'group', 'aria-label': 'Pictogramas por clasificar' });
    const bins = h('div', { class: 'sort-bins', style: { '--bins': cats.length } }, cats.map(c => h('button', { type: 'button', class: 'sort-bin', 'data-cat': c.id, 'aria-label': 'Caja ' + c.name,
      onclick: () => selected && drop(selected, c.id) }, h('span', { class: 'sort-bin-title', text: c.emoji + ' ' + c.name }), h('span', { class: 'sort-bin-items' }))));
    const select = p => { if (selected) selected.el.classList.remove('selected'); selected = p; p.el.classList.add('selected'); p.el.setAttribute('aria-pressed', 'true'); say(p.it.label);
      fb.textContent = 'Ahora toca la caja de ' + p.it.label + '.'; fb.className = 'feedback'; };
    function drop(p, catId) {
      const bin = bins.querySelector('[data-cat="' + CSS.escape(catId) + '"]');
      if (p.cat === catId) {
        p.el.remove(); bin.querySelector('.sort-bin-items').append(h('span', { class: 'sort-done' }, pictoImage(p.it, { alt: p.it.label })));
        selected = null; placed++; vibrate(); fb.textContent = '¡Sí! ' + p.it.label + ' va en ' + cats.find(c => c.id === catId).name + '.'; fb.className = 'feedback ok'; say('¡Sí!');
        if (placed === pieces.length) { const ok = errors <= 1; result('sort', ok); fb.textContent = ok ? '¡Todo clasificado! ⭐' : '¡Terminado! Seguimos practicando.'; say('¡Todo clasificado!'); again(); }
      } else {
        errors++; p.wrong = (p.wrong || 0) + 1; bin.classList.add('shake'); setTimeout(() => bin.classList.remove('shake'), 400);
        fb.textContent = 'Esa no es su caja. Prueba otra.'; fb.className = 'feedback no'; say('Prueba otra caja');
        if (p.wrong >= 2) { bins.querySelector('[data-cat="' + CSS.escape(p.cat) + '"]').classList.add('hint'); fb.textContent = 'Mira: su caja es la que brilla.'; }
      }
      if (placed < pieces.length && p.cat === catId) bins.querySelectorAll('.hint').forEach(b => b.classList.remove('hint'));
    }
    for (const p of pieces) {
      p.el = h('button', { type: 'button', class: 'picto', 'aria-label': p.it.label, 'aria-pressed': 'false' }, pictoImage(p.it), showLabel ? h('span', { class: 'plabel', text: p.it.label }) : null);
      // Arrastrar con el dedo: al soltar encima de una caja se coloca; si se suelta en el sitio, queda seleccionado.
      let start = null;
      p.el.addEventListener('pointerdown', e => { select(p); start = [e.clientX, e.clientY]; try { p.el.setPointerCapture(e.pointerId); } catch { /* sin captura */ } });
      p.el.addEventListener('pointermove', e => { if (start) p.el.style.transform = 'translate(' + (e.clientX - start[0]) + 'px,' + (e.clientY - start[1]) + 'px)'; });
      const end = e => {
        if (!start) return; start = null; p.el.style.visibility = 'hidden';
        const bin = document.elementFromPoint(e.clientX, e.clientY)?.closest('.sort-bin');
        p.el.style.visibility = ''; p.el.style.transform = '';
        if (bin) drop(p, bin.dataset.cat);
      };
      p.el.addEventListener('pointerup', end);
      p.el.addEventListener('pointercancel', () => { start = null; p.el.style.transform = ''; });
      p.el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(p); } });
      tray.append(p.el);
    }
    area.append(h('p', { class: 'step-text', style: { textAlign: 'center' }, text: 'Lleva cada pictograma a su caja' }), tray, bins, fb);
    say('Lleva cada pictograma a su caja');
  }
  // ¿Qué falta?: se ven unos pictogramas, se tapan, desaparece uno y hay que encontrarlo.
  function missing(items, lvl) {
    const n = [3, 4, 4, 5, 6][lvl - 1], opts = [2, 3, 4, 4, 4][lvl - 1], secs = [6, 6, 7, 8, 8][lvl - 1], showLabel = lvl < 4;
    const shown = shuffle(items).slice(0, n), gone = shown[Math.floor(Math.random() * n)];
    const others = shuffle(items.filter(i => !shown.includes(i))).slice(0, opts - 2);
    const choices = shuffle([gone, ...shuffle(shown.filter(i => i !== gone)).slice(0, 1), ...others]).slice(0, opts);
    const fb = h('p', { class: 'feedback', 'aria-live': 'polite' });
    const row = h('div', { class: 'choice-grid missing-row' });
    const fill = hideOne => row.replaceChildren(...shown.map(i => i === gone && hideOne ? h('div', { class: 'picto missing-gap', 'aria-label': 'Hueco' }, h('span', { class: 'pemoji', text: '❓' }))
      : h('div', { class: 'picto', role: 'img', 'aria-label': i.label }, pictoImage(i), showLabel ? h('span', { class: 'plabel', text: i.label }) : null)));
    fill(false);
    const msg = h('p', { class: 'step-text', style: { textAlign: 'center' }, text: 'Mira bien estos ' + n + ' pictogramas' });
    const bar = h('span', { style: { width: '100%', transition: 'width ' + secs + 's linear' } });
    const ready = h('button', { type: 'button', class: 'btn big primary', text: '✓ Ya me acuerdo', onclick: ask });
    area.append(msg, row, h('div', { class: 'progress', 'aria-hidden': 'true' }, bar), h('div', { class: 'row', style: { justifyContent: 'center' } }, ready), fb);
    say('Mira bien estos pictogramas');
    requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = '0%'; }));
    cleanupTimer = setTimeout(ask, secs * 1000);
    let asked = false, tries = 0, done = false, grid;
    function ask() {
      if (asked) return; asked = true; clearTimeout(cleanupTimer); ready.remove(); bar.parentElement.remove();
      fill(true); msg.textContent = '¿Qué falta?'; say('¿Qué falta?');
      area.insertBefore(grid = h('div', { class: 'choice-grid' }, choices.map(o => h('button', { type: 'button', class: 'picto', 'aria-label': o.label, 'data-key': o.id, onclick: e => {
        if (done) return; tries++;
        if (o === gone) { done = true; e.currentTarget.classList.add('right'); fill(false); fb.textContent = '¡Sí! Faltaba ' + o.label + ' ⭐'; fb.className = 'feedback ok'; say('¡Muy bien! Faltaba ' + o.label); vibrate(); result('missing', tries === 1); again(); }
        else miss(e.currentTarget, fb, gone, grid);
      } }, pictoImage(o), showLabel ? h('span', { class: 'plabel', text: o.label }) : null))), fb);
    }
  }
  // Lectura: nivel 1-2 palabra → pictograma (2 o 3 opciones), 3 pictograma → palabra, 4 formar la palabra con sílabas, 5 con letras.
  function reading(items, lvl) {
    const words = items.filter(i => /^[a-záéíóúüñ]{2,9}$/i.test(i.label));
    if (words.length < 4) { area.append(h('p', { class: 'empty', text: 'Hacen falta al menos 4 pictogramas con nombres de una sola palabra (casa, agua, pan…).' })); return; }
    let fb = h('p', { class: 'feedback', 'aria-live': 'polite' });
    const win = (msg, first) => { fb.textContent = msg; fb.className = 'feedback ok'; say(msg.replace(' ⭐', '')); vibrate(); result('reading', first); after(start); };
    if (lvl <= 3) {
      const opts = shuffle(words).slice(0, lvl === 1 ? 2 : 3), target = opts[Math.floor(Math.random() * opts.length)];
      let tries = 0, done = false, grid;
      const word = target.label.toLowerCase();
      if (lvl <= 2) {
        area.append(h('div', { class: 'card player', 'data-target': word }, h('p', { class: 'step-text', text: 'Lee la palabra y toca su dibujo' }),
          h('p', { class: 'read-word', 'aria-label': 'Palabra: ' + word, text: word }), h('button', { type: 'button', class: 'btn', text: '🔊 Ayuda', onclick: () => say(word) })),
          grid = h('div', { class: 'choice-grid' }, opts.map(o => h('button', { type: 'button', class: 'picto', 'aria-label': o === target ? 'Opción ' + (opts.indexOf(o) + 1) : 'Opción ' + (opts.indexOf(o) + 1), 'data-key': o.id, onclick: e => {
            if (done) return; tries++;
            if (o === target) { done = true; e.currentTarget.classList.add('right'); win((tries === 1 ? '¡Correcto! ' : '¡Eso es! ') + word + (tries === 1 ? ' ⭐' : ''), tries === 1); }
            else miss(e.currentTarget, fb, target, grid);
          } }, pictoImage(o)))), fb);
        if (lvl === 1) setTimeout(() => say(word), 300);
      } else {
        area.append(h('div', { class: 'card player', 'data-target': word }, h('p', { class: 'step-text', text: '¿Qué palabra es?' }), pictoImage(target)),
          grid = h('div', { class: 'choice-grid' }, opts.map(o => h('button', { type: 'button', class: 'picto read-opt', 'aria-label': o.label.toLowerCase(), 'data-key': o.id, onclick: e => {
            if (done) return; tries++;
            if (o === target) { done = true; e.currentTarget.classList.add('right'); win((tries === 1 ? '¡Correcto! ' : '¡Eso es! ') + word + (tries === 1 ? ' ⭐' : ''), tries === 1); }
            else miss(e.currentTarget, fb, target, grid);
          } }, h('span', { class: 'read-word small', text: o.label.toLowerCase() })))), fb);
      }
      return;
    }
    const cands = words.filter(w => lvl === 4 ? syllables(w.label).length >= 2 : w.label.length <= 7);
    const target = shuffle(cands.length ? cands : words)[0], word = target.label.toLowerCase();
    const parts = lvl === 4 ? syllables(word) : [...word];
    const other = shuffle(words.filter(w => w !== target))[0].label.toLowerCase();
    const extra = lvl === 4 ? syllables(other).filter(p => !parts.includes(p)).slice(0, 1) : [...other].filter(c => !parts.includes(c)).slice(0, 1);
    area.append(h('div', { class: 'card player', 'data-target': parts.join('|') }, h('p', { class: 'step-text', text: lvl === 4 ? 'Forma la palabra con las sílabas' : 'Forma la palabra con las letras' }),
      pictoImage(target), h('button', { type: 'button', class: 'btn', text: '🔊 Escuchar', onclick: () => say(word) })));
    fb = builder(parts, shuffle([...parts, ...extra]), { model: false, ok: first => win('¡Muy bien! ' + word + (first ? ' ⭐' : ''), first), say: word });
  }
  // Escribir el nombre propio: 1 con modelo y solo sus letras, 2 con modelo y desordenadas, 3 con 2 letras de más, 4 sin modelo, 5 con todo el abecedario.
  function writeName(lvl) {
    const name = (store.profile.name.split(/\s+/)[0] || 'Yo').toUpperCase().replace(/[^A-ZÁÉÍÓÚÜÑ]/g, '').slice(0, 12) || 'YO';
    const parts = [...name], ABC = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';
    const extra = lvl >= 5 ? [...ABC].filter(c => !parts.includes(c)) : lvl >= 3 ? shuffle([...ABC].filter(c => !parts.includes(c))).slice(0, lvl === 3 ? 2 : 4) : [];
    const tiles = lvl === 1 ? [...parts] : lvl >= 5 ? [...new Set([...parts, ...extra])].sort((a, b) => ABC.indexOf(a) - ABC.indexOf(b)) : shuffle([...parts, ...extra]);
    area.append(h('div', { class: 'card player' }, h('p', { class: 'step-text', text: 'Escribe tu nombre' }), h('div', { style: { fontSize: '4rem' }, 'aria-hidden': 'true', text: store.profile.avatar }),
      h('button', { type: 'button', class: 'btn', text: '🔊 Escuchar', onclick: () => say(store.profile.name) })));
    builder(parts, tiles, { model: lvl <= 2, reusable: lvl >= 5, ok: first => { const m = '¡Muy bien! Has escrito ' + store.profile.name.split(/\s+/)[0]; fb2.textContent = m + (first ? ' ⭐' : ''); fb2.className = 'feedback ok'; say(m); vibrate(); result('name', first); after(start); }, say: store.profile.name });
    const fb2 = area.querySelector('.feedback');
  }
  // Construir una palabra pieza a pieza (sílabas o letras). La pieza equivocada no cuenta y tras dos fallos se resalta la buena.
  function builder(parts, tiles, { model, reusable, ok }) {
    let pos = 0, errs = 0;
    const slots = h('div', { class: 'word-slots', 'aria-live': 'polite', 'aria-label': 'Palabra formada' }, parts.map(p => h('span', { class: 'slot' + (model ? ' model' : ''), text: model ? p : '' })));
    const fb = h('p', { class: 'feedback', 'aria-live': 'polite' });
    const pieces = h('div', { class: 'tiles-row', role: 'group', 'aria-label': 'Piezas' }, tiles.map(t => h('button', { type: 'button', class: 'btn big tile-piece', text: t, 'aria-label': t, onclick: e => {
      if (pos >= parts.length) return;
      if (t === parts[pos]) {
        const sl = slots.children[pos]; sl.textContent = t; sl.classList.remove('model'); sl.classList.add('filled');
        if (!reusable) e.currentTarget.disabled = true;
        pieces.querySelectorAll('.hint').forEach(x => x.classList.remove('hint'));
        say(t.toLowerCase()); pos++; fb.textContent = ''; fb.className = 'feedback';
        if (pos === parts.length) ok(errs === 0);
      } else {
        errs++; fb.textContent = tryAgain(); fb.className = 'feedback no';
        if (errs % 2 === 0) { [...pieces.children].find(b => !b.disabled && b.textContent === parts[pos])?.classList.add('hint'); fb.textContent = 'Ahora va: ' + parts[pos]; say('Ahora va ' + parts[pos].toLowerCase()); }
      }
    } })));
    area.append(slots, pieces, fb);
    return fb;
  }
  // Respuesta no correcta: se apaga esa opción (no se puede volver a pulsar) y, tras dos intentos,
  // se resalta la correcta para que la persona termine con éxito (aprendizaje sin error).
  function miss(btn, fb, target, grid, msg) {
    btn.disabled = true; btn.classList.add('wrong');
    const left = grid.querySelectorAll('button.picto:not(:disabled)').length;
    const errs = grid.querySelectorAll('button.wrong').length;
    if (errs >= 2 || left <= 1) {
      grid.querySelector('[data-key="' + CSS.escape(target.id) + '"]')?.classList.add('hint');
      fb.textContent = 'Es este: ' + target.label + '. Tócalo.'; say('Es este. ' + target.label);
    } else { const t = msg || tryAgain(); fb.textContent = t; say(t); }
    fb.className = 'feedback no';
  }
  function again() { area.append(h('div', { class: 'row', style: { justifyContent: 'center' } }, h('button', { type: 'button', class: 'btn big primary', text: '↺ Jugar otra vez', onclick: start }))); }
  drawLevels(); start();
  return () => { clearTimeout(cleanupTimer); nextToken++; };
}
