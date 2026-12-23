import { h, toast, confirmDialog, promptDialog, pageHeader, uid } from '../core/ui.js';
import { store } from '../core/store.js';
import { speech } from '../core/speech.js';
import { pictoImage } from '../core/picto.js';
import { pictoEditor } from '../core/editor.js';
import { keepAwake, vibrate } from '../core/native.js';
import { requestRole, go } from '../main.js';
import { auth } from '../core/auth.js';
import { classRoutines, homeRoutines } from '../data/defaults.js';
import { resizeImage } from '../core/ui.js';
import { normRoutine } from '../core/validate.js';
import { pickVideo, videoPlayer, releaseVideos } from '../core/video.js';

export function render(root, [mode, id]) {
  const d = store.data;
  if (mode === 'play') { const r = d.routines.find(x => x.id === id); if (r) return play(root, r); }
  if (mode === 'edit') { const r = d.routines.find(x => x.id === id); if (r) return edit(root, r); }
  root.append(pageHeader('Rutinas', 'Secuencias paso a paso con apoyo visual y temporizador',
    h('button', { type: 'button', class: 'btn primary', text: '➕ Nueva rutina', onclick: async () => {
      if (!(await requestRole('edit-content'))) return;
      const name = await promptDialog('Nueva rutina', 'Nombre de la rutina', '', { maxlength: 80 });
      if (!name) return;
      if (d.routines.length >= 60) return toast('Máximo de 60 rutinas.');
      const r = { id: uid(), name, emoji: '🪜', steps: [] }; d.routines.push(r); store.save(); go('routines/edit/' + r.id);
    } })));
  if (!d.routines.length) root.append(h('p', { class: 'empty', text: 'No hay rutinas todavía.' }));
  const grid = h('div', { class: 'tiles' });
  for (const r of d.routines) {
    const done = d.activity.filter(a => a.type === 'rutina' && a.detail === r.name).length;
    grid.append(h('div', { class: 'card stack', style: { marginBottom: 0 } },
      h('div', { class: 'row' }, h('span', { style: { fontSize: '2.4rem' }, 'aria-hidden': 'true', text: r.emoji }), h('div', {}, h('h2', { text: r.name }), h('span', { class: 'muted', text: r.steps.length + ' pasos · completada ' + done + ' veces' }))),
      h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/routines/play/' + r.id, text: '▶ Empezar' }),
        h('button', { type: 'button', class: 'btn', text: '✏️ Editar', onclick: async () => { if (await requestRole('edit-content')) go('routines/edit/' + r.id); } }))));
  }
  root.append(grid);
  if (auth.role !== 'usuario') root.append(h('div', { class: 'row', style: { marginTop: '18px' } }, h('a', { class: 'btn', href: '#/tags', text: '🏷️ Etiquetas NFC' })), templates(d, homeRoutines(), '🏡 Rutinas de casa', 'Rutinas del día a día con pictogramas: lavarse los dientes, vestirse, ir al baño… Añádelas y ponles tus fotos con «📷» en cada paso.', 'home'), templates(d));
}
// Plantillas de clase: solo las ven los adultos; añadirlas no cambia nada de lo que ya hay.
const tplOpen = {};
function templates(d, list = classRoutines(), title = '🏫 Plantillas de rutinas de clase', help = 'Rutinas del colegio con pictogramas y tiempos. Añádelas y cámbialas como quieras.', key = 'class') {
  const has = t => d.routines.some(r => r.id === t.id || r.shared === t.id);
  const box = h('details', { class: 'card', 'data-tpl': key, style: { marginTop: '18px' }, ontoggle: e => { tplOpen[key] = e.target.open; } });
  box.open = !!tplOpen[key];
  const add = async ts => {
    if (!(await requestRole('edit-content'))) return 0;
    let n = 0;
    for (const t of ts) { if (has(t)) continue; if (d.routines.length >= 60) { toast('Máximo de 60 rutinas.', 'warn'); break; } d.routines.push(normRoutine(t)); n++; }
    store.save(); if (n) store.emit(); toast(n ? (n === 1 ? 'Rutina añadida.' : n + ' rutinas añadidas.') + (key === 'class' ? ' Puedes repartirlas al aula desde el Panel de clase.' : '') : 'Ya estaban añadidas.');
    return n;
  };
  box.append(h('summary', { style: { fontWeight: 700, cursor: 'pointer', minHeight: '44px', display: 'flex', alignItems: 'center' }, text: title + ' (' + list.length + ')' }),
    h('p', { class: 'muted', text: help }),
    h('div', { class: 'row', style: { marginBottom: '10px' } }, h('button', { type: 'button', class: 'btn primary', text: '➕ Añadir todas', onclick: () => add(list) })),
    h('div', { class: 'stack' }, list.map(t => h('div', { class: 'list-item' },
      h('span', { style: { fontSize: '2rem' }, 'aria-hidden': 'true', text: t.emoji }),
      h('div', { class: 'grow' }, h('strong', { text: t.name }), h('div', { class: 'muted', text: t.steps.map(s => s.text).join(' → ') })),
      has(t) ? h('span', { class: 'badge ok', text: '✔ Añadida' }) : h('button', { type: 'button', class: 'btn small', text: '➕ Añadir', 'aria-label': 'Añadir ' + t.name, onclick: () => add([t]) })))));
  return box;
}

