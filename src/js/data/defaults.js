// Contenido inicial. "kw" es la palabra clave usada para obtener el pictograma ARASAAC
// (descargado durante la compilación o al pulsar «Descargar pictogramas»). Emoji = alternativa sin imagen.
// Tipo de palabra por defecto de cada categoría (para los colores Fitzgerald).
const CAT_POS = { 'tema-dentista': 'social', 'tema-peluqueria': 'social', 'tema-piscina': 'social', 'tema-cumple': 'social', 'tema-super': 'social', 'tema-autobus': 'social', 'tema-playa': 'social', 'sit-medico': 'social', 'sit-clase': 'social', 'sit-tienda': 'social', 'sit-parque': 'social', 'sit-comer': 'social', basico: 'social', necesidades: 'social', emociones: 'adjetivo', personas: 'persona', acciones: 'verbo', lugares: 'sustantivo', comida: 'sustantivo', social: 'social' };
const BASIC_POS = { 'Sí': 'social', 'No': 'negacion', 'Quiero': 'verbo', 'No quiero': 'negacion', 'Más': 'adverbio', 'Yo': 'persona', 'Tú': 'persona', 'Me gusta': 'verbo', 'No me gusta': 'negacion' };
const c = (id, name, emoji, items) => ({ id, name, emoji, items: items.map(([label, emoji, kw, text]) => ({ id: id + '-' + slug(label), label, emoji, kw: kw || label.toLowerCase(), text: text || label,
  pos: (id === 'basico' && BASIC_POS[label]) || CAT_POS[id] || '' })) });

// Tableros por situaciones cotidianas (frases completas listas para usar en cada lugar).
export function defaultSituations() {
  return [
    c('sit-medico', 'En el médico', '🏥', [
      ['Me duele', '🤕', 'dolor', 'Me duele aquí'], ['Fiebre', '🤒', 'fiebre', 'Tengo fiebre'], ['Garganta', '😮', 'garganta', 'Me duele la garganta'],
      ['Barriga', '🤢', 'barriga', 'Me duele la barriga'], ['Cabeza', '🤯', 'cabeza', 'Me duele la cabeza'], ['Mareo', '😵', 'mareo', 'Estoy mareado'],
      ['Más despacio', '🐢', 'despacio', 'Más despacio, por favor'], ['Tengo miedo', '😨', 'miedo', 'Tengo miedo'], ['¿Va a doler?', '❓', 'pregunta', '¿Va a doler?']]),
    c('sit-clase', 'En clase o en el trabajo', '🏫', [
      ['No entiendo', '❓', 'no entender', 'No lo entiendo'], ['Repite', '🔁', 'repetir', '¿Puedes repetirlo, por favor?'], ['He terminado', '✅', 'terminar', 'He terminado'],
      ['Necesito ayuda', '🙋', 'ayudar', 'Necesito ayuda'], ['Ir al baño', '🚽', 'váter', '¿Puedo ir al baño?'], ['Lápiz', '✏️', 'lápiz', 'Necesito un lápiz'],
      ['Descanso', '⏸️', 'descansar', 'Necesito un descanso'], ['Mucho ruido', '🔊', 'ruido', 'Hay mucho ruido']]),
    c('sit-tienda', 'En la tienda', '🛒', [
      ['Quiero esto', '👉', 'querer', 'Quiero esto, por favor'], ['¿Cuánto cuesta?', '💶', 'dinero', '¿Cuánto cuesta?'], ['Pagar', '💳', 'pagar', 'Quiero pagar'],
      ['Bolsa', '🛍️', 'bolsa', '¿Me da una bolsa, por favor?'], ['Gracias', '💐', 'gracias', 'Muchas gracias'], ['No lo encuentro', '🔍', 'buscar', 'No lo encuentro'],
      ['Pan', '🥖', 'pan', 'Una barra de pan, por favor'], ['Agua', '💧', 'agua', 'Una botella de agua, por favor']]),
    c('sit-parque', 'En el parque', '🌳', [
      ['Columpio', '🎠', 'columpio', 'Quiero ir al columpio'], ['Tobogán', '🎠', 'tobogán', 'Quiero tirarme por el tobogán'], ['Pelota', '⚽', 'pelota', '¿Jugamos a la pelota?'],
      ['Empújame', '🙌', 'empujar', 'Empújame, por favor'], ['Mi turno', '☝️', 'turno', 'Ahora me toca a mí'], ['Cansado', '🥱', 'cansado', 'Estoy cansado'],
      ['A casa', '🏠', 'casa', 'Quiero volver a casa'], ['Sed', '🥤', 'beber', 'Tengo sed']]),
    c('sit-comer', 'Comiendo fuera', '🍴', [
      ['Tengo hambre', '🍽️', 'hambre', 'Tengo hambre'], ['Me gusta', '😋', 'gustar', 'Me gusta mucho'], ['No me gusta', '🙅', 'no gustar', 'No me gusta'],
      ['Más', '➕', 'más', 'Quiero más, por favor'], ['Ya está', '✅', 'terminar', 'Ya he terminado'], ['Servilleta', '🧻', 'servilleta', 'Necesito una servilleta'],
      ['Cuchara', '🥄', 'cuchara', 'Necesito una cuchara'], ['Sin picante', '🌶️', 'picante', 'Sin picante, por favor']])
  ];
}
// Situaciones para aprender a reconocer emociones (juego «Emociones»): qué siente alguien en cada caso.
// [situación, emoción esperada, otras emociones también razonables (no se ofrecen como respuesta incorrecta)]
export const EMOTION_SITUATIONS = [
  ['Le han regalado un juguete nuevo.', 'contento'], ['Se le ha caído el helado al suelo.', 'triste', ['enfadado']], ['Alguien le ha quitado su sitio sin pedir permiso.', 'enfadado', ['triste']],
  ['Hay una tormenta con muchos truenos.', 'miedo', ['nervioso']], ['Ha estado jugando toda la tarde y es de noche.', 'cansado', ['tranquilo', 'contento']], ['Mañana tiene un examen importante.', 'nervioso', ['miedo']],
  ['Está tumbado escuchando música suave.', 'tranquilo', ['contento', 'cansado']], ['Su amigo se ha ido a vivir lejos.', 'triste'], ['Ha ganado una carrera.', 'contento'],
  ['Su hermano ha roto su dibujo.', 'enfadado', ['triste']], ['Va a entrar al médico a ponerse una vacuna.', 'nervioso', ['miedo']], ['Se ha dado un golpe en la rodilla.', 'dolor', ['triste']]
];
// Vocabulario núcleo: palabras de alta frecuencia en posiciones FIJAS (planificación motora).
// level = nivel de lenguaje a partir del cual se muestra (lenguaje progresivo); pinned = aparece en la barra núcleo de todas las páginas.
// Los verbos van en infinitivo: la frase se conjuga sola tras un pronombre (yo + querer → «yo quiero»).
export function defaultCore() {
  const W = (label, emoji, pos, level, pinned = false, kw, text) => ({ id: 'nucleo-' + slug(label), label, emoji, pos, level, pinned, kw: kw || label.toLowerCase(), text: text || label.toLowerCase() });
  // Rejilla pensada para 6 columnas: cada fila agrupa funciones parecidas y las posiciones no cambian entre niveles.
  return { id: 'nucleo', name: 'Núcleo', emoji: '🎯', core: true, items: [
    W('Yo', '🙋', 'persona', 0, true), W('Querer', '🤲', 'verbo', 0, true, 'querer'), W('Más', '➕', 'adverbio', 0, true, 'más'), W('No', '🚫', 'negacion', 0, true, 'no'),
    W('Ayudar', '🆘', 'verbo', 1, true, 'ayudar'), W('Parar', '✋', 'verbo', 1, true, 'parar'),
    W('Tú', '👉', 'persona', 2), W('Ir', '🚶', 'verbo', 2, false, 'ir'), W('Gustar', '😍', 'verbo', 2, false, 'gustar'), W('Comer', '🍽️', 'verbo', 2, false, 'comer'),
    W('Beber', '🥤', 'verbo', 2, false, 'beber'), W('Jugar', '🎲', 'verbo', 2, false, 'jugar'),
    W('Sí', '👍', 'social', 0, false, 'sí'), W('Hola', '👋', 'social', 2, false, 'hola'), W('Gracias', '💐', 'social', 2, false, 'gracias'), W('Otra vez', '🔁', 'adverbio', 2, false, 'otra vez'),
    W('Eso', '👇', 'determinante', 2, false, 'eso'), W('Mío', '🫵', 'determinante', 3, false, 'mío'),
    W('Bien', '👌', 'adjetivo', 2, false, 'bien'), W('Mal', '👎', 'adjetivo', 2, false, 'mal'), W('El', '🔤', 'determinante', 3, false, 'el'), W('La', '🔡', 'determinante', 3, false, 'la'),
    W('A', '➡️', 'conector', 3, false, 'a'), W('De', '🔗', 'conector', 3, false, 'de'),
    W('Tener', '🫴', 'verbo', 3, false, 'tener'), W('Hacer', '🛠️', 'verbo', 3, false, 'hacer'), W('Estar', '📍', 'verbo', 3, false, 'estar'), W('Ser', '🧍', 'verbo', 3, false, 'ser'),
    W('Ver', '👀', 'verbo', 3, false, 'ver'), W('Decir', '💬', 'verbo', 4, false, 'decir'),
    W('Qué', '❓', 'pregunta', 3, false, 'qué', '¿qué?'), W('Dónde', '🗺️', 'pregunta', 3, false, 'dónde', '¿dónde?'), W('Aquí', '📌', 'adverbio', 3, false, 'aquí'),
    W('Poder', '💪', 'verbo', 4, false, 'poder'), W('Necesitar', '❗', 'verbo', 4, false, 'necesitar'), W('Terminar', '🏁', 'verbo', 4, false, 'terminar'),
    { ...W('Él', '👦', 'persona', 4, false, 'él'), id: 'nucleo-el-pron' }, W('Ella', '👧', 'persona', 4, false, 'ella'), W('Nosotros', '👫', 'persona', 4, false, 'nosotros'), W('Vosotros', '👥', 'persona', 5, false, 'vosotros'),
    W('Ellos', '👨‍👩‍👧', 'persona', 5, false, 'ellos'), W('Y', '➕', 'conector', 5, false, 'y'),
    W('Grande', '🐘', 'adjetivo', 5, false, 'grande'), W('Pequeño', '🐭', 'adjetivo', 5, false, 'pequeño'), W('Cuándo', '⏰', 'pregunta', 5, false, 'cuándo', '¿cuándo?'),
    W('Quién', '🧑', 'pregunta', 5, false, 'quién', '¿quién?'), W('Con', '🤝', 'conector', 5, false, 'con'), W('Para', '🎯', 'conector', 5, false, 'para')
  ] };
}
// Frases para practicar con el tablero real (ids de pictogramas del núcleo, en orden).
export function defaultDrills() {
  const D = (id, title, ids) => ({ id, title, ids });
  return [
    D('dr-mas', 'Yo quiero más', ['nucleo-yo', 'nucleo-querer', 'nucleo-mas']),
    D('dr-noquiero', 'Yo no quiero', ['nucleo-yo', 'nucleo-no', 'nucleo-querer']),
    D('dr-ayuda', 'Tú ayudas', ['nucleo-tu', 'nucleo-ayudar']),
    D('dr-ir', 'Yo voy', ['nucleo-yo', 'nucleo-ir']),
    D('dr-gusta', 'Me gusta jugar', ['nucleo-yo', 'nucleo-gustar', 'nucleo-jugar']),
    D('dr-hola', 'Hola, gracias', ['nucleo-hola', 'nucleo-gracias'])
  ];
}
// Colores Fitzgerald (adaptación habitual en materiales en español / ARASAAC).
export const POS = {
  persona: { label: 'Personas y pronombres', color: '#FFD84D' }, verbo: { label: 'Acciones (verbos)', color: '#62C462' },
  sustantivo: { label: 'Cosas y lugares', color: '#FF9F43' }, adjetivo: { label: 'Descripciones', color: '#4DA3FF' },
  adverbio: { label: 'Cantidad, tiempo, lugar', color: '#C8A27A' }, pregunta: { label: 'Preguntas', color: '#C9A0FF' },
  negacion: { label: 'Negación', color: '#FF5C5C' }, social: { label: 'Social', color: '#FF8FC7' },
  determinante: { label: 'Determinantes', color: '#BDBDBD' }, conector: { label: 'Conectores', color: '#E0E0E0' }
};
export function slug(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40); }

