// 📷 Apunta y aprende: se apunta con la cámara a un objeto y la tablet dice qué es y enseña su pictograma.
// Si esa palabra está en el tablero del niño o la niña, se usa su pictograma (o su foto); si no, el de ARASAAC.
import { h, pageHeader, toast } from '../core/ui.js';
import { store } from '../core/store.js';
import { speech } from '../core/speech.js';
import { pictoImage } from '../core/picto.js';
import * as vision from '../core/vision.js';

export function render(root) {
  const s = store.settings;
  const video = h('video', { class: 'qr-video look-video', autoplay: true, muted: true, playsinline: true, 'aria-label': 'Imagen de la cámara' });
  const result = h('div', { class: 'look-result', 'aria-live': 'polite' });
  const status = h('p', { class: 'muted', role: 'status' });
  const canvas = h('canvas', { width: 448, height: 448, hidden: true });
  let stream = null, busy = false;
  const fromBoard = w => store.data.board.flatMap(c => c.items).find(i => !i.hidden && i.label.toLowerCase() === w);
  async function guess(src) {
    if (busy) return; busy = true; result.replaceChildren(h('p', { class: 'muted', text: '🔎 Mirando…' }));
    try {
      const c = canvas.getContext('2d'), sw = src.videoWidth || src.naturalWidth || src.width, sh = src.videoHeight || src.naturalHeight || src.height, side = Math.min(sw, sh);
      c.drawImage(src, (sw - side) / 2, (sh - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
      const words = await vision.recognize(canvas);
      if (!words.length) { result.replaceChildren(h('p', { class: 'step-text', text: '🤔 No lo reconozco' }), h('p', { class: 'muted', text: 'Prueba más cerca, con más luz o con otro objeto.' })); speech.speak('No lo reconozco. Prueba otra vez.', s); return; }
      const [best, ...rest] = words;
      const item = fromBoard(best.word) || { label: best.word, kw: best.word, emoji: best.emoji };
      result.replaceChildren(
        h('div', { class: 'look-best' }, h('span', { class: 'look-picto' }, pictoImage(item, { alt: '' })), h('p', { class: 'step-text', text: '¡Es ' + art(best.word) + best.word + '!' })),
        h('div', { class: 'row', style: { justifyContent: 'center' } }, h('button', { type: 'button', class: 'btn big', text: '🔊 Otra vez', onclick: () => speech.speak(best.word, s) })),
        rest.length ? h('p', { class: 'muted', text: 'También podría ser: ' + rest.slice(0, 3).map(r => r.emoji + ' ' + r.word).join(', ') }) : '');
      speech.speak('Es ' + art(best.word) + best.word, s);
      store.log('juego', 'Apunta y aprende: ' + best.word, true); store.save();
    } catch (e) { result.replaceChildren(h('p', { class: 'feedback no', text: e.message || 'No se ha podido mirar.' })); }
    finally { busy = false; }
  }
  const shoot = h('button', { type: 'button', class: 'btn big primary', text: '📸 ¿Qué es?', onclick: () => video.readyState >= 2 ? guess(video) : toast('La cámara todavía no está lista.', 'warn') });
  const file = h('input', { type: 'file', accept: 'image/*', class: 'visually-hidden', onchange: e => {
    const f = e.target.files?.[0]; if (!f) return; const img = new Image(); img.onload = () => { guess(img); URL.revokeObjectURL(img.src); }; img.src = URL.createObjectURL(f); e.target.value = '';
  } });
  const photo = h('label', { class: 'btn big' }, '🖼️ Usar una foto', file);
  root.append(pageHeader('📷 Apunta y aprende', 'Apunta con la cámara a un objeto y descubre cómo se llama', h('a', { class: 'btn', href: '#/games', text: 'Salir' })),
    h('div', { class: 'card stack center' }, video, h('div', { class: 'row', style: { justifyContent: 'center' } }, shoot, photo), status), result, canvas);
  (async () => {
    if (!(await vision.available())) { status.textContent = 'Esta versión de la app (ligera) no trae el reconocimiento de objetos.'; shoot.disabled = true; return; }
    if (!vision.ready()) {
      status.textContent = 'La primera vez se descarga el reconocimiento (unos ' + vision.MODEL.mb + ' MB). Después funciona sin internet y la imagen no sale de la tablet.';
      try { await vision.prepare(p => { status.textContent = 'Descargando el reconocimiento… ' + Math.round(p * 100) + ' %'; }); status.textContent = ''; }
      catch (e) { status.textContent = e.message; }
    }
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 640 } }, audio: false }); video.srcObject = stream; }
    catch { status.textContent = (status.textContent ? status.textContent + ' ' : '') + 'No se puede usar la cámara: puedes elegir una foto.'; video.hidden = true; }
  })();
  return () => stream?.getTracks().forEach(t => t.stop());
}
const FEM = new Set(['televisión', 'moto', 'flor', 'sartén', 'serpiente']);
const art = w => (w === 'gafas' ? 'unas ' : /a$/.test(w) || FEM.has(w) ? 'una ' : 'un ');
