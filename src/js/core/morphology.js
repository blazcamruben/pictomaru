// Morfología básica del español, sin conexión: conjuga en presente el primer verbo que sigue a un pronombre.
//   yo + querer + agua      → «yo quiero agua»
//   tú + no + ir            → «tú no vas»
//   yo + gustar + jugar     → «me gusta jugar»   (verbos como gustar llevan pronombre átono)
//   yo + querer + comer     → «yo quiero comer»  (el segundo verbo queda en infinitivo)
// Solo se transforma un verbo marcado como tal (pos === 'verbo') o conocido; si no, se deja igual.
const PRON = { yo: 0, 'tú': 1, 'él': 2, ella: 2, usted: 2, nosotros: 3, nosotras: 3, vosotros: 4, vosotras: 4, ellos: 5, ellas: 5, ustedes: 5 };
const CLITIC = ['me', 'te', 'le', 'nos', 'os', 'les'];
const IRR = {
  ser: ['soy', 'eres', 'es', 'somos', 'sois', 'son'], estar: ['estoy', 'estás', 'está', 'estamos', 'estáis', 'están'],
  ir: ['voy', 'vas', 'va', 'vamos', 'vais', 'van'], tener: ['tengo', 'tienes', 'tiene', 'tenemos', 'tenéis', 'tienen'],
  hacer: ['hago', 'haces', 'hace', 'hacemos', 'hacéis', 'hacen'], querer: ['quiero', 'quieres', 'quiere', 'queremos', 'queréis', 'quieren'],
  poder: ['puedo', 'puedes', 'puede', 'podemos', 'podéis', 'pueden'], ver: ['veo', 'ves', 've', 'vemos', 'veis', 'ven'],
  jugar: ['juego', 'juegas', 'juega', 'jugamos', 'jugáis', 'juegan'], dormir: ['duermo', 'duermes', 'duerme', 'dormimos', 'dormís', 'duermen'],
  salir: ['salgo', 'sales', 'sale', 'salimos', 'salís', 'salen'], venir: ['vengo', 'vienes', 'viene', 'venimos', 'venís', 'vienen'],
  decir: ['digo', 'dices', 'dice', 'decimos', 'decís', 'dicen'], dar: ['doy', 'das', 'da', 'damos', 'dais', 'dan'],
  saber: ['sé', 'sabes', 'sabe', 'sabemos', 'sabéis', 'saben'], coger: ['cojo', 'coges', 'coge', 'cogemos', 'cogéis', 'cogen'],
  poner: ['pongo', 'pones', 'pone', 'ponemos', 'ponéis', 'ponen'], 'oír': ['oigo', 'oyes', 'oye', 'oímos', 'oís', 'oyen'],
  pedir: ['pido', 'pides', 'pide', 'pedimos', 'pedís', 'piden'], vestir: ['visto', 'vistes', 'viste', 'vestimos', 'vestís', 'visten'],
  sentir: ['siento', 'sientes', 'siente', 'sentimos', 'sentís', 'sienten'], pensar: ['pienso', 'piensas', 'piensa', 'pensamos', 'pensáis', 'piensan'],
  volver: ['vuelvo', 'vuelves', 'vuelve', 'volvemos', 'volvéis', 'vuelven'], cerrar: ['cierro', 'cierras', 'cierra', 'cerramos', 'cerráis', 'cierran'],
  empezar: ['empiezo', 'empiezas', 'empieza', 'empezamos', 'empezáis', 'empiezan'], encontrar: ['encuentro', 'encuentras', 'encuentra', 'encontramos', 'encontráis', 'encuentran'],
  merendar: ['meriendo', 'meriendas', 'merienda', 'merendamos', 'merendáis', 'meriendan'], conocer: ['conozco', 'conoces', 'conoce', 'conocemos', 'conocéis', 'conocen'],
  traer: ['traigo', 'traes', 'trae', 'traemos', 'traéis', 'traen'], 'reír': ['río', 'ríes', 'ríe', 'reímos', 'reís', 'ríen'],
  'sonreír': ['sonrío', 'sonríes', 'sonríe', 'sonreímos', 'sonreís', 'sonríen'], llover: ['llueve', 'llueve', 'llueve', 'llueve', 'llueve', 'llueve']
};
// Verbos con construcción tipo «gustar»: pronombre átono + 3.ª persona.
const GUSTAR = { gustar: 'gusta', encantar: 'encanta', doler: 'duele', molestar: 'molesta', apetecer: 'apetece', importar: 'importa' };
const END = { ar: ['o', 'as', 'a', 'amos', 'áis', 'an'], er: ['o', 'es', 'e', 'emos', 'éis', 'en'], ir: ['o', 'es', 'e', 'imos', 'ís', 'en'] };

export function conjugate(inf, person) {
  inf = inf.toLowerCase();
  if (IRR[inf]) return IRR[inf][person];
  const m = inf.match(/^(.+)(ar|er|ir)$/);
  if (!m) return null;
  return m[1] + END[m[2]][person];
}
const isInfinitive = w => /^[a-záéíóúñ]*(ar|er|ir|ír)$/i.test(w);

// words: [{text, pos}] → array de textos conjugados (misma longitud; vacío si una palabra se funde con otra).
export function inflect(words) {
  const out = words.map(w => w.text);
  for (let i = 0; i < words.length; i++) {
    const p = PRON[String(words[i].text).toLowerCase().trim()];
    if (p === undefined) continue;
    // Orden anómalo (dos pronombres seguidos): mejor dejar el infinitivo que generar un error visible.
    if (i > 0 && PRON[String(words[i - 1].text).toLowerCase().trim()] !== undefined) continue;
    let j = i + 1, neg = false;
    if (words[j] && /^no$/i.test(words[j].text.trim())) { neg = true; j++; }
    const w = words[j]; if (!w) continue;
    const [first, ...rest] = String(w.text).trim().split(/\s+/);
    const low = first.toLowerCase();
    if (!(w.pos === 'verbo' || IRR[low] || GUSTAR[low]) || !isInfinitive(low)) continue;
    if (GUSTAR[low]) {
      // «yo gustar X» → «me gusta X»; «yo no gustar» → «no me gusta»
      out[i] = (neg ? 'no ' : '') + CLITIC[p] + ' ' + GUSTAR[low] + (rest.length ? ' ' + rest.join(' ') : '');
      if (neg) out[i + 1] = '';
      out[j] = '';
      continue;
    }
    const form = conjugate(low, p);
    if (form) out[j] = [first[0] === first[0].toUpperCase() ? form[0].toUpperCase() + form.slice(1) : form, ...rest].join(' ');
  }
  return out;
}
export const joinWords = parts => parts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
