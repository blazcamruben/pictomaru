// Voz incluida en PICTOMARU: eSpeak NG (GPL-3.0-or-later) compilado para el navegador. Funciona sin internet y sin
// que la tablet tenga ninguna voz instalada. Suena más robótica que las voces de Google: se usa como respaldo.
// Los archivos (src/vendor/espeak) se compilan desde el código oficial en la integración continua.
const BASE = './vendor/espeak/';
const VOICE = { es: 'es', ca: 'ca', gl: 'es', eu: 'eu', en: 'en' };
import { playSamples, stopAudio } from './audio.js';
let tts = null, readyP = null, avail = false, workerError = null;

export async function espeakAvailable() {
  if (avail) return true;
  try { const r = await fetch(BASE + 'LEEME.txt', { cache: 'no-store' }); avail = r.ok; } catch { avail = false; }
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
  const mono = new Float32Array(total);
  let o = 0; for (const c of chunks) for (let i = 0; i < c.length; i += 2) mono[o++] = c[i];
  await playSamples(mono, 22050);
  return total;
}
export const espeakStop = stopAudio;
// Fonemas IPA (para la voz natural Piper), con el método text_to_phonemes añadido al trabajador en la compilación.
export async function phonemize(text, lang = 'es') {
  const t = await load();
  if (!t.text_to_phonemes) window.eSpeakNG.prototype.text_to_phonemes = window._createAsyncMethod('text_to_phonemes');
  t.set_voice(VOICE[lang] || 'es');
  return new Promise((res, rej) => { const k = setTimeout(() => rej(new Error('Sin fonemas')), 8000); t.text_to_phonemes(String(text), r => { clearTimeout(k); res(r || ''); }); });
}
