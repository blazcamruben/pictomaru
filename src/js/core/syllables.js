// División en sílabas del español (ortográfica), suficiente para palabras de uso diario en juegos de lectura.
// Reglas: grupos consonánticos inseparables (pl, br, tr, ch, ll, rr…), diptongos con vocal débil átona (i, u, ü)
// y hiatos entre vocales fuertes (a, e, o) o con débil acentuada (í, ú).
const V = 'aeiouáéíóúü', STRONG = 'aeoáéóíú', CLUSTERS = ['pl', 'pr', 'bl', 'br', 'cl', 'cr', 'dr', 'tr', 'fl', 'fr', 'gl', 'gr', 'kl', 'kr', 'ch', 'll', 'rr', 'tl'];
const vowel = (w, i) => V.includes(w[i]) || (w[i] === 'y' && i === w.length - 1 && i > 0);
const hiatus = (a, b) => (STRONG.includes(a) && STRONG.includes(b)) || 'íú'.includes(a) || 'íú'.includes(b);
export function syllables(word) {
  const w = String(word || '').toLowerCase().trim();
  if (!w || /[^a-záéíóúüñ]/.test(w)) return w ? [w] : [];
  const nuclei = [];   // [inicio, fin] de cada núcleo vocálico
  for (let i = 0; i < w.length;) {
    if (!vowel(w, i)) { i++; continue; }
    let j = i;
    while (j + 1 < w.length && vowel(w, j + 1) && !hiatus(w[j], w[j + 1])) j++;
    nuclei.push([i, j]); i = j + 1;
  }
  if (nuclei.length < 2) return [w];
  const cuts = [];
  for (let k = 0; k < nuclei.length - 1; k++) {
    const a = nuclei[k][1] + 1, b = nuclei[k + 1][0];   // consonantes entre núcleos: w.slice(a, b)
    const cons = w.slice(a, b);
    let cut;
    if (cons.length === 0) cut = a;
    else if (cons.length === 1) cut = a;
    else if (cons.length === 2) cut = CLUSTERS.includes(cons) ? a : a + 1;
    else if (cons.length === 3) cut = CLUSTERS.includes(cons.slice(1)) ? a + 1 : a + 2;
    else cut = CLUSTERS.includes(cons.slice(2)) ? a + 2 : a + 3;
    cuts.push(cut);
  }
  const out = []; let prev = 0;
  for (const c of cuts) { out.push(w.slice(prev, c)); prev = c; }
  out.push(w.slice(prev));
  return out;
}
