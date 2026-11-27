import { h, pageHeader, toast } from '../core/ui.js';
import { store } from '../core/store.js';
import { speech } from '../core/speech.js';
import { pictoImage } from '../core/picto.js';
import { bundledFor } from '../core/arasaac.js';
import { vibrate } from '../core/native.js';
import { EMOTIONS, EMOTION_SITUATIONS } from '../data/defaults.js';

const GAMES = {
  memory: { title: 'Memoria', emoji: '🃏', desc: 'Encuentra las parejas' },
  match: { title: 'Asociación', emoji: '🔗', desc: 'Escucha y elige el pictograma' },
  sequence: { title: 'Secuencias', emoji: '🔢', desc: 'Ordena los pasos de una rutina' },
  categories: { title: 'Categorías', emoji: '🗂️', desc: '¿A qué grupo pertenece?' },
  emotions: { title: 'Emociones', emoji: '😊', desc: 'Reconocer cómo se siente alguien' }
};
const BADGES = [[1, '🥉 Primera estrella'], [10, '🥈 10 estrellas'], [25, '🥇 25 estrellas'], [50, '🏆 50 estrellas'], [100, '🌟 100 estrellas']];
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function pool() {
  const items = store.data.board.filter(c => !c.hidden).flatMap(c => c.items.filter(i => !i.hidden));
  const seen = new Set(), out = [];
  for (const i of items) { if (seen.has(i.label)) continue; seen.add(i.label); out.push(i); }
  const withImg = out.filter(i => i.img || bundledFor(i.kw));
  return withImg.length >= 12 ? withImg : out;
}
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
  function start() {
    clearTimeout(cleanupTimer);
    area.replaceChildren();
    const items = pool();
    if (items.length < 4) { area.append(h('p', { class: 'empty', text: 'Hacen falta al menos 4 pictogramas en el tablero para jugar.' })); return; }
    ({ memory, match, sequence, categories, emotions })[game](items, g[game]);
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
        speech.speak(c.it.label, s); open.push(c);
        if (open.length === 2) {
          moves++;
          const [a, b2] = open;
          if (a.key === b2.key) {
            a.done = b2.done = true; a.el.classList.add('matched'); b2.el.classList.add('matched'); matched++; open = []; vibrate();
            if (matched === pairs) { const ok = moves <= pairs * 2; fb.textContent = '¡Conseguido en ' + moves + ' intentos! ⭐'; fb.className = 'feedback ok'; speech.speak('¡Muy bien!', s); result('memory', ok); again(); }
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
    let tries = 0;
    area.append(h('div', { class: 'card player' }, h('p', { class: 'step-text', text: '¿Dónde está…?' }),
      h('button', { type: 'button', class: 'btn big', text: '🔊 ' + (lvl < 5 ? target.label : 'Escuchar'), onclick: () => speech.speak(target.label, s) })),
      h('div', { class: 'choice-grid' }, opts.map(o => h('button', { type: 'button', class: 'picto', 'aria-label': o.label, onclick: e => {
        tries++;
        if (o === target) { e.currentTarget.style.borderColor = 'var(--green)'; fb.textContent = '¡Correcto! ⭐'; fb.className = 'feedback ok'; speech.speak('¡Correcto! ' + o.label, s); vibrate(); result('match', tries === 1); setTimeout(start, 1600); }
        else { e.currentTarget.style.opacity = '.4'; fb.textContent = 'Casi. Prueba otra vez.'; fb.className = 'feedback no'; speech.speak('Prueba otra vez', s); if (tries === 2) result('match', false); }
      } }, pictoImage(o), showLabels ? h('span', { class: 'plabel', text: o.label }) : null))), fb);
    setTimeout(() => speech.speak('¿Dónde está ' + target.label + '?', s), 300);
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
        if (steps[pos] === st) { placed.push(st); speech.speak(st.text, s); vibrate(); if (placed.length === steps.length) { fb.textContent = '¡Secuencia correcta! ⭐'; fb.className = 'feedback ok'; speech.speak('¡Muy bien!', s); result('sequence', errors <= 1); setTimeout(start, 2200); } draw(); }
        else { errors++; fb.textContent = '¿Qué va antes? Prueba otra vez.'; fb.className = 'feedback no'; speech.speak('Prueba otra vez', s); }
      } }, pictoImage(st), h('span', { class: 'plabel', text: st.text }))));
    }
    area.append(h('p', { class: 'step-text', text: r.emoji + ' ' + r.name + ': ¿en qué orden van?' }), slots, h('div', { style: { height: '14px' } }), h('p', { class: 'muted', text: 'Toca el paso que va a continuación:' }), pieces, fb);
    draw();
  }
  function categories(_, lvl) {
    const nCats = [2, 2, 3, 3, 4][lvl - 1], rounds = 6, showLabel = lvl < 4;
    const cats = shuffle(store.data.board.filter(c => !c.hidden && c.items.filter(i => !i.hidden).length >= 3)).slice(0, nCats);
    if (cats.length < 2) { area.append(h('p', { class: 'empty', text: 'Hacen falta al menos 2 categorías con 3 pictogramas.' })); return; }
    const labels = new Map();   // un mismo texto puede estar en varias categorías: cualquiera de ellas vale
    for (const c of cats) for (const i of c.items) { if (!labels.has(i.label)) labels.set(i.label, new Set()); labels.get(i.label).add(c.id); }
    const pool2 = shuffle(cats.flatMap(c => c.items.filter(i => !i.hidden).map(i => ({ it: i, cat: c.id })))).slice(0, rounds);
    let r = 0, errors = 0;
    const box = h('div');
    area.append(box);
    function draw() {
      box.replaceChildren();
      if (r >= pool2.length) {
        const ok = errors <= 1; result('categories', ok);
        box.append(h('p', { class: 'feedback ok', text: ok ? '¡Muy bien clasificado! ⭐' : '¡Terminado! Seguimos practicando.' })); speech.speak('¡Terminado!', s); again(); return;
      }
      const { it } = pool2[r];
      const fb = h('p', { class: 'feedback', 'aria-live': 'polite' });
      box.append(h('p', { class: 'muted', text: (r + 1) + ' de ' + pool2.length }),
        h('div', { class: 'card player' }, h('div', { style: { width: '180px', height: '180px' } }, pictoImage(it)), showLabel ? h('p', { class: 'step-text', text: it.label }) : null,
          h('button', { type: 'button', class: 'btn', text: '🔊', 'aria-label': 'Escuchar', onclick: () => speech.speak(it.label, s) })),
        h('p', { class: 'step-text', style: { textAlign: 'center' }, text: '¿En qué grupo va?' }),
        h('div', { class: 'choice-grid' }, cats.map(c => h('button', { type: 'button', class: 'btn big', text: c.emoji + ' ' + c.name, onclick: e => {
          if (labels.get(it.label)?.has(c.id)) { vibrate(); speech.speak('¡Sí! ' + it.label + ' va en ' + c.name, s); r++; setTimeout(draw, 900); fb.textContent = '¡Correcto!'; fb.className = 'feedback ok'; }
          else { errors++; e.currentTarget.disabled = true; fb.textContent = 'Prueba otro grupo.'; fb.className = 'feedback no'; speech.speak('Prueba otra vez', s); }
        } }))), fb);
      speech.speak(it.label, s);
    }
    draw();
  }
  // Niveles 1-3: reconocer la emoción por su pictograma. Niveles 4-5: deducirla a partir de una situación.
  function emotions(_, lvl) {
    const n = [2, 3, 4, 4, 6][lvl - 1];
    const pool = EMOTIONS.filter(e => e.id !== 'nose');
    let target, prompt;
    if (lvl >= 4) {
      const [text, id] = EMOTION_SITUATIONS[Math.floor(Math.random() * EMOTION_SITUATIONS.length)];
      target = pool.find(e => e.id === id); prompt = text + ' ¿Cómo se siente?';
    } else { target = pool[Math.floor(Math.random() * pool.length)]; prompt = '¿Quién está ' + target.label.toLowerCase() + '?'; }
    const opts = shuffle([target, ...shuffle(pool.filter(e => e !== target)).slice(0, n - 1)]);
    const fb = h('p', { class: 'feedback', 'aria-live': 'polite' });
    let tries = 0;
    area.append(h('div', { class: 'card player' }, h('p', { class: 'step-text', text: prompt }),
      h('button', { type: 'button', class: 'btn', text: '🔊 Escuchar', onclick: () => speech.speak(prompt, s) })),
      h('div', { class: 'choice-grid' }, opts.map(o => h('button', { type: 'button', class: 'picto', 'aria-label': o.label, style: { borderColor: o.color }, onclick: e => {
        tries++;
        if (o === target) { fb.textContent = '¡Sí! ' + o.label + ' ⭐'; fb.className = 'feedback ok'; speech.speak('¡Muy bien! ' + o.label, s); vibrate(); result('emotions', tries === 1); setTimeout(start, 1800); }
        else { e.currentTarget.style.opacity = '.4'; fb.textContent = 'Fíjate bien en la cara.'; fb.className = 'feedback no'; speech.speak('Prueba otra vez', s); if (tries === 2) result('emotions', false); }
      } }, pictoImage(o), lvl < 3 ? h('span', { class: 'plabel', text: o.label }) : null))), fb);
    setTimeout(() => speech.speak(prompt, s), 300);
  }
  function again() { area.append(h('div', { class: 'row', style: { justifyContent: 'center' } }, h('button', { type: 'button', class: 'btn big primary', text: '↺ Jugar otra vez', onclick: start }))); }
  drawLevels(); start();
  return () => clearTimeout(cleanupTimer);
}
