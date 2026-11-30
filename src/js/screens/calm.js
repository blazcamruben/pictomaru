// Rincón de calma: respirar con un globo, contar despacio, sonidos suaves y «mis estrategias» (lo que a mí me calma).
// Todo funciona sin conexión; los sonidos se generan en el momento (no son grabaciones).
import { h, pageHeader, toast, uid } from '../core/ui.js';
import { store } from '../core/store.js';
import { speech } from '../core/speech.js';
import { pictoImage } from '../core/picto.js';
import { pictoEditor } from '../core/editor.js';
import { requestRole } from '../main.js';
import { auth } from '../core/auth.js';
import { getCtx, unlockAudio } from '../core/audio.js';
import { keepAwake } from '../core/native.js';

let tab = 'respirar';
export const SOUNDS = [['lluvia', '🌧️', 'Lluvia'], ['mar', '🌊', 'Mar'], ['suave', '🤎', 'Ruido suave']];

// Ruido generado: «lluvia» (ruido rosa filtrado), «mar» (ruido que sube y baja como las olas), «suave» (ruido marrón).
export function startSound(kind, volume = 0.5) {
  unlockAudio();
  const ctx = getCtx(), len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), x = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'suave') { last = (last + 0.02 * w) / 1.02; x[i] = last * 3.5; }
    else { b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0527; x[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; }
  }
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = kind === 'lluvia' ? 5000 : kind === 'mar' ? 900 : 500;
  const gain = ctx.createGain(); gain.gain.value = 0;
  src.connect(filter).connect(gain).connect(ctx.destination);
  const t = ctx.currentTime; gain.gain.linearRampToValueAtTime(volume * 0.6, t + 1.5);
  let lfo = null;
  if (kind === 'mar') {   // olas: el volumen sube y baja cada ~8 s
    lfo = ctx.createOscillator(); lfo.frequency.value = 0.12; const depth = ctx.createGain(); depth.gain.value = volume * 0.35;
    lfo.connect(depth).connect(gain.gain); lfo.start();
  }
  src.start();
  return { stop() { const t2 = ctx.currentTime; gain.gain.cancelScheduledValues(t2); gain.gain.setValueAtTime(gain.gain.value, t2); gain.gain.linearRampToValueAtTime(0, t2 + 0.8); setTimeout(() => { try { src.stop(); lfo?.stop(); } catch { /* parado */ } }, 900); } };
}