export function defaultBoard() {
  return [defaultCore(),
    c('basico', 'Básico', '⭐', [
      ['Sí', '👍', 'sí'], ['No', '👎', 'no'], ['Quiero', '🙋', 'querer'], ['No quiero', '🙅', 'no querer'],
      ['Más', '➕', 'más'], ['Terminado', '✅', 'terminar', 'He terminado'], ['Ayuda', '🆘', 'ayudar', 'Necesito ayuda'],
      ['Por favor', '🙏', 'por favor'], ['Gracias', '💐', 'gracias'], ['Hola', '👋', 'hola'], ['Adiós', '🖐️', 'adiós'], ['Espera', '✋', 'esperar', 'Espera, por favor'],
      ['Yo', '🙂', 'yo'], ['Tú', '👉', 'tú'], ['Me gusta', '😍', 'gustar'], ['No me gusta', '😖', 'no gustar']
    ]),
    c('necesidades', 'Necesidades', '🧺', [
      ['Comer', '🍽️', 'comer', 'Quiero comer'], ['Beber agua', '💧', 'beber', 'Quiero beber agua'], ['Baño', '🚽', 'váter', 'Necesito ir al baño'],
      ['Descansar', '😴', 'descansar', 'Necesito descansar'], ['Me duele', '🤕', 'dolor', 'Me duele'], ['Frío', '🥶', 'frío', 'Tengo frío'],
      ['Calor', '🥵', 'calor', 'Tengo calor'], ['Medicina', '💊', 'medicamento', 'Necesito mi medicina'], ['Ir a casa', '🏠', 'casa', 'Quiero ir a casa'],
      ['Ducharme', '🚿', 'ducharse', 'Quiero ducharme'], ['Silencio', '🤫', 'silencio', 'Necesito silencio'], ['Estar solo', '🧘', 'tranquilo', 'Quiero estar solo un rato']
    ]),
    c('emociones', 'Emociones', '😊', [
      ['Contento', '😊', 'contento', 'Estoy contento'], ['Triste', '😢', 'triste', 'Estoy triste'], ['Enfadado', '😠', 'enfadado', 'Estoy enfadado'],
      ['Miedo', '😨', 'miedo', 'Tengo miedo'], ['Cansado', '🥱', 'cansado', 'Estoy cansado'], ['Nervioso', '😬', 'nervioso', 'Estoy nervioso'],
      ['Tranquilo', '😌', 'tranquilo', 'Estoy tranquilo'], ['Aburrido', '😐', 'aburrido', 'Estoy aburrido'], ['Sorprendido', '😮', 'sorprendido', 'Estoy sorprendido'],
      ['Un abrazo', '🤗', 'abrazar', 'Quiero un abrazo']
    ]),
    c('personas', 'Personas', '👪', [
      ['Mamá', '👩', 'mamá'], ['Papá', '👨', 'papá'], ['Familia', '👪', 'familia'], ['Amigo', '🧑‍🤝‍🧑', 'amigo'],
      ['Profesor', '🧑‍🏫', 'profesor'], ['Médico', '🧑‍⚕️', 'médico'], ['Hermano', '👦', 'hermano'], ['Abuelo', '👴', 'abuelo']
    ]),
    c('acciones', 'Acciones', '🏃', [
      ['Jugar', '🎲', 'jugar'], ['Ver la tele', '📺', 'ver la televisión'], ['Música', '🎵', 'escuchar música', 'escuchar música'], ['Pasear', '🚶', 'pasear'],
      ['Leer', '📖', 'leer'], ['Dibujar', '🖍️', 'dibujar'], ['Dormir', '🛏️', 'dormir'], ['Lavar manos', '🧼', 'lavarse las manos', 'lavarme las manos'],
      ['Lavar dientes', '🪥', 'lavarse los dientes', 'lavarme los dientes'], ['Vestirme', '👕', 'vestir'], ['Salir', '🚪', 'salir'], ['Hablar', '💬', 'hablar']
    ]),
    c('lugares', 'Lugares', '📍', [
      ['Casa', '🏠', 'casa'], ['Colegio', '🏫', 'colegio'], ['Trabajo', '💼', 'trabajo'], ['Parque', '🌳', 'parque'],
      ['Cocina', '🍳', 'cocina'], ['Tienda', '🛒', 'supermercado'], ['Centro de salud', '🏥', 'centro de salud'], ['Calle', '🛣️', 'calle']
    ]),
    c('comida', 'Comida', '🍎', [
      ['Agua', '💧', 'agua'], ['Leche', '🥛', 'leche'], ['Zumo', '🧃', 'zumo'], ['Pan', '🥖', 'pan'],
      ['Fruta', '🍎', 'fruta'], ['Galleta', '🍪', 'galleta'], ['Bocadillo', '🥪', 'bocadillo'], ['Sopa', '🍲', 'sopa'],
      ['Pasta', '🍝', 'macarrones'], ['Yogur', '🥣', 'yogur']
    ]),
    c('social', 'Conversar', '💬', [
      ['¿Cómo estás?', '🙂', 'cómo estás'], ['Estoy bien', '👌', 'bien', 'Estoy bien'], ['¿Jugamos?', '🎮', 'jugar', '¿Quieres jugar conmigo?'],
      ['¿Hablamos?', '📞', 'hablar', '¿Podemos hablar?'], ['Lo siento', '😔', 'perdón', 'Lo siento'], ['No entiendo', '❓', 'no entender', 'No lo entiendo'],
      ['Otra vez', '🔁', 'otra vez', 'Otra vez, por favor'], ['Mi turno', '☝️', 'turno', 'Ahora es mi turno'], ['Parar', '🛑', 'parar', 'Quiero parar']
    ]),
    ...defaultSituations()
  ];
}

