// Direcciones de las etiquetas NFC. Una etiqueta la puede escribir cualquiera, así que lo que trae es solo un dato: abre
// una pantalla del alumno de esta lista o dice una frase corta. Nunca entra en los espacios de adultos ni cambia nada.
const BASE = 'pictomaru://etiqueta/';
export const TAG_SCREENS = [['communicate', '💬 Comunicar'], ['help', '🆘 Pedir ayuda'], ['pain', '🤕 ¿Dónde me duele?'], ['agenda', '📅 Agenda'], ['routines', '🪜 Rutinas'], ['emotions', '😊 Emociones'], ['calm', '🧘 Calma'], ['timer', '⏳ Temporizador'], ['choices', '↔️ Elegir'], ['games', '🧩 Juegos'], ['tales', '📚 Cuentos']];
const ID = /^[\w-]{1,80}$/, enc = encodeURIComponent, tidy = (s, n) => [...String(s || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim()].slice(0, n).join('');
export function buildTag({ kind, id = '', name = '', text = '' }) {
  if (kind === 'say') { const t = tidy(text, 80); return t ? BASE + 'say?t=' + enc(t) : ''; }
  if (kind === 'open') return TAG_SCREENS.some(s => s[0] === id) ? BASE + 'open/' + id : '';
  if ((kind === 'routine' || kind === 'story') && ID.test(id)) return BASE + kind + '/' + id + '?n=' + enc(tidy(name, 24));
  return '';
}
export function parseTag(uri) {
  if (typeof uri !== 'string' || uri.length > 600 || !uri.startsWith(BASE)) return null;
  try {
    const [path, q = ''] = uri.slice(BASE.length).split('?'), [kind, id = '', extra] = path.split('/'), v = new URLSearchParams(q); if (extra !== undefined) return null;
    if (kind === 'say') { const text = tidy(v.get('t'), 80); return text ? { kind, text } : null; }
    if (kind === 'open') return TAG_SCREENS.some(s => s[0] === id) ? { kind, id } : null;
    return (kind === 'routine' || kind === 'story') && ID.test(id) ? { kind, id, name: tidy(v.get('n'), 24) } : null;
  } catch { return null; }
}
// Pantalla a la que lleva, según lo que tenga el perfil abierto. En otra tablet la misma rutina puede tener otro
// identificador: entonces se busca la compartida o la que se llama igual.
export function tagRoute(tag, d) {
  if (tag.kind === 'open') return tag.id;
  const list = tag.kind === 'routine' ? d.routines : d.stories, nameOf = x => tidy(x.name || x.title, 24);
  const x = list.find(r => r.id === tag.id) || list.find(r => r.shared === tag.id) || (tag.name && list.find(r => nameOf(r) === tag.name));
  return x ? (tag.kind === 'routine' ? 'routines/play/' : 'stories/read/') + x.id : '';
}
