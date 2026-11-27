// Idiomas de comunicación: voz, búsqueda de pictogramas en ARASAAC y vocabulario núcleo traducido.
// La interfaz para adultos sigue en español. Los pictogramas no cambian (se buscan por la palabra clave en español).
export const LANGS = {
  es: { name: 'Español', tts: 'es-ES' }, ca: { name: 'Català', tts: 'ca-ES' }, gl: { name: 'Galego', tts: 'gl-ES' },
  eu: { name: 'Euskara', tts: 'eu-ES' }, en: { name: 'English', tts: 'en-GB' }
};
// Vocabulario núcleo: etiqueta en español → [català, galego, euskara, english]. null = se deja como está.
const CORE = {
  'Yo': ['Jo', 'Eu', 'Ni', 'I'], 'Querer': ['Voler', 'Querer', 'Nahi izan', 'Want'], 'Más': ['Més', 'Máis', 'Gehiago', 'More'], 'No': ['No', 'Non', 'Ez', 'No'],
  'Ayudar': ['Ajudar', 'Axudar', 'Lagundu', 'Help'], 'Parar': ['Parar', 'Parar', 'Gelditu', 'Stop'], 'Tú': ['Tu', 'Ti', 'Zu', 'You'], 'Ir': ['Anar', 'Ir', 'Joan', 'Go'],
  'Gustar': ['Agradar', 'Gustar', 'Gustatu', 'Like'], 'Comer': ['Menjar', 'Comer', 'Jan', 'Eat'], 'Beber': ['Beure', 'Beber', 'Edan', 'Drink'], 'Jugar': ['Jugar', 'Xogar', 'Jolastu', 'Play'],
  'Sí': ['Sí', 'Si', 'Bai', 'Yes'], 'Hola': ['Hola', 'Ola', 'Kaixo', 'Hello'], 'Gracias': ['Gràcies', 'Grazas', 'Eskerrik asko', 'Thank you'], 'Otra vez': ['Una altra vegada', 'Outra vez', 'Berriro', 'Again'],
  'Eso': ['Això', 'Iso', 'Hori', 'That'], 'Mío': ['Meu', 'Meu', 'Nirea', 'Mine'], 'Bien': ['Bé', 'Ben', 'Ondo', 'Good'], 'Mal': ['Malament', 'Mal', 'Gaizki', 'Bad'],
  'El': ['El', 'O', null, 'The'], 'La': ['La', 'A', null, 'The'], 'A': ['A', 'A', null, 'To'], 'De': ['De', 'De', null, 'Of'],
  'Tener': ['Tenir', 'Ter', 'Eduki', 'Have'], 'Hacer': ['Fer', 'Facer', 'Egin', 'Do'], 'Estar': ['Estar', 'Estar', 'Egon', 'Be'], 'Ser': ['Ser', 'Ser', 'Izan', 'Be'],
  'Ver': ['Veure', 'Ver', 'Ikusi', 'See'], 'Decir': ['Dir', 'Dicir', 'Esan', 'Say'], 'Qué': ['Què', 'Que', 'Zer', 'What'], 'Dónde': ['On', 'Onde', 'Non', 'Where'],
  'Aquí': ['Aquí', 'Aquí', 'Hemen', 'Here'], 'Poder': ['Poder', 'Poder', 'Ahal izan', 'Can'], 'Necesitar': ['Necessitar', 'Necesitar', 'Behar izan', 'Need'], 'Terminar': ['Acabar', 'Rematar', 'Bukatu', 'Finish'],
  'Él': ['Ell', 'El', 'Hura', 'He'], 'Ella': ['Ella', 'Ela', 'Hura', 'She'], 'Nosotros': ['Nosaltres', 'Nós', 'Gu', 'We'], 'Vosotros': ['Vosaltres', 'Vós', 'Zuek', 'You all'],
  'Ellos': ['Ells', 'Eles', 'Haiek', 'They'], 'Y': ['I', 'E', 'Eta', 'And'], 'Grande': ['Gran', 'Grande', 'Handia', 'Big'], 'Pequeño': ['Petit', 'Pequeno', 'Txikia', 'Small'],
  'Cuándo': ['Quan', 'Cando', 'Noiz', 'When'], 'Quién': ['Qui', 'Quen', 'Nor', 'Who'], 'Con': ['Amb', 'Con', null, 'With'], 'Para': ['Per a', 'Para', null, 'For']
};
const IDX = { ca: 0, gl: 1, eu: 2, en: 3 };
const QUESTIONS = new Set(['Qué', 'Dónde', 'Cuándo', 'Quién']);
// Traduce las palabras del núcleo que no se han personalizado (su etiqueta es la de algún idioma). Devuelve cuántas cambió.
export function translateCore(board, lang) {
  const core = board.find(c => c.core);
  if (!core) return 0;
  let n = 0;
  for (const it of core.items) {
    const es = Object.keys(CORE).find(k => k === it.label || CORE[k].includes(it.label));
    if (!es) continue;
    const label = lang === 'es' ? es : CORE[es][IDX[lang]] ?? es;
    if (label === it.label) continue;
    const q = QUESTIONS.has(es);
    it.label = label;
    it.text = lang === 'es' ? (q ? '¿' + es.toLowerCase() + '?' : es.toLowerCase()) : label.toLowerCase() + (q ? '?' : '');
    n++;
  }
  return n;
}