export const EMOTIONS = [
  { id: 'contento', label: 'Contento', emoji: '😊', kw: 'contento', color: '#4caf50' },
  { id: 'tranquilo', label: 'Tranquilo', emoji: '😌', kw: 'tranquilo', color: '#26a69a' },
  { id: 'triste', label: 'Triste', emoji: '😢', kw: 'triste', color: '#42a5f5' },
  { id: 'cansado', label: 'Cansado', emoji: '🥱', kw: 'cansado', color: '#8d6e63' },
  { id: 'nervioso', label: 'Nervioso', emoji: '😬', kw: 'nervioso', color: '#ffa726' },
  { id: 'miedo', label: 'Con miedo', emoji: '😨', kw: 'miedo', color: '#7e57c2' },
  { id: 'enfadado', label: 'Enfadado', emoji: '😠', kw: 'enfadado', color: '#ef5350' },
  { id: 'dolor', label: 'Con dolor', emoji: '🤕', kw: 'dolor', color: '#ec407a' },
  { id: 'nose', label: 'No lo sé', emoji: '🤔', kw: 'pensar', color: '#78909c' }
];
export const THERMO = [
  { level: 1, label: 'Muy bien', color: '#43a047' }, { level: 2, label: 'Bien', color: '#9ccc65' },
  { level: 3, label: 'Regular', color: '#fdd835' }, { level: 4, label: 'Mal', color: '#fb8c00' }, { level: 5, label: 'Muy mal', color: '#e53935' }
];
export const STRATEGIES = [
  { id: 'respirar', emoji: '🌬️', label: 'Respirar despacio', text: 'Vamos a respirar despacio. Coge aire por la nariz y suéltalo por la boca.', tool: 'breathing' },
  { id: 'contar', emoji: '🔢', label: 'Contar hasta 10', text: 'Cuenta despacio conmigo hasta diez.', tool: 'count' },
  { id: 'descanso', emoji: '🛋️', label: 'Pedir un descanso', text: 'Necesito un descanso, por favor.' },
  { id: 'agua', emoji: '💧', label: 'Beber agua', text: 'Voy a beber un poco de agua.' },
  { id: 'apretar', emoji: '✊', label: 'Apretar y soltar', text: 'Aprieta las manos fuerte, cuenta hasta cinco y suelta.' },
  { id: 'musica', emoji: '🎧', label: 'Escuchar música', text: 'Quiero escuchar música tranquila.' },
  { id: 'lugar', emoji: '🏞️', label: 'Ir a un lugar tranquilo', text: 'Necesito ir a un sitio tranquilo.' },
  { id: 'hablar', emoji: '🗣️', label: 'Hablar con alguien', text: 'Quiero hablar con alguien de confianza.' }
];
export const HELP_MESSAGES = [
  { emoji: '🆘', label: 'Ayuda', text: 'Necesito ayuda, por favor.' },
  { emoji: '🤕', label: 'Me duele', text: 'Me duele algo. Necesito que me ayudes.' },
  { emoji: '😨', label: 'Miedo', text: 'Tengo miedo. Quiero estar con alguien de confianza.' },
  { emoji: '🧭', label: 'Me he perdido', text: 'Me he perdido. ¿Me puede ayudar a llamar a mi familia?' },
  { emoji: '🗣️', label: 'Me comunico así', text: 'Me comunico con esta aplicación. Por favor, ten paciencia y háblame despacio.' },
  { emoji: '🛑', label: 'Parar', text: 'Quiero parar ahora, por favor.' },
  { emoji: '🔇', label: 'Mucho ruido', text: 'Hay demasiado ruido. Necesito un sitio tranquilo.' },
  { emoji: '📞', label: 'Llamar', text: 'Por favor, llama a mi persona de contacto.' }
];
export function defaultStories() {
  return [
    { id: 'st-medico', title: 'Voy al médico', emoji: '🏥', steps: [
      { text: 'Hoy voy al centro de salud.', emoji: '🏥' }, { text: 'Espero en la sala hasta que digan mi nombre.', emoji: '🪑' },
      { text: 'El médico me saluda y me pregunta cómo estoy.', emoji: '🧑‍⚕️' }, { text: 'Puede que me mire la garganta o escuche mi corazón. No duele.', emoji: '🩺' },
      { text: 'Si me siento nervioso, puedo respirar despacio o pedir un descanso.', emoji: '🌬️' }, { text: 'Cuando termina, vuelvo a casa. ¡Lo he hecho muy bien!', emoji: '🏠' }] },
    { id: 'st-ruido', title: 'Cuando hay mucho ruido', emoji: '🔊', steps: [
      { text: 'A veces hay mucho ruido y me molesta.', emoji: '🔊' }, { text: 'Puedo decir: «Hay mucho ruido, necesito un sitio tranquilo».', emoji: '🗣️' },
      { text: 'Puedo usar mis cascos o taparme los oídos.', emoji: '🎧' }, { text: 'Cuando estoy más tranquilo, puedo volver.', emoji: '😌' }] },
    { id: 'st-turno', title: 'Esperar mi turno', emoji: '⏳', steps: [
      { text: 'A veces tengo que esperar mi turno.', emoji: '⏳' }, { text: 'Mientras espero, puedo mirar el temporizador.', emoji: '⏱️' },
      { text: 'Cuando el temporizador termina, es mi turno.', emoji: '☝️' }, { text: 'Esperar es difícil, pero puedo hacerlo.', emoji: '💪' }] },
    { id: 'st-pelo', title: 'Cortarme el pelo', emoji: '💇', steps: [
      { text: 'Hoy voy a la peluquería.', emoji: '💈' }, { text: 'Me siento en una silla y me ponen una capa.', emoji: '🪑' },
      { text: 'Las tijeras hacen ruido, pero no duelen.', emoji: '✂️' }, { text: 'Si necesito parar, puedo levantar la mano.', emoji: '✋' },
      { text: 'Al terminar me miro en el espejo.', emoji: '🪞' }] }
  ];
}
export const SITUATIONS = [
  { id: 'pan', title: 'Comprar el pan', emoji: '🥖', steps: [
    { q: 'Entras en la panadería. ¿Qué dices primero?', options: [['Hola, buenos días', true], ['¡Dame pan!', false], ['No digo nada', false]] },
    { q: 'La persona te pregunta qué quieres.', options: [['Una barra de pan, por favor', true], ['No sé', false], ['Me voy', false]] },
    { q: 'Te dice el precio. ¿Qué haces?', options: [['Pago y espero el cambio', true], ['Me voy sin pagar', false]] },
    { q: 'Te da el pan.', options: [['Gracias, adiós', true], ['Me voy sin decir nada', false]] }] },
  { id: 'perdido', title: 'Me he perdido', emoji: '🧭', steps: [
    { q: 'No encuentras a tu familia en la tienda. ¿Qué haces?', options: [['Me quedo quieto y busco a un trabajador', true], ['Salgo a la calle solo', false]] },
    { q: 'Encuentras a una persona con uniforme de la tienda.', options: [['Le enseño el mensaje «Me he perdido»', true], ['Me escondo', false]] },
    { q: 'Te pregunta el nombre de tu familiar.', options: [['Se lo digo o se lo enseño', true], ['Me enfado', false]] }] },
  { id: 'saludo', title: 'Conocer a alguien', emoji: '👋', steps: [
    { q: 'Alguien nuevo te dice «Hola».', options: [['Hola, me llamo...', true], ['Me doy la vuelta', false]] },
    { q: 'Te pregunta: «¿Qué te gusta hacer?»', options: [['Le cuento algo que me gusta', true], ['Grito', false]] },
    { q: 'Tienes que irte.', options: [['Adiós, hasta luego', true], ['Me voy corriendo', false]] }] },
  { id: 'ayuda-clase', title: 'Pedir ayuda en clase o en el trabajo', emoji: '🙋', steps: [
    { q: 'No entiendes lo que tienes que hacer.', options: [['Levanto la mano o digo «No entiendo»', true], ['Rompo la hoja', false]] },
    { q: 'La persona te lo explica otra vez.', options: [['Escucho y lo intento', true], ['Me tapo los oídos', false]] },
    { q: 'Has terminado la tarea.', options: [['Aviso: «He terminado»', true], ['Me levanto y me voy', false]] }] }
];
SITUATIONS.push(
  { id: 'medico', title: 'En la consulta del médico', emoji: '🩺', steps: [
    { q: 'La médica te pregunta qué te pasa.', options: [['Le digo o le enseño dónde me duele', true], ['Me quedo callado y me voy', false]] },
    { q: 'Te va a mirar la garganta y estás nervioso.', options: [['Respiro despacio o pido que vaya despacio', true], ['Le empujo', false]] },
    { q: 'No entiendes lo que te explica.', options: [['Digo «No lo entiendo, ¿me lo repite?»', true], ['Digo que sí aunque no lo entienda', false]] },
    { q: 'Ha terminado.', options: [['Gracias, adiós', true], ['Salgo corriendo', false]] }] },
  { id: 'autobus', title: 'Coger el autobús', emoji: '🚌', steps: [
    { q: 'Llega el autobús a la parada.', options: [['Espero a que bajen las personas y después subo', true], ['Subo empujando', false]] },
    { q: 'Tienes que pagar o enseñar la tarjeta.', options: [['Saludo y enseño la tarjeta', true], ['Paso sin pagar', false]] },
    { q: 'No hay asientos libres.', options: [['Me agarro a la barra', true], ['Me siento en el suelo', false]] },
    { q: 'Se acerca tu parada.', options: [['Pulso el botón de parada', true], ['Grito al conductor', false]] }] },
  { id: 'restaurante', title: 'Pedir en un restaurante', emoji: '🍝', steps: [
    { q: 'El camarero te trae la carta.', options: [['Gracias', true], ['No digo nada', false]] },
    { q: 'Te pregunta qué quieres comer.', options: [['Señalo o digo lo que quiero, por favor', true], ['Me levanto y me voy', false]] },
    { q: 'La comida no te gusta.', options: [['Digo con calma «no me gusta»', true], ['Tiro el plato', false]] },
    { q: 'Has terminado y queréis pagar.', options: [['Pido la cuenta, por favor', true], ['Me voy sin esperar', false]] }] },
  { id: 'cola', title: 'Esperar en una cola', emoji: '🧍', steps: [
    { q: 'Hay varias personas esperando delante.', options: [['Me pongo al final de la cola', true], ['Me pongo el primero', false]] },
    { q: 'La espera es larga y te aburres.', options: [['Miro el temporizador o pido algo para esperar', true], ['Empujo a quien tengo delante', false]] },
    { q: 'Alguien se cuela.', options: [['Digo «perdone, la cola está aquí»', true], ['Le grito', false]] },
    { q: 'Es tu turno.', options: [['Saludo y digo lo que necesito', true], ['Me quedo callado', false]] }] }
);
export function defaultRoutines() {
  return [
    { id: 'r-manos', name: 'Lavarme las manos', emoji: '🧼', steps: [
      { text: 'Abrir el grifo', emoji: '🚰', kw: 'abrir el grifo', seconds: 0 }, { text: 'Mojar las manos', emoji: '💧', kw: 'mojar', seconds: 0 },
      { text: 'Poner jabón', emoji: '🧴', kw: 'jabón', seconds: 0 }, { text: 'Frotar las manos', emoji: '👐', kw: 'frotar', seconds: 20 },
      { text: 'Aclarar', emoji: '🚿', kw: 'aclarar', seconds: 0 }, { text: 'Cerrar el grifo', emoji: '🚰', kw: 'cerrar el grifo', seconds: 0 },
      { text: 'Secar las manos', emoji: '🧻', kw: 'secarse las manos', seconds: 0 }] },
    { id: 'r-manana', name: 'Por la mañana', emoji: '🌅', steps: [
      { text: 'Levantarme', emoji: '🛏️', kw: 'levantar', seconds: 0 }, { text: 'Ir al baño', emoji: '🚽', kw: 'váter', seconds: 0 },
      { text: 'Lavarme la cara', emoji: '🫧', kw: 'lavarse la cara', seconds: 0 }, { text: 'Vestirme', emoji: '👕', kw: 'vestir', seconds: 300 },
      { text: 'Desayunar', emoji: '🥣', kw: 'desayunar', seconds: 900 }, { text: 'Lavarme los dientes', emoji: '🪥', kw: 'lavarse los dientes', seconds: 120 }] },
    { id: 'r-noche', name: 'Antes de dormir', emoji: '🌙', steps: [
      { text: 'Recoger los juguetes o mis cosas', emoji: '🧺', kw: 'recoger', seconds: 300 }, { text: 'Ponerme el pijama', emoji: '👚', kw: 'pijama', seconds: 0 },
      { text: 'Lavarme los dientes', emoji: '🪥', kw: 'lavarse los dientes', seconds: 120 }, { text: 'Leer un cuento', emoji: '📖', kw: 'leer', seconds: 600 },
      { text: 'Apagar la luz', emoji: '💡', kw: 'apagar la luz', seconds: 0 }] }
  ];
}
// Canciones infantiles populares (tradición oral, dominio público), una estrofa por página. Se leen como los cuentos:
// cada palabra con su pictograma y «Palabra a palabra» para ir cantando.
export function songLibrary() {
  const pg = (text, emoji, kw) => ({ text, emoji, kw, img: '' });
  const S = (id, title, emoji, kw, pages) => ({ id, title, emoji, kw, img: '', theme: 'Canción popular', song: true, pages: pages.map(p => pg(...p)) });
  return [
    S('song-pollitos', 'Los pollitos dicen', '🐥', 'pollito', [
      ['Los pollitos dicen pío, pío, pío, cuando tienen hambre, cuando tienen frío.', '🐥', 'pollito'],
      ['La gallina busca el maíz y el trigo, les da la comida y les presta abrigo.', '🐔', 'gallina'],
      ['Bajo sus dos alas, acurrucaditos, duermen los pollitos hasta el otro día.', '😴', 'dormir']]),
    S('song-lobitos', 'Cinco lobitos', '🐺', 'lobo', [
      ['Cinco lobitos tiene la loba, blancos y negros detrás de la escoba.', '🐺', 'lobo'],
      ['Cinco tenía, cinco criaba, y a todos los cinco leche les daba.', '🖐️', 'cinco']]),
    S('song-boton', 'Debajo de un botón', '🐭', 'ratón', [
      ['Debajo de un botón, ton, ton, que encontró Martín, tin, tin,', '🔘', 'botón'],
      ['había un ratón, ton, ton, ¡ay, qué chiquitín, tin, tin!', '🐭', 'ratón'],
      ['¡Ay, qué chiquitín, tin, tin, era aquel ratón, ton, ton,', '🤏', 'pequeño'],
      ['que encontró Martín, tin, tin, debajo de un botón, ton, ton!', '🔘', 'botón']]),
    S('song-rana', 'Cucú, cantaba la rana', '🐸', 'rana', [
      ['Cucú, cucú, cantaba la rana. Cucú, cucú, debajo del agua.', '🐸', 'rana'],
      ['Cucú, cucú, pasó un caballero, cucú, cucú, con capa y sombrero.', '🎩', 'sombrero'],
      ['Cucú, cucú, pasó una señora, cucú, cucú, con falda de cola.', '👗', 'falda'],
      ['Cucú, cucú, pasó un marinero, cucú, cucú, vendiendo romero.', '⛵', 'marinero']]),
    S('song-corro', 'Al corro de la patata', '🥔', 'patata', [
      ['Al corro de la patata, comeremos ensalada,', '🥔', 'patata'],
      ['como comen los señores, naranjitas y limones.', '🍊', 'naranja'],
      ['¡Achupé, achupé, sentadita me quedé!', '🪑', 'sentarse']]),
    S('song-palmas', 'Palmas, palmitas', '👏', 'aplaudir', [
      ['Palmas, palmitas, higos y castañitas,', '👏', 'aplaudir'],
      ['azúcar y turrón, ¡para mi niño son!', '🍬', 'caramelo']]),
    S('song-muneca', 'Tengo una muñeca', '🪆', 'muñeca', [
      ['Tengo una muñeca vestida de azul, con su camisita y su canesú.', '🪆', 'muñeca'],
      ['La saqué a paseo, se me constipó, la tengo en la cama con mucho dolor.', '🤒', 'enfermo'],
      ['Esta mañanita me dijo el doctor que le dé jarabe con un tenedor.', '🩺', 'médico'],
      ['Dos y dos son cuatro, cuatro y dos son seis, seis y dos son ocho, y ocho dieciséis.', '🔢', 'número']]),
    S('song-patio', 'El patio de mi casa', '🏡', 'patio', [
      ['El patio de mi casa es particular, cuando llueve se moja como los demás.', '🌧️', 'lluvia'],
      ['Agáchate y vuélvete a agachar, que los agachaditos no saben bailar.', '💃', 'bailar']])
  ];
}

