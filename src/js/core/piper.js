// Voz natural con IA, sin internet: modelo neuronal Piper «es_ES-sharvard-medium» ejecutado con ONNX Runtime Web.
// Los fonemas (IPA) los calcula eSpeak NG, igual que hace Piper. Archivos en src/vendor (los prepara la integración continua).
import { phonemize } from './espeak.js';
const ORT = './vendor/ort/', VOZ = './vendor/piper/';
let session = null, cfg = null, loading = null, avail = null, ctx = null, current = null;
const cache = new Map();

export async function piperAvailable() {
  if (avail !== null) return avail;
  try { const r = await fetch(VOZ + 'voz.onnx.json', { method: 'HEAD' }); avail = r.ok; } catch { avail = false; }
  return avail;
}
function loadScript(src) {
  return new Promise((res, rej) => {
    if (window.ort) return res();
    const s = document.createElement('script'); s.src = src; s.onload = res;
    s.onerror = () => rej(new Error('No se pudo cargar el motor de la voz natural')); document.head.append(s);
  });
}
async function load() {
  if (session) return;
  if (!loading) loading = (async () => {
    await loadScript(ORT + 'ort.wasm.min.js');
    const ort = window.ort;
    ort.env.wasm.wasmPaths = new URL(ORT, location.href).href; ort.env.wasm.numThreads = 1;
    cfg = await (await fetch(VOZ + 'voz.onnx.json')).json();
    const model = await (await fetch(VOZ + 'voz.onnx')).arrayBuffer();
    session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  })();
  try { await loading; } catch (e) { loading = null; throw e; }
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
  const ort = window.ort, inf = cfg.inference || {};
  const spk = await piperSpeakers(), sid = (spk.find(x => x.key === speaker) || spk.find(x => /^f/i.test(x.key)) || spk[0] || { id: 0 }).id;
  const key = text + '|' + sid + '|' + rate;
  if (cache.has(key)) { const a = cache.get(key); cache.delete(key); cache.set(key, a); return a; }
  const ids = await textToIds(text.slice(0, 600), lang);
  if (ids.length < 4) throw new Error('No hay nada que decir');
  const I64 = a => BigInt64Array.from(a.map(BigInt));
  const feeds = {
    input: new ort.Tensor('int64', I64(ids), [1, ids.length]),
    input_lengths: new ort.Tensor('int64', I64([ids.length]), [1]),
    scales: new ort.Tensor('float32', Float32Array.from([inf.noise_scale ?? 0.667, (inf.length_scale ?? 1) / Math.max(0.5, Math.min(2, rate)), inf.noise_w ?? 0.8]), [3])
  };
  if ((cfg.num_speakers || 1) > 1) feeds.sid = new ort.Tensor('int64', I64([sid]), [1]);
  const out = await session.run(feeds);
  const audio = new Float32Array(out[session.outputNames[0]].data);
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
