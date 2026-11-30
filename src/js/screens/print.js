// Imprimir tableros: categorías del tablero, núcleo, agenda del día o una rutina en PDF A4 con pictogramas, para
// plastificar y usar sin tablet (patio, comedor, autobús). Se genera en el propio dispositivo.
import { h, pageHeader, toast, field, select } from '../core/ui.js';
import { store } from '../core/store.js';
import { bundledFor } from '../core/arasaac.js';
import { saveFile } from '../core/native.js';
import { makeImagePdf } from '../core/pdf.js';
import { POS } from '../data/defaults.js';
import { itemsForDate } from './agenda.js';
import { drawQr } from '../core/qr.js';

export const APK_URL = 'https://github.com/blazcamruben/pictomaru/releases/latest/download/PICTOMARU.apk';

const PW = 1240, PH_A4 = 1754, M = 70;   // A4 a 150 ppp
const PH = PH_A4;
const ATTR = 'Pictogramas: Sergio Palao. Origen: ARASAAC (arasaac.org). Licencia: CC BY-NC-SA. Propiedad: Gobierno de Aragón.';
const loadImg = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
async function srcOf(it) { return it.img ? await store.getMedia(it.img) : bundledFor(it.kw); }
function wrapText(g, text, max) {
  const out = []; let line = '';
  for (const w of String(text).split(/\s+/)) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; }
  if (line) out.push(line); return out.slice(0, 2);
}
// Dibuja hojas con una rejilla de pictogramas. Devuelve JPEG por página.
// compact: una sola imagen con la altura justa (para compartir por WhatsApp o correo).
export async function renderSheets(title, items, { cols = 4, labels = true, colors = true, upper = false, compact = false } = {}) {
  const cell = (PW - M * 2) / cols;
  if (compact) items = items.slice(0, cols * 12);
  const PH = compact ? Math.round(M * 2 + 130 + Math.ceil(Math.max(1, items.length) / cols) * cell) : PH_A4;
  const pages = [], rowsPer = compact ? 99 : Math.max(1, Math.floor((PH - M * 2 - 120) / (cell + (labels ? 10 : 0))));
  const perPage = cols * rowsPer;
  for (let p = 0; p * perPage < Math.max(1, items.length); p++) {
    const c = document.createElement('canvas'); c.width = PW; c.height = PH;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, PW, PH);
    g.fillStyle = '#111'; g.font = 'bold 46px sans-serif'; g.textBaseline = 'top';
    g.fillText(title + (items.length > perPage ? '  (' + (p + 1) + ')' : ''), M, M - 10);
    const slice = items.slice(p * perPage, (p + 1) * perPage);
    for (let i = 0; i < slice.length; i++) {
      const it = slice[i], x = M + (i % cols) * cell, y = M + 90 + Math.floor(i / cols) * cell;
      const pad = cell * 0.06, box = cell - pad * 2;
      g.lineWidth = 6; g.strokeStyle = colors && POS[it.pos] ? POS[it.pos].color : '#333';
      g.beginPath(); g.roundRect ? g.roundRect(x + pad / 2, y + pad / 2, cell - pad, cell - pad, 18) : g.rect(x + pad / 2, y + pad / 2, cell - pad, cell - pad); g.stroke();
      const imgH = labels ? box * 0.72 : box * 0.9;
      const src = await srcOf(it), im = src ? await loadImg(src) : null;
      if (im) { const s = Math.min(box * 0.9 / im.width, imgH / im.height); g.drawImage(im, x + (cell - im.width * s) / 2, y + pad + (imgH - im.height * s) / 2, im.width * s, im.height * s); }
      else { g.font = Math.round(imgH * 0.7) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(it.emoji || '🔲', x + cell / 2, y + pad + imgH / 2); g.textAlign = 'left'; g.textBaseline = 'top'; }
      if (labels) {
        g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'top';
        const fs = Math.max(20, Math.round(cell / 9)); g.font = 'bold ' + fs + 'px sans-serif';
        wrapText(g, upper ? it.label.toUpperCase() : it.label, cell - pad * 3).forEach((l, k) => g.fillText(l, x + cell / 2, y + pad + imgH + 4 + k * (fs + 2)));
        g.textAlign = 'left';
      }
    }
    g.fillStyle = '#666'; g.font = '20px sans-serif'; g.textBaseline = 'bottom';
    g.fillText(ATTR, M, PH - M / 2); g.fillText('PICTOMARU', PW - M - 130, PH - M / 2 - 26);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9));
    pages.push({ bytes: new Uint8Array(await blob.arrayBuffer()), w: PW, h: PH });
  }
  return pages;
}

