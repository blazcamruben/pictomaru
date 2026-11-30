// Texto → pictogramas, sin conexión. Busca cada palabra (o grupo de hasta 4 palabras) en el vocabulario del perfil
// y en los pictogramas incluidos en la app. Reconoce plurales, verbos conjugados, gerundios, participios e
// imperativos con pronombre («ponte», «lávate las manos»). Lo que no encuentra se muestra solo como texto.
import { conjugate } from './morphology.js';
import { slug } from '../data/defaults.js';

export const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
// Palabras de unión: se muestran pequeñas, sin pictograma (salvo que el vocabulario tenga una propia).
const GLUE = new Set(['nos', 'me', 'te', 'os', 'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'de', 'del', 'al', 'a', 'y', 'e', 'o', 'que', 'en', 'por', 'se', 'lo', 'le', 'les', 'su', 'sus', 'mi', 'mis', 'tu', 'tus']);
// Imperativos irregulares de «tú» (también con pronombre: «ponte», «vete», «dime»).
const IMP = { pon: 'poner', ven: 'venir', sal: 'salir', ten: 'tener', haz: 'hacer', di: 'decir', ve: 'ir', vete: 'ir', se: 'ser', vamos: 'ir' };
const CLITICS = ['selo', 'sela', 'melo', 'tela', 'telo', 'nos', 'los', 'las', 'les', 'me', 'te', 'se', 'lo', 'la', 'le'];

// Infinitivos posibles para una forma verbal (normalizada, sin tildes).
export function verbCandidates(w) {
  const out = new Set();
  const add = s => { if (s && s.length >= 2) out.add(s); };
  const forms = [w];
  for (const c of CLITICS) if (w.endsWith(c) && w.length - c.length >= 3) forms.push(w.slice(0, -c.length));
  for (const f of forms) {
    if (IMP[f]) add(IMP[f]);
    if (/(ar|er|ir)$/.test(f)) add(f);
    let m;
    if ((m = f.match(/^(.+)ando$/))) add(m[1] + 'ar');
    if ((m = f.match(/^(.+)(iendo|yendo)$/))) { add(m[1] + 'er'); add(m[1] + 'ir'); }
    if ((m = f.match(/^(.+)(ado|ada|ados|adas)$/))) add(m[1] + 'ar');
    if ((m = f.match(/^(.+)(ido|ida|idos|idas)$/))) { add(m[1] + 'er'); add(m[1] + 'ir'); }
    // Presente e imperativo regulares: quito la terminación y pruebo las tres conjugaciones.
    for (const end of ['amos', 'emos', 'imos', 'ais', 'eis', 'is', 'as', 'es', 'an', 'en', 'o', 'a', 'e', 'ad', 'ed', 'id'])
      if (f.endsWith(end) && f.length - end.length >= 2) { const st = f.slice(0, -end.length); add(st + 'ar'); add(st + 'er'); add(st + 'ir'); }
  }
  return [...out];
}

// Diccionario: forma normalizada → entrada {label, emoji, kw, img, pos}. Los verbos añaden todas sus formas de presente.
export function buildDict(board = [], bundledKeys = []) {
  const dict = new Map(), verbs = new Map();
  const put = (k, e, strong) => { if (k && (strong || !dict.has(k))) dict.set(k, e); };
  for (const kw of bundledKeys) { const k = norm(kw.replace(/-/g, ' ')); put(k, { label: k, emoji: '', kw, img: '' }); }
  for (const c of board) for (const it of (c.items || [])) {
    if (it.hidden || !it.label) continue;
    const e = { label: it.label, emoji: it.emoji || '', kw: it.kw || '', img: it.img || '', pos: it.pos || '' };
    const k = norm(it.label); put(k, e, true);
    if (it.kw) put(norm(it.kw), e, false);
    const inf = k.split(' ')[0];
    if (/(ar|er|ir)$/.test(inf) && (it.pos === 'verbo' || k.split(' ').length === 1)) {
      verbs.set(inf, e);
      for (let p = 0; p < 6; p++) { const f = conjugate(inf, p); if (f) put(norm(f), e, false); }
    }
  }
  return { dict, verbs };
}

function lookup(word, { dict, verbs }) {
  if (dict.has(word)) return dict.get(word);
  for (const w of [word.replace(/es$/, ''), word.replace(/s$/, '')]) if (w !== word && w.length > 2 && dict.has(w)) return dict.get(w);
  for (const v of verbCandidates(word)) { if (verbs.has(v)) return verbs.get(v); if (dict.has(v)) return dict.get(v); }
  return null;
}

// Devuelve [{text, entry|null, glue}] conservando las palabras originales (para leerlas tal cual).
export function textToPictos(text, d) {
  const raw = String(text).split(/\s+/).filter(Boolean);
  const words = raw.map(norm);
  const out = [];
  for (let i = 0; i < raw.length;) {
    let done = false;
    for (let n = Math.min(4, raw.length - i); n >= 2 && !done; n--) {
      const rest = words.slice(i + 1, i + n).join(' ');
      // La frase tal cual, o con el primer verbo en infinitivo («lávate las manos» → «lavarse las manos»).
      const keys = [words.slice(i, i + n).join(' '), ...verbCandidates(words[i]).flatMap(v => [v, v + 'se', v + 'me']).map(v => v + ' ' + rest)];
      const k = keys.find(x => d.dict.has(x));
      if (k) { out.push({ text: raw.slice(i, i + n).join(' '), entry: d.dict.get(k), glue: false }); i += n; done = true; }
    }
    if (done) continue;
    const w = words[i];
    // Una palabra de unión solo lleva pictograma si coincide también con tildes («el» no es «él»).
    const exact = raw[i].toLowerCase().replace(/[^a-záéíóúüñ0-9]/g, ''), ge = d.dict.get(w);
    const entry = w ? (GLUE.has(w) ? (ge && (ge.img || ge.emoji) && ge.label.toLowerCase() === exact ? ge : null) : lookup(w, d)) : null;
    out.push({ text: raw[i], entry, glue: !entry && GLUE.has(w) });
    i++;
  }
  return out;
}
export const bundledKeysFrom = manifestItems => Object.keys(manifestItems || {}).map(k => slug(k));
