// Texto a pictogramas: el adulto escribe (o dicta con el micrófono del teclado) y la app lo muestra con pictogramas
// y lo lee. Sirve para hablarle a la persona en su propio sistema de comunicación (modelado).
import { h, toast, pageHeader } from '../core/ui.js';
import { store } from '../core/store.js';
import { speech } from '../core/speech.js';
import { pictoImage } from '../core/picto.js';
import { bundledKeys, search } from '../core/arasaac.js';
import { buildDict, textToPictos } from '../core/text2picto.js';
import { saveFile } from '../core/native.js';

let lastText = '';
// Otra pantalla (p. ej. el asistente IA) puede dejar preparado el texto que se mostrará al abrir esta.
export function setText(t) { lastText = String(t || '').slice(0, 400); }
const EXAMPLES = ['Ponte los zapatos, nos vamos al parque', 'Primero comer y después jugar', '¿Quieres agua o zumo?', 'Lávate las manos'];

// Celda de una palabra: pictograma (si lo hay) y la palabra debajo. Al tocarla se oye.
export function wordCell(tok, s, extraImg) {
  const img = extraImg ? h('span', { class: 'pimg' }, h('img', { src: extraImg, alt: '' })) : tok.entry ? pictoImage(tok.entry) : h('span', { class: 'pimg empty' });
  return h('button', { type: 'button', class: 't2p-cell' + (tok.glue ? ' glue' : '') + (tok.entry || extraImg ? '' : ' none'), 'aria-label': tok.text,
    onclick: () => speech.speak(tok.text.replace(/[¿?¡!.,;:]/g, ''), s) }, img, h('span', { class: 't2p-word', text: tok.text }));
}
export const dictForProfile = () => buildDict(store.data.board, bundledKeys());

export function render(root) {
  const s = store.settings;
  const ta = h('textarea', { rows: 3, maxlength: 400, value: lastText, 'aria-label': 'Texto para convertir', placeholder: 'Escribe una frase. Con el micrófono del teclado también puedes dictarla.' });
  ta.value = lastText;
  const out = h('div', { class: 't2p', 'aria-live': 'polite' });
  const info = h('p', { class: 'muted' });
  const tools = h('div', { class: 'row' });
  let toks = [], found = {};
  function convert() {
    lastText = ta.value.trim(); found = {};
    toks = lastText ? textToPictos(lastText, dictForProfile()) : [];
    draw();
  }
  function draw() {
    out.replaceChildren(...toks.map((t, i) => wordCell(t, s, found[i])));
    const missing = toks.filter((t, i) => !t.entry && !t.glue && !found[i]).length;
    info.textContent = toks.length ? (toks.length - missing) + ' de ' + toks.length + ' palabras con pictograma' + (missing ? '. Las que no tienen se muestran solo con texto.' : '.') : '';
    tools.replaceChildren(...(toks.length ? [
      h('button', { type: 'button', class: 'btn primary', text: '🔊 Leer', onclick: () => speech.speak(lastText, s) }),
      h('button', { type: 'button', class: 'btn', text: '⛶ Pantalla completa', onclick: () => { out.classList.add('big'); out.requestFullscreen?.().catch(() => {}); } }),
      h('button', { type: 'button', class: 'btn', text: '📤 Compartir imagen', onclick: share }),
      missing && navigator.onLine !== false ? h('button', { type: 'button', class: 'btn', text: '🔎 Buscar las que faltan en ARASAAC', onclick: findMissing }) : null
    ] : []).filter(Boolean));
  }
  async function findMissing(e) {
    const btn = e.currentTarget; btn.disabled = true; let n = 0;
    try {
      for (const [i, t] of toks.entries()) {
        if (t.entry || t.glue || found[i]) continue;
        const r = await search(t.text.replace(/[¿?¡!.,;:]/g, ''));
        if (r[0]) { found[i] = r[0].thumb; n++; }
      }
      toast(n ? 'Encontrados ' + n + ' pictogramas más.' : 'ARASAAC no tiene pictograma para esas palabras.');
    } catch { toast('Sin conexión con ARASAAC. Las palabras se quedan con texto.', 'warn'); }
    draw();
  }
  async function share() {
    const items = toks.filter(t => t.entry).map(t => ({ ...t.entry, label: t.text.replace(/[¿?¡!.,;:]/g, '') }));
    if (!items.length) return toast('No hay pictogramas que compartir.', 'warn');
    const { renderSheets } = await import('./print.js');
    const [img] = await renderSheets(lastText.slice(0, 60), items, { cols: Math.min(5, Math.max(3, items.length)), compact: true, colors: s.fitzgerald });
    try { await saveFile('pictomaru-frase.jpg', img.bytes, 'image/jpeg'); } catch (err) { if (!/cancel/i.test(err?.message || '')) toast('No se pudo crear la imagen.', 'error'); }
  }
  const onFs = () => { if (!document.fullscreenElement) out.classList.remove('big'); };
  document.addEventListener('fullscreenchange', onFs);
  out.addEventListener('click', e => { if (out.classList.contains('big') && e.target === out) document.exitFullscreen?.().catch(() => {}); });
  root.append(pageHeader('Texto a pictogramas', 'Escribe lo que quieres decirle y enséñaselo con pictogramas'),
    h('div', { class: 'card stack' }, ta,
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn primary big', text: '🧩 Convertir', onclick: convert }),
        ...EXAMPLES.map(x => h('button', { type: 'button', class: 'btn small', text: x, onclick: () => { ta.value = x; convert(); } })))),
    out, info, tools);
  if (lastText) convert();
  return () => { document.removeEventListener('fullscreenchange', onFs); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); };
}