// Plantillas de rutinas de casa: la familia las añade con un toque y les pone fotos propias si quiere.
export function homeRoutines() {
  const st = (text, emoji, kw, seconds = 0) => ({ text, emoji, kw, seconds });
  return [
    { id: 'rh-dientes', name: 'Lavarme los dientes', emoji: '🪥', steps: [st('Coger el cepillo', '🪥', 'cepillo de dientes'), st('Poner la pasta', '🧴', 'pasta de dientes'),
      st('Cepillar los dientes', '😁', 'lavarse los dientes', 120), st('Escupir', '💦', 'escupir'), st('Enjuagar la boca', '🚰', 'enjuagar'), st('Guardar el cepillo', '✅', 'guardar')] },
    { id: 'rh-vestir', name: 'Vestirme', emoji: '👕', steps: [st('Ponerme la ropa interior', '🩲', 'calzoncillos'), st('Ponerme la camiseta', '👕', 'camiseta'),
      st('Ponerme el pantalón', '👖', 'pantalón'), st('Ponerme los calcetines', '🧦', 'calcetines'), st('Ponerme los zapatos', '👟', 'zapatos'), st('Mirarme en el espejo', '🪞', 'espejo')] },
    { id: 'rh-bano', name: 'Ir al baño', emoji: '🚽', steps: [st('Bajarme el pantalón', '👖', 'bajar'), st('Sentarme en el váter', '🚽', 'váter'), st('Hacer pis o caca', '💧', 'hacer pis'),
      st('Limpiarme con papel', '🧻', 'papel higiénico'), st('Tirar de la cadena', '🌊', 'tirar de la cadena'), st('Subirme el pantalón', '👖', 'subir'), st('Lavarme las manos', '🧼', 'lavarse las manos')] },
    { id: 'rh-ducha', name: 'Ducharme', emoji: '🚿', steps: [st('Quitarme la ropa', '👕', 'desvestirse'), st('Entrar en la ducha', '🚿', 'ducharse'), st('Mojarme el cuerpo', '💧', 'agua'),
      st('Echarme champú y jabón', '🧴', 'champú', 120), st('Aclararme', '🚿', 'aclarar'), st('Secarme con la toalla', '🧺', 'toalla'), st('Ponerme el pijama', '🌙', 'pijama')] },
    { id: 'rh-mochila', name: 'Preparar la mochila', emoji: '🎒', steps: [st('Coger la mochila', '🎒', 'mochila'), st('Meter la agenda', '📒', 'agenda'),
      st('Meter el estuche', '✏️', 'estuche'), st('Meter el almuerzo', '🥪', 'almuerzo'), st('Meter la botella de agua', '💧', 'botella'), st('Cerrar la mochila', '✅', 'cerrar')] },
    { id: 'rh-recoger', name: 'Recoger los juguetes', emoji: '🧸', steps: [st('Mirar dónde hay juguetes', '👀', 'mirar'), st('Coger los juguetes', '🧸', 'juguete', 300),
      st('Meterlos en la caja', '📦', 'caja'), st('Guardar la caja', '🗄️', 'guardar'), st('¡Todo recogido!', '🌟', 'bien')] },
    { id: 'rh-mesa', name: 'Poner la mesa', emoji: '🍽️', steps: [st('Poner el mantel', '🟥', 'mantel'), st('Poner los platos', '🍽️', 'plato'), st('Poner los vasos', '🥛', 'vaso'),
      st('Poner los cubiertos', '🍴', 'cubiertos'), st('Poner las servilletas', '🧻', 'servilleta'), st('Llamar a comer', '📣', 'comer')] }
  ];
}
// Banco de objetivos por áreas (redactados con criterio de logro observable) para no empezar de cero.
export const GOAL_BANK = {
  'Comunicación': [{ title: 'Pide lo que quiere con un pictograma', criteria: 'Lo hace sin ayuda en 4 de 5 ocasiones' }, { title: 'Pide ayuda cuando la necesita', criteria: 'Usa «ayuda» (pictograma o palabra) en 4 de 5 situaciones' }, { title: 'Responde sí o no a preguntas sencillas', criteria: 'Responde de forma clara en 8 de 10 preguntas' }, { title: 'Construye frases de dos o tres pictogramas', criteria: 'Forma frases de 2-3 elementos en 3 sesiones seguidas' }, { title: 'Saluda y se despide', criteria: 'Lo hace al llegar y al irse 4 de 5 días' }, { title: 'Rechaza o dice «no quiero» de forma adecuada', criteria: 'Usa «no quiero» en lugar de conductas difíciles en 4 de 5 ocasiones' }],
  'Autonomía': [{ title: 'Sigue su agenda visual', criteria: 'Consulta la agenda y pasa a la siguiente actividad con ayuda mínima 4 de 5 días' }, { title: 'Se lava las manos siguiendo la rutina', criteria: 'Completa todos los pasos sin ayuda física en 4 de 5 ocasiones' }, { title: 'Cuelga la mochila y el abrigo al llegar', criteria: 'Lo hace sin recordatorio 4 de 5 días' }, { title: 'Recoge su material al terminar', criteria: 'Recoge sin ayuda en 4 de 5 actividades' }, { title: 'Va al baño de forma autónoma', criteria: 'Pide ir y vuelve sin ayuda 4 de 5 veces' }],
  'Emociones': [{ title: 'Identifica cómo se siente', criteria: 'Señala su emoción en el termómetro 4 de 5 veces que se le pregunta' }, { title: 'Reconoce emociones en otras personas', criteria: 'Identifica alegría, tristeza, enfado y miedo en 8 de 10 imágenes' }, { title: 'Usa una estrategia de calma', criteria: 'Elige y usa una estrategia (respirar, rincón, pedir pausa) en 3 de 5 momentos de enfado' }, { title: 'Tolera esperar su turno', criteria: 'Espera con apoyo visual hasta 2 minutos en 4 de 5 ocasiones' }],
  'Habilidades sociales': [{ title: 'Respeta el turno en el juego', criteria: 'Espera y juega por turnos en 4 de 5 juegos' }, { title: 'Comparte material con un compañero', criteria: 'Lo hace con un recordatorio como mucho en 4 de 5 ocasiones' }, { title: 'Participa en la asamblea', criteria: 'Responde o señala al menos una vez en cada asamblea durante 2 semanas' }, { title: 'Pide permiso antes de coger algo', criteria: 'Lo pide en 4 de 5 ocasiones' }],
  'Aprendizaje': [{ title: 'Empareja palabra y pictograma', criteria: 'Acierta 8 de 10 en el juego de lectura' }, { title: 'Ordena una secuencia de 3-4 pasos', criteria: 'Ordena la secuencia sin ayuda en 4 de 5 intentos' }, { title: 'Clasifica por categorías', criteria: 'Acierta 8 de 10 en el juego de categorías' }, { title: 'Mantiene la atención en una tarea', criteria: 'Trabaja 10 minutos con apoyo visual en 4 de 5 sesiones' }]
};
// Plantillas de rutinas para el colegio: el profesorado las añade con un toque y las reparte al aula.
export function classRoutines() {
  return [
    { id: 'rc-llegar', name: 'Llegar a clase', emoji: '🎒', steps: [
      { text: 'Saludar', emoji: '👋', kw: 'saludar', seconds: 0 }, { text: 'Colgar la mochila', emoji: '🎒', kw: 'mochila', seconds: 0 }, { text: 'Colgar el abrigo', emoji: '🧥', kw: 'abrigo', seconds: 0 }, { text: 'Dejar la agenda en la bandeja', emoji: '📒', kw: 'agenda', seconds: 0 }, { text: 'Sentarme en mi sitio', emoji: '🪑', kw: 'sentarse', seconds: 0 }] },
    { id: 'rc-asamblea', name: 'Asamblea', emoji: '🗓️', steps: [
      { text: 'Sentarme en el corro', emoji: '⭕', kw: 'sentarse', seconds: 0 }, { text: 'Decir qué día es', emoji: '📅', kw: 'calendario', seconds: 0 }, { text: 'Mirar qué tiempo hace', emoji: '🌤️', kw: 'tiempo atmosférico', seconds: 0 }, { text: 'Ver quién ha venido', emoji: '🙋', kw: 'compañeros', seconds: 0 }, { text: 'Ver qué vamos a hacer hoy', emoji: '📋', kw: 'agenda', seconds: 0 }] },
    { id: 'rc-mesa', name: 'Trabajar en la mesa', emoji: '✏️', steps: [
      { text: 'Sacar el material', emoji: '🖍️', kw: 'material escolar', seconds: 0 }, { text: 'Hacer la tarea', emoji: '✏️', kw: 'escribir', seconds: 600 }, { text: 'Levantar la mano si necesito ayuda', emoji: '✋', kw: 'levantar la mano', seconds: 0 }, { text: 'Terminar', emoji: '✅', kw: 'terminar', seconds: 0 }, { text: 'Guardar el material', emoji: '🗃️', kw: 'guardar', seconds: 0 }] },
    { id: 'rc-bano', name: 'Ir al baño en el cole', emoji: '🚽', steps: [
      { text: 'Pedir permiso', emoji: '🙋', kw: 'pedir permiso', seconds: 0 }, { text: 'Ir al baño', emoji: '🚽', kw: 'váter', seconds: 0 }, { text: 'Tirar de la cadena', emoji: '💦', kw: 'tirar de la cadena', seconds: 0 }, { text: 'Lavarme las manos', emoji: '🧼', kw: 'lavarse las manos', seconds: 0 }, { text: 'Volver a clase', emoji: '🏫', kw: 'clase', seconds: 0 }] },
    { id: 'rc-recreo', name: 'Recreo', emoji: '🌳', steps: [
      { text: 'Ponerme en la fila', emoji: '🧍', kw: 'fila', seconds: 0 }, { text: 'Salir al patio', emoji: '🌳', kw: 'patio', seconds: 0 }, { text: 'Jugar', emoji: '⚽', kw: 'jugar', seconds: 1500 }, { text: 'Suena el timbre', emoji: '🔔', kw: 'timbre', seconds: 0 }, { text: 'Volver a la fila', emoji: '🧍', kw: 'fila', seconds: 0 }] },
    { id: 'rc-comedor', name: 'Comedor', emoji: '🍽️', steps: [
      { text: 'Lavarme las manos', emoji: '🧼', kw: 'lavarse las manos', seconds: 0 }, { text: 'Coger la bandeja', emoji: '🍱', kw: 'bandeja', seconds: 0 }, { text: 'Comer sentado', emoji: '🍽️', kw: 'comer', seconds: 1200 }, { text: 'Recoger la bandeja', emoji: '🧽', kw: 'recoger', seconds: 0 }, { text: 'Salir del comedor', emoji: '🚪', kw: 'salir', seconds: 0 }] },
    { id: 'rc-cambio', name: 'Cambiar de actividad', emoji: '🔄', steps: [
      { text: 'Quedan 2 minutos', emoji: '⏳', kw: 'reloj', seconds: 120 }, { text: 'Terminar lo que hago', emoji: '✅', kw: 'terminar', seconds: 0 }, { text: 'Recoger', emoji: '🧺', kw: 'recoger', seconds: 0 }, { text: 'Mirar qué toca ahora en la agenda', emoji: '📋', kw: 'agenda', seconds: 0 }] },
    { id: 'rc-casa', name: 'Irme a casa', emoji: '🏠', steps: [
      { text: 'Recoger mis cosas', emoji: '🧺', kw: 'recoger', seconds: 0 }, { text: 'Ponerme el abrigo', emoji: '🧥', kw: 'abrigo', seconds: 0 }, { text: 'Coger la mochila', emoji: '🎒', kw: 'mochila', seconds: 0 }, { text: 'Despedirme', emoji: '👋', kw: 'adiós', seconds: 0 }, { text: 'Esperar a mi familia', emoji: '👨‍👩‍👧', kw: 'familia', seconds: 0 }] },
    { id: 'rc-simulacro', name: 'Simulacro de evacuación', emoji: '🚨', steps: [
      { text: 'Dejar todo como está', emoji: '✋', kw: 'parar', seconds: 0 }, { text: 'Ponerme en la fila', emoji: '🧍', kw: 'fila', seconds: 0 }, { text: 'Seguir al profe', emoji: '🧑‍🏫', kw: 'profesor', seconds: 0 }, { text: 'Salir sin correr', emoji: '🚶', kw: 'andar', seconds: 0 }, { text: 'Esperar en el punto de encuentro', emoji: '📍', kw: 'punto de encuentro', seconds: 0 }] }
  ];
}
export function defaultAgenda() {
  const all = [0, 1, 2, 3, 4, 5, 6], week = [1, 2, 3, 4, 5];
  return [
    { id: 'a-desayuno', title: 'Desayunar', emoji: '🥣', kw: 'desayunar', time: '08:00', days: all, reminder: false },
    { id: 'a-cole', title: 'Colegio o trabajo', emoji: '🏫', kw: 'colegio', time: '09:00', days: week, reminder: false },
    { id: 'a-comer', title: 'Comer', emoji: '🍽️', kw: 'comer', time: '14:00', days: all, reminder: false },
    { id: 'a-jugar', title: 'Tiempo libre', emoji: '🎲', kw: 'jugar', time: '17:30', days: all, reminder: false },
    { id: 'a-cena', title: 'Cenar', emoji: '🍲', kw: 'cenar', time: '20:30', days: all, reminder: false },
    { id: 'a-dormir', title: 'Dormir', emoji: '🛏️', kw: 'dormir', time: '22:00', days: all, reminder: false }
  ];
}
// Preajustes por edad: solo cambian los valores iniciales, todo se puede ajustar después.
export const AGE_PRESETS = {
  infantil: { label: 'Infantil', columns: 3, textScale: 1.1, rate: 0.9 },
  adolescente: { label: 'Adolescente', columns: 4, textScale: 1, rate: 1 },
  adulto: { label: 'Adulto', columns: 5, textScale: 1, rate: 1 },
  mayor: { label: 'Persona mayor', columns: 3, textScale: 1.3, rate: 0.85, contrast: true }
};
// Ajustes de contenido inicial por edad (solo ocultan pictogramas; se pueden volver a mostrar en el editor).
export const AGE_CONTENT = {
  infantil: { hide: ['lugares-trabajo', 'sit-comer-sin-picante'], langLevel: 5 },
  adolescente: { hide: [], langLevel: 5 },
  adulto: { hide: ['lugares-colegio', 'personas-profesor', 'sit-parque-columpio', 'sit-parque-tobogan', 'sit-parque-empujame'], langLevel: 5 },
  mayor: { hide: ['lugares-colegio', 'lugares-trabajo', 'personas-profesor', 'sit-parque-columpio', 'sit-parque-tobogan', 'sit-parque-empujame', 'sit-clase-lapiz'], langLevel: 5 }
};
export const AVATARS = ['🙂', '😀', '🧒', '👧', '👦', '🧑', '👩', '👨', '👵', '👴', '🦊', '🐼', '🐱', '🐶', '🦁', '🐢', '🌟', '🌈', '🚀', '⚽'];

