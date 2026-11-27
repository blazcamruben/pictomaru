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
const BATH_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520">
<rect width="800" height="520" fill="#e8f4f8"/><rect y="420" width="800" height="100" fill="#b0bec5"/>
<rect x="40" y="250" width="200" height="180" rx="20" fill="#ffffff" stroke="#90a4ae" stroke-width="6"/><rect x="60" y="120" width="160" height="120" rx="12" fill="#cfe8f3" stroke="#90a4ae" stroke-width="6"/>
<rect x="300" y="300" width="160" height="130" rx="60" fill="#ffffff" stroke="#90a4ae" stroke-width="6"/><rect x="320" y="220" width="120" height="90" rx="14" fill="#ffffff" stroke="#90a4ae" stroke-width="6"/>
<rect x="520" y="200" width="250" height="230" rx="30" fill="#ffffff" stroke="#90a4ae" stroke-width="6"/><path d="M700 200 v-90 h-50" fill="none" stroke="#78909c" stroke-width="10"/>
<text x="110" y="370" font-size="60">🧼</text><text x="110" y="200" font-size="56">🪞</text><text x="350" y="390" font-size="56">🚽</text>
<text x="600" y="350" font-size="70">🛁</text><text x="640" y="120" font-size="44">🚿</text><text x="250" y="230" font-size="50">🪥</text><text x="460" y="250" font-size="48">🧻</text>
</svg>`;
const PARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520">
<rect width="800" height="520" fill="#cdebff"/><rect y="360" width="800" height="160" fill="#8bc34a"/><circle cx="700" cy="80" r="45" fill="#ffd54f"/>
<path d="M60 360 L130 140 L200 360" fill="none" stroke="#8d6e63" stroke-width="12"/><line x1="130" y1="140" x2="130" y2="300" stroke="#555" stroke-width="4"/><rect x="105" y="300" width="50" height="14" rx="4" fill="#e53935"/>
<path d="M300 360 L360 200 L560 350" fill="none" stroke="#1e88e5" stroke-width="18" stroke-linecap="round"/><rect x="350" y="200" width="20" height="160" fill="#90a4ae"/>
<rect x="590" y="300" width="170" height="20" rx="6" fill="#8d6e63"/><rect x="600" y="320" width="12" height="40" fill="#8d6e63"/><rect x="740" y="320" width="12" height="40" fill="#8d6e63"/>
<text x="240" y="440" font-size="60">⚽</text><text x="600" y="290" font-size="50">🧺</text><text x="470" y="160" font-size="60">🌳</text><text x="40" y="470" font-size="50">🐕</text>
</svg>`;
const MORE = [
  { name: 'Baño (ejemplo)', svg: BATH_SVG, spots: [
    { x: 8, y: 50, w: 22, h: 30, ids: ['acciones-lavar-manos'], label: 'Lavar manos', emoji: '🧼', text: 'Quiero lavarme las manos', pos: 'verbo' },
    { x: 38, y: 44, w: 20, h: 38, ids: ['necesidades-bano'], label: 'Váter', emoji: '🚽', text: 'Necesito ir al baño', pos: 'social' },
    { x: 65, y: 38, w: 31, h: 45, ids: ['necesidades-ducharme'], label: 'Bañera', emoji: '🛁', text: 'Quiero bañarme', pos: 'verbo' },
    { x: 30, y: 33, w: 10, h: 14, ids: ['acciones-lavar-dientes'], label: 'Dientes', emoji: '🪥', text: 'Lavarme los dientes', pos: 'verbo' },
    { x: 56, y: 37, w: 10, h: 14, ids: [], label: 'Papel', emoji: '🧻', text: 'No hay papel', pos: 'social' },
    { x: 79, y: 10, w: 13, h: 18, ids: [], label: 'Agua fría', emoji: '🥶', text: 'El agua está muy fría', pos: 'social' }] },
  { name: 'Parque (ejemplo)', svg: PARK_SVG, spots: [
    { x: 8, y: 26, w: 20, h: 44, ids: ['sit-parque-columpio'], label: 'Columpio', emoji: '🎠', text: 'Quiero ir al columpio', pos: 'social' },
    { x: 37, y: 37, w: 35, h: 33, ids: ['sit-parque-tobogan'], label: 'Tobogán', emoji: '🛝', text: 'Quiero tirarme por el tobogán', pos: 'social' },
    { x: 28, y: 74, w: 13, h: 16, ids: ['sit-parque-pelota'], label: 'Pelota', emoji: '⚽', text: '¿Jugamos a la pelota?', pos: 'social' },
    { x: 73, y: 47, w: 24, h: 24, ids: [], label: 'Banco', emoji: '🪑', text: 'Quiero sentarme', pos: 'social' },
    { x: 4, y: 80, w: 12, h: 14, ids: [], label: 'Perro', emoji: '🐕', text: 'Mira, un perro', pos: 'sustantivo' },
    { x: 82, y: 6, w: 13, h: 20, ids: [], label: 'Calor', emoji: '☀️', text: 'Tengo calor', pos: 'social' }] }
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
async function addDemo(d, name, svg, spots) {
  const ref = await store.putMedia(await svgToPng(svg), 'img');
  const items = new Map(d.board.flatMap(c => c.items).map(i => [i.id, i]));
  d.scenes.push({ id: uid(), name, img: ref, spots: spots.map(z => {
    const found = z.ids.map(x => items.get(x)).find(Boolean);
    const item = found ? { ...mini(found), text: z.text, label: z.label } : { label: z.label, emoji: z.emoji, kw: '', img: '', text: z.text, pos: z.pos, ref: '' };
    return { id: uid(), x: z.x, y: z.y, w: z.w, h: z.h, item };
  }) });
}
export async function ensureDemoScene() {
  const d = store.data;
  try {
    if (!d.demoSceneDone && !d.scenes.length) { d.demoSceneDone = true; await addDemo(d, 'Cocina (ejemplo)', DEMO_SVG, DEMO_SPOTS); }
    d.demoSceneDone = true;
    // Escenas de ejemplo añadidas en 1.5 (baño y parque), también para perfiles que ya tenían la cocina.
    if ((d.demoScenesV || 0) < 2) { d.demoScenesV = 2; for (const m of MORE) if (d.scenes.length < 20 && !d.scenes.some(x => x.name === m.name)) await addDemo(d, m.name, m.svg, m.spots); }
    store.save();
  } catch (e) { console.warn('No se pudieron crear las escenas de ejemplo', e); }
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
