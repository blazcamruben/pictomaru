// Textos de la parte que usa el niño o la niña (inicio, títulos y comunicador) en el idioma de comunicación elegido.
// La parte de adultos (seguimiento, aulas, ajustes) sigue en castellano. Si falta una traducción se muestra el texto en castellano.

// castellano → [català, galego, euskara, english]
const T = {
  'Inicio': ['Inici', 'Inicio', 'Hasiera', 'Home'],
  'Comunicar': ['Comunicar', 'Comunicar', 'Komunikatu', 'Talk'],
  'Pictogramas y voz': ['Pictogrames i veu', 'Pictogramas e voz', 'Piktogramak eta ahotsa', 'Pictograms and voice'],
  'Pedir ayuda': ['Demanar ajuda', 'Pedir axuda', 'Laguntza eskatu', 'Ask for help'],
  'Mensajes urgentes': ['Missatges urgents', 'Mensaxes urxentes', 'Mezu larriak', 'Urgent messages'],
  'Agenda': ['Agenda', 'Axenda', 'Agenda', 'Schedule'],
  'Mi día y mi semana': ['El meu dia i la meva setmana', 'O meu día e a miña semana', 'Nire eguna eta nire astea', 'My day and my week'],
  'Rutinas': ['Rutines', 'Rutinas', 'Errutinak', 'Routines'],
  'Paso a paso': ['Pas a pas', 'Paso a paso', 'Urratsez urrats', 'Step by step'],
  'Emociones': ['Emocions', 'Emocións', 'Emozioak', 'Feelings'],
  'Cómo me siento': ['Com em sento', 'Como me sinto', 'Nola sentitzen naizen', 'How I feel'],
  'Juegos': ['Jocs', 'Xogos', 'Jolasak', 'Games'],
  'Memoria, parejas, orden': ['Memòria, parelles, ordre', 'Memoria, parellas, orde', 'Memoria, bikoteak, ordena', 'Memory, pairs, order'],
  'Cuenta atrás': ['Compte enrere', 'Conta atrás', 'Atzerako kontaketa', 'Countdown'],
  'Cuántos días faltan': ['Quants dies falten', 'Cantos días faltan', 'Zenbat egun falta diren', 'How many days to go'],
  'Calma': ['Calma', 'Calma', 'Lasaitasuna', 'Calm'],
  'Respirar, contar, sonidos': ['Respirar, comptar, sons', 'Respirar, contar, sons', 'Arnasa hartu, zenbatu, soinuak', 'Breathe, count, sounds'],
  'Cuentos': ['Contes', 'Contos', 'Ipuinak', 'Stories'],
  'Leer con pictogramas': ['Llegir amb pictogrames', 'Ler con pictogramas', 'Piktogramekin irakurri', 'Read with pictograms'],
  'Listas': ['Llistes', 'Listas', 'Zerrendak', 'Lists'],
  'La compra, tareas…': ['La compra, tasques…', 'A compra, tarefas…', 'Erosketak, etxeko lanak…', 'Shopping, chores…'],
  'Temporizador': ['Temporitzador', 'Temporizador', 'Tenporizadorea', 'Timer'],
  'Tiempo visual': ['Temps visual', 'Tempo visual', 'Denbora ikusgarria', 'Visual time'],
  'Historias sociales': ['Històries socials', 'Historias sociais', 'Istorio sozialak', 'Social stories'],
  'Saber qué va a pasar': ['Saber què passarà', 'Saber que vai pasar', 'Zer gertatuko den jakin', 'Know what will happen'],
  'Practicar': ['Practicar', 'Practicar', 'Praktikatu', 'Practise'],
  'Practicar situaciones': ['Practicar situacions', 'Practicar situacións', 'Egoerak praktikatu', 'Practise situations'],
  'Situaciones reales': ['Situacions reals', 'Situacións reais', 'Benetako egoerak', 'Real situations'],
  'Elegir': ['Triar', 'Escoller', 'Aukeratu', 'Choose'],
  'Entre dos o más opciones': ['Entre dues o més opcions', 'Entre dúas ou máis opcións', 'Bi aukeraren edo gehiagoren artean', 'Between two or more options'],
  'Motivación': ['Motivació', 'Motivación', 'Motibazioa', 'Motivation'],
  'Primero/después y fichas': ['Primer/després i fitxes', 'Primeiro/despois e fichas', 'Lehenengo/gero eta fitxak', 'First/then and tokens'],
  'Hoy he…': ['Avui he…', 'Hoxe…', 'Gaur…', 'Today I…'],
  'Mi cuaderno para casa y el cole': ['La meva llibreta per a casa i l’escola', 'O meu caderno para a casa e o cole', 'Etxerako eta eskolarako nire koadernoa', 'My notebook for home and school'],
  'Cuaderno': ['Llibreta', 'Caderno', 'Koadernoa', 'Notebook'],
  'Asamblea': ['Assemblea', 'Asemblea', 'Batzarra', 'Circle time'],
  'Buenos días': ['Bon dia', 'Bos días', 'Egun on', 'Good morning'],
  'Buenas tardes': ['Bona tarda', 'Boas tardes', 'Arratsalde on', 'Good afternoon'],
  'Buenas noches': ['Bona nit', 'Boas noites', 'Gabon', 'Good evening'],
  'Ahora o a continuación': ['Ara o a continuació', 'Agora ou a continuación', 'Orain edo jarraian', 'Now or next'],
  'Sin hora': ['Sense hora', 'Sen hora', 'Ordurik gabe', 'No time'],
  '🔊 Hablar': ['🔊 Parlar', '🔊 Falar', '🔊 Hitz egin', '🔊 Speak'],
  '⌨️ Escribir': ['⌨️ Escriure', '⌨️ Escribir', '⌨️ Idatzi', '⌨️ Type'],
  '🖼️ Escenas': ['🖼️ Escenes', '🖼️ Escenas', '🖼️ Eszenak', '🖼️ Scenes'],
  '👍 Sí / 👎 No': ['👍 Sí / 👎 No', '👍 Si / 👎 Non', '👍 Bai / 👎 Ez', '👍 Yes / 👎 No'],
  'Toca los pictogramas para formar una frase': ['Toca els pictogrames per fer una frase', 'Toca os pictogramas para formar unha frase', 'Ukitu piktogramak esaldi bat osatzeko', 'Tap the pictograms to build a sentence'],
  'Decir la frase': ['Dir la frase', 'Dicir a frase', 'Esaldia esan', 'Say the sentence'],
  'Borrar la última palabra': ['Esborrar l’última paraula', 'Borrar a última palabra', 'Azken hitza ezabatu', 'Delete the last word'],
  'Borrar toda la frase': ['Esborrar tota la frase', 'Borrar toda a frase', 'Esaldi osoa ezabatu', 'Clear the sentence'],
  'Familia y profesionales': ['Família i professionals', 'Familia e profesionais', 'Familia eta profesionalak', 'Family and professionals']
};
const IDX = { ca: 0, gl: 1, eu: 2, en: 3 };

let cur = 'es';
// main.js lo fija al cambiar de pantalla con el idioma del perfil activo.
export const setLang = l => { cur = IDX[l] === undefined ? 'es' : l; };
export const uiLang = () => cur;
export function t(es, lang = cur) {
  const i = IDX[lang];
  return i === undefined ? es : (T[es]?.[i] || es);
}
// Para comprobar que cada texto tiene sus cuatro traducciones.
export const _table = T;
