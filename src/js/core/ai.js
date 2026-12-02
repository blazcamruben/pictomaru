// IA en la propia tablet para el profesorado. Motor: wllama (llama.cpp en WebAssembly, MIT), incluido en la app.
// Modelo: Qwen3 (Apache 2.0), que se descarga una vez desde Hugging Face y queda guardado en la tablet (OPFS).
// Todo se calcula en la tablet: ni las peticiones ni los datos del alumno salen de ella.
import { store } from './store.js';

export const MODELS = {
  // Solo el de 1,7B: en las pruebas, el de 0,6B escribía con faltas, repetía frases y mezclaba idiomas.
  normal: { repo: 'ggml-org/Qwen3-1.7B-GGUF', quant: 'Q4_K_M', label: 'Normal · Qwen3 1,7B (unos 1,3 GB)', note: 'Necesita unos 1,5 GB libres y una tablet con 4 GB de memoria o más.' },
  // Más calidad, para tablets potentes: escribe mejor, pero tarda unas dos o tres veces más.
  calidad: { repo: 'Qwen/Qwen3-4B-GGUF', quant: 'Q4_K_M', label: 'Más calidad · Qwen3 4B (unos 2,5 GB)', note: 'Escribe mejor, pero tarda dos o tres veces más. Necesita unos 3 GB libres y una tablet con 8 GB de memoria.' }
};
const VENDOR = new URL('../../vendor/wllama/', import.meta.url).href;
let engine = null, loading = null, loadedUrl = '';

// Las pruebas sin modelo real pueden poner window.__pictomaruAIMock = { chat: async (messages, opts) => 'texto' }.
const mock = () => (typeof window !== 'undefined' ? window.__pictomaruAIMock : null);
const meta = () => store.meta.ai || {};
async function saveMeta(m) { store.meta.ai = { ...meta(), ...m }; await store.saveMeta(); }

// ¿La app lleva el motor? (la versión de desarrollo sin la carpeta vendor no lo tiene)
export async function engineAvailable() {
  if (mock()) return true;
  try { return (await fetch(VENDOR + 'index.js', { method: 'HEAD' })).ok; } catch { return false; }
}
export const modelReady = () => !!(mock() || meta().url);
export const modelInfo = () => ({ key: meta().model || '', url: meta().url || '', size: meta().size || 0, at: meta().at || '' });

async function newEngine() {
  const { Wllama } = await import(VENDOR + 'index.js');
  const w = new Wllama({ default: VENDOR + 'wasm/wllama.wasm' }, { suppressNativeLog: true });
  // Navegadores sin JSPI usan la versión compatible, también incluida en la app (sin depender de un CDN).
  try { w.setCompat({ wasm: VENDOR + 'compat/wllama.wasm' }); } catch { /* versión sin setCompat */ }
  return w;
}
// Memoria: contexto corto (las peticiones caben de sobra), caché de atención comprimida y sin GPU en Android (en un
// móvil la GPU comparte la memoria y el modelo se duplicaría). Si la tablet ya se quedó sin memoria una vez, aún menos.
const ANDROID = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
export const lowMemoryMode = () => !!meta().low;
const loadOpts = onProgress => ({
  n_ctx: lowMemoryMode() ? 1024 : 2048, n_batch: lowMemoryMode() ? 128 : 256, n_ubatch: lowMemoryMode() ? 64 : 128, n_parallel: 1,
  cache_type_k: 'q8_0', cache_type_v: 'q8_0', flash_attn: true, warmup: false,
  ...(ANDROID ? { n_gpu_layers: 0 } : {}),
  progressCallback: ({ loaded, total }) => onProgress?.(total ? loaded / total : 0)
});
// Memoria aproximada del dispositivo en GB (Chrome la redondea; 0 si no se sabe).
export const deviceMemory = () => (typeof navigator !== 'undefined' && Number(navigator.deviceMemory)) || 0;

// Si la app se cerró mientras se cargaba o usaba la IA, al volver a abrirla queda esta marca: se pasa al modo de
// poca memoria y se avisa. La marca se pone justo antes de cargar o escribir y se quita al terminar.
const FLAG = 'pm-ai-loading';
const mark = on => { try { on ? localStorage.setItem(FLAG, String(Date.now())) : localStorage.removeItem(FLAG); } catch { /* nada */ } };
export async function checkCrash() {
  let was = null; try { was = localStorage.getItem(FLAG); } catch { /* nada */ }
  if (!was) return false;
  mark(false);
  await saveMeta({ low: true, crashes: (meta().crashes || 0) + 1, crashAt: new Date().toISOString() });
  return true;
}

