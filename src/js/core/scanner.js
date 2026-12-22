// Barrido automático para acceso con pulsador: resalta los botones uno a uno y cualquier
// pulsación de Espacio/Intro (o un pulsador Bluetooth que emule esas teclas) activa el resaltado.
let timer = null, idx = -1, root = null, onKey = null, onTap = null;
const items = () => [...root.querySelectorAll('button:not([disabled]):not([data-noscan]), a.tile')].filter(el => el.offsetParent !== null);
export function startScanner(container, ms = 1500) {
  stopScanner();
  root = container; idx = -1;
  const step = () => {
    const list = items(); if (!list.length) return;
    list.forEach(el => el.classList.remove('scan-hl'));
    idx = (idx + 1) % list.length;
    list[idx].classList.add('scan-hl');
    list[idx].scrollIntoView({ block: 'nearest', behavior: 'auto' });
  };
  timer = setInterval(step, ms);
  onKey = e => {
    if (e.target.closest('input,textarea,select,dialog')) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      const el = items()[idx]; if (el) { el.classList.remove('scan-hl'); el.click(); idx = -1; }
    }
  };
  document.addEventListener('keydown', onKey);
  const bar = document.getElementById('scan-bar');
  if (bar) { bar.hidden = false; onTap = () => onKey({ key: 'Enter', target: document.body, preventDefault() {} }); bar.addEventListener('click', onTap); }
}
// Elegir lo que está resaltado, como si se pulsara el pulsador (gestos con la cara).
export const scannerPress = () => { onKey?.({ key: 'Enter', target: document.body, preventDefault() {} }); };
export function stopScanner() {
  clearInterval(timer); timer = null;
  if (onKey) document.removeEventListener('keydown', onKey);
  const bar = document.getElementById('scan-bar');
  if (bar) { bar.hidden = true; if (onTap) bar.removeEventListener('click', onTap); }
  root?.querySelectorAll('.scan-hl').forEach(el => el.classList.remove('scan-hl'));
  onKey = null; onTap = null;
}
