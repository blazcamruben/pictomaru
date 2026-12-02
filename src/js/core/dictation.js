// Dictado por voz en la propia tablet: graba con el micrófono y lo convierte en texto con Whisper (OpenAI, licencia
// MIT) mediante Transformers.js (Apache 2.0), incluido en la app. El modelo se descarga una vez (unos 250 MB) y después
// funciona sin internet: la voz no sale de la tablet.
import { store } from './store.js';
import { h, toast, confirmDialog } from './ui.js';

const VENDOR = new URL('../../vendor/transformers/', import.meta.url).href;
export const MODEL = { id: 'onnx-community/whisper-small', label: 'Whisper small (unos 250 MB)' };
let pipe = null, loading = null;

const mock = () => (typeof window !== 'undefined' ? window.__pictomaruDictationMock : null);
export const ready = () => !!(mock() || store.meta.dictation?.ok);
export async function available() {
  if (mock()) return true;
  for (const f of ['transformers.min.js']) { try { if ((await fetch(VENDOR + f, { method: 'HEAD' })).ok) return f; } catch { /* nada */ } }
  return false;
}

async function load(onProgress) {
  if (pipe) return pipe;
  if (loading) return loading;
  loading = (async () => {
    const file = await available(); if (!file) throw new Error('Esta copia de la app no trae el dictado por voz.');
    const T = await import(VENDOR + file);
    T.env.allowLocalModels = false; T.env.useBrowserCache = true;
    if (T.env.backends?.onnx?.wasm) { T.env.backends.onnx.wasm.wasmPaths = VENDOR; T.env.backends.onnx.wasm.numThreads = 1; }
    const files = {};
    pipe = await T.pipeline('automatic-speech-recognition', MODEL.id, {
      dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' }, device: 'wasm',
      progress_callback: p => { if (p.status === 'progress' && p.total) { files[p.file] = [p.loaded, p.total]; const v = Object.values(files); onProgress?.(v.reduce((a, x) => a + x[0], 0) / v.reduce((a, x) => a + x[1], 0)); } }
    });
    store.meta.dictation = { ok: true, model: MODEL.id, at: new Date().toISOString() }; await store.saveMeta();
    return pipe;
  })().catch(e => { pipe = null; throw friendly(e); }).finally(() => { loading = null; });
  return loading;
}
const friendly = e => { const m = String(e?.message || e); return /no space|quota/i.test(m) ? new Error('No hay espacio suficiente en la tablet para el dictado (unos 300 MB).') : /fetch|network/i.test(m) ? new Error('Hace falta internet para descargar el dictado la primera vez.') : e instanceof Error ? e : new Error(m); };
export async function prepare(onProgress) { if (mock()) return; await load(onProgress); }
export async function removeModel() {
  pipe = null; delete store.meta.dictation; await store.saveMeta();
  try { for (const k of await caches.keys()) if (/transformers/i.test(k)) await caches.delete(k); } catch { /* nada */ }
}

// Audio grabado → texto en castellano.
async function transcribe(samples) {
  const mk = mock(); if (mk) return mk.transcribe(samples);
  const p = await load();
  const out = await p(samples, { language: 'spanish', task: 'transcribe', chunk_length_s: 30, stride_length_s: 5 });
  return dedupe(String(out?.text || '').replace(/\s+/g, ' ').trim());
}
// Con audio poco claro, Whisper a veces repite una y otra vez la misma frase: se deja una sola vez.
export function dedupe(t) {
  // Repeticiones seguidas: una frase de 2 a 8 palabras dicha dos o más veces seguidas, o una palabra suelta tres o más
  // veces, se dejan una sola vez («me foro, me foro, me foro» → «me foro»; «muy muy contento» se respeta).
  const key = x => x.join(' ').toLowerCase().replace(/[.,!?¡¿]/g, '');
  let w = t.split(' ').filter(Boolean);
  for (const n of [1, 8, 7, 6, 5, 4, 3, 2]) {
    const out = [];
    for (let i = 0; i < w.length;) {
      let reps = 1;
      while (i + (reps + 1) * n <= w.length && key(w.slice(i + reps * n, i + (reps + 1) * n)) === key(w.slice(i, i + n))) reps++;
      if (reps >= (n === 1 ? 3 : 2)) { out.push(...w.slice(i, i + n)); i += reps * n; } else { out.push(w[i]); i++; }
    }
    w = out;
  }
  return w.join(' ');
}