// Tableros temáticos listos para añadir (no se añaden solos): frases para situaciones concretas.
export function themedBoards() {
  return [
    c('tema-dentista', 'En el dentista', '🦷', [
      ['Me duele el diente', '🦷', 'dolor de muelas', 'Me duele el diente'], ['Abrir la boca', '😮', 'abrir la boca', 'Vale, abro la boca'], ['Parar', '✋', 'parar', 'Para, por favor'],
      ['Escupir', '💦', 'escupir', 'Necesito escupir'], ['Agua', '💧', 'agua', 'Quiero agua'], ['Hace ruido', '🔊', 'ruido', 'Me molesta el ruido'],
      ['Tengo miedo', '😨', 'miedo', 'Tengo miedo'], ['¿Falta mucho?', '⏳', 'esperar', '¿Falta mucho?'], ['Ya está', '✅', 'terminar', '¿Ya ha terminado?']]),
    c('tema-peluqueria', 'En la peluquería', '💇', [
      ['Cortar el pelo', '✂️', 'cortar el pelo', 'Quiero cortarme el pelo'], ['Poco', '🤏', 'poco', 'Solo un poco'], ['Corto', '📏', 'corto', 'Lo quiero corto'],
      ['Lavar', '🚿', 'lavar el pelo', 'Lávame el pelo'], ['Agua fría', '🥶', 'frío', 'El agua está fría'], ['Agua caliente', '🥵', 'caliente', 'El agua quema'],
      ['Secador', '💨', 'secador', 'No me gusta el secador'], ['Me pica', '😣', 'picor', 'Me pica'], ['Espejo', '🪞', 'espejo', 'Quiero verme en el espejo']]),
    c('tema-piscina', 'En la piscina', '🏊', [
      ['Bañador', '🩱', 'bañador', 'Necesito el bañador'], ['Gorro', '🧢', 'gorro de baño', 'Ponme el gorro'], ['Gafas', '🥽', 'gafas de bucear', 'Quiero las gafas'],
      ['Nadar', '🏊', 'nadar', 'Quiero nadar'], ['Flotador', '🛟', 'flotador', 'Quiero el flotador'], ['Tengo frío', '🥶', 'frío', 'Tengo frío'],
      ['Toalla', '🧺', 'toalla', 'Dame la toalla'], ['Ducha', '🚿', 'ducharse', 'Quiero ducharme'], ['Salir del agua', '🚪', 'salir', 'Quiero salir del agua']]),
    c('tema-cumple', 'En un cumpleaños', '🎂', [
      ['¡Feliz cumpleaños!', '🎉', 'cumpleaños', '¡Feliz cumpleaños!'], ['Tarta', '🎂', 'tarta', '¿Puedo comer tarta?'], ['Velas', '🕯️', 'vela', 'Quiero soplar las velas'],
      ['Regalo', '🎁', 'regalo', 'Te he traído un regalo'], ['Abrir', '📦', 'abrir', '¿Puedo abrirlo?'], ['Gracias', '🙏', 'gracias', 'Gracias'],
      ['Jugar', '🧸', 'jugar', '¿Jugamos?'], ['Mucho ruido', '🔊', 'ruido', 'Hay mucho ruido'], ['Irme a casa', '🏠', 'casa', 'Quiero irme a casa']]),
    c('tema-super', 'En el supermercado', '🛒', [
      ['Carro', '🛒', 'carro de la compra', 'Yo llevo el carro'], ['Fruta', '🍎', 'fruta', 'Vamos a por fruta'], ['Leche', '🥛', 'leche', 'Falta leche'],
      ['Pan', '🥖', 'pan', 'Hay que comprar pan'], ['¿Dónde está?', '❓', 'dónde', '¿Dónde está?'], ['Quiero esto', '👉', 'querer', 'Quiero esto'],
      ['Pagar', '💶', 'pagar', 'Vamos a pagar'], ['Bolsa', '🛍️', 'bolsa', '¿Me da una bolsa?'], ['Esperar la cola', '🧍', 'hacer cola', 'Esperamos en la cola']]),
    c('tema-autobus', 'En el autobús', '🚌', [
      ['Autobús', '🚌', 'autobús', 'Vamos en autobús'], ['Billete', '🎫', 'billete', 'Un billete, por favor'], ['Sentarme', '💺', 'sentarse', 'Quiero sentarme'],
      ['Mi parada', '🚏', 'parada de autobús', 'Me bajo en la próxima parada'], ['Bajar', '⬇️', 'bajar', 'Quiero bajar'], ['¿Falta mucho?', '⏳', 'esperar', '¿Falta mucho?'],
      ['Me mareo', '😵', 'mareo', 'Me estoy mareando'], ['Hay mucha gente', '👥', 'gente', 'Hay mucha gente'], ['Ayúdame', '🙋', 'ayudar', '¿Me puede ayudar?']]),
    c('tema-playa', 'En la playa', '🏖️', [
      ['Arena', '🏖️', 'arena', 'Quiero jugar con la arena'], ['Mar', '🌊', 'mar', 'Quiero ir al mar'], ['Cubo y pala', '🪣', 'cubo', 'Dame el cubo y la pala'],
      ['Crema', '🧴', 'crema solar', 'Ponme crema'], ['Sombrilla', '⛱️', 'sombrilla', 'Quiero estar a la sombra'], ['Hace calor', '🥵', 'calor', 'Tengo calor'],
      ['Agua', '💧', 'agua', 'Tengo sed'], ['Toalla', '🧺', 'toalla', 'Dame la toalla'], ['Helado', '🍦', 'helado', '¿Me compras un helado?']])
  ];
}

