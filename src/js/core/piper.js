// Voz natural con IA, sin internet: modelo neuronal Piper «es_ES-davefx-medium» (castellano) con ONNX Runtime Web.
// Los fonemas (IPA) los calcula eSpeak NG, igual que hace Piper. El motor va en la app (vendor/ort); el modelo (63 MB)
// ya no va dentro de la APK para que instalar y actualizar sea rápido: se descarga una vez desde Hugging Face (el mismo
// archivo que usaba la compilación) y se guarda en la tablet para usarlo sin internet. En el navegador de desarrollo
// y en las pruebas puede estar en vendor/piper («incluida»).
import { phonemize } from './espeak.js';
import { playSamples, stopAudio } from './audio.js';
const ORT = './vendor/ort/', VOZ = './vendor/piper/';
export const VOICE_URL = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/es/es_ES/davefx/medium/es_ES-davefx-medium';
export const VOICE_MB = 63;
const CACHE = 'pm-voz-natural-v1';
let worker = null, ready = false, cfg = null, loading = null, avail = false, seq = 0, where = '';
const pending = new Map();
const cache = new Map();

// ¿Dónde está la voz? 'incluida' (vendor/piper), 'descargada' (guardada en la tablet) o ''.
export async function piperWhere() {
  if (avail) return where;
  // GET de un archivo pequeño (el servidor local de Android no siempre admite HEAD). Solo se recuerda el «sí».
  try { const r = await fetch(VOZ + 'voz.onnx.json', { cache: 'no-store' }); if (r.ok) { cfg ||= await r.json(); avail = true; return (where = 'incluida'); } } catch { /* no está incluida */ }
  try {
    const c = await caches.open(CACHE), j = await c.match(VOICE_URL + '.onnx.json'), m = await c.match(VOICE_URL + '.onnx');
    if (j && m) { cfg ||= await j.json(); avail = true; return (where = 'descargada'); }
  } catch { /* sin almacenamiento */ }
  return '';
}
export const piperAvailable = async () => !!(await piperWhere());
// Se puede descargar si la app lleva el motor (la versión ligera no lo lleva).
export async function piperDownloadable() {
  try { const r = await fetch(ORT + 'ort.wasm.min.js', { method: 'GET', cache: 'no-store' }); return r.ok; } catch { return false; }
}
// Descarga el modelo una sola vez y lo guarda en la tablet. onProgress(0..100).
export async function piperDownload(onProgress = () => {}, signal) {
  const j = await fetch(VOICE_URL + '.onnx.json', { signal });
  if (!j.ok) throw new Error('No se pudo descargar la voz (error ' + j.status + ').');
  const conf = await j.clone().json();
  if (!conf.phoneme_id_map || !conf.audio) throw new Error('El archivo de la voz no es válido.');
  const r = await fetch(VOICE_URL + '.onnx', { signal });
  if (!r.ok || !r.body) throw new Error('No se pudo descargar la voz (error ' + r.status + ').');
  const total = Number(r.headers.get('content-length')) || VOICE_MB * 1048576, parts = []; let done = 0, last = -1;
  const rd = r.body.getReader();
  for (;;) {
    const { done: end, value } = await rd.read(); if (end) break;
    parts.push(value); done += value.length;
    const pct = Math.min(99, Math.floor(done * 100 / total)); if (pct !== last) { last = pct; onProgress(pct); }
  }
  if (done < 1e6 || (r.headers.get('content-length') && done !== total)) throw new Error('La descarga de la voz no se completó. Prueba otra vez con wifi.');
  const c = await caches.open(CACHE);
  await c.put(VOICE_URL + '.onnx.json', new Response(JSON.stringify(conf), { headers: { 'Content-Type': 'application/json' } }));
  await c.put(VOICE_URL + '.onnx', new Response(new Blob(parts), { headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(done) } }));
  avail = false; cfg = null; await piperWhere(); onProgress(100);
  return done;
}
// Borra la voz descargada (libera 63 MB).
export async function piperRemove() {
  worker?.terminate(); worker = null; ready = false; loading = null; avail = false; cfg = null; where = '';
  try { await caches.delete(CACHE); } catch { /* nada */ }
}
function call(msg, transfer) {
  return new Promise((res, rej) => {
    const id = ++seq;
    pending.set(id, { res, rej });
    worker.postMessage({ ...msg, id }, transfer || []);
  });
}
async function load() {
  if (ready) return;
  if (!loading) loading = (async () => {
    const w = await piperWhere();
    if (!w) throw new Error('La voz natural no está descargada.');
    let model = null;
    if (w === 'descargada') model = await (await (await caches.open(CACHE)).match(VOICE_URL + '.onnx')).arrayBuffer();
    worker = new Worker('./js/core/piper-worker.js');
    worker.onmessage = e => { if (e.data.id === -1) console.warn('Voz natural (trabajador):', e.data.error); const p = pending.get(e.data.id); if (!p) return; pending.delete(e.data.id); e.data.ok ? p.res(e.data) : p.rej(new Error(e.data.error)); };
    worker.onerror = e => { const m = (e.message || 'Error en la voz natural') + (e.filename ? ' (' + e.filename + ':' + e.lineno + ')' : ''); for (const p of pending.values()) p.rej(new Error(m)); pending.clear(); };
    await call({ type: 'piper-init', ortUrl: new URL(ORT, location.href).href, modelUrl: new URL(VOZ + 'voz.onnx', location.href).href, model }, model ? [model] : []);
    ready = true;
  })();
  try { await loading; } catch (e) { loading = null; worker?.terminate(); worker = null; throw e; }
}
export const piperWarmup = () => load().catch(() => {});
// Voces de la grabación (p. ej. hombre y mujer) para Ajustes.
export async function piperSpeakers() {
  if (!cfg && !(await piperWhere())) return [];
  const map = cfg.speaker_id_map || {};
  return Object.keys(map).length ? Object.entries(map).map(([k, id]) => ({ key: k, id })) : [{ key: '', id: 0 }];
}
function toIds(ipa) {
  const m = cfg.phoneme_id_map, pad = m._ || [0], ids = [...(m['^'] || []), ...pad];
  for (const ch of ipa) { const id = m[ch]; if (id) ids.push(...id, ...pad); }
  ids.push(...(m.$ || []));
  return ids;
}
// Frases → cláusulas con su signo final (Piper aprendió la entonación con ellos).
async function textToIds(text, lang) {
  const parts = String(text).replace(/\s+/g, ' ').trim().split(/([.,;:!?¡¿]+)/);
  let ipa = '';
  for (let i = 0; i < parts.length; i += 2) {
    const words = parts[i].trim(), punct = (parts[i + 1] || '').replace(/[¡¿]/g, '').slice(-1);
    if (!words) { if (punct && ipa) ipa += punct; continue; }
    const ph = (await phonemize(words, lang)).trim();
    if (ph) ipa += (ipa ? ' ' : '') + ph + (punct || '');
  }
  return toIds(ipa);
}
export async function piperSynth(text, { lang = 'es', rate = 1, speaker } = {}) {
  await load();
  const inf = cfg.inference || {};
  const spk = await piperSpeakers(), sid = (spk.find(x => x.key === speaker) || spk.find(x => /^f/i.test(x.key)) || spk[0] || { id: 0 }).id;
  const key = text + '|' + sid + '|' + rate;
  if (cache.has(key)) { const a = cache.get(key); cache.delete(key); cache.set(key, a); return a; }
  const ids = await textToIds(text.slice(0, 600), lang);
  if (ids.length < 4) throw new Error('No hay nada que decir');
  const scales = [inf.noise_scale ?? 0.667, (inf.length_scale ?? 1) / Math.max(0.5, Math.min(2, rate)), inf.noise_w ?? 0.8];
  const { audio } = await call({ type: 'piper-run', ids, scales, sid: (cfg.num_speakers || 1) > 1 ? sid : null });
  cache.set(key, audio); if (cache.size > 60) cache.delete(cache.keys().next().value);
  return audio;
}
export async function piperSpeak(text, opts = {}) {
  const audio = await piperSynth(text, opts);
  if (opts.play === false) return audio.length;
  await playSamples(audio, cfg.audio?.sample_rate || 22050);
  return audio.length;
}
export const piperStop = stopAudio;
