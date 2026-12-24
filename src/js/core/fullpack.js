// «Descargar todo»: con un solo botón se descarga lo que la app usa sin internet y no va dentro de la APK:
// la voz natural (63 MB), el reconocimiento de objetos (4 MB), el dictado por voz (250 MB) y, si se elige, el
// Asistente IA (1,3 GB). Cada parte se guarda en la tablet; si una falla, se sigue con las demás.
import { h, modal, toast } from './ui.js';
import { store } from './store.js';

// Partes: id, nombre, MB, ¿está ya?, ¿se puede en esta copia?, descargar(onProgress 0..1)
async function parts() {
  const piper = await import('./piper.js'), vision = await import('./vision.js'), dict = await import('./dictation.js'), ai = await import('./ai.js');
  return [
    { id: 'voz', name: '🗣️ Voz natural con IA', mb: piper.VOICE_MB, done: await piper.piperAvailable(), can: await piper.piperDownloadable(), get: p => piper.piperDownload(x => p(x / 100)) },
    { id: 'ver', name: '📷 Apunta y aprende', mb: vision.MODEL.mb, done: vision.ready(), can: await vision.available(), get: p => vision.prepare(p) },
    { id: 'dictado', name: '🎙️ Dictado por voz', mb: 250, done: dict.ready(), can: !!(await dict.available()), get: p => dict.prepare(p) },
    { id: 'ia', name: '🤖 Asistente IA', mb: 1280, done: ai.modelReady(), can: await ai.engineAvailable(), optional: true, get: p => ai.download('normal', p) }
  ];
}
export async function status() { return (await parts()).map(({ get, ...x }) => x); }
export async function missing(withAI = false) { return (await parts()).filter(x => x.can && !x.done && (withAI || !x.optional)); }

// Ventana con la lista y el progreso de cada parte.
export async function openDialog({ first = false } = {}) {
  const list = await parts(), usable = list.filter(x => x.can);
  if (!usable.length) return toast('Esta copia de la app (ligera) no puede descargar estas partes.', 'warn');
  const aiBox = h('input', { type: 'checkbox' });
  const rows = new Map(usable.map(x => [x.id, h('li', { class: 'pack-row' }, h('span', { class: 'grow', text: x.name + ' · ' + x.mb + ' MB' }), h('strong', { class: 'pack-state', text: x.done ? '✅ Ya está' : 'Falta' }))]));
  const total = () => usable.filter(x => !x.done && (!x.optional || aiBox.checked)).reduce((a, x) => a + x.mb, 0);
  const sum = h('p', { class: 'muted' });
  const paint = () => { sum.textContent = total() ? 'Se descargarán unos ' + total() + ' MB. Mejor con wifi. Después todo funciona sin internet.' : 'Ya está todo descargado en esta tablet.'; };
  aiBox.onchange = paint; paint();
  const hasAI = usable.some(x => x.optional && !x.done);
  const go = await modal(first ? '📦 Descargar la app entera' : '📦 Descargar todo', h('div', { class: 'stack' },
    h('p', { text: 'PICTOMARU se instala ligera para que la descarga sea rápida. Aquí se baja de una vez todo lo demás para usarlo sin internet:' }),
    h('ul', { class: 'pack-list' }, ...rows.values()),
    hasAI ? h('label', { class: 'switch' }, aiBox, h('span', { class: 'switch-ui', 'aria-hidden': 'true' }), h('span', { text: 'Incluir también el Asistente IA (1,3 GB; necesita una tablet con 4 GB de memoria o más)' })) : '',
    sum), [{ label: first ? 'Ahora no' : 'Cancelar', value: null }, { label: '⬇️ Descargar todo', value: 'ok', kind: 'primary' }]);
  if (first) { store.meta.fullPackAsked = true; await store.saveMeta(); }
  if (go !== 'ok') { if (first) toast('Puedes hacerlo cuando quieras en Ajustes → Copias y descargas → «Descargar todo».'); return false; }
  return run(usable.filter(x => !x.done && (!x.optional || aiBox.checked)));
}

// Descarga una tras otra, con una barra de progreso fija abajo.
async function run(todo) {
  if (!todo.length) { toast('Ya está todo descargado.'); return true; }
  const bar = h('div', { class: 'toast pack-bar', role: 'status', 'aria-live': 'polite' }); document.body.append(bar);
  const ok = [], bad = [];
  try {
    for (const [i, x] of todo.entries()) {
      bar.textContent = (i + 1) + ' de ' + todo.length + ' · ' + x.name + '… 0 %';
      try { await x.get(p => { bar.textContent = (i + 1) + ' de ' + todo.length + ' · ' + x.name + '… ' + Math.min(100, Math.round(p * 100)) + ' %'; }); ok.push(x.name); }
      catch (e) { bad.push(x.name + ' (' + (e?.message || 'error') + ')'); }
    }
  } finally { bar.remove(); }
  if (bad.length) toast('Descargado: ' + (ok.join(', ') || 'nada') + '. No se pudo: ' + bad.join('; ') + '. Puedes volver a intentarlo en Ajustes.', 'warn');
  else toast('¡Listo! Ya está todo en la tablet y funciona sin internet.');
  return !bad.length;
}