// Cuentos cortos originales de PICTOMARU (frases sencillas con vocabulario del tablero).
export function defaultTales() {
  const pg = (text, emoji, kw) => ({ text, emoji, kw, img: '' });
  return [
    { id: 'cuento-perro', title: 'Toby tiene sed', emoji: '🐶', kw: 'perro', img: '', pages: [
      pg('Este es Toby. Toby es un perro.', '🐶', 'perro'), pg('Toby juega en el parque.', '🌳', 'parque'), pg('Toby corre mucho. Toby tiene sed.', '🥵', 'sed'),
      pg('Toby bebe agua.', '💧', 'agua'), pg('¡Toby está contento!', '😊', 'contento')] },
    { id: 'cuento-playa', title: 'Vamos a la playa', emoji: '🏖️', kw: 'playa', img: '', pages: [
      pg('Hoy vamos a la playa.', '🏖️', 'playa'), pg('Me pongo crema.', '🧴', 'crema solar'), pg('Juego con la arena.', '🪣', 'arena'),
      pg('Me baño en el mar.', '🌊', 'mar'), pg('¡Qué divertido!', '😄', 'divertido')] },
    { id: 'cuento-noche', title: 'Buenas noches', emoji: '🌙', kw: 'noche', img: '', pages: [
      pg('Es de noche.', '🌙', 'noche'), pg('Me pongo el pijama.', '👕', 'pijama'), pg('Me lavo los dientes.', '🪥', 'lavarse los dientes'),
      pg('Mamá me lee un cuento.', '📖', 'cuento'), pg('Buenas noches. A dormir.', '😴', 'dormir')] }
  ];
}

// Biblioteca de cuentos de PICTOMARU (originales, frases cortas). Se pueden leer desde cualquier perfil y copiar a «Mis cuentos»
// para cambiarlos. Los tres primeros de defaultTales ya vienen en cada perfil nuevo.
export function taleLibrary() {
  const pg = (text, emoji, kw) => ({ text, emoji, kw, img: '' });
  const T = (id, title, emoji, kw, pages, theme) => ({ id, title, emoji, kw, img: '', theme, pages: pages.map(p => pg(...p)) });
  return [
    T('lib-cumple', 'El cumpleaños de Lía', '🎂', 'cumpleaños', [
      ['Hoy es el cumpleaños de Lía.', '🎂', 'cumpleaños'], ['Vienen sus amigos a casa.', '👫', 'amigo'], ['Jugamos todos juntos.', '🧸', 'jugar'],
      ['Hay mucho ruido. Lía se tapa los oídos.', '🙉', 'ruido'], ['Lía descansa un rato en su cuarto.', '🛋️', 'descansar'], ['Luego soplamos las velas. ¡Feliz cumpleaños!', '🕯️', 'vela']], 'Fiestas y ruido'),
    T('lib-medico', 'Voy al médico', '🩺', 'médico', [
      ['Hoy voy al médico con papá.', '🏥', 'médico'], ['Esperamos en la sala. Miro un cuento.', '⏳', 'esperar'], ['La doctora me saluda.', '👩‍⚕️', 'doctora'],
      ['Me mira la boca y los oídos.', '👄', 'boca'], ['No duele. Respiro despacio.', '🌬️', 'respirar'], ['¡Muy bien! Ya nos vamos a casa.', '🏠', 'casa']], 'Salud'),
    T('lib-lluvia', 'Un día de lluvia', '🌧️', 'lluvia', [
      ['Hoy llueve mucho.', '🌧️', 'lluvia'], ['Me pongo las botas y el chubasquero.', '🥾', 'botas'], ['Abro el paraguas.', '☂️', 'paraguas'],
      ['Salto en los charcos. ¡Plof!', '💦', 'charco'], ['En casa me seco con la toalla.', '🧺', 'toalla'], ['Bebo leche caliente. ¡Qué bien!', '🥛', 'leche']], 'El tiempo'),
    T('lib-cole', 'Mi primer día de cole', '🏫', 'colegio', [
      ['Hoy empiezo el cole.', '🏫', 'colegio'], ['Mamá me lleva de la mano.', '🤝', 'mano'], ['Mi profesora se llama Ana. Me sonríe.', '🧑‍🏫', 'profesora'],
      ['Dejo la mochila en la percha.', '🎒', 'mochila'], ['Pinto un dibujo con colores.', '🖍️', 'pintar'], ['A la salida mamá me espera. ¡Mañana vuelvo!', '👋', 'adiós']], 'Colegio'),
    T('lib-ayuda', 'Leo pide ayuda', '🙋', 'ayudar', [
      ['Leo quiere su coche.', '🚗', 'coche'], ['El coche está muy alto.', '⬆️', 'arriba'], ['Leo no llega. Leo se enfada.', '😠', 'enfadado'],
      ['Leo respira y busca a su hermana.', '👧', 'hermana'], ['Leo dice: «Ayúdame, por favor».', '🙋', 'ayudar'], ['Su hermana le da el coche. «¡Gracias!»', '💐', 'gracias']], 'Pedir ayuda'),
    T('lib-pelota', 'La pelota roja', '⚽', 'pelota', [
      ['Sara tiene una pelota roja.', '🔴', 'pelota'], ['Hugo también quiere jugar.', '🧒', 'niño'], ['Sara dice: «Primero yo, luego tú».', '☝️', 'turno'],
      ['Sara lanza la pelota. Ahora le toca a Hugo.', '🤾', 'lanzar'], ['Juegan por turnos.', '🔁', 'turno'], ['¡Jugar juntos es más divertido!', '😄', 'divertido']], 'Turnos y compartir'),
    T('lib-super', 'Vamos al súper', '🛒', 'supermercado', [
      ['Vamos al supermercado.', '🏪', 'supermercado'], ['Llevo la lista de la compra.', '📝', 'lista'], ['Cogemos fruta y pan.', '🍎', 'fruta'],
      ['Yo empujo el carro.', '🛒', 'carro'], ['Esperamos en la fila para pagar.', '🧍', 'hacer fila'], ['Pagamos y volvemos a casa.', '💶', 'pagar']], 'Salir'),
    T('lib-tormenta', 'La tormenta', '⛈️', 'tormenta', [
      ['Hay tormenta. Suena un trueno muy fuerte.', '⛈️', 'tormenta'], ['Tengo miedo.', '😨', 'miedo'], ['Me abrazo a mi peluche.', '🧸', 'peluche'],
      ['Respiro despacio: huelo la flor, soplo la vela.', '🌬️', 'respirar'], ['La tormenta se va.', '🌤️', 'sol'], ['Ya estoy tranquilo.', '😌', 'tranquilo']], 'Miedos y calma'),
    T('lib-pelo', 'Me corto el pelo', '💇', 'peluquería', [
      ['Hoy voy a la peluquería.', '💈', 'peluquería'], ['Me siento en una silla alta.', '🪑', 'silla'], ['Me ponen una capa.', '🧥', 'capa'],
      ['Las tijeras hacen chis, chas.', '✂️', 'tijeras'], ['Si me molesta, digo «para».', '✋', 'parar'], ['¡Ya está! Me miro en el espejo.', '🪞', 'espejo']], 'Cuidado personal'),
    T('lib-gato', 'Nube no quiere bañarse', '🐱', 'gato', [
      ['Nube es una gata blanca.', '🐱', 'gato'], ['Nube juega en el jardín y se ensucia.', '🌱', 'jardín'], ['¡Nube está llena de barro!', '🟤', 'barro'],
      ['Nube no quiere agua. Nube se esconde.', '🙈', 'esconder'], ['La limpiamos con un paño. Despacio.', '🧽', 'limpiar'], ['Nube ronronea. ¡Qué limpia está!', '😺', 'contento']], 'Animales'),
    T('lib-parque', 'En el parque', '🌳', 'parque', [
      ['Vamos al parque.', '🌳', 'parque'], ['Subo al tobogán.', '🎠', 'tobogán'], ['Me columpio. Arriba y abajo.', '🎢', 'columpio'],
      ['Hay un niño en el tobogán. Espero mi turno.', '⏳', 'esperar'], ['Ahora me toca a mí. ¡Bien!', '☝️', 'turno'], ['Es la hora de volver. Digo adiós al parque.', '👋', 'adiós']], 'Salir'),
    T('lib-ducha', 'La hora del baño', '🛁', 'bañarse', [
      ['Es la hora del baño.', '🛁', 'bañarse'], ['Me quito la ropa.', '👕', 'desvestirse'], ['El agua está calentita.', '💧', 'agua'],
      ['Me lavo con jabón: la cara, los brazos, las piernas.', '🧼', 'jabón'], ['Me seco con la toalla.', '🧺', 'toalla'], ['Me pongo el pijama. ¡Qué limpio!', '😊', 'pijama']], 'Rutinas')
  ];
}

