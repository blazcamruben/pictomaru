// Barrido automático para acceso con pulsador: resalta los botones uno a uno y cualquier
// pulsación de Espacio/Intro (o un pulsador Bluetooth que emule esas teclas) activa el resaltado.
let timer = null, idx = -1, root = null, onKey = null, onTap = null;
// Si hay una ventana emergente abierta, se recorre la ventana; si no, la pantalla. En «¿Quién va a usar PICTOMARU?» solo
// se ofrece el espacio del alumno: a los de adultos no se entra con el pulsador.
let bar = null, barHome = null, lastDlg = null;
const dialog = () => { const l = document.querySelectorAll('dialog[open]'); return l[l.length - 1] || null; };
const items = () => [...(dialog() || root).querySelectorAll('button:not([disabled]):not([data-noscan]), a.tile, a.btn, summary')]
  .filter(el => el.getClientRects().length && !el.closest('[data-noscan], [data-screen="spaces"] button:not(.space-alumno)'));
const clear = () => document.querySelectorAll('.scan-hl').forEach(el => el.classList.remove('scan-hl'));
// La barra tiene que estar dentro de la ventana emergente: fuera de ella, Android no deja tocar nada.
function follow() {
  const d = dialog(); if (d === lastDlg) return;
  lastDlg = d; idx = -1; clear();
  if (bar) { (d || barHome).append(bar); d?.classList.add('scan-open'); d?.addEventListener('close', () => { if (bar && d.contains(bar)) barHome.append(bar); queueMicrotask(follow); }, { once: true }); }
}
export function startScanner(container, ms = 1500) {
  stopScanner();
  root = container; idx = -1;
  const step = () => {
    follow();
    const list = items(); if (!list.length) return;
    clear();
    idx = (idx + 1) % list.length;
    list[idx].classList.add('scan-hl');
    list[idx].scrollIntoView({ block: 'nearest', behavior: 'auto' });
  };
  timer = setInterval(step, ms);
  onKey = e => {
    if (e.target.closest?.('input:not([type=checkbox]):not([type=radio]),textarea,select')) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault(); follow();
      const el = (dialog() || root).querySelector('.scan-hl'); if (el) { el.classList.remove('scan-hl'); el.click(); idx = -1; }
    }
  };
  document.addEventListener('keydown', onKey);
  bar = document.getElementById('scan-bar') || bar; barHome ||= bar?.parentNode; lastDlg = null;
  if (bar) { bar.hidden = false; onTap = () => onKey({ key: 'Enter', target: document.body, preventDefault() {} }); bar.addEventListener('click', onTap); }
}
// Elegir lo que está resaltado, como si se pulsara el pulsador (gestos con la cara).
export const scannerPress = () => { onKey?.({ key: 'Enter', target: document.body, preventDefault() {} }); };
export function stopScanner() {
  clearInterval(timer); timer = null;
  if (onKey) document.removeEventListener('keydown', onKey);
  if (bar) { bar.hidden = true; if (bar.parentNode !== barHome) barHome.append(bar); if (onTap) bar.removeEventListener('click', onTap); }
  clear(); document.querySelectorAll('.scan-open').forEach(d => d.classList.remove('scan-open'));
  onKey = null; onTap = null;
}
