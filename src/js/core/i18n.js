// Textos de la parte que usa el niño o la niña (inicio, títulos y comunicador) en el idioma de comunicación elegido.
// La parte de adultos (seguimiento, aulas, ajustes) sigue en castellano. Si falta una traducción se muestra el texto en castellano.

// castellano → [català, galego, euskara, english, français, português, română, العربية, українська]
const T = {
  'Inicio': ['Inici', 'Inicio', 'Hasiera', 'Home', 'Accueil', 'Início', 'Acasă', 'الرئيسية', 'Головна'],
  'Comunicar': ['Comunicar', 'Comunicar', 'Komunikatu', 'Talk', 'Communiquer', 'Comunicar', 'Comunică', 'تواصل', 'Спілкуватися'],
  'Pictogramas y voz': ['Pictogrames i veu', 'Pictogramas e voz', 'Piktogramak eta ahotsa', 'Pictograms and voice', 'Pictogrammes et voix', 'Pictogramas e voz', 'Pictograme și voce', 'صور ورموز وصوت', 'Піктограми й голос'],
  'Pedir ayuda': ['Demanar ajuda', 'Pedir axuda', 'Laguntza eskatu', 'Ask for help', 'Demander de l’aide', 'Pedir ajuda', 'Cere ajutor', 'طلب المساعدة', 'Попросити допомоги'],
  'Mensajes urgentes': ['Missatges urgents', 'Mensaxes urxentes', 'Mezu larriak', 'Urgent messages', 'Messages urgents', 'Mensagens urgentes', 'Mesaje urgente', 'رسائل عاجلة', 'Термінові повідомлення'],
  'Agenda': ['Agenda', 'Axenda', 'Agenda', 'Schedule', 'Emploi du temps', 'Agenda', 'Program', 'الجدول', 'Розклад'],
  'Mi día y mi semana': ['El meu dia i la meva setmana', 'O meu día e a miña semana', 'Nire eguna eta nire astea', 'My day and my week', 'Ma journée et ma semaine', 'O meu dia e a minha semana', 'Ziua și săptămâna mea', 'يومي وأسبوعي', 'Мій день і мій тиждень'],
  'Rutinas': ['Rutines', 'Rutinas', 'Errutinak', 'Routines', 'Routines', 'Rotinas', 'Rutine', 'الروتين', 'Розпорядок'],
  'Paso a paso': ['Pas a pas', 'Paso a paso', 'Urratsez urrats', 'Step by step', 'Pas à pas', 'Passo a passo', 'Pas cu pas', 'خطوة بخطوة', 'Крок за кроком'],
  'Emociones': ['Emocions', 'Emocións', 'Emozioak', 'Feelings', 'Émotions', 'Emoções', 'Emoții', 'المشاعر', 'Емоції'],
  'Cómo me siento': ['Com em sento', 'Como me sinto', 'Nola sentitzen naizen', 'How I feel', 'Comment je me sens', 'Como me sinto', 'Cum mă simt', 'كيف أشعر', 'Як я почуваюся'],
  'Juegos': ['Jocs', 'Xogos', 'Jolasak', 'Games', 'Jeux', 'Jogos', 'Jocuri', 'ألعاب', 'Ігри'],
  'Memoria, parejas, orden': ['Memòria, parelles, ordre', 'Memoria, parellas, orde', 'Memoria, bikoteak, ordena', 'Memory, pairs, order', 'Mémoire, paires, ordre', 'Memória, pares, ordem', 'Memorie, perechi, ordine', 'ذاكرة، أزواج، ترتيب', 'Пам’ять, пари, порядок'],
  'Cuenta atrás': ['Compte enrere', 'Conta atrás', 'Atzerako kontaketa', 'Countdown', 'Compte à rebours', 'Contagem decrescente', 'Numărătoare inversă', 'العد التنازلي', 'Зворотний відлік'],
  'Cuántos días faltan': ['Quants dies falten', 'Cantos días faltan', 'Zenbat egun falta diren', 'How many days to go', 'Combien de jours encore', 'Quantos dias faltam', 'Câte zile mai sunt', 'كم يومًا بقي', 'Скільки днів залишилось'],
  'Calma': ['Calma', 'Calma', 'Lasaitasuna', 'Calm', 'Calme', 'Calma', 'Calm', 'الهدوء', 'Спокій'],
  'Respirar, contar, sonidos': ['Respirar, comptar, sons', 'Respirar, contar, sons', 'Arnasa hartu, zenbatu, soinuak', 'Breathe, count, sounds', 'Respirer, compter, sons', 'Respirar, contar, sons', 'Respiră, numără, sunete', 'تنفّس، عُدّ، أصوات', 'Дихати, рахувати, звуки'],
  'Cuentos': ['Contes', 'Contos', 'Ipuinak', 'Stories', 'Histoires', 'Histórias', 'Povești', 'قصص', 'Казки'],
  'Leer con pictogramas': ['Llegir amb pictogrames', 'Ler con pictogramas', 'Piktogramekin irakurri', 'Read with pictograms', 'Lire avec des pictogrammes', 'Ler com pictogramas', 'Citește cu pictograme', 'اقرأ بالصور والرموز', 'Читати з піктограмами'],
  'Listas': ['Llistes', 'Listas', 'Zerrendak', 'Lists', 'Listes', 'Listas', 'Liste', 'قوائم', 'Списки'],
  'La compra, tareas…': ['La compra, tasques…', 'A compra, tarefas…', 'Erosketak, etxeko lanak…', 'Shopping, chores…', 'Les courses, les tâches…', 'As compras, tarefas…', 'Cumpărături, treburi…', 'التسوّق، المهام…', 'Покупки, справи…'],
  'Temporizador': ['Temporitzador', 'Temporizador', 'Tenporizadorea', 'Timer', 'Minuteur', 'Temporizador', 'Cronometru', 'المؤقّت', 'Таймер'],
  'Tiempo visual': ['Temps visual', 'Tempo visual', 'Denbora ikusgarria', 'Visual time', 'Temps visuel', 'Tempo visual', 'Timp vizual', 'الوقت المرئي', 'Наочний час'],
  'Historias sociales': ['Històries socials', 'Historias sociais', 'Istorio sozialak', 'Social stories', 'Histoires sociales', 'Histórias sociais', 'Povești sociale', 'قصص اجتماعية', 'Соціальні історії'],
  'Saber qué va a pasar': ['Saber què passarà', 'Saber que vai pasar', 'Zer gertatuko den jakin', 'Know what will happen', 'Savoir ce qui va se passer', 'Saber o que vai acontecer', 'Să știu ce se va întâmpla', 'أعرف ماذا سيحدث', 'Знати, що буде'],
  'Practicar': ['Practicar', 'Practicar', 'Praktikatu', 'Practise', 'S’entraîner', 'Praticar', 'Exersează', 'تدرّب', 'Тренуватися'],
  'Practicar situaciones': ['Practicar situacions', 'Practicar situacións', 'Egoerak praktikatu', 'Practise situations', 'S’entraîner aux situations', 'Praticar situações', 'Exersează situații', 'تدرّب على مواقف', 'Тренувати ситуації'],
  'Situaciones reales': ['Situacions reals', 'Situacións reais', 'Benetako egoerak', 'Real situations', 'Situations réelles', 'Situações reais', 'Situații reale', 'مواقف حقيقية', 'Справжні ситуації'],
  'Elegir': ['Triar', 'Escoller', 'Aukeratu', 'Choose', 'Choisir', 'Escolher', 'Alege', 'اختر', 'Обрати'],
  'Entre dos o más opciones': ['Entre dues o més opcions', 'Entre dúas ou máis opcións', 'Bi aukeraren edo gehiagoren artean', 'Between two or more options', 'Entre deux choix ou plus', 'Entre duas ou mais opções', 'Între două sau mai multe variante', 'بين خيارين أو أكثر', 'Між двома чи більше варіантами'],
  'Motivación': ['Motivació', 'Motivación', 'Motibazioa', 'Motivation', 'Motivation', 'Motivação', 'Motivație', 'التحفيز', 'Мотивація'],
  'Primero/después y fichas': ['Primer/després i fitxes', 'Primeiro/despois e fichas', 'Lehenengo/gero eta fitxak', 'First/then and tokens', 'D’abord/ensuite et jetons', 'Primeiro/depois e fichas', 'Întâi/apoi și jetoane', 'أولًا/ثم والنقاط', 'Спочатку/потім і жетони'],
  'Hoy he…': ['Avui he…', 'Hoxe…', 'Gaur…', 'Today I…', 'Aujourd’hui j’ai…', 'Hoje eu…', 'Azi am…', 'اليوم أنا…', 'Сьогодні я…'],
  'Mi cuaderno para casa y el cole': ['La meva llibreta per a casa i l’escola', 'O meu caderno para a casa e o cole', 'Etxerako eta eskolarako nire koadernoa', 'My notebook for home and school', 'Mon cahier pour la maison et l’école', 'O meu caderno para casa e a escola', 'Caietul meu pentru acasă și școală', 'دفتري للبيت والمدرسة', 'Мій зошит для дому та школи'],
  'Cuaderno': ['Llibreta', 'Caderno', 'Koadernoa', 'Notebook', 'Cahier', 'Caderno', 'Caiet', 'الدفتر', 'Зошит'],
  'Asamblea': ['Assemblea', 'Asemblea', 'Batzarra', 'Circle time', 'Regroupement', 'Roda', 'Cercul de dimineață', 'حلقة الصباح', 'Ранкове коло'],
  'Buenos días': ['Bon dia', 'Bos días', 'Egun on', 'Good morning', 'Bonjour', 'Bom dia', 'Bună dimineața', 'صباح الخير', 'Доброго ранку'],
  'Buenas tardes': ['Bona tarda', 'Boas tardes', 'Arratsalde on', 'Good afternoon', 'Bon après-midi', 'Boa tarde', 'Bună ziua', 'مساء الخير', 'Добрий день'],
  'Buenas noches': ['Bona nit', 'Boas noites', 'Gabon', 'Good evening', 'Bonsoir', 'Boa noite', 'Bună seara', 'مساء الخير', 'Добрий вечір'],
  'Ahora o a continuación': ['Ara o a continuació', 'Agora ou a continuación', 'Orain edo jarraian', 'Now or next', 'Maintenant ou ensuite', 'Agora ou a seguir', 'Acum sau urmează', 'الآن أو بعد ذلك', 'Зараз або далі'],
  'Sin hora': ['Sense hora', 'Sen hora', 'Ordurik gabe', 'No time', 'Sans heure', 'Sem hora', 'Fără oră', 'بدون وقت', 'Без часу'],
  '🔊 Hablar': ['🔊 Parlar', '🔊 Falar', '🔊 Hitz egin', '🔊 Speak', '🔊 Parler', '🔊 Falar', '🔊 Vorbește', '🔊 تكلّم', '🔊 Говорити'],
  '⌨️ Escribir': ['⌨️ Escriure', '⌨️ Escribir', '⌨️ Idatzi', '⌨️ Type', '⌨️ Écrire', '⌨️ Escrever', '⌨️ Scrie', '⌨️ اكتب', '⌨️ Писати'],
  '🖼️ Escenas': ['🖼️ Escenes', '🖼️ Escenas', '🖼️ Eszenak', '🖼️ Scenes', '🖼️ Scènes', '🖼️ Cenas', '🖼️ Scene', '🖼️ مشاهد', '🖼️ Сцени'],
  '👍 Sí / 👎 No': ['👍 Sí / 👎 No', '👍 Si / 👎 Non', '👍 Bai / 👎 Ez', '👍 Yes / 👎 No', '👍 Oui / 👎 Non', '👍 Sim / 👎 Não', '👍 Da / 👎 Nu', '👍 نعم / 👎 لا', '👍 Так / 👎 Ні'],
  'Toca los pictogramas para formar una frase': ['Toca els pictogrames per fer una frase', 'Toca os pictogramas para formar unha frase', 'Ukitu piktogramak esaldi bat osatzeko', 'Tap the pictograms to build a sentence', 'Touche les pictogrammes pour faire une phrase', 'Toca nos pictogramas para formar uma frase', 'Atinge pictogramele ca să faci o propoziție', 'المس الصور والرموز لتكوين جملة', 'Торкайся піктограм, щоб скласти речення'],
  'Decir la frase': ['Dir la frase', 'Dicir a frase', 'Esaldia esan', 'Say the sentence', 'Dire la phrase', 'Dizer a frase', 'Spune propoziția', 'قل الجملة', 'Сказати речення'],
  'Borrar la última palabra': ['Esborrar l’última paraula', 'Borrar a última palabra', 'Azken hitza ezabatu', 'Delete the last word', 'Effacer le dernier mot', 'Apagar a última palavra', 'Șterge ultimul cuvânt', 'احذف الكلمة الأخيرة', 'Стерти останнє слово'],
  'Borrar toda la frase': ['Esborrar tota la frase', 'Borrar toda a frase', 'Esaldi osoa ezabatu', 'Clear the sentence', 'Effacer toute la phrase', 'Apagar a frase toda', 'Șterge toată propoziția', 'احذف الجملة كلها', 'Стерти все речення'],
  'Familia y profesionales': ['Família i professionals', 'Familia e profesionais', 'Familia eta profesionalak', 'Family and professionals', 'Famille et professionnels', 'Família e profissionais', 'Familie și specialiști', 'العائلة والمختصّون', 'Родина та фахівці']
};
const IDX = { ca: 0, gl: 1, eu: 2, en: 3, fr: 4, pt: 5, ro: 6, ar: 7, uk: 8 };

let cur = 'es';
// main.js lo fija al cambiar de pantalla con el idioma del perfil activo.
export const setLang = l => { cur = IDX[l] === undefined ? 'es' : l; };
export const uiLang = () => cur;
export function t(es, lang = cur) {
  const i = IDX[lang];
  return i === undefined ? es : (T[es]?.[i] || es);
}
// Para comprobar que cada texto tiene todas sus traducciones.
export const _table = T;
