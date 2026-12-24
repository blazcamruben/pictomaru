// «Apunta y aprende»: reconoce objetos con la cámara en la propia tablet (MobileNetV4, licencia Apache 2.0, con
// Transformers.js, que ya va en la app para el dictado). El modelo pesa unos 15 MB, se descarga una vez y después
// funciona sin internet: la imagen no sale de la tablet. Las 1000 clases de ImageNet (en inglés) se traducen a
// palabras sencillas en castellano; lo que no está en la lista no se enseña.
import { store } from './store.js';

const VENDOR = new URL('../../vendor/transformers/', import.meta.url).href;
export const MODEL = { id: 'onnx-community/mobilenetv4_conv_small.e2400_r224_in1k', mb: 15 };
let pipe = null, loading = null;
const mock = () => (typeof window !== 'undefined' ? window.__pictomaruVisionMock : null);

// [expresión sobre la etiqueta de ImageNet, palabra, emoji, palabra clave de ARASAAC]
const WORDS = [
  [/\bbanana\b/, 'plátano', '🍌'], [/granny smith/, 'manzana', '🍎'], [/\borange\b/, 'naranja', '🍊'], [/\blemon\b/, 'limón', '🍋'], [/strawberry/, 'fresa', '🍓'],
  [/pineapple/, 'piña', '🍍'], [/broccoli/, 'brócoli', '🥦'], [/cucumber/, 'pepino', '🥒'], [/bell pepper/, 'pimiento', '🫑'], [/\bcorn\b|ear, spike/, 'maíz', '🌽'],
  [/mushroom|agaric/, 'seta', '🍄'], [/\bpizza\b/, 'pizza', '🍕'], [/cheeseburger|hamburger/, 'hamburguesa', '🍔'], [/hotdog|hot dog/, 'perrito caliente', '🌭'],
  [/ice cream|ice lolly/, 'helado', '🍦'], [/french loaf|bagel|bakery/, 'pan', '🥖'], [/pretzel/, 'galleta', '🥨'], [/chocolate sauce/, 'chocolate', '🍫'],
  [/coffee mug|\bcup\b|espresso/, 'taza', '☕'], [/water bottle|pop bottle|water jug|beer bottle|wine bottle/, 'botella', '🍼'], [/\bplate\b/, 'plato', '🍽️'],
  [/wooden spoon|ladle/, 'cuchara', '🥄'], [/mixing bowl|soup bowl/, 'cuenco', '🥣'], [/frying pan|wok/, 'sartén', '🍳'], [/teapot/, 'tetera', '🫖'],
  [/teddy/, 'peluche', '🧸'], [/soccer ball|tennis ball|basketball|rugby ball|volleyball|golf ball|ping-pong ball|croquet ball/, 'pelota', '⚽'], [/balloon/, 'globo', '🎈'],
  [/running shoe|sandal|clog|loafer|cowboy boot/, 'zapato', '👟'], [/\bsock\b/, 'calcetín', '🧦'], [/jersey|t-shirt/, 'camiseta', '👕'], [/sweatshirt/, 'sudadera', '🧥'],
  [/\bjean\b|blue jean/, 'pantalón', '👖'], [/cardigan|trench coat|fur coat/, 'abrigo', '🧥'], [/sunglass/, 'gafas', '🕶️'], [/cowboy hat|sombrero|bonnet|mortarboard/, 'sombrero', '👒'],
  [/backpack/, 'mochila', '🎒'], [/umbrella/, 'paraguas', '☂️'], [/folding chair|rocking chair|barber chair|throne/, 'silla', '🪑'], [/dining table|\bdesk\b/, 'mesa', '🪑'],
  [/studio couch/, 'sofá', '🛋️'], [/four-poster|quilt|cradle|crib/, 'cama', '🛏️'], [/pillow/, 'almohada', '🛏️'], [/bathtub|\btub\b/, 'bañera', '🛁'],
  [/toilet seat/, 'váter', '🚽'], [/washbasin/, 'lavabo', '🚰'], [/toilet tissue|paper towel/, 'papel', '🧻'], [/soap dispenser/, 'jabón', '🧼'], [/hair dryer|blow dryer/, 'secador', '💨'],
  [/television/, 'televisión', '📺'], [/laptop|notebook computer|desktop computer/, 'ordenador', '💻'], [/computer keyboard|typewriter keyboard/, 'teclado', '⌨️'],
  [/cellular telephone|dial telephone|pay-phone/, 'teléfono', '📱'], [/remote control/, 'mando', '🎮'], [/monitor|\bscreen\b/, 'pantalla', '🖥️'],
  [/sports car|convertible|\bcab\b|minivan|\bjeep\b|police van|racer|beach wagon|limousine|car wheel/, 'coche', '🚗'], [/school bus|trolleybus|minibus/, 'autobús', '🚌'],
  [/passenger car|electric locomotive|steam locomotive|freight car|streetcar/, 'tren', '🚂'], [/airliner|warplane|airship/, 'avión', '✈️'],
  [/mountain bike|bicycle|tricycle/, 'bicicleta', '🚲'], [/moped|motor scooter/, 'moto', '🛵'], [/fire engine/, 'camión de bomberos', '🚒'], [/ambulance/, 'ambulancia', '🚑'],
  [/tractor/, 'tractor', '🚜'], [/canoe|speedboat|lifeboat|fireboat|yawl|catamaran/, 'barco', '⛵'], [/book jacket|comic book|binder/, 'libro', '📚'],
  [/ballpoint|fountain pen/, 'bolígrafo', '🖊️'], [/rubber eraser/, 'goma', '🧽'], [/envelope/, 'sobre', '✉️'], [/wall clock|analog clock|digital clock|alarm clock/, 'reloj', '⏰'],
  [/sliding door/, 'puerta', '🚪'], [/window screen|window shade/, 'ventana', '🪟'], [/table lamp|lampshade/, 'lámpara', '💡'], [/\bdaisy\b/, 'flor', '🌼'], [/pot, flowerpot/, 'maceta', '🪴'],
  [/drum/, 'tambor', '🥁'], [/acoustic guitar|electric guitar/, 'guitarra', '🎸'], [/piano/, 'piano', '🎹'], [/harmonica/, 'armónica', '🎵'],
  [/\blion\b/, 'león', '🦁'], [/\btiger\b,|^tiger/, 'tigre', '🐯'], [/elephant|tusker/, 'elefante', '🐘'], [/zebra/, 'cebra', '🦓'], [/sorrel/, 'caballo', '🐴'], [/\box\b/, 'vaca', '🐮'],
  [/\bram\b/, 'oveja', '🐑'], [/\bhog\b|wild boar/, 'cerdo', '🐷'], [/\bhen\b|\bcock\b/, 'gallina', '🐔'], [/goose|drake/, 'pato', '🦆'], [/frog/, 'rana', '🐸'],
  [/\bhare\b|angora|wood rabbit/, 'conejo', '🐰'], [/brown bear|ice bear|black bear/, 'oso', '🐻'], [/chimpanzee|gorilla|orangutan|baboon|macaque|monkey/, 'mono', '🐵'],
  [/goldfish|\btench\b|clownfish|anemone fish|puffer/, 'pez', '🐟'], [/butterfly|monarch|admiral|ringlet/, 'mariposa', '🦋'], [/ladybug/, 'mariquita', '🐞'], [/\bbee\b/, 'abeja', '🐝'],
  [/\bsnail\b/, 'caracol', '🐌'], [/turtle|terrapin/, 'tortuga', '🐢'], [/\bsnake\b|\bpython\b|\bboa\b|\bcobra\b/, 'serpiente', '🐍'], [/king penguin/, 'pingüino', '🐧'], [/\bowl\b/, 'búho', '🦉'],
  [/macaw|cockatoo|lorikeet/, 'loro', '🦜'], [/\bshark\b/, 'tiburón', '🦈'], [/jellyfish/, 'medusa', '🪼'], [/\bspider\b/, 'araña', '🕷️'], [/hamster/, 'hámster', '🐹'], [/squirrel/, 'ardilla', '🐿️']
];
// Rangos de clases de ImageNet que son razas de perro (151-268) y de gato (281-285).
const byIndex = i => (i >= 151 && i <= 268) ? ['perro', '🐶'] : (i >= 281 && i <= 285) ? ['gato', '🐱'] : null;