export function render(root) {
  const d = store.data, s = store.settings, say = t => speech.speak(t, s);
  let timer = null, sound = null, stopped = false;
  const stopAll = () => { stopped = true; clearTimeout(timer); timer = null; sound?.stop(); sound = null; keepAwake(false); };
  const area = h('div', { class: 'calm-area' });
  const tabs = h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Rincón de calma' });
  const drawTabs = () => tabs.replaceChildren(...[['respirar', '🎈 Respirar'], ['contar', '🔢 Contar'], ['sonidos', '🌊 Sonidos'], ['ideas', '🧸 Lo que me calma']].map(([id, l]) =>
    h('button', { type: 'button', role: 'tab', 'aria-selected': String(id === tab), text: l, onclick: () => { stopAll(); tab = id; drawTabs(); draw(); } })));
  root.append(pageHeader('Calma', 'Un momento para tranquilizarme'), tabs, area);

  function draw() {
    stopped = false;
    ({ respirar: breathe, contar: count, sonidos: sounds, ideas })[tab]();
  }
  // Respirar: el globo crece al coger aire (4 s) y se encoge al soltarlo (6 s). 5 respiraciones.
  function breathe() {
    const balloon = h('div', { class: 'balloon', 'aria-hidden': 'true' }, '🎈');
    const label = h('p', { class: 'calm-text', 'aria-live': 'polite', text: 'Cuando quieras, pulsa Empezar' });
    const bar = h('span'), progress = h('div', { class: 'progress calm-progress', 'aria-hidden': 'true' }, bar);
    const btn = h('button', { type: 'button', class: 'btn big primary', text: '▶ Empezar', onclick: () => timer ? stop() : start() });
    const stop = () => { stopAll(); stopped = false; btn.textContent = '▶ Empezar'; label.textContent = 'Muy bien. Cuando quieras, otra vez.'; balloon.className = 'balloon'; };
    function start() {
      keepAwake(true); btn.textContent = '⏹ Parar'; let n = 0;
      const phase = (inhale) => {
        if (stopped) return;
        if (inhale) { if (n >= 5) { stop(); say('Muy bien'); return; } n++; }
        const ms = inhale ? 4000 : 6000;
        label.textContent = (inhale ? 'Coge aire… ' : 'Suelta el aire… ') + '(' + n + ' de 5)';
        say(inhale ? 'Coge aire' : 'Suelta');
        balloon.style.setProperty('--dur', ms + 'ms'); balloon.className = 'balloon ' + (inhale ? 'grow' : 'shrink');
        bar.style.transition = 'none'; bar.style.width = inhale ? '0%' : '100%';
        requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.transition = 'width ' + ms + 'ms linear'; bar.style.width = inhale ? '100%' : '0%'; }));
        timer = setTimeout(() => phase(!inhale), ms);
      };
      phase(true);
    }
    area.replaceChildren(h('div', { class: 'card stack calm-card' }, balloon, label, progress, h('div', { class: 'row', style: { justifyContent: 'center' } }, btn)));
  }
  // Contar despacio del 1 al 10 (o hacia atrás).
  function count() {
    const num = h('p', { class: 'calm-num', 'aria-live': 'polite', text: '1' });
    const go = (from, to) => {
      stopAll(); stopped = false; keepAwake(true); let i = from;
      const step = () => { if (stopped) return; num.textContent = String(i); say(String(i)); if (i === to) { timer = null; keepAwake(false); return; } i += from < to ? 1 : -1; timer = setTimeout(step, 1600); };
      step();
    };
    area.replaceChildren(h('div', { class: 'card stack calm-card' }, num,
      h('div', { class: 'row', style: { justifyContent: 'center' } }, h('button', { type: 'button', class: 'btn big primary', text: '1 → 10', onclick: () => go(1, 10) }),
        h('button', { type: 'button', class: 'btn big', text: '10 → 1', onclick: () => go(10, 1) }), h('button', { type: 'button', class: 'btn big', text: '⏹ Parar', onclick: () => { stopAll(); stopped = false; } }))));
  }
  function sounds() {
    const vol = h('input', { type: 'range', min: 0.1, max: 1, step: 0.1, value: 0.5, 'aria-label': 'Volumen' });
    const btns = h('div', { class: 'choice-grid' }, SOUNDS.map(([id, emoji, name]) => h('button', { type: 'button', class: 'picto', 'aria-pressed': 'false', 'aria-label': name, 'data-sound': id, onclick: e => {
      const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
      sound?.stop(); sound = null; btns.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', 'false'));
      if (on) { try { sound = startSound(id, Number(vol.value)); e.currentTarget.setAttribute('aria-pressed', 'true'); keepAwake(true); } catch { toast('No se pudo reproducir el sonido.', 'error'); } }
      else keepAwake(false);
    } }, h('span', { class: 'pimg' }, h('span', { class: 'pemoji', text: emoji })), h('span', { class: 'plabel', text: name }))));
    area.replaceChildren(h('div', { class: 'card stack calm-card' }, h('p', { class: 'calm-text', text: 'Elige un sonido. Tócalo otra vez para pararlo.' }), btns,
      h('label', { class: 'field' }, h('span', { class: 'field-label', text: 'Volumen (se aplica al volver a empezar)' }), vol)));
  }
  // Lo que me calma: pictogramas elegidos por la familia (abrazo, auriculares, sitio tranquilo…); al tocar se dice.
  function ideas() {
    const grid = h('div', { class: 'choice-grid' }, d.calm.map(it => h('button', { type: 'button', class: 'picto', 'aria-label': it.label, onclick: () => say(it.text || it.label) }, pictoImage(it), h('span', { class: 'plabel', text: it.label }))));
    area.replaceChildren(h('div', { class: 'card stack calm-card' }, h('p', { class: 'calm-text', text: 'Elige lo que necesitas' }), grid,
      auth.role !== 'usuario' ? h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn', text: '➕ Añadir', onclick: async () => {
          if (!(await requestRole('edit-content'))) return; if (d.calm.length >= 16) return toast('Máximo 16.', 'warn');
          const r = await pictoEditor({ label: '', emoji: '🧸' }, { title: 'Lo que me calma', withAudio: false });
          if (r) { d.calm.push({ id: uid(), label: r.label, text: r.text, emoji: r.emoji, kw: r.kw, img: r.img }); store.save(); ideas(); } } }),
        d.calm.length ? h('button', { type: 'button', class: 'btn danger', text: '🗑️ Quitar el último', onclick: async () => { if (!(await requestRole('edit-content'))) return; d.calm.pop(); store.save(); ideas(); } }) : null) : null));
  }
  drawTabs(); draw();
  return stopAll;
}
