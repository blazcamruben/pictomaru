// Voz incluida en PICTOMARU: eSpeak NG (GPL-3.0-or-later) compilado para el navegador. Funciona sin internet y sin
// que la tablet tenga ninguna voz instalada. Suena más robótica que las voces de Google: se usa como respaldo.
// Los archivos (src/vendor/espeak) se compilan desde el código oficial en la integración continua.
const BASE = './vendor/espeak/';
const VOICE = { es: 'es', ca: 'ca', gl: 'es', eu: 'eu', en: 'en' };
let tts = null, readyP = null, ctx = null, current = null, avail = null, workerError = null;

export async function espeakAvailable() {
  if (avail !== null) return avail;
  try { const r = await fetch(BASE + 'espeakng.worker.data', { method: 'HEAD' }); avail = r.ok; } catch { avail = false; }
  return avail;
}
function load() {
  if (readyP) return readyP;
  readyP = new Promise((res, rej) => {
    const fail = e => { readyP = null; rej(e); };
    const t = setTimeout(() => fail(new Error('La voz incluida tarda demasiado en cargar')), 30000);
    const s = document.createElement('script');
    s.src = BASE + 'espeakng.js';
    s.onload = () => { try { tts = new window.eSpeakNG(BASE + 'espeakng.worker.js', () => { clearTimeout(t); res(tts); }); tts.worker.addEventListener('error', e => { workerError = e.message || 'error en la voz incluida'; console.warn('Voz incluida:', workerError); }); } catch (e) { clearTimeout(t); fail(e); } };
    s.onerror = () => { clearTimeout(t); fail(new Error('No se encuentra la voz incluida')); };
    document.head.append(s);
  });
  return readyP;
}
// Genera el audio y lo reproduce. Devuelve el número de muestras (para las pruebas).
export async function espeakSpeak(text, { lang = 'es', rate = 1, pitch = 1, play = true } = {}) {
  const t = await load();
  t.set_voice(VOICE[lang] || 'es');
  t.set_rate(Math.max(80, Math.min(450, Math.round(160 * rate))));
  t.set_pitch(Math.max(0, Math.min(99, Math.round(50 * pitch))));
  const chunks = [];
  workerError = null;
  await new Promise((res, rej) => {
    let idle = setTimeout(() => (workerError ? rej(new Error(workerError)) : res()), 8000);
    t.synthesize(String(text).slice(0, 1000), samples => {
      clearTimeout(idle);
      if (!samples) return res();
      chunks.push(new Float32Array(samples));
      idle = setTimeout(res, 1500);
    });
  });
  const total = chunks.reduce((a, c) => a + c.length / 2, 0);
  if (!total) throw new Error(workerError || 'La voz incluida no generó audio');
  if (!play) return total;
  ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
  const buf = ctx.createBuffer(1, total, 22050), ch = buf.getChannelData(0);
  let o = 0; for (const c of chunks) for (let i = 0; i < c.length; i += 2) ch[o++] = c[i];
  espeakStop();
  current = ctx.createBufferSource(); current.buffer = buf; current.connect(ctx.destination); current.start();
  return total;
}
export function espeakStop() { try { current?.stop(); } catch { /* ya parado */ } current = null; }
// Fonemas IPA (para la voz natural Piper), con el método text_to_phonemes añadido al trabajador en la compilación.
export async function phonemize(text, lang = 'es') {
  const t = await load();
  if (!t.text_to_phonemes) window.eSpeakNG.prototype.text_to_phonemes = window._createAsyncMethod('text_to_phonemes');
  t.set_voice(VOICE[lang] || 'es');
  return new Promise((res, rej) => { const k = setTimeout(() => rej(new Error('Sin fonemas')), 8000); t.text_to_phonemes(String(text), r => { clearTimeout(k); res(r || ''); }); });
}
