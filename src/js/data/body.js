// «¿Dónde me duele?»: partes del cuerpo, dibujos y frase. Los dibujos son propios. No se dice derecha o izquierda, porque
// la figura está de frente y se presta a confusión: queda marcado el punto tocado y el adulto lo confirma.
export const PARTS = {
  cabeza: ['la cabeza'], cuello: ['el cuello'], pecho: ['el pecho'], barriga: ['la barriga'], intimas: ['las partes íntimas', true], brazo: ['el brazo', false, 'los dos brazos'], mano: ['la mano', false, 'las dos manos'],
  pierna: ['la pierna', false, 'las dos piernas'], rodilla: ['la rodilla', false, 'las dos rodillas'], pie: ['el pie', false, 'los dos pies'], ojo: ['el ojo', false, 'los dos ojos'], oido: ['el oído', false, 'los dos oídos'],
  nariz: ['la nariz'], dientes: ['los dientes', true], boca: ['la boca'], garganta: ['la garganta'], espalda: ['la espalda'], riñones: ['la parte baja de la espalda'], culo: ['el culo']
};
const pair = (id, part, x, y, w, hh, W = 240) => [[id + '1', part, x, y, w, hh], [id + '2', part, W - x - w, y, w, hh]];
const LIMBS = v => [...pair(v + 'brazo', 'brazo', 26, 116, 44, 78), ...pair(v + 'mano', 'mano', 12, 198, 46, 42)];
// Cada punto: id, parte, x, y, ancho, alto (en las unidades del dibujo).
export const VIEWS = {
  cuerpo: { label: '🧍 Cuerpo', h: 420, spots: [['cabeza', 'cabeza', 80, 6, 80, 66], ['cuello', 'cuello', 94, 76, 52, 36], ['pecho', 'pecho', 76, 116, 88, 42], ['barriga', 'barriga', 76, 162, 88, 42], ['intimas', 'intimas', 90, 208, 60, 34],
    ...LIMBS(''), ...pair('pierna', 'pierna', 70, 246, 46, 42), ...pair('rodilla', 'rodilla', 70, 292, 46, 36), ...pair('espinilla', 'pierna', 70, 332, 46, 40), ...pair('pie', 'pie', 62, 376, 54, 38)] },
  cara: { label: '🙂 Cara', h: 300, spots: [['frente', 'cabeza', 66, 12, 108, 56], ...pair('ojo', 'ojo', 62, 82, 48, 40), ...pair('oido', 'oido', 2, 92, 46, 56), ['nariz', 'nariz', 97, 122, 46, 38], ['dientes', 'dientes', 78, 164, 84, 34], ['boca', 'boca', 78, 202, 84, 34], ['garganta', 'garganta', 84, 256, 72, 40]] },
  espalda: { label: '🔙 Espalda', h: 420, spots: [['nuca', 'cabeza', 80, 6, 80, 66], ['ecuello', 'cuello', 94, 76, 52, 36], ['espalda', 'espalda', 76, 116, 88, 46], ['rinones', 'riñones', 76, 166, 88, 38], ['culo', 'culo', 72, 208, 96, 36],
    ...LIMBS('e'), ...pair('epierna', 'pierna', 70, 248, 46, 60), ...pair('egemelo', 'pierna', 70, 312, 46, 60), ...pair('epie', 'pie', 62, 376, 54, 38)] }
};
export const SPOTS = Object.fromEntries(Object.entries(VIEWS).flatMap(([view, v]) => v.spots.map(s => [s[0], { view, part: s[1] }])));
export const LEVELS = [['Muy poco', '🙂', 'muy poco'], ['Un poco', '😐', 'un poco'], ['Bastante', '😟', 'bastante'], ['Mucho', '😣', 'mucho'], ['Muchísimo', '😭', 'muchísimo']];
export const KINDS = [['pinchazos', 'Pinchazos', '📌', 'Siento pinchazos'], ['quema', 'Quema', '🔥', 'Siento que quema'], ['picor', 'Picor', '🐜', 'Siento picor'], ['presion', 'Aprieta', '🗜️', 'Siento que aprieta'], ['golpes', 'Golpes', '🥁', 'Siento como golpes'], ['nose', 'No sé', '❓', 'No sé explicar cómo es']];
// Lo que se dice: «Me duelen mucho la barriga y los dos brazos. Siento pinchazos.»
export function painText({ spots = [], level = 0, kind = '' }) {
  const n = {}; for (const s of spots) { const p = SPOTS[s]?.part; if (p) (n[p] ||= new Set()).add(s); }
  const names = Object.entries(n).map(([p, set]) => {
    const both = PARTS[p][2] && [...set].some(s => s.endsWith('1')) && [...set].some(s => s.endsWith('2')); return { text: both ? PARTS[p][2] : PARTS[p][0], many: both || !!PARTS[p][1] };
  });
  if (!names.length) return '';
  const list = names.map(x => x.text), verb = names.length > 1 || names[0].many ? 'Me duelen' : 'Me duele';
  return verb + (level ? ' ' + LEVELS[level - 1][2] : '') + ' ' + (list.length > 1 ? list.slice(0, -1).join(', ') + ' y ' + list.at(-1) : list[0]) + '.' + (kind ? ' ' + (KINDS.find(k => k[0] === kind)?.[3] || '') + '.' : '');
}
