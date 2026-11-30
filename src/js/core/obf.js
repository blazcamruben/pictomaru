// Formato abierto de tableros OBF/OBZ (Open Board Format, https://www.openboardformat.org), el que usan otras apps
// de CAA para intercambiar tableros. .obf = un tablero en JSON; .obz = ZIP con varios tableros e imágenes.
// Todo se hace en el dispositivo, sin conexión.
import { POS } from '../data/defaults.js';

// --- ZIP mínimo: escribir sin comprimir y leer «stored» o «deflate» (DecompressionStream). ---
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
const enc = new TextEncoder(), dec = new TextDecoder();

export function zipStore(files) {
  const parts = [], central = []; let off = 0;
  for (const f of files) {
    const name = enc.encode(f.name), data = f.bytes, crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true);
    parts.push(new Uint8Array(lh.buffer), name, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
    central.push(new Uint8Array(ch.buffer), name);
    off += 30 + name.length + data.length;
  }
  const csize = central.reduce((a, p) => a + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, csize, true); end.setUint32(16, off, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)], out = new Uint8Array(all.reduce((a, p) => a + p.length, 0));
  let p = 0; for (const x of all) { out.set(x, p); p += x.length; }
  return out;
}

async function inflateRaw(bytes) {
  const ds = new DecompressionStream('deflate-raw');
  const buf = await new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer();
  return new Uint8Array(buf);
}
// Devuelve Map(nombre → bytes). Límite de seguridad: 300 archivos y 80 MB descomprimidos.
export async function unzip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let e = -1; for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('No es un archivo ZIP válido.');
  const count = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true);
  if (count > 300) throw new Error('El archivo tiene demasiados elementos.');
  const out = new Map(); let total = 0;
  for (let n = 0; n < count; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('ZIP dañado.');
    const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true), usize = v.getUint32(p + 24, true);
    const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
    const name = dec.decode(bytes.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
    if (name.endsWith('/')) continue;
    total += usize; if (total > 80e6) throw new Error('El archivo es demasiado grande.');
    const start = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true), raw = bytes.subarray(start, start + csize);
    if (method === 0) out.set(name, raw.slice());
    else if (method === 8) out.set(name, await inflateRaw(raw));
    // Otros métodos de compresión: se ignora ese archivo.
  }
  return out;
}

// --- Conversión de tableros ---
const toB64 = b => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
const hex2rgb = hx => { const n = parseInt(hx.slice(1), 16); return `rgb(${n >> 16 & 255}, ${n >> 8 & 255}, ${n & 255})`; };
const ARASAAC_LICENSE = { type: 'CC BY-NC-SA', copyright_notice_url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/', source_url: 'https://arasaac.org', author_name: 'Sergio Palao', author_url: 'https://arasaac.org' };

// cat: categoría de PICTOMARU; images: Map(item.id → {data, arasaac}) con las imágenes ya en data URL.
export function categoryToObf(cat, images = new Map(), cols = 4) {
  const items = cat.items.filter(i => !i.hidden), buttons = [], imgs = [];
  items.forEach((it, i) => {
    const b = { id: String(i + 1), label: it.label };
    if (it.text && it.text !== it.label) b.vocalization = it.text;
    if (it.pos && POS[it.pos]) { b.background_color = hex2rgb(POS[it.pos].color); b.border_color = 'rgb(80, 80, 80)'; }
    const im = images.get(it.id);
    if (im?.data) { const m = im.data.match(/^data:([^;]+);/); imgs.push({ id: 'img' + (i + 1), data: im.data, content_type: m?.[1] || 'image/png', ...(im.arasaac ? { license: ARASAAC_LICENSE } : {}) }); b.image_id = 'img' + (i + 1); }
    else if (it.emoji) b.ext_pictomaru_emoji = it.emoji;
    buttons.push(b);
  });
  const rows = Math.max(1, Math.ceil(buttons.length / cols));
  const order = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => buttons[r * cols + c]?.id ?? null));
  return { format: 'open-board-0.1', id: 'pictomaru-' + cat.id, locale: 'es', name: cat.name, description_html: 'Exportado desde PICTOMARU', buttons, grid: { rows, columns: cols, order }, images: imgs, sounds: [], license: { type: 'CC BY-NC-SA' } };
}