export function toWord(label, index = -1) {
  const r = index >= 0 ? byIndex(index) : null;
  if (r) return { word: r[0], emoji: r[1] };
  const l = String(label || '').toLowerCase();
  for (const [re, word, emoji] of WORDS) if (re.test(l)) return { word, emoji };
  return null;
}
export async function available() {
  if (mock()) return true;
  try { return (await fetch(VENDOR + 'transformers.min.js', { method: 'HEAD' })).ok; } catch { return false; }
}
export const ready = () => !!(mock() || store.meta.vision?.ok);
async function load(onProgress) {
  if (pipe) return pipe;
  if (loading) return loading;
  loading = (async () => {
    if (!(await available())) throw new Error('Esta copia de la app no trae el reconocimiento de objetos (versión ligera).');
    const T = await import(VENDOR + 'transformers.min.js');
    T.env.allowLocalModels = false; T.env.useBrowserCache = true;
    if (T.env.backends?.onnx?.wasm) { T.env.backends.onnx.wasm.wasmPaths = VENDOR; T.env.backends.onnx.wasm.numThreads = 1; }
    const files = {};
    // Sin cuantizar: la versión de 8 bits de MobileNet da resultados sin sentido (comprobado en la prueba real).
    pipe = await T.pipeline('image-classification', MODEL.id, { dtype: 'fp32', device: 'wasm',
      progress_callback: p => { if (p.status === 'progress' && p.total) { files[p.file] = [p.loaded, p.total]; const v = Object.values(files); onProgress?.(v.reduce((a, x) => a + x[0], 0) / v.reduce((a, x) => a + x[1], 0)); } } });
    store.meta.vision = { ok: true, model: MODEL.id, at: new Date().toISOString() }; await store.saveMeta();
    return pipe;
  })().catch(e => { pipe = null; const m = String(e?.message || e); throw /fetch|network/i.test(m) ? new Error('Hace falta internet para descargar el reconocimiento la primera vez (unos 15 MB).') : e; }).finally(() => { loading = null; });
  return loading;
}
export const prepare = onProgress => (mock() ? Promise.resolve() : load(onProgress));
// Imagen (canvas) → lista de palabras reconocidas, de la más probable a la menos, sin repetir.
export async function recognize(canvas) {
  let raw;
  if (mock()) raw = await mock().classify(canvas);
  else {
    const p = await load();
    raw = await p(canvas.toDataURL('image/jpeg', 0.9), { top_k: 10 });
    const id2label = p.model?.config?.id2label || {};
    raw = raw.map(r => { const k = Object.keys(id2label).find(i => id2label[i] === r.label); return { ...r, index: k === undefined ? -1 : Number(k) }; });
  }
  if (typeof window !== 'undefined') window.__pictomaruVisionLast = (raw || []).slice(0, 5).map(r => r.label + ' ' + Math.round(r.score * 100) + '%');
  const out = [];
  for (const r of raw || []) {
    const w = toWord(r.label, r.index ?? -1);
    if (w && !out.some(o => o.word === w.word)) out.push({ ...w, score: r.score, label: r.label });
  }
  return out;
}
