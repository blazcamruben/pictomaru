import { h, pageHeader } from '../core/ui.js';
import { store } from '../core/store.js';
import { speech } from '../core/speech.js';
import { keepAwake, vibrate, notifyAt, cancelNotification } from '../core/native.js';

export function render(root) {
  const s = store.settings;
  let total = 300, left = 300, timer = null, endAt = 0;
  const R = 45, C = 2 * Math.PI * R;
  const arc = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  for (const [c, color, w] of [[bg, 'var(--surface-2)', 10], [arc, 'var(--brand)', 10]]) {
    c.setAttribute('cx', 50); c.setAttribute('cy', 50); c.setAttribute('r', R); c.setAttribute('fill', 'none');
    c.setAttribute('stroke', color); c.setAttribute('stroke-width', w); c.setAttribute('stroke-linecap', 'round');
  }
  arc.setAttribute('stroke-dasharray', C);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('aria-hidden', 'true'); svg.append(bg, arc);
  const label = h('div', { class: 't', role: 'timer', 'aria-live': 'off' });
  const status = h('p', { class: 'feedback', 'aria-live': 'polite' });
  const what = h('input', { class: 'text', maxlength: 60, placeholder: '¿Qué estamos esperando? (opcional)', 'aria-label': 'Motivo del temporizador' });
  const startBtn = h('button', { type: 'button', class: 'btn big primary', text: '▶ Empezar', onclick: toggle });
  const fmt = t => Math.floor(t / 60) + ':' + String(Math.max(0, t) % 60).padStart(2, '0');
  function drawRing() {
    const frac = total ? left / total : 0;
    arc.setAttribute('stroke-dashoffset', String(C * (1 - frac)));
    arc.setAttribute('stroke', frac > 0.5 ? 'var(--green)' : frac > 0.2 ? 'var(--yellow)' : 'var(--red)');
    label.textContent = fmt(Math.ceil(left));
  }
  function set(sec) { stop(); total = left = sec; status.textContent = ''; drawRing(); }
  function tick() {
    left = Math.max(0, (endAt - Date.now()) / 1000); drawRing();
    if (left <= 0) {
      stop(); vibrate(600);
      status.textContent = '¡Tiempo terminado!';
      speech.speak('Tiempo terminado' + (what.value.trim() ? '. ' + what.value.trim() : ''), s);
      store.log('temporizador', fmt(total));
    }
  }
  function toggle() {
    if (timer) { stop(); return; }
    if (left <= 0) left = total;
    endAt = Date.now() + left * 1000; timer = setInterval(tick, 250); keepAwake(true);
    notifyAt(900, '⏳ Tiempo terminado', what.value.trim() || 'El temporizador ha terminado', new Date(endAt));
    startBtn.textContent = '⏸ Pausar'; status.textContent = '';
  }
  function stop() { if (timer && left > 0.5) cancelNotification(900); clearInterval(timer); timer = null; keepAwake(false); startBtn.textContent = '▶ Empezar'; }
  const custom = h('input', { type: 'number', min: 1, max: 180, class: 'text', style: { maxWidth: '120px' }, 'aria-label': 'Minutos personalizados', placeholder: 'min' });
  root.append(pageHeader('Temporizador visual', 'El color cambia de verde a rojo a medida que pasa el tiempo'),
    h('div', { class: 'card player' },
      h('div', { class: 'row', style: { justifyContent: 'center' } }, [1, 2, 5, 10, 15, 30].map(m => h('button', { type: 'button', class: 'btn', text: m + ' min', onclick: () => set(m * 60) })),
        custom, h('button', { type: 'button', class: 'btn', text: 'Usar', onclick: () => { const m = Number(custom.value); if (m > 0 && m <= 180) set(Math.round(m * 60)); } })),
      what,
      h('div', { class: 'timer-ring' }, svg, label),
      status,
      h('div', { class: 'row', style: { justifyContent: 'center' } }, startBtn, h('button', { type: 'button', class: 'btn big', text: '↺ Reiniciar', onclick: () => set(total) }))));
  drawRing();
  return () => stop();
}
