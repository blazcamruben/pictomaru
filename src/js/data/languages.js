// Idiomas de comunicación: voz, búsqueda de pictogramas en ARASAAC y vocabulario núcleo traducido.
// La interfaz para adultos sigue en español. Los pictogramas no cambian (se buscan por la palabra clave en español).
export const LANGS = {
  es: { name: 'Español', tts: 'es-ES' }, ca: { name: 'Català', tts: 'ca-ES' }, gl: { name: 'Galego', tts: 'gl-ES' },
  eu: { name: 'Euskara', tts: 'eu-ES' }, en: { name: 'English', tts: 'en-GB' },
  fr: { name: 'Français', tts: 'fr-FR' }, pt: { name: 'Português', tts: 'pt-PT' }, ro: { name: 'Română', tts: 'ro-RO' },
  ar: { name: 'العربية (árabe)', tts: 'ar', rtl: true }, uk: { name: 'Українська (ucraniano)', tts: 'uk-UA' }
};
// Vocabulario núcleo: etiqueta en español → [català, galego, euskara, english, français, português, română, العربية, українська]. null = se deja como está.
const CORE = {
  'Yo': ['Jo', 'Eu', 'Ni', 'I', 'Je', 'Eu', 'Eu', 'أنا', 'Я'], 'Querer': ['Voler', 'Querer', 'Nahi izan', 'Want', 'Vouloir', 'Querer', 'A vrea', 'أريد', 'Хотіти'], 'Más': ['Més', 'Máis', 'Gehiago', 'More', 'Encore', 'Mais', 'Mai mult', 'أكثر', 'Ще'], 'No': ['No', 'Non', 'Ez', 'No', 'Non', 'Não', 'Nu', 'لا', 'Ні'],
  'Ayudar': ['Ajudar', 'Axudar', 'Lagundu', 'Help', 'Aider', 'Ajudar', 'A ajuta', 'ساعد', 'Допомогти'], 'Parar': ['Parar', 'Parar', 'Gelditu', 'Stop', 'Arrêter', 'Parar', 'Stop', 'توقّف', 'Стоп'], 'Tú': ['Tu', 'Ti', 'Zu', 'You', 'Tu', 'Tu', 'Tu', 'أنت', 'Ти'], 'Ir': ['Anar', 'Ir', 'Joan', 'Go', 'Aller', 'Ir', 'A merge', 'اذهب', 'Йти'],
  'Gustar': ['Agradar', 'Gustar', 'Gustatu', 'Like', 'Aimer', 'Gostar', 'A plăcea', 'أحبّ', 'Подобатися'], 'Comer': ['Menjar', 'Comer', 'Jan', 'Eat', 'Manger', 'Comer', 'A mânca', 'آكل', 'Їсти'], 'Beber': ['Beure', 'Beber', 'Edan', 'Drink', 'Boire', 'Beber', 'A bea', 'أشرب', 'Пити'], 'Jugar': ['Jugar', 'Xogar', 'Jolastu', 'Play', 'Jouer', 'Brincar', 'A se juca', 'ألعب', 'Гратися'],
  'Sí': ['Sí', 'Si', 'Bai', 'Yes', 'Oui', 'Sim', 'Da', 'نعم', 'Так'], 'Hola': ['Hola', 'Ola', 'Kaixo', 'Hello', 'Bonjour', 'Olá', 'Salut', 'مرحبًا', 'Привіт'], 'Gracias': ['Gràcies', 'Grazas', 'Eskerrik asko', 'Thank you', 'Merci', 'Obrigado', 'Mulțumesc', 'شكرًا', 'Дякую'], 'Otra vez': ['Una altra vegada', 'Outra vez', 'Berriro', 'Again', 'Encore une fois', 'Outra vez', 'Încă o dată', 'مرة أخرى', 'Ще раз'],
  'Eso': ['Això', 'Iso', 'Hori', 'That', 'Ça', 'Isso', 'Asta', 'ذلك', 'Те'], 'Mío': ['Meu', 'Meu', 'Nirea', 'Mine', 'À moi', 'Meu', 'Al meu', 'لي', 'Моє'], 'Bien': ['Bé', 'Ben', 'Ondo', 'Good', 'Bien', 'Bem', 'Bine', 'جيد', 'Добре'], 'Mal': ['Malament', 'Mal', 'Gaizki', 'Bad', 'Mal', 'Mal', 'Rău', 'سيئ', 'Погано'],
  'El': ['El', 'O', null, 'The', 'Le', 'O', null, null, null], 'La': ['La', 'A', null, 'The', 'La', 'A', null, null, null], 'A': ['A', 'A', null, 'To', 'À', 'A', 'La', 'إلى', 'До'], 'De': ['De', 'De', null, 'Of', 'De', 'De', 'De', 'من', null],
  'Tener': ['Tenir', 'Ter', 'Eduki', 'Have', 'Avoir', 'Ter', 'A avea', 'عندي', 'Мати'], 'Hacer': ['Fer', 'Facer', 'Egin', 'Do', 'Faire', 'Fazer', 'A face', 'أفعل', 'Робити'], 'Estar': ['Estar', 'Estar', 'Egon', 'Be', 'Être là', 'Estar', 'A sta', 'أكون', 'Перебувати'], 'Ser': ['Ser', 'Ser', 'Izan', 'Be', 'Être', 'Ser', 'A fi', 'يكون', 'Бути'],
  'Ver': ['Veure', 'Ver', 'Ikusi', 'See', 'Voir', 'Ver', 'A vedea', 'أرى', 'Бачити'], 'Decir': ['Dir', 'Dicir', 'Esan', 'Say', 'Dire', 'Dizer', 'A spune', 'أقول', 'Казати'], 'Qué': ['Què', 'Que', 'Zer', 'What', 'Quoi', 'O quê', 'Ce', 'ماذا', 'Що'], 'Dónde': ['On', 'Onde', 'Non', 'Where', 'Où', 'Onde', 'Unde', 'أين', 'Де'],
  'Aquí': ['Aquí', 'Aquí', 'Hemen', 'Here', 'Ici', 'Aqui', 'Aici', 'هنا', 'Тут'], 'Poder': ['Poder', 'Poder', 'Ahal izan', 'Can', 'Pouvoir', 'Poder', 'A putea', 'أستطيع', 'Могти'], 'Necesitar': ['Necessitar', 'Necesitar', 'Behar izan', 'Need', 'Avoir besoin', 'Precisar', 'A avea nevoie', 'أحتاج', 'Потребувати'], 'Terminar': ['Acabar', 'Rematar', 'Bukatu', 'Finish', 'Finir', 'Acabar', 'A termina', 'أنهيت', 'Закінчити'],
  'Él': ['Ell', 'El', 'Hura', 'He', 'Il', 'Ele', 'El', 'هو', 'Він'], 'Ella': ['Ella', 'Ela', 'Hura', 'She', 'Elle', 'Ela', 'Ea', 'هي', 'Вона'], 'Nosotros': ['Nosaltres', 'Nós', 'Gu', 'We', 'Nous', 'Nós', 'Noi', 'نحن', 'Ми'], 'Vosotros': ['Vosaltres', 'Vós', 'Zuek', 'You all', 'Vous', 'Vocês', 'Voi', 'أنتم', 'Ви'],
  'Ellos': ['Ells', 'Eles', 'Haiek', 'They', 'Ils', 'Eles', 'Ei', 'هم', 'Вони'], 'Y': ['I', 'E', 'Eta', 'And', 'Et', 'E', 'Și', 'و', 'І'], 'Grande': ['Gran', 'Grande', 'Handia', 'Big', 'Grand', 'Grande', 'Mare', 'كبير', 'Великий'], 'Pequeño': ['Petit', 'Pequeno', 'Txikia', 'Small', 'Petit', 'Pequeno', 'Mic', 'صغير', 'Маленький'],
  'Cuándo': ['Quan', 'Cando', 'Noiz', 'When', 'Quand', 'Quando', 'Când', 'متى', 'Коли'], 'Quién': ['Qui', 'Quen', 'Nor', 'Who', 'Qui', 'Quem', 'Cine', 'مَن', 'Хто'], 'Con': ['Amb', 'Con', null, 'With', 'Avec', 'Com', 'Cu', 'مع', 'З'], 'Para': ['Per a', 'Para', null, 'For', 'Pour', 'Para', 'Pentru', 'لـ', 'Для']
};
const IDX = { ca: 0, gl: 1, eu: 2, en: 3, fr: 4, pt: 5, ro: 6, ar: 7, uk: 8 };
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
