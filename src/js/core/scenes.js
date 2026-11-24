// Escenas visuales: una foto con zonas táctiles que dicen pictogramas o frases (como en TD Snap / Grid 3).
import { h, toast, confirmDialog, promptDialog, resizeImage, uid } from './ui.js';
import { store } from './store.js';
import { pickPicto, mini } from './picker.js';

// Escena de ejemplo dibujada en local (SVG → PNG), sin fotos de terceros.
const DEMO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520">
<rect width="800" height="520" fill="#fdf6e9"/><rect y="400" width="800" height="120" fill="#e3c9a3"/>
<rect x="40" y="40" width="220" height="160" rx="10" fill="#bfe3ff" stroke="#8a6d4b" stroke-width="10"/><line x1="150" y1="40" x2="150" y2="200" stroke="#8a6d4b" stroke-width="8"/>
<rect x="590" y="90" width="170" height="320" rx="16" fill="#eef2f5" stroke="#9aa7b1" stroke-width="6"/><line x1="590" y1="200" x2="760" y2="200" stroke="#9aa7b1" stroke-width="6"/>
<rect x="610" y="130" width="10" height="45" rx="5" fill="#9aa7b1"/><rect x="610" y="230" width="10" height="70" rx="5" fill="#9aa7b1"/>
<rect x="300" y="300" width="250" height="24" rx="6" fill="#a0703f"/><rect x="315" y="324" width="16" height="90" fill="#a0703f"/><rect x="520" y="324" width="16" height="90" fill="#a0703f"/>
<rect x="40" y="290" width="200" height="120" fill="#cfd8dc"/><rect x="60" y="280" width="160" height="24" rx="8" fill="#90a4ae"/><path d="M140 280 v-50 h30" fill="none" stroke="#78909c" stroke-width="10"/>
<text x="345" y="290" font-size="64">🍽️</text><text x="450" y="292" font-size="56">🥛</text><text x="320" y="200" font-size="60">🍎</text>
<text x="640" y="170" font-size="40">❄️</text><text x="150" y="268" font-size="34">💧</text><text x="370" y="120" font-size="54">🕰️</text>
</svg>`;
const DEMO_SPOTS = [
  { x: 37, y: 47, w: 20, h: 18, ids: ['necesidades-comer'], label: 'Comer', emoji: '🍽️', text: 'Quiero comer', pos: 'verbo' },
  { x: 55, y: 47, w: 12, h: 18, ids: ['comida-leche'], label: 'Leche', emoji: '🥛', text: 'Leche', pos: 'sustantivo' },
  { x: 38, y: 24, w: 14, h: 18, ids: ['comida-fruta'], label: 'Fruta', emoji: '🍎', text: 'Fruta', pos: 'sustantivo' },
  { x: 74, y: 17, w: 21, h: 62, ids: ['necesidades-comer'], label: 'Nevera', emoji: '🧊', text: '¿Qué hay en la nevera?', pos: 'pregunta' },
  { x: 5, y: 44, w: 26, h: 35, ids: ['comida-agua'], label: 'Agua', emoji: '💧', text: 'Quiero agua', pos: 'sustantivo' },
  { x: 5, y: 8, w: 28, h: 31, ids: [], label: 'Ventana', emoji: '🪟', text: 'Mira por la ventana', pos: 'sustantivo' }
];
async function svgToPng(svg, w = 800, hgt = 520) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const c = document.createElement('canvas'); c.width = w; c.height = hgt;
    c.getContext('2d').drawImage(img, 0, 0, w, hgt);
    return c.toDataURL('image/png');
  } finally { URL.revokeObjectURL(url); }
}
export async function ensureDemoScene() {
  const d = store.data;
  if (d.scenes.length || d.demoSceneDone) return;
  d.demoSceneDone = true;
  try {
    const ref = await store.putMedia(await svgToPng(DEMO_SVG), 'img');
    const items = new Map(d.board.flatMap(c => c.items).map(i => [i.id, i]));
    d.scenes.push({ id: uid(), name: 'Cocina (ejemplo)', img: ref, spots: DEMO_SPOTS.map(z => {
      const found = z.ids.map(x => items.get(x)).find(Boolean);
      const item = found ? { ...mini(found), text: z.text, label: z.label } : { label: z.label, emoji: z.emoji, kw: '', img: '', text: z.text, pos: z.pos, ref: '' };
      return { id: uid(), x: z.x, y: z.y, w: z.w, h: z.h, item };
    }) });
    store.save();
  } catch (e) { console.warn('No se pudo crear la escena de ejemplo', e); }
}

// Vista de una escena. onChoose(item, el) al tocar una zona; en edición se dibujan zonas arrastrando.
export function sceneView(scene, { onChoose, editing = false, showZones = true, onChange }) {
  const wrap = h('div', { class: 'scene' + (editing ? ' editing' : ''), role: 'group', 'aria-label': 'Escena: ' + scene.name });
  const img = h('img', { alt: '', draggable: 'false' });
  store.getMedia(scene.img).then(src => { if (src) img.src = src; });
  wrap.append(img);
  for (const z of scene.spots) {
    const b = h('button', { type: 'button', class: 'spot' + (showZones || editing ? ' visible' : '') + (z.item.pos && store.settings.fitzgerald ? ' pos-' + z.item.pos : ''), 'aria-label': z.item.label + (z.item.text && z.item.text !== z.item.label ? ': ' + z.item.text : ''),
      style: { left: z.x + '%', top: z.y + '%', width: z.w + '%', height: z.h + '%' } }, h('span', { class: 'spot-label', text: (z.item.emoji ? z.item.emoji + ' ' : '') + z.item.label }));
    b.onclick = async e => {
      if (!editing) return onChoose(z.item, b, e);
      const del = await confirmDialog('Zona «' + z.item.label + '»', '¿Eliminar esta zona de la escena?', 'Eliminar', true);
      if (del) { scene.spots = scene.spots.filter(x => x !== z); store.save(); onChange?.(); }
    };
    wrap.append(b);
  }
  if (editing) {
    // Dibujar una zona nueva: pulsar y arrastrar sobre la foto.
    let start = null, box = null;
    const pct = e => { const r = wrap.getBoundingClientRect(); return { x: Math.min(100, Math.max(0, (e.clientX - r.left) / r.width * 100)), y: Math.min(100, Math.max(0, (e.clientY - r.top) / r.height * 100)) }; };
    wrap.addEventListener('pointerdown', e => { if (e.target.closest('.spot')) return; start = pct(e); box = h('div', { class: 'spot-draft' }); wrap.append(box); wrap.setPointerCapture(e.pointerId); e.preventDefault(); });
    wrap.addEventListener('pointermove', e => { if (!start) return; const p = pct(e); Object.assign(box.style, { left: Math.min(p.x, start.x) + '%', top: Math.min(p.y, start.y) + '%', width: Math.abs(p.x - start.x) + '%', height: Math.abs(p.y - start.y) + '%' }); });
    wrap.addEventListener('pointerup', async e => {
      if (!start) return;
      const p = pct(e), z = { x: Math.min(p.x, start.x), y: Math.min(p.y, start.y), w: Math.abs(p.x - start.x), h: Math.abs(p.y - start.y) };
      start = null; box?.remove();
      if (z.w < 4 || z.h < 4) return toast('Arrastra para dibujar una zona más grande.');
      if (scene.spots.length >= 24) return toast('Máximo de 24 zonas por escena.');
      const item = await pickPicto('¿Qué dice esta zona?');
      if (!item) return;
      scene.spots.push({ id: uid(), ...z, item }); store.save(); onChange?.();
    });
  }
  return wrap;
}

export async function newScene() {
  const d = store.data;
  if (d.scenes.length >= 20) { toast('Máximo de 20 escenas.'); return null; }
  const input = h('input', { type: 'file', accept: 'image/*' });
  const file = await new Promise(res => { input.onchange = () => res(input.files[0] || null); input.click(); });
  if (!file) return null;
  let ref;
  try { ref = await store.putMedia(await resizeImage(file, 1280, 0.85), 'img'); } catch (e) { toast('No se pudo usar la imagen: ' + e.message, 'error'); return null; }
  const name = (await promptDialog('Nueva escena', 'Nombre (p. ej. Baño, Parque, Clase)', '', { maxlength: 60 })) || 'Escena';
  const sc = { id: uid(), name, img: ref, spots: [] };
  d.scenes.push(sc); store.save();
  return sc;
}