// Cartel A4 con un QR al enlace estable de la última versión, para colgar en el aula o dar a las familias.
export async function renderPoster() {
  const c = document.createElement('canvas'); c.width = PW; c.height = PH;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, PW, PH);
  g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'top';
  g.font = 'bold 96px sans-serif'; g.fillText('PICTOMARU', PW / 2, 110);
  g.font = '44px sans-serif'; g.fillText('Comunicación con pictogramas', PW / 2, 230);
  g.fillText('Gratis y de código abierto · Android', PW / 2, 290);
  const q = document.createElement('canvas'); drawQr(q, APK_URL, 18);
  g.imageSmoothingEnabled = false; g.drawImage(q, (PW - q.width) / 2, 400);
  let y = 400 + q.height + 50;
  g.font = 'bold 44px sans-serif'; g.fillText('Escanea con la cámara del móvil o la tablet', PW / 2, y); y += 90;
  g.textAlign = 'left'; g.font = '38px sans-serif';
  ['1. Abre el enlace y descarga PICTOMARU.apk.', '2. Ábrelo y permite instalar desde esta fuente.', '3. Las siguientes versiones se instalan desde la propia app.'].forEach(t => { g.fillText(t, M + 40, y); y += 62; });
  g.textAlign = 'center'; g.fillStyle = '#444'; g.font = '26px sans-serif';
  g.fillText(APK_URL, PW / 2, PH - 190);
  g.fillText('Código: github.com/blazcamruben/pictomaru · Licencia GPL-3.0', PW / 2, PH - 150);
  g.font = '20px sans-serif'; g.fillText(ATTR, PW / 2, PH - 100);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92));
  return [{ bytes: new Uint8Array(await blob.arrayBuffer()), w: PW, h: PH }];
}

export function render(root) {
  const d = store.data;
  const sources = [
    ...d.board.filter(c => !c.hidden).map(c => ['cat:' + c.id, (c.core ? '⭐ ' : '') + c.emoji + ' ' + c.name + ' (' + c.items.filter(i => !i.hidden).length + ')']),
    ['agenda', '📅 Agenda de hoy'],
    ...d.routines.map(r => ['rut:' + r.id, '🪜 Rutina: ' + r.name]),
    ...d.stories.map(s => ['his:' + s.id, '📖 Historia: ' + s.title])
  ];
  const what = select(sources, sources[0][0], { 'aria-label': 'Qué imprimir' });
  const cols = select([[2, '2 por fila (muy grandes)'], [3, '3 por fila'], [4, '4 por fila'], [5, '5 por fila'], [6, '6 por fila (pequeños)']], 4, { 'aria-label': 'Tamaño' });
  const chk = (label, on) => { const i = h('input', { type: 'checkbox' }); i.checked = on; return [i, h('label', { class: 'switch' }, i, h('span', { class: 'switch-ui', 'aria-hidden': 'true' }), h('span', { text: label }))]; };
  const [lab, labEl] = chk('Mostrar el texto debajo', true), [col, colEl] = chk('Borde de color por tipo de palabra', true), [up, upEl] = chk('Texto en mayúsculas', !!store.settings.upper);
  const status = h('p', { class: 'muted', role: 'status' });
  const items = () => {
    const v = what.value;
    if (v.startsWith('cat:')) { const c = d.board.find(x => x.id === v.slice(4)); return [c.emoji + ' ' + c.name, c.items.filter(i => !i.hidden)]; }
    if (v === 'agenda') return ['Agenda · ' + new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }), itemsForDate(new Date()).map(a => ({ ...a, label: (a.time ? a.time + ' ' : '') + a.title }))];
    if (v.startsWith('rut:')) { const r = d.routines.find(x => x.id === v.slice(4)); return [r.emoji + ' ' + r.name, r.steps.map((s, i) => ({ ...s, label: (i + 1) + '. ' + s.text }))]; }
    const s = d.stories.find(x => x.id === v.slice(4)); return [s.emoji + ' ' + s.title, s.steps.map(st => ({ ...st, label: st.text }))];
  };
  const go = async () => {
    const [title, list] = items();
    if (!list.length) return toast('No hay nada que imprimir aquí.', 'warn');
    status.textContent = 'Preparando ' + list.length + ' pictogramas…';
    try {
      const pages = await renderSheets(title.replace(/^\p{Extended_Pictographic}\s*/u, ''), list, { cols: Number(cols.value), labels: lab.checked, colors: col.checked, upper: up.checked });
      await saveFile('pictomaru-' + title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() + '.pdf', makeImagePdf(pages, { title }), 'application/pdf');
      status.textContent = 'PDF listo: ' + pages.length + (pages.length === 1 ? ' página.' : ' páginas.');
    } catch (e) { if (!/cancel/i.test(e?.message || '')) { status.textContent = ''; toast('No se pudo crear el PDF: ' + e.message, 'error'); } }
  };
  root.append(pageHeader('🖨️ Imprimir tableros', 'PDF A4 con pictogramas para plastificar y usar sin tablet'),
    h('div', { class: 'card stack' }, field('Qué imprimir', what), field('Tamaño de los pictogramas', cols), labEl, colEl, upEl,
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn primary big', text: '🖨️ Crear PDF', onclick: go })), status,
      h('p', { class: 'muted', text: 'Consejo: imprime a tamaño real (100 %) y plastifica. Se incluye la atribución de ARASAAC que exige su licencia.' })),
    h('div', { class: 'card stack' }, h('h2', { text: '📱 Cartel con QR para descargar la app' }),
      h('p', { class: 'muted', text: 'Un A4 con un código QR que lleva a la última versión de PICTOMARU. Útil para el tablón del aula o para las familias.' }),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn big', text: '📱 Crear cartel QR', onclick: async () => {
        try { await saveFile('pictomaru-cartel-qr.pdf', makeImagePdf(await renderPoster(), { title: 'PICTOMARU · Cartel QR' }), 'application/pdf'); status.textContent = 'Cartel QR listo.'; }
        catch (e) { if (!/cancel/i.test(e?.message || '')) toast('No se pudo crear el cartel: ' + e.message, 'error'); } } }))));
}
