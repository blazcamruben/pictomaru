// Vídeos cortos para los pasos de rutina (vídeo-modelado). Se guardan en la base de datos local de la tablet.
import { h, toast } from './ui.js';
import { store } from './store.js';
import { LIMITS } from './validate.js';

// Abre la cámara (record = true) o la galería y devuelve la referencia guardada, o '' si se cancela.
// allowImage: también fotos (para el signo de un pictograma).
export function pickVideo(record, allowImage = false) {
  return new Promise(resolve => {
    const input = h('input', { type: 'file', accept: allowImage ? 'video/*,image/*' : 'video/*', class: 'visually-hidden' });
    if (record) input.setAttribute('capture', 'environment');
    input.addEventListener('change', async () => {
      const f = input.files?.[0]; input.remove();
      if (!f) return resolve('');
      if (allowImage && f.type.startsWith('image/')) {
        if (f.size > LIMITS.imageBytes) { toast('La foto pesa demasiado (máx. 3 MB).', 'error'); return resolve(''); }
        try { const url = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ko(r.error); r.readAsDataURL(f); }); return resolve(await store.putMedia(url, 'img')); }
        catch { toast('No se pudo guardar la foto (usa JPG o PNG).', 'error'); return resolve(''); }
      }
      if (f.size > LIMITS.videoBytes) { toast('El vídeo pesa ' + Math.round(f.size / 1e6) + ' MB. El máximo es 20 MB: graba uno más corto (unos 30 segundos).', 'error'); return resolve(''); }
      try {
        let url = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ko(r.error); r.readAsDataURL(f); });
        // Algunos móviles no indican el tipo: se asume MP4, que es lo que graban casi todos.
        url = url.replace(/^data:(application\/octet-stream|);base64,/, 'data:video/mp4;base64,').replace(/^data:video\/x-matroska/, 'data:video/webm');
        resolve(await store.putMedia(url, 'vid'));
      } catch { toast('No se pudo guardar el vídeo. Prueba con otro formato (MP4).', 'error'); resolve(''); }
    }, { once: true });
    document.body.append(input); input.click();
  });
}

const urls = new Set();
// Libera la memoria de los vídeos mostrados (al salir de la pantalla).
export function releaseVideos() { for (const u of urls) URL.revokeObjectURL(u); urls.clear(); }

// Reproductor accesible: controles nativos, sin reproducción automática y con texto alternativo.
export function videoPlayer(ref, label) {
  const v = h('video', { controls: true, playsinline: true, preload: 'metadata', class: 'step-video', 'aria-label': 'Vídeo: ' + label });
  store.getMedia(ref).then(async data => {
    if (!data) { v.replaceWith(h('p', { class: 'muted', text: 'El vídeo de este paso no está en esta tablet.' })); return; }
    const url = URL.createObjectURL(await (await fetch(data)).blob()); urls.add(url); v.src = url;
  });
  return v;
}