// Listas con pictogramas de ejemplo (se pueden cambiar o borrar).
export function defaultLists() {
  const it = (id, label, emoji, kw) => ({ id, label, emoji, kw, img: '', done: false });
  return [
    { id: 'lista-compra', name: 'La compra', emoji: '🛒', items: [it('lc-leche', 'Leche', '🥛', 'leche'), it('lc-pan', 'Pan', '🥖', 'pan'), it('lc-fruta', 'Fruta', '🍎', 'fruta'), it('lc-huevos', 'Huevos', '🥚', 'huevo'), it('lc-agua', 'Agua', '💧', 'agua')] },
    { id: 'lista-cuarto', name: 'Recoger mi cuarto', emoji: '🧸', items: [it('lr-juguetes', 'Juguetes a la caja', '🧸', 'recoger los juguetes'), it('lr-ropa', 'Ropa al cesto', '👕', 'ropa sucia'), it('lr-libros', 'Libros a la estantería', '📚', 'libro'), it('lr-cama', 'Hacer la cama', '🛏️', 'hacer la cama')] }
  ];
}

// «Lo que me calma» (rincón de calma), editable por la familia.
export function defaultCalm() {
  const it = (id, label, emoji, kw, text) => ({ id, label, text, emoji, kw, img: '' });
  return [it('calma-abrazo', 'Abrazo', '🤗', 'abrazo', 'Quiero un abrazo'), it('calma-auriculares', 'Auriculares', '🎧', 'auriculares', 'Quiero mis auriculares'),
    it('calma-tranquilo', 'Sitio tranquilo', '🛋️', 'tranquilo', 'Necesito un sitio tranquilo'), it('calma-agua', 'Beber agua', '💧', 'agua', 'Quiero beber agua'),
    it('calma-peluche', 'Peluche', '🧸', 'peluche', 'Quiero mi peluche'), it('calma-solo', 'Estar solo', '🚪', 'solo', 'Necesito estar solo un rato')];
}

// Vocabulario por cursos (organizado según las áreas del currículo LOMLOE: RD 95/2022 de Infantil y RD 157/2022 de Primaria).
// Selección de PICTOMARU: palabras frecuentes en el aula de cada etapa; cada centro puede cambiarlas.
export function gradeBoards() {
  const g = (id, name, emoji, words) => c(id, name, emoji, words.map(w => Array.isArray(w) ? w : [w, '', w.toLowerCase()]));
  // Lengua Extranjera (inglés): el texto se dice con voz inglesa (lang: 'en'); la palabra clave en castellano busca el pictograma.
  const en = (id, name, words) => { const b = c(id, name, '🇬🇧', words.map(([label, emoji, kw]) => [label, emoji, kw, label])); b.items.forEach(i => { i.lang = 'en'; }); return b; };
  return [
    { stage: 'Infantil (3 a 6 años)', id: 'inf', boards: [
      g('curso-inf-cuerpo', 'Infantil · Mi cuerpo y yo', '🧒', [['Cabeza', '🙂', 'cabeza'], ['Manos', '✋', 'mano'], ['Pies', '🦶', 'pie'], ['Ojos', '👀', 'ojo'], ['Boca', '👄', 'boca'], ['Lavarse las manos', '🧼', 'lavarse las manos'], ['Ir al baño', '🚽', 'ir al baño'], ['Vestirse', '👕', 'vestirse'], ['Comer solo', '🥄', 'comer']]),
      g('curso-inf-entorno', 'Infantil · Colores y formas', '🎨', [['Rojo', '🔴', 'rojo'], ['Azul', '🔵', 'azul'], ['Amarillo', '🟡', 'amarillo'], ['Verde', '🟢', 'verde'], ['Círculo', '⚪', 'círculo'], ['Cuadrado', '⬜', 'cuadrado'], ['Triángulo', '🔺', 'triángulo'], ['Grande', '🐘', 'grande'], ['Pequeño', '🐭', 'pequeño']]),
      g('curso-inf-naturaleza', 'Infantil · La naturaleza', '🌳', [['Sol', '☀️', 'sol'], ['Lluvia', '🌧️', 'lluvia'], ['Árbol', '🌳', 'árbol'], ['Flor', '🌸', 'flor'], ['Perro', '🐶', 'perro'], ['Gato', '🐱', 'gato'], ['Pájaro', '🐦', 'pájaro'], ['Pez', '🐟', 'pez'], ['Mariposa', '🦋', 'mariposa']]),
      g('curso-inf-numeros', 'Infantil · Números del 1 al 10', '🔢', [['Uno', '1️⃣', 'uno'], ['Dos', '2️⃣', 'dos'], ['Tres', '3️⃣', 'tres'], ['Cuatro', '4️⃣', 'cuatro'], ['Cinco', '5️⃣', 'cinco'], ['Seis', '6️⃣', 'seis'], ['Siete', '7️⃣', 'siete'], ['Ocho', '8️⃣', 'ocho'], ['Nueve', '9️⃣', 'nueve'], ['Diez', '🔟', 'diez']]),
      g('curso-inf-expresion', 'Infantil · Me expreso', '🎶', [['Cantar', '🎤', 'cantar'], ['Bailar', '💃', 'bailar'], ['Pintar', '🖌️', 'pintar'], ['Dibujar', '✏️', 'dibujar'], ['Cuento', '📖', 'cuento'], ['Música', '🎵', 'música'], ['Plastilina', '🟠', 'plastilina'], ['Tijeras', '✂️', 'tijeras'], ['Pegamento', '🧴', 'pegamento']])] },
    { stage: 'Primaria · 1.er ciclo (1.º y 2.º)', id: 'p1', boards: [
      g('curso-p1-lengua', '1.º-2.º · Lengua', '📖', [['Leer', '📖', 'leer'], ['Escribir', '✍️', 'escribir'], ['Letra', '🔤', 'letra'], ['Palabra', '💬', 'palabra'], ['Frase', '📝', 'frase'], ['Cuento', '📚', 'cuento'], ['Libro', '📕', 'libro'], ['Cuaderno', '📓', 'cuaderno'], ['Lápiz', '✏️', 'lápiz']]),
      g('curso-p1-mates', '1.º-2.º · Matemáticas', '➕', [['Sumar', '➕', 'sumar'], ['Restar', '➖', 'restar'], ['Igual', '🟰', 'igual'], ['Número', '🔢', 'número'], ['Contar', '🧮', 'contar'], ['Más que', '📈', 'más'], ['Menos que', '📉', 'menos'], ['Regla', '📏', 'regla'], ['Problema', '❓', 'problema']]),
      g('curso-p1-medio', '1.º-2.º · Conocimiento del Medio', '🌍', [['Familia', '👨‍👩‍👧', 'familia'], ['Casa', '🏠', 'casa'], ['Colegio', '🏫', 'colegio'], ['Animales', '🐾', 'animal'], ['Plantas', '🌱', 'planta'], ['Primavera', '🌷', 'primavera'], ['Verano', '🏖️', 'verano'], ['Otoño', '🍂', 'otoño'], ['Invierno', '⛄', 'invierno']]),
      g('curso-p1-artistica', '1.º-2.º · Educación Artística', '🎨', [['Pintar', '🖌️', 'pintar'], ['Ceras', '🖍️', 'ceras'], ['Rotuladores', '🖊️', 'rotulador'], ['Recortar', '✂️', 'recortar'], ['Pegar', '🧴', 'pegar'], ['Cantar', '🎤', 'cantar'], ['Tambor', '🥁', 'tambor'], ['Bailar', '💃', 'bailar'], ['Escuchar música', '🎧', 'escuchar música']]),
      en('curso-p1-ingles', '1.º-2.º · Inglés', [['Hello', '👋', 'hola'], ['Goodbye', '🖐️', 'adiós'], ['Please', '🙏', 'por favor'], ['Thank you', '💐', 'gracias'], ['Yes', '👍', 'sí'], ['No', '👎', 'no'], ['Red', '🔴', 'rojo'], ['Blue', '🔵', 'azul'], ['One', '1️⃣', 'uno']]),
      g('curso-p1-fisica', '1.º-2.º · Educación Física', '🤸', [['Correr', '🏃', 'correr'], ['Saltar', '🦘', 'saltar'], ['Lanzar', '🤾', 'lanzar'], ['Pelota', '⚽', 'pelota'], ['Aro', '⭕', 'aro'], ['Cuerda', '🪢', 'cuerda'], ['Hacer fila', '🧍', 'hacer fila'], ['Silbato', '📣', 'silbato'], ['Estirar', '🙆', 'estirar']])] },
    { stage: 'Primaria · 2.º ciclo (3.º y 4.º)', id: 'p2', boards: [
      g('curso-p2-lengua', '3.º-4.º · Lengua', '📖', [['Sustantivo', '🏷️', 'sustantivo'], ['Verbo', '🏃', 'verbo'], ['Adjetivo', '✨', 'adjetivo'], ['Sílaba', '🔡', 'sílaba'], ['Punto', '⏺️', 'punto'], ['Coma', '❜', 'coma'], ['Mayúscula', '🔠', 'mayúscula'], ['Diccionario', '📘', 'diccionario'], ['Redacción', '📝', 'redacción']]),
      g('curso-p2-mates', '3.º-4.º · Matemáticas', '✖️', [['Multiplicar', '✖️', 'multiplicar'], ['Dividir', '➗', 'dividir'], ['Tabla de multiplicar', '🔢', 'tabla de multiplicar'], ['Fracción', '🍕', 'fracción'], ['Mitad', '🌓', 'mitad'], ['Hora', '🕐', 'hora'], ['Reloj', '⏰', 'reloj'], ['Euro', '💶', 'euro'], ['Medir', '📏', 'medir']]),
      g('curso-p2-medio', '3.º-4.º · Conocimiento del Medio', '🗺️', [['Planeta Tierra', '🌍', 'tierra'], ['Mapa', '🗺️', 'mapa'], ['Río', '🏞️', 'río'], ['Montaña', '⛰️', 'montaña'], ['Pueblo', '🏘️', 'pueblo'], ['Ciudad', '🏙️', 'ciudad'], ['Ser vivo', '🌿', 'ser vivo'], ['Comida sana', '🥗', 'alimentación saludable'], ['Reciclar', '♻️', 'reciclar']]),
      g('curso-p2-artistica', '3.º-4.º · Educación Artística', '🎼', [['Flauta', '🪈', 'flauta'], ['Partitura', '🎼', 'partitura'], ['Ritmo', '🥁', 'ritmo'], ['Acuarela', '🎨', 'acuarela'], ['Collage', '🖼️', 'collage'], ['Escultura', '🗿', 'escultura'], ['Teatro', '🎭', 'teatro'], ['Canción', '🎵', 'canción'], ['Instrumento', '🎸', 'instrumento']]),
      en('curso-p2-ingles', '3.º-4.º · Inglés', [['Pencil', '✏️', 'lápiz'], ['Book', '📕', 'libro'], ['Teacher', '🧑‍🏫', 'profesor'], ['Classroom', '🏫', 'clase'], ['Cat', '🐱', 'gato'], ['Dog', '🐶', 'perro'], ['Happy', '😊', 'contento'], ['Sad', '😢', 'triste'], ['Monday', '📅', 'lunes']]),
      g('curso-p2-fisica', '3.º-4.º · Educación Física', '⚽', [['Calentar', '🔥', 'calentamiento'], ['Equipo', '👥', 'equipo'], ['Partido', '🏟️', 'partido'], ['Mi turno', '☝️', 'turno'], ['Equilibrio', '🤸', 'equilibrio'], ['Ganar', '🏆', 'ganar'], ['Perder', '😞', 'perder'], ['Juego limpio', '🤝', 'juego limpio'], ['Descansar', '🛑', 'descansar']])] },
    { stage: 'Primaria · 3.er ciclo (5.º y 6.º)', id: 'p3', boards: [
      g('curso-p3-lengua', '5.º-6.º · Lengua', '📖', [['Texto', '📄', 'texto'], ['Párrafo', '📃', 'párrafo'], ['Resumen', '🗒️', 'resumen'], ['Poema', '📜', 'poema'], ['Noticia', '📰', 'noticia'], ['Sinónimo', '🟰', 'sinónimo'], ['Antónimo', '↔️', 'antónimo'], ['Ortografía', '✅', 'ortografía'], ['Exposición oral', '🗣️', 'exposición']]),
      g('curso-p3-mates', '5.º-6.º · Matemáticas', '📐', [['Decimal', '🔢', 'número decimal'], ['Porcentaje', '💯', 'porcentaje'], ['Área', '⬛', 'área'], ['Perímetro', '🔲', 'perímetro'], ['Ángulo', '📐', 'ángulo'], ['Gráfica', '📊', 'gráfico'], ['Media', '⚖️', 'media'], ['Calculadora', '🧮', 'calculadora'], ['Problema', '❓', 'problema']]),
      g('curso-p3-medio', '5.º-6.º · Conocimiento del Medio', '🔬', [['Ecosistema', '🌳', 'ecosistema'], ['Energía', '⚡', 'energía'], ['Célula', '🦠', 'célula'], ['Sistema solar', '🪐', 'sistema solar'], ['Historia', '🏛️', 'historia'], ['España', '🇪🇸', 'España'], ['Europa', '🇪🇺', 'Europa'], ['Clima', '🌦️', 'clima'], ['Experimento', '🧪', 'experimento']]),
      g('curso-p3-artistica', '5.º-6.º · Educación Artística', '🎬', [['Fotografía', '📷', 'fotografía'], ['Vídeo', '🎬', 'vídeo'], ['Cómic', '💭', 'cómic'], ['Perspectiva', '🛤️', 'perspectiva'], ['Diseño', '✏️', 'diseño'], ['Danza', '💃', 'danza'], ['Orquesta', '🎻', 'orquesta'], ['Compás', '🎼', 'compás'], ['Concierto', '🎶', 'concierto']]),
      g('curso-p3-fisica', '5.º-6.º · Educación Física', '🏅', [['Resistencia', '🏃', 'resistencia'], ['Fuerza', '💪', 'fuerza'], ['Velocidad', '⚡', 'velocidad'], ['Flexibilidad', '🧘', 'flexibilidad'], ['Deporte', '🏀', 'deporte'], ['Reglas', '📋', 'regla'], ['Árbitro', '🧑‍⚖️', 'árbitro'], ['Beber agua', '💧', 'beber agua'], ['Respetar', '🤝', 'respetar']]),
      en('curso-p3-ingles', '5.º-6.º · Inglés', [["What's your name?", '❓', 'nombre'], ['My name is…', '🙋', 'yo'], ['How are you?', '🙂', 'pregunta'], ["I'm fine", '👌', 'bien'], ["I don't understand", '🤷', 'no entender'], ['Can you repeat, please?', '🔁', 'repetir'], ['Can I go to the toilet?', '🚽', 'baño'], ['Excuse me', '🙇', 'perdón'], ["Let's play!", '🎲', 'jugar']]),
      g('curso-p3-valores', '5.º-6.º · Valores Cívicos y Éticos', '⚖️', [['Derechos', '📜', 'derecho'], ['Deberes', '✅', 'deber'], ['Respeto', '🤝', 'respeto'], ['Igualdad', '🟰', 'igualdad'], ['Diálogo', '💬', 'diálogo'], ['Convivencia', '🏘️', 'convivencia'], ['Medio ambiente', '🌍', 'medio ambiente'], ['Solidaridad', '🫶', 'solidaridad'], ['Llegar a un acuerdo', '🤜', 'acuerdo']])] }
  ];
}