// Graba del micrófono a 16 kHz mono (lo que necesita Whisper).
async function record(onLevel) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
  const ctx = new AudioContext({ sampleRate: 16000 });
  const src = ctx.createMediaStreamSource(stream);
  const proc = ctx.createScriptProcessor(4096, 1, 1);
  const chunks = [];
  proc.onaudioprocess = e => { const d = e.inputBuffer.getChannelData(0); chunks.push(new Float32Array(d)); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); onLevel?.(m); };
  src.connect(proc); proc.connect(ctx.destination);
  return {
    async stop() {
      proc.disconnect(); src.disconnect(); stream.getTracks().forEach(t => t.stop());
      const rate = ctx.sampleRate; await ctx.close();
      const n = chunks.reduce((a, c) => a + c.length, 0), all = new Float32Array(n); let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
      return rate === 16000 ? all : resample(all, rate, 16000);
    }
  };
}
function resample(x, from, to) { const r = from / to, out = new Float32Array(Math.floor(x.length / r)); for (let i = 0; i < out.length; i++) out[i] = x[Math.floor(i * r)]; return out; }

// Botón 🎙️ para un campo de texto: pulsar para hablar, pulsar otra vez para terminar; el texto se añade al campo.
export function micButton(field) {
  let rec = null, busy = false;
  const btn = h('button', { type: 'button', class: 'btn small mic-btn', text: '🎙️ Dictar', 'aria-label': 'Dictar por voz', 'aria-pressed': 'false', onclick: async () => {
    if (busy) return;
    if (rec) { // terminar
      busy = true; btn.setAttribute('aria-pressed', 'false'); btn.textContent = '⏳ Escribiendo…';
      try {
        const samples = await rec.stop(); rec = null;
        if (samples.length < 16000 * 0.4) { toast('No se ha oído nada. Pulsa y habla.', 'warn'); return; }
        const text = await transcribe(samples);
        if (!text) { toast('No se ha entendido. Prueba otra vez, más cerca del micrófono.', 'warn'); return; }
        const sep = field.value && !/\s$/.test(field.value) ? ' ' : '';
        field.value = (field.value + sep + text).slice(0, field.maxLength > 0 ? field.maxLength : 5000);
        field.dispatchEvent(new Event('input', { bubbles: true })); field.focus();
      } catch (e) { toast(e?.message || 'No se pudo dictar.', 'error'); }
      finally { busy = false; btn.textContent = '🎙️ Dictar'; btn.classList.remove('rec'); }
      return;
    }
    if (!ready()) {
      if (!(await available())) return toast('Esta versión de la app no trae el dictado. Puedes usar el micrófono del teclado de la tablet.', 'warn');
      if (!(await confirmDialog('Activar el dictado por voz', 'Se descarga una vez el reconocimiento de voz Whisper (' + MODEL.label + ', mejor con wifi). Después funciona sin internet y la voz no sale de la tablet.', 'Descargar'))) return;
      busy = true; btn.textContent = '⬇️ 0 %';
      try { await prepare(f => (btn.textContent = '⬇️ ' + Math.round(f * 100) + ' %')); toast('Dictado listo. Pulsa 🎙️ y habla.'); }
      catch (e) { toast(e?.message || 'No se pudo preparar el dictado.', 'error'); busy = false; btn.textContent = '🎙️ Dictar'; return; }
      busy = false; btn.textContent = '🎙️ Dictar'; return;
    }
    try {
      rec = await record(lv => btn.style.setProperty('--lv', Math.min(1, lv * 4).toFixed(2)));
      btn.setAttribute('aria-pressed', 'true'); btn.classList.add('rec'); btn.textContent = '⏹️ Terminar';
      load().catch(() => {});   // carga el modelo mientras se habla
    } catch (e) { toast(e?.name === 'NotAllowedError' ? 'Hace falta permiso para usar el micrófono.' : 'No se pudo usar el micrófono.', 'error'); }
  } });
  return btn;
}
// Campo con su botón de dictado debajo, alineado a la derecha.
export const withMic = field => h('div', { class: 'with-mic' }, field, h('div', { class: 'row mic-row' }, micButton(field)));
export const micRow = field => h('div', { class: 'row mic-row' }, micButton(field));
