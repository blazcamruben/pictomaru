// Unirse a un alumno con un código QR: la tablet que ya tiene el vínculo enseña un QR con el código del vínculo y la
// ficha básica del alumno (nombre, avatar, edad); la otra lo escanea con la cámara (o con una foto) y queda unida en
// la ficha de ese mismo alumno. Lector: BarcodeDetector del sistema si existe y, si no, jsQR (Apache 2.0, incluido).
import { h, modal, toast } from './ui.js';

const PREFIX = 'PICTOMARU:';
const b64u = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));

export function linkPayload({ code, name, avatar, ageGroup }) {
  return PREFIX + b64u(JSON.stringify({ v: 1, c: code, n: String(name || '').slice(0, 40), a: String(avatar || '').slice(0, 8), g: ageGroup || '' }));
}
// Acepta el QR de PICTOMARU o un código del vínculo escrito tal cual.
export function parsePayload(text) {
  text = String(text || '').trim();
  if (text.startsWith(PREFIX)) {
    try { const o = JSON.parse(unb64u(text.slice(PREFIX.length))); if (o?.v === 1 && typeof o.c === 'string') return { code: o.c, name: String(o.n || '').slice(0, 40), avatar: String(o.a || '').slice(0, 8), ageGroup: String(o.g || '') }; } catch { /* nada */ }
    return null;
  }
  const m = text.toUpperCase().match(/PM-[A-Z0-9]{5}(-[A-Z0-9]{5}){4}/);
  return m ? { code: m[0], name: '', avatar: '', ageGroup: '' } : null;
}

let jsqr = null;
async function loadJsQR() {
  if (jsqr) return jsqr;
  if (window.jsQR) return (jsqr = window.jsQR);
  await new Promise((res, rej) => { const s = document.createElement('script'); s.src = new URL('../../vendor/jsqr/jsQR.js', import.meta.url).href; s.onload = res; s.onerror = () => rej(new Error('No se pudo cargar el lector de QR.')); document.head.append(s); });
  return (jsqr = window.jsQR);
}
let detector;
async function systemDetector() {
  if (detector !== undefined) return detector;
  try { detector = 'BarcodeDetector' in window && (await window.BarcodeDetector.getSupportedFormats()).includes('qr_code') ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null; } catch { detector = null; }
  return detector;
}
// Lee un QR de un vídeo, imagen o canvas. Devuelve el texto o ''.
export async function decode(source, canvas = document.createElement('canvas')) {
  const det = await systemDetector();
  if (det) { try { const r = await det.detect(source); if (r[0]?.rawValue) return r[0].rawValue; } catch { /* se prueba con jsQR */ } }
  const w = source.videoWidth || source.naturalWidth || source.width, hh = source.videoHeight || source.naturalHeight || source.height;
  if (!w || !hh) return '';
  const scale = Math.min(1, 900 / Math.max(w, hh));
  canvas.width = Math.round(w * scale); canvas.height = Math.round(hh * scale);
  const g = canvas.getContext('2d', { willReadFrequently: true }); g.drawImage(source, 0, 0, canvas.width, canvas.height);
  const img = g.getImageData(0, 0, canvas.width, canvas.height);
  const J = await loadJsQR();
  return J(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' })?.data || '';
}

// Abre la cámara y busca un QR. Devuelve el texto leído o null si se cancela.
export async function scanQR(title = 'Escanea el código QR') {
  const video = h('video', { playsinline: true, muted: true, autoplay: true, class: 'qr-video', 'aria-label': 'Imagen de la cámara' });
  const status = h('p', { class: 'muted', 'aria-live': 'polite', text: 'Abriendo la cámara…' });
  const file = h('input', { type: 'file', accept: 'image/*', capture: 'environment', class: 'visually-hidden', 'aria-hidden': 'true', tabindex: '-1' });
  let stream = null, done = false, resolveScan;
  const found = new Promise(r => (resolveScan = r));
  const finish = text => { if (done) return; done = true; resolveScan(text); document.querySelector('dialog.modal .modal-actions button')?.click(); };
  file.addEventListener('change', async () => {
    const f = file.files?.[0]; if (!f) return;
    status.textContent = 'Leyendo la foto…';
    const img = new Image(); img.src = URL.createObjectURL(f); await img.decode().catch(() => {});
    const t = await decode(img).catch(() => ''); URL.revokeObjectURL(img.src);
    if (t) finish(t); else status.textContent = 'No se ve ningún QR en la foto. Prueba otra vez, más cerca y con luz.';
  });
  const body = h('div', { class: 'stack qr-scan' }, video, status,
    h('button', { type: 'button', class: 'btn', text: '🖼️ Usar una foto del QR', onclick: () => file.click() }), file);
  const dlg = modal(title, body, [{ label: 'Cancelar', value: null }]);
  (async () => {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
      video.srcObject = stream; await video.play().catch(() => {});
      status.textContent = 'Apunta al QR que enseña la otra tablet.';
      const cv = document.createElement('canvas');
      while (!done) {
        if (video.readyState >= 2) { const t = await decode(video, cv).catch(() => ''); if (t && parsePayload(t)) { finish(t); break; } }
        await new Promise(r => setTimeout(r, 250));
      }
    } catch (e) { status.textContent = e?.name === 'NotAllowedError' ? 'Sin permiso para la cámara. Puedes usar una foto del QR.' : 'No se pudo abrir la cámara. Puedes usar una foto del QR.'; }
  })();
  const closed = await Promise.race([dlg.then(() => null), found]);
  done = true; stream?.getTracks().forEach(t => t.stop());
  if (closed === null) await dlg;
  return closed;
}

// Muestra el QR del vínculo en grande.
export async function showLinkQR(payload, name) {
  const { drawQr } = await import('./qr.js');
  const cv = drawQr(h('canvas', { class: 'qr-big', role: 'img', 'aria-label': 'Código QR del vínculo de ' + name }), payload, 10);
  await modal('Unir otra tablet a ' + name, h('div', { class: 'stack center' }, cv,
    h('p', { text: 'En la otra tablet (profesor, la otra casa, la logopeda…): Casa y cole → Vincular → 📷 Escanear QR.' }),
    h('p', { class: 'muted', text: '🔒 Este QR da acceso a todo lo del vínculo: enséñalo solo a quien trabaja con ' + name + '.' })),
    [{ label: 'Cerrar', value: null, kind: 'primary' }]);
}
export { toast };
