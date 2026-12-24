// Pictogramas ARASAAC (Gobierno de Aragón, licencia CC BY-NC-SA 4.0).
// 1) Los pictogramas del contenido inicial se descargan al compilar la app y van dentro de la APK.
// 2) Con conexión se pueden buscar más y guardarlos en el perfil para usarlos sin Internet.
import { store } from './store.js';
import { slug } from '../data/defaults.js';

const API = 'https://api.arasaac.org/v1/pictograms/es';
// La búsqueda de pictogramas usa el idioma de comunicación del perfil (ARASAAC está en ca, gl, eu, en…).
const searchAPI = () => 'https://api.arasaac.org/v1/pictograms/' + (store.settings?.lang || 'es');
const IMG = id => `https://static.arasaac.org/pictograms/${id}/${id}_500.png`;
let bundled = {};

export async function loadBundled() {
  try {
    const r = await fetch('assets/arasaac/manifest.json', { cache: 'no-cache' });
    if (r.ok) { const m = await r.json(); if (m && typeof m.items === 'object') bundled = m.items; }
  } catch { bundled = {}; }
  return Object.keys(bundled).length;
}
export function bundledFor(kw) {
  if (!kw) return null;
  const f = bundled[slug(kw)];
  return typeof f === 'string' && /^[a-z0-9-]+\.png$/.test(f) ? 'assets/arasaac/' + f : null;
}
export const bundledCount = () => Object.keys(bundled).length;
export const bundledKeys = () => Object.keys(bundled);

async function fetchJSON(url, ms = 9000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
export async function search(q) {
  q = String(q || '').trim().slice(0, 60);
  if (!q) return [];
  let items;
  try { items = await fetchJSON(`${searchAPI()}/search/${encodeURIComponent(q)}`); }
  catch (e) { if (!/HTTP 4\d\d/.test(String(e))) throw e; items = []; }
  // Si ARASAAC no tiene ese idioma o no encuentra la palabra, se prueba en castellano.
  if ((!Array.isArray(items) || !items.length) && (store.settings?.lang || 'es') !== 'es') {
    try { items = await fetchJSON(`https://api.arasaac.org/v1/pictograms/es/search/${encodeURIComponent(q)}`); } catch (e) { if (!/HTTP 4\d\d/.test(String(e))) throw e; items = []; }
  }
  if (!Array.isArray(items)) return [];
  return items.filter(x => Number.isInteger(x?._id)).slice(0, 30).map(x => ({
    id: x._id, label: String(x.keywords?.[0]?.keyword || q).slice(0, 40), thumb: `https://static.arasaac.org/pictograms/${x._id}/${x._id}_300.png`
  }));
}
// Descarga la imagen y la guarda en el perfil activo. Devuelve la referencia local.
export async function download(id) {
  if (!Number.isInteger(id)) throw new Error('Identificador no válido');
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
  let blob;
  try { const r = await fetch(IMG(id), { signal: ctl.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); blob = await r.blob(); }
  finally { clearTimeout(t); }
  if (!/^image\/(png|jpeg|webp)$/.test(blob.type) || blob.size > 1.5e6) throw new Error('Imagen no válida');
  const dataURL = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); });
  return store.putMedia(dataURL, 'img');
}
// Descarga el primer resultado para una palabra clave (para elementos sin imagen).
export async function downloadByKeyword(kw) {
  const res = await fetchJSON(`${API}/bestsearch/${encodeURIComponent(kw)}`).catch(() => null);
  const id = Array.isArray(res) && Number.isInteger(res[0]?._id) ? res[0]._id : null;
  if (!id) return null;
  return download(id);
}