// Descarga el modelo elegido (con la tablet conectada). Si se corta, al volver a pulsar continúa donde se quedó.
export async function download(key, onProgress) {
  if (mock()) { onProgress?.(1); await saveMeta({ model: key, url: 'mock://' + key, size: 1, at: new Date().toISOString() }); return; }
  const m = MODELS[key]; if (!m) throw new Error('Modelo desconocido');
  await unload();
  const w = await newEngine();
  mark(true);
  try { await w.loadModelFromHF({ repo: m.repo, quant: m.quant }, loadOpts(onProgress)); }
  catch (e) { mark(false); await w.exit().catch(() => {}); throw friendly(e); }
  mark(false);
  const models = await w.modelManager.getModels();
  const got = models.find(x => x.url.includes('/' + m.repo + '/')) || models[models.length - 1];
  await saveMeta({ model: key, url: got.url, size: got.size || 0, at: new Date().toISOString() });
  engine = w; loadedUrl = got.url;
}

// Carga el modelo ya descargado (sin internet).
export async function ensureLoaded(onProgress) {
  if (mock()) return;
  const url = meta().url; if (!url) throw new Error('Primero descarga el modelo de IA.');
  if (engine && loadedUrl === url) return;
  if (loading) return loading;
  loading = (async () => {
    await unload();
    const w = await newEngine();
    mark(true);
    try { await w.loadModelFromUrl(url, loadOpts(onProgress)); }
    catch (e) { mark(false); await w.exit().catch(() => {}); throw friendly(e); }
    mark(false);
    engine = w; loadedUrl = url;
  })().finally(() => { loading = null; });
  return loading;
}
export async function unload() { if (engine) { const e = engine; engine = null; loadedUrl = ''; await Promise.race([e.exit().catch(() => {}), new Promise(r => setTimeout(r, 10000))]); } }
export async function setLowMemory(on) { await unload(); await saveMeta({ low: !!on }); }
export async function removeModel() {
  const withTimeout = (p, ms) => Promise.race([Promise.resolve(p).catch(() => {}), new Promise(r => setTimeout(r, ms))]);
  // Primero se cierra el modelo en uso (tiene abierto el archivo) y después se borra con un motor nuevo.
  if (engine) { const e = engine; engine = null; loadedUrl = ''; await withTimeout(e.exit(), 10000); }
  if (!mock()) {
    try { const w = await newEngine(); await withTimeout(w.modelManager.clear(), 20000); await withTimeout(w.exit?.(), 5000); } catch { /* nada */ }
  }
  delete store.meta.ai; await store.saveMeta();
}
function friendly(e) {
  const m = String(e?.message || e);
  if (/no space|quota/i.test(m)) return new Error('No hay espacio suficiente en la tablet: hacen falta unos 1,5 GB libres.');
  if (/failed to fetch|network/i.test(m)) return new Error('Se ha cortado la conexión.');
  if (/memory|OOM|out of bounds|allocation/i.test(m)) return new Error('A esta tablet no le llega la memoria para este modelo. Cierra otras apps y vuelve a intentarlo.');
  return e instanceof Error ? e : new Error(m);
}

// Pregunta al modelo. Devuelve el texto completo; onText recibe el texto parcial mientras se escribe.
export async function chat(messages, { maxTokens = 600, temperature = 0.6, onText, signal } = {}) {
  const mk = mock();
  if (mk) { const t = await mk.chat(messages, { maxTokens }); onText?.(t); return clean(t); }
  await ensureLoaded();
  let out = '';
  mark(true);
  try {
    const it = await engine.createChatCompletion({ messages, max_tokens: maxTokens, temperature, top_p: 0.9, top_k: 20, presence_penalty: 1.2, stream: true,
      chat_template_kwargs: { enable_thinking: false }, abortSignal: signal });
    for await (const ch of it) {
      out += ch?.choices?.[0]?.delta?.content || '';
      onText?.(clean(out));
    }
  } finally { mark(false); }
  return clean(out);
}
// Qwen3 puede escribir su razonamiento entre <think>…</think>: no se muestra.
export const clean = t => String(t || '').replace(/<think>[\s\S]*?(<\/think>|$)/g, '').replace(/\*\*|__|^#+\s*/gm, '').replace(/[ \t]+$/gm, '').trim();
// Respuesta en forma de lista: una línea por elemento, sin viñetas ni números.
export const lines = t => trimCut(clean(t)).split(/\n+/).flatMap(l => l.split(/(?<=[.!?])(?<!\b(?:Sr|Sra|Srta|Dr|Dra|D|Dña)\.)\s+(?=[¿¡A-ZÁÉÍÓÚÑ])/)).map(l => l.replace(/^\s*(?:[-*•·]|\d+[.)-]|paso\s*\d+[:.)-]?)\s*/i, '').replace(/^["«]|["»]$/g, '').trim()).filter(l => l && l.length < 220);
// Si el modelo se quedó sin espacio a mitad de frase, se quita ese trozo final.
const trimCut = t => (/[.!?»"')]\s*$/.test(t) || !/[.!?]/.test(t) ? t : t.slice(0, Math.max(t.lastIndexOf('.'), t.lastIndexOf('!'), t.lastIndexOf('?')) + 1));