function play(root, r) {
  const s = store.settings;
  let i = 0, remaining = 0, timer = null, finished = false;
  const stage = h('div', { class: 'player card' });
  root.append(pageHeader(r.emoji + ' ' + r.name, r.steps.length + ' pasos', h('a', { class: 'btn', href: '#/routines', text: 'Salir' })), stage);
  if (!r.steps.length) { stage.append(h('p', { class: 'empty', text: 'Esta rutina no tiene pasos. Edítala para añadirlos.' })); return; }
  keepAwake(true);
  const stopTimer = () => { clearInterval(timer); timer = null; };
  function draw() {
    stopTimer();
    stage.replaceChildren();
    if (finished) {
      stage.append(h('div', { style: { fontSize: '5rem' }, 'aria-hidden': 'true', text: '🎉' }), h('p', { class: 'step-text', text: '¡Rutina terminada!' }),
        h('p', { class: 'stars', text: '⭐ +1 estrella' }),
        h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', text: '↺ Repetir', onclick: () => { finished = false; i = 0; draw(); } }), h('a', { class: 'btn primary', href: '#/routines', text: 'Volver' })));
      return;
    }
    const step = r.steps[i];
    remaining = step.seconds;
    // Temporizador visual: un círculo que se vacía y los minutos en grande.
    const NS = 'http://www.w3.org/2000/svg', R = 54, C = 2 * Math.PI * R;
    const ring = document.createElementNS(NS, 'svg'); ring.setAttribute('viewBox', '0 0 128 128'); ring.setAttribute('class', 'ring-timer'); ring.setAttribute('aria-hidden', 'true');
    const bg = document.createElementNS(NS, 'circle'), fg = document.createElementNS(NS, 'circle');
    for (const [c, cls] of [[bg, 'ring-bg'], [fg, 'ring-fg']]) { c.setAttribute('cx', 64); c.setAttribute('cy', 64); c.setAttribute('r', R); c.setAttribute('class', cls); ring.append(c); }
    fg.setAttribute('stroke-dasharray', String(C)); fg.setAttribute('transform', 'rotate(-90 64 64)');
    const digits = h('span', { class: 'ring-digits' });
    const clock = h('div', { class: 'ring-wrap', role: 'timer', 'aria-live': 'off', hidden: !step.seconds }, ring, digits);
    const showClock = () => {
      const t = Math.max(0, remaining); digits.textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
      fg.setAttribute('stroke-dashoffset', String(C * (1 - (step.seconds ? t / step.seconds : 0))));
      clock.setAttribute('aria-label', t > 0 ? 'Quedan ' + (t >= 60 ? Math.ceil(t / 60) + ' minutos' : t + ' segundos') : 'Tiempo terminado');
      clock.classList.toggle('ring-end', t <= 0 && !!step.seconds);
    };
    stage.append(
      h('div', { class: 'steps-strip', 'aria-hidden': 'true' }, r.steps.map((_, j) => h('span', { class: 'dot' + (j < i ? ' done' : j === i ? ' cur' : '') }))),
      h('p', { class: 'muted', text: 'Paso ' + (i + 1) + ' de ' + r.steps.length }),
      step.video ? videoPlayer(step.video, step.text) : pictoImage(step, { alt: '' }),
      h('p', { class: 'step-text', 'aria-live': 'polite', text: step.text }),
      clock,
      h('div', { class: 'progress', 'aria-hidden': 'true' }, h('span', { style: { width: (i / r.steps.length * 100) + '%' } })),
      h('div', { class: 'row', style: { justifyContent: 'center' } },
        h('button', { type: 'button', class: 'btn big', disabled: i === 0, 'aria-label': 'Paso anterior', text: '◀', onclick: () => { i--; draw(); } }),
        h('button', { type: 'button', class: 'btn big', 'aria-label': 'Escuchar el paso', text: '🔊', onclick: () => speech.speak(step.text, s) }),
        step.seconds ? h('button', { type: 'button', class: 'btn big', text: '⏱️ Empezar tiempo', onclick: e => { if (timer) return; e.currentTarget.disabled = true; timer = setInterval(() => { remaining--; showClock(); if (remaining <= 0) { stopTimer(); vibrate(400); speech.speak('Tiempo terminado', s); } }, 1000); } }) : null,
        h('button', { type: 'button', class: 'btn big primary', text: i === r.steps.length - 1 ? '✓ Terminar' : '✓ Hecho', onclick: next })));
    showClock();
    speech.speak(step.text, s);
  }
  function next() {
    if (i < r.steps.length - 1) { i++; draw(); return; }
    finished = true; store.data.games.stars++; store.log('rutina', r.name, true); speech.speak('¡Muy bien! Has terminado la rutina', s); draw();
  }
  draw();
  return () => { stopTimer(); keepAwake(false); releaseVideos(); };
}

function edit(root, r) {
  const d = store.data;
  const list = h('ol', { class: 'list' });
  const name = h('input', { class: 'text', maxlength: 80, value: r.name, 'aria-label': 'Nombre de la rutina', onchange: e => { r.name = e.target.value.trim() || r.name; store.save(); } });
  const emoji = h('input', { class: 'text', maxlength: 8, value: r.emoji, 'aria-label': 'Emoji de la rutina', style: { maxWidth: '110px' }, onchange: e => { r.emoji = e.target.value.trim() || '🪜'; store.save(); } });
  root.append(pageHeader('Editar rutina', '', h('a', { class: 'btn primary', href: '#/routines/play/' + r.id, text: '▶ Probar' }), h('a', { class: 'btn', href: '#/routines', text: 'Hecho' })),
    h('div', { class: 'card' }, h('div', { class: 'row' }, emoji, h('div', { style: { flex: 1 } }, name))), h('div', { class: 'card' }, h('h2', { text: 'Pasos' }), list,
      h('div', { class: 'row', style: { marginTop: '12px' } },
        h('button', { type: 'button', class: 'btn primary', text: '➕ Añadir paso', onclick: async () => {
          if (r.steps.length >= 30) return toast('Máximo de 30 pasos.');
          const s = await pictoEditor({}, { title: 'Nuevo paso', withText: false, withAudio: false, withSeconds: true, labelMax: 160, labelText: 'Qué hay que hacer' });
          if (s) { r.steps.push({ id: uid(), text: s.label, emoji: s.emoji, kw: s.kw, img: s.img, seconds: s.seconds }); store.save(); draw(); } } }),
        h('button', { type: 'button', class: 'btn danger', text: '🗑️ Eliminar rutina', onclick: async () => {
          if (await confirmDialog('Eliminar rutina', '¿Eliminar «' + r.name + '»?', 'Eliminar', true)) { d.routines = d.routines.filter(x => x !== r); store.save(); go('routines'); } } }))));
  function draw() {
    list.replaceChildren();
    r.steps.forEach((st, i) => list.append(h('li', { class: 'list-item' },
      h('span', { style: { width: '48px', height: '48px', display: 'block' } }, pictoImage(st)),
      h('div', { class: 'grow' }, h('strong', { text: (i + 1) + '. ' + st.text }), st.seconds ? h('div', { class: 'muted', text: '⏱️ ' + Math.round(st.seconds / 60 * 10) / 10 + ' min' }) : null,
        st.video ? h('div', { class: 'muted', text: '🎬 Con vídeo' }) : null),
      st.video
        ? h('button', { type: 'button', class: 'btn small', 'aria-label': 'Quitar el vídeo del paso ' + (i + 1), text: '🎬✕', onclick: () => { st.video = ''; store.save(); draw(); } })
        : h('details', { class: 'video-add' }, h('summary', { class: 'btn small', 'aria-label': 'Añadir vídeo al paso ' + (i + 1), text: '🎬' }),
            h('div', { class: 'stack' },
              h('button', { type: 'button', class: 'btn small', text: '📹 Grabar vídeo', onclick: async () => { const v = await pickVideo(true); if (v) { st.video = v; store.save(); draw(); toast('Vídeo añadido al paso.'); } } }),
              h('button', { type: 'button', class: 'btn small', text: '🖼️ Elegir de la galería', onclick: async () => { const v = await pickVideo(false); if (v) { st.video = v; store.save(); draw(); toast('Vídeo añadido al paso.'); } } }))),
      h('label', { class: 'btn small', 'aria-label': 'Hacer una foto para el paso ' + (i + 1), title: 'Hacer una foto', text: '📷' },
        h('input', { type: 'file', accept: 'image/*', capture: 'environment', class: 'visually-hidden', 'data-step-photo': String(i), onchange: async e => {
          const f = e.target.files?.[0]; if (!f) return;
          try { st.img = await store.putMedia(await resizeImage(f), 'img'); store.save(); draw(); toast('Foto puesta en el paso ' + (i + 1) + '.'); } catch (err) { toast(err.message || 'No se pudo usar la foto.', 'error'); }
        } })),
      st.img ? h('button', { type: 'button', class: 'btn small', 'aria-label': 'Quitar la foto del paso ' + (i + 1), text: '🖼️✕', onclick: () => { st.img = ''; store.save(); draw(); } }) : null,
      h('button', { type: 'button', class: 'btn small', 'aria-label': 'Subir paso ' + (i + 1), text: '▲', disabled: i === 0, onclick: () => { [r.steps[i - 1], r.steps[i]] = [r.steps[i], r.steps[i - 1]]; store.save(); draw(); } }),
      h('button', { type: 'button', class: 'btn small', 'aria-label': 'Bajar paso ' + (i + 1), text: '▼', disabled: i === r.steps.length - 1, onclick: () => { [r.steps[i + 1], r.steps[i]] = [r.steps[i], r.steps[i + 1]]; store.save(); draw(); } }),
      h('button', { type: 'button', class: 'btn small', text: 'Editar', onclick: async () => {
        const s = await pictoEditor({ label: st.text, emoji: st.emoji, kw: st.kw, img: st.img, seconds: st.seconds }, { title: 'Editar paso', withText: false, withAudio: false, withSeconds: true, labelMax: 160, labelText: 'Qué hay que hacer' });
        if (s) { Object.assign(st, { text: s.label, emoji: s.emoji, kw: s.kw, img: s.img, seconds: s.seconds }); store.save(); draw(); } } }),
      h('button', { type: 'button', class: 'btn small danger', 'aria-label': 'Eliminar paso ' + (i + 1), text: '✕', onclick: () => { r.steps.splice(i, 1); store.save(); draw(); } }))));
    if (!r.steps.length) list.append(h('li', { class: 'empty', text: 'Añade el primer paso.' }));
  }
  draw();
}