// Núcleo universal: adaptación al castellano de las 36 palabras del «Universal Core vocabulary»
// (Center for Literacy and Disability Studies, UNC; Project Core). Pocas palabras muy útiles para cualquier tema.
export function universalCore() {
  const W = (label, emoji, pos, kw, text) => [label, emoji, kw || label.toLowerCase(), text, pos];
  const words = [
    W('Yo', '🙋', 'persona'), W('Tú', '👉', 'persona'), W('Él', '👦', 'persona'), W('Ella', '👧', 'persona'), W('Querer', '🤲', 'verbo'), W('Gustar', '😍', 'verbo'),
    W('Poder', '💪', 'verbo'), W('Hacer', '🛠️', 'verbo'), W('Crear', '🧩', 'verbo'), W('Ir', '🚶', 'verbo'), W('Coger', '🫳', 'verbo'), W('Poner', '📥', 'verbo'),
    W('Mirar', '👀', 'verbo'), W('Ayudar', '🆘', 'verbo'), W('Abrir', '📂', 'verbo'), W('Parar', '✋', 'verbo'), W('Girar', '🔄', 'verbo'), W('Terminado', '🏁', 'adjetivo', 'terminar'),
    W('No', '🚫', 'negacion'), W('Más', '➕', 'adverbio'), W('Todo', '💯', 'determinante'), W('Algo', '🤏', 'determinante'), W('Esto', '👇', 'determinante'), W('Eso', '👉', 'determinante'),
    W('Igual', '🟰', 'adjetivo'), W('Diferente', '🔀', 'adjetivo'), W('Bien', '👍', 'adjetivo'), W('Aquí', '📍', 'adverbio'), W('Dentro', '📦', 'adverbio'), W('Encima', '⬆️', 'adverbio'),
    W('Arriba', '🔝', 'adverbio'), W('Qué', '❓', 'pregunta', 'qué', '¿qué?'), W('Dónde', '🗺️', 'pregunta', 'dónde', '¿dónde?'), W('Cuándo', '⏰', 'pregunta', 'cuándo', '¿cuándo?'), W('Quién', '🧑', 'pregunta', 'quién', '¿quién?'), W('Por qué', '🤔', 'pregunta', 'por qué', '¿por qué?')];
  return { id: 'nucleo-universal', name: 'Núcleo universal (36)', emoji: '🌐', items: words.map(([label, emoji, kw, text, pos]) => ({ id: 'nu-' + slug(label), label, emoji, kw, text: text || label.toLowerCase(), pos })) };
}

// Tamaño y complejidad del tablero según la intensidad del apoyo que necesita la persona (orientativo, no es un diagnóstico).
// Inspirado en las intensidades de apoyo (generalizado, extenso, limitado, intermitente) del modelo de apoyos de la AAIDD.
export const SUPPORT_PRESETS = [
  { id: 'generalizado', label: 'Muchísimo apoyo', desc: 'Pocos pictogramas muy grandes (2 por fila), solo las 5 primeras palabras del núcleo, modo sencillo y pulsación sostenida para evitar toques sin querer.', settings: { columns: 2, textScale: 1.3, simple: true, langLevel: 0, showLabels: true, speakOnTap: true, holdMs: 600, keyboard: false, keepSlots: true } },
  { id: 'extenso', label: 'Bastante apoyo', desc: 'Pictogramas grandes (3 por fila), primeras palabras del núcleo y modo sencillo.', settings: { columns: 3, textScale: 1.15, simple: true, langLevel: 2, showLabels: true, speakOnTap: true, holdMs: 0, keyboard: false, keepSlots: true } },
  { id: 'limitado', label: 'Algo de apoyo', desc: '4 pictogramas por fila, casi todo el vocabulario y todas las opciones de Comunicar.', settings: { columns: 4, textScale: 1, simple: false, langLevel: 4, showLabels: true, speakOnTap: true, holdMs: 0, keyboard: true, keepSlots: true } },
  { id: 'intermitente', label: 'Poco apoyo', desc: '6 pictogramas por fila, todo el vocabulario y el teclado para escribir.', settings: { columns: 6, textScale: 1, simple: false, langLevel: 5, showLabels: true, speakOnTap: false, holdMs: 0, keyboard: true, keepSlots: true } }
];
