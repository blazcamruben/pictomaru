// Voz natural con IA, sin internet: modelo neuronal Piper «es_ES-davefx-medium» (castellano) con ONNX Runtime Web.
// Los fonemas (IPA) los calcula eSpeak NG, igual que hace Piper. Archivos en src/vendor (los prepara la integración continua).
import { phonemize } from './espeak.js';
const ORT = './vendor/ort/', VOZ = './vendor/piper/';
let worker = null, ready = false, cfg = null, loading = null, avail = null, ctx = null, current = null, seq = 0;
const pending = new Map();
const cache = new Map();

export async function piperAvailable() {
  if (avail !== null) return avail;
  try { const r = await fetch(VOZ + 'voz.onnx.json', { method: 'HEAD' }); avail = r.ok; } catch { avail = false; }
  return avail;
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
    cfg = await (await fetch(VOZ + 'voz.onnx.json')).json();
    worker = new Worker('./js/core/piper-worker.js');
    worker.onmessage = e => { if (e.data.id === -1) console.warn('Voz natural (trabajador):', e.data.error); const p = pending.get(e.data.id); if (!p) return; pending.delete(e.data.id); e.data.ok ? p.res(e.data) : p.rej(new Error(e.data.error)); };
    worker.onerror = e => { const m = (e.message || 'Error en la voz natural') + (e.filename ? ' (' + e.filename + ':' + e.lineno + ')' : ''); for (const p of pending.values()) p.rej(new Error(m)); pending.clear(); };
    await call({ type: 'piper-init', ortUrl: new URL(ORT, location.href).href, modelUrl: new URL(VOZ + 'voz.onnx', location.href).href });
    ready = true;
  })();
  try { await loading; } catch (e) { loading = null; worker?.terminate(); worker = null; throw e; }
}
export const piperWarmup = () => load().catch(() => {});
// Voces de la grabación (p. ej. hombre y mujer) para Ajustes.
export async function piperSpeakers() {
  try { if (!cfg) cfg = await (await fetch(VOZ + 'voz.onnx.json')).json(); } catch { return []; }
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
  ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
  const buf = ctx.createBuffer(1, audio.length, cfg.audio?.sample_rate || 22050);
  buf.getChannelData(0).set(audio);
  piperStop();
  current = ctx.createBufferSource(); current.buffer = buf; current.connect(ctx.destination); current.start();
  return audio.length;
}
export function piperStop() { try { current?.stop(); } catch { /* ya parado */ } current = null; }
