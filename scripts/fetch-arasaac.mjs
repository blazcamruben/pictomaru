// Descarga, durante la compilación, los pictogramas ARASAAC del contenido inicial para que funcionen
// sin conexión desde la primera apertura. Uso: node scripts/fetch-arasaac.mjs [carpetaDestino]
// Si no hay red, no falla: la app usa emojis como alternativa y se puede descargar después desde la app.
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { defaultBoard, defaultRoutines, defaultAgenda, EMOTIONS, themedBoards, classRoutines, defaultTales, defaultLists, defaultCalm, gradeBoards, universalCore } from '../src/js/data/defaults.js';
import { CALENDAR_KWS } from '../src/js/core/icalendar.js';
import { HOLIDAY_KWS } from '../src/js/data/holidays.js';
import { STORY_KWS } from '../src/js/data/stories.js';
import { slug } from '../src/js/data/defaults.js';
const dest = process.argv[2] || 'www/assets/arasaac';
const kws = new Set();
for (const c of defaultBoard()) for (const i of c.items) kws.add(i.kw);
for (const r of defaultRoutines()) for (const s of r.steps) if (s.kw) kws.add(s.kw);
for (const a of defaultAgenda()) if (a.kw) kws.add(a.kw);
for (const e of EMOTIONS) kws.add(e.kw);
for (const t of defaultTales()) for (const x of [t, ...t.pages]) if (x.kw) kws.add(x.kw);
for (const i of defaultCalm()) kws.add(i.kw);
for (const st of gradeBoards()) for (const b of st.boards) for (const i of b.items) kws.add(i.kw);
for (const i of universalCore().items) kws.add(i.kw);
for (const l of defaultLists()) for (const i of l.items) kws.add(i.kw);
for (const c of themedBoards()) for (const i of c.items) kws.add(i.kw);
for (const r of classRoutines()) for (const s of r.steps) if (s.kw) kws.add(s.kw);
for (const k of [...CALENDAR_KWS, ...HOLIDAY_KWS, ...STORY_KWS]) kws.add(k);
await mkdir(dest, { recursive: true });
const items = {}, ids = {};
let ok = 0, fail = [];
async function get(url, type = 'json') {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(url, { signal: AbortSignal.timeout(15000) }); if (r.status === 404) return null; if (!r.ok) throw new Error(r.status); return type === 'json' ? r.json() : Buffer.from(await r.arrayBuffer()); }
    catch (e) { if (i === 2) throw e; await new Promise(r => setTimeout(r, 800 * (i + 1))); }
  }
}
const list = [...kws];
for (let i = 0; i < list.length; i += 6) {
  await Promise.all(list.slice(i, i + 6).map(async kw => {
    const key = slug(kw);
    try {
      let res = await get('https://api.arasaac.org/v1/pictograms/es/bestsearch/' + encodeURIComponent(kw));
      if (!Array.isArray(res) || !res.length) res = await get('https://api.arasaac.org/v1/pictograms/es/search/' + encodeURIComponent(kw));
      const id = Array.isArray(res) ? res.find(x => Number.isInteger(x?._id))?._id : null;
      if (!id) { fail.push(kw); return; }
      const png = await get(`https://static.arasaac.org/pictograms/${id}/${id}_300.png`, 'bin');
      if (!png || png.length < 200 || png.length > 600000 || png.readUInt32BE(0) !== 0x89504e47) { fail.push(kw); return; }
      await writeFile(join(dest, key + '.png'), png);
      items[key] = key + '.png'; ids[key] = id; ok++;
    } catch (e) { fail.push(kw + ' (' + e.message + ')'); }
  }));
}
await writeFile(join(dest, 'manifest.json'), JSON.stringify({ source: 'ARASAAC https://arasaac.org — CC BY-NC-SA 4.0 — Gobierno de Aragón, autor Sergio Palao', generated: new Date().toISOString(), items, ids }, null, 1));
console.log(`ARASAAC: ${ok}/${list.length} pictogramas descargados.`);
if (fail.length) console.log(`Sin pictograma (${fail.length}, se usará emoji): ` + fail.slice(0, 8).join(', ') + (fail.length > 8 ? '…' : ''));