// Varios tableros en un .obz (manifest.json + boards/*.obf con las imágenes dentro).
export function categoriesToObz(obfs) {
  const files = obfs.map((o, i) => ({ name: 'boards/' + (i + 1) + '.obf', bytes: enc.encode(JSON.stringify(o)) }));
  const manifest = { format: 'open-board-0.1', root: files[0].name, paths: { boards: Object.fromEntries(obfs.map((o, i) => [o.id, files[i].name])), images: {}, sounds: {} } };
  return zipStore([{ name: 'manifest.json', bytes: enc.encode(JSON.stringify(manifest, null, 1)) }, ...files]);
}

// Lee un .obf (texto JSON) o un .obz (bytes ZIP) → [{name, items:[{label, text, img(dataURL)|'', pos}]}] y avisos.
export async function readBoards(bytes, filename = '') {
  let boards = [], files = null;
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (isZip) {
    files = await unzip(bytes);
    const mf = files.get('manifest.json');
    const paths = mf ? Object.values(JSON.parse(dec.decode(mf)).paths?.boards || {}) : [...files.keys()].filter(n => n.endsWith('.obf'));
    for (const p of paths.slice(0, 20)) { const b = files.get(String(p).replace(/^\//, '')); if (b) boards.push(JSON.parse(dec.decode(b))); }
  } else {
    let obj; try { obj = JSON.parse(dec.decode(bytes)); } catch { throw new Error('No es un archivo .obf válido.'); }
    boards = [obj];
  }
  boards = boards.filter(b => b && Array.isArray(b.buttons));
  if (!boards.length) throw new Error('No se encontró ningún tablero en ' + (filename || 'el archivo') + '.');
  let skipped = 0;
  const colorPos = Object.fromEntries(Object.entries(POS).map(([k, v]) => [hex2rgb(v.color).replace(/\s/g, ''), k]));
  const out = boards.map(b => {
    const imgs = new Map((b.images || []).map(im => [String(im.id), im]));
    // Orden de la cuadrícula si existe; si no, el de la lista de botones.
    const byId = new Map(b.buttons.map(x => [String(x.id), x]));
    const ordered = Array.isArray(b.grid?.order) ? b.grid.order.flat().filter(id => id != null && byId.has(String(id))).map(id => byId.get(String(id))) : b.buttons;
    const seen = new Set(), list = [...ordered, ...b.buttons.filter(x => !ordered.includes(x))].filter(x => !seen.has(x) && seen.add(x));
    const items = list.filter(x => x.label || x.vocalization).slice(0, 120).map(x => {
      let img = '';
      const im = imgs.get(String(x.image_id));
      if (im?.data && /^data:image\/(png|jpeg|gif|webp);base64,/.test(im.data)) img = im.data;
      else if (im?.path && files?.has(im.path.replace(/^\//, ''))) {
        const ext = im.path.split('.').pop().toLowerCase(), mime = MIME[ext] || (im.content_type in { 'image/png': 1, 'image/jpeg': 1, 'image/gif': 1, 'image/webp': 1 } ? im.content_type : '');
        if (mime) img = 'data:' + mime + ';base64,' + toB64(files.get(im.path.replace(/^\//, '')));
      }
      if (im && !img) skipped++;
      return { label: String(x.label || x.vocalization).slice(0, 40), text: String(x.vocalization || '').slice(0, 200), img, emoji: x.ext_pictomaru_emoji || '', pos: colorPos[String(x.background_color || '').replace(/\s/g, '')] || '' };
    });
    return { name: String(b.name || 'Tablero importado').slice(0, 40), items };
  });
  return { boards: out, skipped };
}
