# Guía de uso

## Primer uso

La primera vez se abre un asistente de 4 pasos: nombre, avatar y edad de la persona usuaria; prueba de voz; PIN de familia (recomendado) y qué secciones verá. Se puede saltar y cambiar todo después.

## Tres espacios: alumno, familia y profesorado

Al abrir la app se pregunta **«¿Quién va a usar PICTOMARU?»**:
- **🧒 El alumno** entra con un toque, **sin PIN**. Solo ve lo suyo: comunicar, pedir ayuda, agenda, rutinas, juegos, cuentos, calma… y las tareas para casa que le hayan mandado. No ve ajustes ni seguimiento. Si intenta abrirlos, se pide un PIN.
- **🏡 La familia** entra **con su PIN**. Su inicio tiene Casa y cole (mensajes, tareas, parte del día), cuaderno, agenda, rutinas, historias, seguimiento en casa, pasaporte, imprimir, perfiles y ajustes.
- **🧑‍🏫 El profesorado** entra **con su propio PIN** (el de la familia no sirve). Su inicio tiene el panel de clase, Casa y cole, seguimiento e informes, cuaderno, agenda, materiales e imprimir. Las y los profesionales (logopeda, terapeuta) entran por «Soy profesional», también con su PIN.

Si un espacio todavía no tiene PIN, se crea al entrar por primera vez. Cada espacio de adulto tiene el botón **«🧒 Pasar al espacio de…»** para dejarle la tablet al alumno. En el vínculo casa-cole, cada espacio firma con su nombre («Mamá», «Tutora»), aunque compartan tablet.

Arriba a la derecha:
- **⇄ Espacio** (🧒 Alumno, 🏡 Familia, 🧑‍🏫 Profesorado): toca para cambiar de espacio. Al salir de un espacio de adulto, para volver hay que poner otra vez el PIN. La sesión de adulto se cierra sola tras 10 minutos sin uso.
- **Perfil** (avatar y nombre): toca para cambiar de alumno.

Si la tablet es solo del alumno, en Ajustes → Roles y PIN → **Espacios** se puede elegir que se abra directamente su espacio, sin preguntar.

## 🤖 Asistente IA (espacio del profesorado)

En el inicio del profesorado, **Asistente IA** prepara borradores para trabajar con el alumno:
- **Historia social** a partir de una situación («ir al dentista»). Se guarda con pictogramas.
- **Rutina paso a paso** a partir de una tarea. Se guarda con pictogramas.
- **Tablero nuevo**: escribe un tema («excursión al zoo») y se crea una categoría del tablero con su vocabulario y pictogramas (los que no tiene la tablet se buscan en ARASAAC si hay internet).
- **Lectura fácil**: adapta una circular o un texto y lo enseña con pictogramas.
- **Objetivo de aprendizaje** con su criterio, que se crea en Seguimiento.
- **Ideas de actividades** para clase y casa, **mensaje para la familia** y **resumen de la semana** (estos dos se pueden enviar por Casa y cole).

**Todo funciona dentro de la tablet**, sin internet y sin que salga ningún dato. La primera vez hay que descargar el modelo (Qwen3, licencia Apache 2.0; mejor con wifi): «Normal» (1,7B, unos 1,3 GB) o «Más calidad» (4B, unos 2,5 GB, para tablets con 8 GB de memoria; escribe mejor pero tarda dos o tres veces más).

En **Texto a pictogramas**, con el modelo descargado, **🤖 Buscar por significado** busca pictograma para las palabras que no lo tienen a partir de una palabra equivalente («automóvil» → coche, «sed» → agua). Necesita unos 1,5 GB libres y una tablet con 4 GB de memoria o más. Cada texto tarda entre medio minuto y un minuto y medio, según la tablet.

⚠️ Es un modelo pequeño: escribe en buen castellano, pero a veces se le escapa alguna frase rara. **Revisa y corrige siempre el texto** antes de usarlo con el alumno; se puede editar antes de guardarlo. Desde «Borrar el modelo» se libera el espacio.

## 🎙️ Dictado por voz

Junto a los campos de texto de los adultos (cuaderno, observaciones, parte del día, mensajes, registro ABC y asistente IA) hay un botón **🎙️ Dictar**: púlsalo, habla y pulsa **⏹️ Terminar**; el texto se añade al campo y se puede corregir.

- Funciona **dentro de la tablet**, sin internet, y la voz no sale de ella. Usa Whisper (licencia MIT).
- La primera vez se descarga el reconocimiento de voz (unos 250 MB, mejor con wifi).
- La versión ligera de la app no lo trae: ahí se puede dictar con el micrófono del teclado de la tablet.

## 🧭 Visita guiada y buscador (adultos)

La primera vez que se entra como familia o profesional en una tablet aparece una **visita guiada** de 7 pasos que resalta cada parte (modo familia, buscador, Comunicar, Seguimiento, Panel de clase, Ajustes y perfiles). Se puede saltar y repetir desde Ajustes → Acerca de.

En el inicio, en modo familia o profesional, el buscador **«¿Qué quieres hacer?»** lleva a la pantalla buscada: «imprimir», «votar», «copia», «sueño», «signos»…

## 🌍 Idioma por pictograma y 🤟 lengua de signos

Al editar un pictograma se puede elegir **su idioma** (por ejemplo inglés en un perfil en castellano): al tocarlo se dice con esa voz, y una frase mixta se dice por trozos, cada uno con su voz.

También se le puede añadir su **signo**: grabar un vídeo o elegir un vídeo o foto de la galería. Con **Ajustes → Voz y tablero → Mostrar signos** activado, al tocar ese pictograma aparece el signo en una esquina (el vídeo en bucle y sin sonido; se cierra solo a los 10 s). Conviene grabar el signo como lo usa la persona, porque cambian según la zona.

## 🙂 Control con la cara y los ojos (Ajustes → Accesibilidad)

Para quien no puede tocar la pantalla. Usa la cámara delantera y funciona sin internet: la imagen se analiza en la tablet, no se guarda ni se envía. Se activa para cada alumno y solo funciona en las pantallas del alumno, no en las de adultos.

- **🙂 Mover la cabeza** (recomendado): un puntero amarillo sigue la cabeza y el botón al que apunta se rodea. La **sensibilidad** se ajusta para quien hace movimientos muy pequeños. Al llegar arriba o abajo del todo, la pantalla se desplaza.
- **👀 Mover los ojos** (experimental): primero hay que **calibrar** mirando 9 puntos; la app mide la precisión y dice si es buena, justa o mala. Con la cámara de una tablet es poco precisa: pocos botones, grandes, tablet fija y buena luz. No sustituye a un lector ocular.
- **😌 Un gesto como pulsador**: los botones se resaltan uno a uno (barrido) y el gesto elige.

**Cómo elige**: quedándose quieto encima (de 0,8 a 4 segundos) o con un gesto que se mantiene: cerrar los ojos, abrir la boca, sonreír o subir las cejas. Los gestos se comparan con la cara en reposo.

Con **🧪 Probar** se ensaya con seis dibujos grandes. En la pantalla se ve siempre un cartel con la cámara activa, para **pausar** (⏸) o **volver a centrar** (🎯). Si deja de verse la cara no se elige nada, y al volver se centra solo. Con la cara no se puede cambiar de alumno ni entrar en los espacios de adultos.

Consejos: tablet fija a la altura de la cara, a unos 40-60 cm, con la luz delante. Gasta más batería. Conviene ajustarlo con un terapeuta ocupacional o logopeda. La versión **ligera** no lo trae.

## 🤝 Tablero según el apoyo (Ajustes → Accesibilidad)

Cuatro configuraciones que cambian a la vez el tamaño, los pictogramas por fila, el nivel de lenguaje y las opciones de Comunicar: **Muchísimo apoyo** (2 por fila, 5 palabras, modo sencillo y pulsación sostenida), **Bastante apoyo** (3 por fila), **Algo de apoyo** (4 por fila) y **Poco apoyo** (6 por fila, todo el vocabulario y teclado). Inspiradas en las intensidades de apoyo de la AAIDD (generalizado, extenso, limitado, intermitente). Son orientativas, no un diagnóstico; cada ajuste se puede cambiar después.

## 💬 Comunicar

### Vocabulario núcleo, colores y niveles
- La primera página, **Núcleo**, reúne las palabras más usadas en cualquier conversación (yo, querer, más, no, ayudar, parar, ir, gustar…). **Siempre están en el mismo sitio**, para que la mano aprenda dónde están.
- La **barra núcleo** (yo, querer, más, no, ayudar, parar) aparece fija encima de cualquier categoría: «yo quiero» + «galleta» sin volver atrás.
- **Colores por tipo de palabra** (Fitzgerald): amarillo personas, verde acciones, naranja cosas y lugares, azul descripciones, rojo negación, rosa social, morado preguntas.
- **Nivel de lenguaje** (Ajustes → Voz y tablero): en nivel 1 solo se ven las primeras palabras; las demás dejan su hueco vacío. Al subir de nivel aparecen en esos huecos, sin mover nada.
- **Conjugación**: tras «yo», «tú», «él», «nosotros»… el primer verbo se conjuga solo (yo + querer → «yo quiero»; yo + no + gustar → «no me gusta»).
- **🖼️ Escenas**: fotos con zonas táctiles (la cocina, el baño, la clase…). Cada zona dice un pictograma. Familia/profesional crea escenas con «Nueva escena (foto)» y dibuja zonas arrastrando con el dedo.
- **🎯 Practicar esta frase**: convierte la frase formada en un ejercicio. En Practicar → «Frases con mi tablero» se repite tocando los pictogramas en su sitio habitual; si se toca otro, la app dice «Busca: …» y marca dónde está.
- **🧑‍🏫 Modelar**: para el adulto que enseña. Lo que toca se dice y se resalta, sin cambiar la frase de la persona usuaria.


1. Elige una **categoría** (Núcleo, Básico, … o un **tablero por situación**: En el médico, En clase, En la tienda, En el parque, Comiendo fuera; Necesidades, Emociones, Personas, Acciones, Lugares, Comida, Conversar…).
2. Toca pictogramas: se dicen en voz alta y se añaden a la **frase**.
3. **🔊 Hablar** dice la frase completa. **⌫** borra la última palabra, **✕** toda la frase, **⭐** la guarda como favorita, **📤** la comparte.
4. Las **sugerencias** aparecen según lo que más se usa y lo que suele ir después de la última palabra.
5. **Modo sencillo** quita sugerencias y favoritas y agranda los botones.
6. **🔎 Buscar pictograma**: encuentra un pictograma en cualquier categoría.
7. **⌨️ Escribir**: para quien puede escribir. Sugiere palabras a medida que se escribe (según el tablero, las favoritas y lo ya dicho). Se puede decir, añadir a la frase o guardar como favorita.
8. **👍 Sí / 👎 No**: respuesta rápida a pantalla completa (Sí, No, No lo sé).
9. **🖨️ Tablero en papel**: genera un tablero imprimible con todas las categorías visibles e imágenes, para cuando no hay dispositivo o batería.

### Editar el tablero (familia o profesional)

**✏️ Editar tablero** → toca un pictograma para cambiarlo, o **➕ Añadir**. En el editor:

- **Buscar ARASAAC** (necesita Internet): el pictograma elegido se guarda en el perfil y luego funciona sin conexión.
- **📷 Foto o galería**: fotos de personas, objetos o lugares propios (se reducen para ahorrar espacio).
- **Emoji**: alternativa rápida.
- **🎙️ Grabar mensaje**: hasta 20 s con la voz de alguien de confianza; se reproduce en lugar de la voz sintética.
- Ordenar (◀ ▶), ocultar o eliminar pictogramas; crear, renombrar, ocultar, mover o eliminar categorías.
- **🕘 Frases recientes** (botón junto a ⭐ en la barra de la frase): las últimas 20 frases dichas; al tocar una se repite, y ☆ la guarda como favorita.
- **⬇️ Descargar pictogramas**: descarga de ARASAAC las imágenes que falten para tenerlas sin conexión.
- **📚 Tableros temáticos**: frases listas para el dentista, la peluquería, la piscina, un cumpleaños, el supermercado, el autobús y la playa. Se añaden como una categoría más y se pueden cambiar.
- **📤 Compartir como imagen**: crea un JPG de la categoría (con la atribución de ARASAAC) y abre «Compartir» para enviarlo por WhatsApp, correo, etc. Incluye hasta 48 pictogramas (60 en categorías grandes); para más, usa «Imprimir tableros».

**🎓 Por cursos y niveles** (en «Editar tablero»):
- **Por cursos**: vocabulario de aula para Infantil (3 a 6 años) y para cada ciclo de Primaria (1.º-2.º, 3.º-4.º y 5.º-6.º), organizado por las áreas del currículo LOMLOE (Real Decreto 95/2022 de Infantil y 157/2022 de Primaria): Lengua, Matemáticas, Conocimiento del Medio, Educación Artística, Educación Física y, en 5.º-6.º, Valores Cívicos y Éticos. Se añade por categoría o el curso entero, y se puede cambiar y repartir al aula. Es una selección de PICTOMARU, no una lista oficial; cada centro la adapta. Incluye **Inglés** en cada ciclo de Primaria: esos pictogramas se dicen con voz inglesa (la de la tablet si tiene, o la voz incluida eSpeak, que suena algo robótica).
- **Por nivel de lenguaje**: además de los niveles del núcleo (Ajustes → Voz y tablero → Nivel de lenguaje, del 0 al 5), se puede añadir el **núcleo universal de 36 palabras**, adaptación al castellano del «Universal Core vocabulary» (Center for Literacy and Disability Studies, Universidad de Carolina del Norte).
- **Por apoyo**: ver «Tablero según el apoyo» en Ajustes → Accesibilidad.

**📥 📤 Formato OBF/OBZ** (en «Editar tablero»): el formato abierto que usan otras apps de comunicación para intercambiar tableros. **Exportar categoría (OBF)** guarda la categoría con sus textos, colores e imágenes (fotos propias y pictogramas incluidos en la app, con su licencia de ARASAAC). **Exportar todo (OBZ)** guarda todas las categorías visibles en un archivo. **Importar tablero** acepta .obf y .obz de otras apps: cada tablero se añade como una categoría nueva (📥). Las imágenes que vienen dentro del archivo se importan; las que son enlaces a internet o SVG no, y la app avisa de cuántas. Los pictogramas que solo tienen emoji se exportan solo con su texto.

**🕒 Tablero según la hora** (Ajustes → Voz y tablero): franjas como «Comida de 13:00 a 14:30». Al abrir Comunicar dentro de una franja se muestra su categoría. Si la persona elige otra, se respeta hasta la franja siguiente.

## 📅 Agenda

- **Hoy**: actividades ordenadas por hora, la actual o siguiente destacada. **✓ Hecho** marca la actividad (cuenta para el seguimiento).
- **Semana**: los 7 días de un vistazo.
- **Mes**: calendario del mes con los días especiales marcados (actividades con fecha concreta y eventos de la cuenta atrás, con su pictograma). Al tocar un día se ve su agenda completa y se puede escuchar.
- **Editar**: actividad con pictograma, hora, días que se repite o fecha concreta, rutina asociada y **recordatorio**. En Android los recordatorios son notificaciones del sistema (de todos los perfiles); en el navegador solo avisan con la app abierta.
- **🎉 Añadir festivos** (en Editar): elige tu comunidad (y tu isla, en Canarias) y se añaden los festivos nacionales y autonómicos hasta diciembre de 2027, según el BOE. No trae los dos festivos de cada localidad ni los días sin clase de cada centro. Si cambias de comunidad, se quitan los de la anterior.
- **📥 Importar calendario** (en Editar): elige un archivo `.ics` (o el `.zip` de Google Calendar) y marca qué quieres. Trae lo que hay desde hoy y durante un año: actos, excursiones, clases que se repiten, vacaciones… Las reuniones de adultos vienen sin marcar. Si vuelves a importar el mismo calendario, se actualizan fecha y hora y se conserva el pictograma que hayas puesto; lo que se haya borrado del calendario original hay que quitarlo a mano. Con Casa y cole, llega a las demás tablets.
  - **Desde Google Calendar**: en un ordenador, ⚙️ Configuración → Importar y exportar → Exportar. Pasa el archivo a la tablet por correo, Drive o cable.
- **🏠 Sin cole**: en los festivos y vacaciones se quitan de la agenda las actividades del cole. Al importar se elige cuáles; también se puede marcar a mano al editar una actividad con fecha.
- **Varios días**: con «Hasta el día» una actividad dura varios días (vacaciones) o deja de repetirse (fin de curso).
- **Aviso de transición** (5, 10 o 15 minutos antes): con la app abierta aparece una pantalla grande con el pictograma, una cuenta atrás, un sonido suave y la voz («En 5 minutos: Recreo»). Si se abre la app dentro de ese tiempo, el aviso sale con los minutos que quedan. En Android también se programa una notificación del sistema a esa hora.

## 🧘 Calma

Un rincón para tranquilizarse:
- **🎈 Respirar**: el globo crece mientras se coge aire (4 s) y se encoge al soltarlo (6 s), con la voz «Coge aire» / «Suelta», 5 veces. Con «Reducir animaciones» el globo no se mueve y lo marcan el texto y la barra.
- **🔢 Contar**: del 1 al 10 o del 10 al 1, despacio y en voz alta.
- **🌊 Sonidos**: lluvia, mar o ruido suave, generados en el momento (sin internet). Se paran tocándolos otra vez.
- **🧸 Lo que me calma**: pictogramas que elige la familia (abrazo, auriculares, sitio tranquilo…); al tocarlos se dice la frase. Un adulto puede añadir o quitar.

## 📚 Cuentos

Cuentos cortos con un pictograma encima de cada palabra (vienen tres de ejemplo: «Toby tiene sed», «Vamos a la playa» y «Buenas noches»). **🔊 Leer la página** lo lee entero; **👆 Palabra a palabra** dice cada palabra resaltándola mientras suena (se para con «⏹ Parar» o al cambiar de página). Tocar una palabra la dice. Los adultos crean cuentos propios: título, portada y páginas con texto y un dibujo o foto opcional; el texto se convierte solo en pictogramas. Se pueden repartir al aula y pasar a otra tablet.

**🎵 Canciones populares**: 8 canciones infantiles de tradición oral (dominio público) con un pictograma en cada palabra. Con «👆 Palabra a palabra» se resaltan las palabras para ir cantando juntos.

**📚 Más cuentos de PICTOMARU**: debajo de «Mis cuentos» hay una biblioteca con 12 cuentos más para situaciones del día a día (el cumpleaños, el médico, la lluvia, el primer día de cole, pedir ayuda, esperar turno, el súper, la tormenta, cortarse el pelo, el parque, el baño…). Se leen directamente; con **📥 Copiar a mis cuentos** (adulto) pasan a «Mis cuentos» para cambiarlos.

## 📝 Listas

Listas con pictogramas para seguirlas y tachar: vienen «La compra» y «Recoger mi cuarto». Al tocar una cosa se tacha y se oye; al terminar avisa «¡Lista terminada!». **↺ Empezar de nuevo** las desmarca. Un adulto las edita: «Añadir varias cosas a la vez» (separadas por comas; cada una recibe el pictograma de su palabra principal) o una a una con pictograma o foto.

## 🎉 Cuenta atrás

Para anticipar días especiales (cumpleaños, excursión, vacaciones). Un adulto añade el evento con pictograma y fecha. Se ve el número de días que faltan, la fecha y un calendario de bolitas: las de los días ya pasados aparecen tachadas (se muestran hasta 31). Al tocar el pictograma se oye «Faltan 3 días para el cumpleaños». En las dos semanas anteriores, el inicio muestra el próximo evento.

## 🪜 Rutinas

**▶ Empezar** muestra un paso cada vez, lo dice en voz alta y, si tiene tiempo asignado, ofrece un temporizador. Al terminar se gana una estrella y queda registrado. **✏️ Editar** permite añadir, ordenar y modificar pasos.

**🎬 Vídeo en un paso** (vídeo-modelado): en «Editar», el botón 🎬 de cada paso permite **grabar un vídeo** con la cámara o **elegirlo de la galería** (máximo 20 MB, unos 30 segundos). Al hacer la rutina, ese paso muestra el vídeo con sus controles en lugar del pictograma. Los vídeos se guardan solo en la tablet y van incluidos en las copias de seguridad y en «Pasar a otra tablet».

**Plantillas de clase (adultos):** al final de «Rutinas», «🏫 Plantillas de rutinas de clase» ofrece 9 rutinas del colegio (llegar a clase, asamblea, trabajar en la mesa, baño, recreo, comedor, cambiar de actividad, irme a casa y simulacro). «➕ Añadir» o «➕ Añadir todas»; después se pueden editar y repartir al aula desde el Panel de clase. La persona usuaria no ve las plantillas.

## ⏳ Temporizador

Elige 1–30 minutos o un tiempo propio, escribe opcionalmente qué se espera y pulsa **Empezar**. El anillo pasa de verde a amarillo y rojo; al terminar avisa con voz y vibración.

## 🧩 Juegos

**📷 Apunta y aprende** (arriba en Juegos): se apunta con la cámara a un objeto y se pulsa **📸 ¿Qué es?**; la tablet dice «Es una manzana» y enseña su pictograma (el del tablero del niño o la niña si esa palabra está en él). También con **🖼️ Usar una foto**. Reconoce más de 150 cosas del día a día (comida, ropa, juguetes, muebles, vehículos, animales…). La primera vez descarga el reconocimiento (unos 15 MB); después funciona sin internet y la imagen no sale de la tablet. Si no lo reconoce, dice «No lo reconozco»: mejor de cerca y con luz. No está en la versión ligera.

**Niveles**: cada juego tiene 200 niveles. Del 1 al 8 están hechos a mano y cada uno se nota más difícil; del 9 al 200 la dificultad sigue subiendo poco a poco (más opciones, series más largas, puzles de hasta 49 piezas, contar hasta 30, menos tiempo para mirar). El nivel se ajusta solo: 2 aciertos seguidos suben uno y 2 fallos lo bajan. Arriba de cada juego, «◀ Nivel 37 de 200 ▶» permite cambiarlo (también de diez en diez o escribiendo el número). Cada 25 niveles se gana una medalla (bronce, plata, oro, trofeo del nivel 100, diamante, corona, cohete y campeón en el 200).

- **Emociones**: reconocer emociones por su pictograma (niveles 1-3) o deducir cómo se siente alguien en una situación (niveles 4-5).
- **Categorías**: decir a qué grupo pertenece cada pictograma (2 a 4 grupos).
- **Memoria**: parejas de pictogramas (3 a 10 parejas según nivel).
- **Asociación**: escucha una palabra y elige su pictograma (2 a 6 opciones; en niveles altos sin texto o solo con audio).
- **Secuencias**: ordenar los pasos de una de las rutinas del perfil.
- **Clasificar**: todos los pictogramas a la vez en 2 a 4 cajas. Se arrastran con el dedo o se toca el pictograma y luego la caja (también con teclado o pulsador).
- **¿Con qué letra empieza?**: se ve y se oye la palabra de un pictograma y se elige su primera letra (de 2 a 4 letras; en los niveles altos sin la palabra escrita y con letras que se confunden, como b/d/p o m/n).
- **¿Cuántas sílabas?**: se da una palmada por sílaba con el botón 👏 y se elige el número; al acertar se ve la palabra separada (pe-lo-ta).
- **¿Cuántos hay?**: aparece el mismo dibujo varias veces; al tocarlos se numeran (1, 2, 3…) y se elige el número. Del 1 al 3 en el nivel 1 hasta el 1 al 10 en el nivel 5.
- **El intruso**: varios pictogramas de una categoría del tablero y uno de otra; hay que encontrar el que no es del grupo.
- **Repite la serie**: se iluminan unos pictogramas en orden mientras se dice su nombre y hay que tocarlos igual (de 2 a 5 pasos). Si se falla, se vuelve a enseñar la serie.
- **Las sombras**: se ve la silueta negra de un pictograma y hay que elegir de quién es; al acertar aparece en color. Las fotos propias no se usan en este juego.
- **Puzle**: el dibujo de un pictograma (o una foto propia del tablero) partido en piezas, de 2 a 49. Se toca una pieza y después el hueco donde va. En los niveles 1 a 3 se ve el modelo al lado.
- **Contrarios**: se ve una palabra con su dibujo (grande, frío, día…) y hay que elegir la contraria.
- **¿Quién hace este sonido?**: la tablet dice un sonido («¡Guau, guau!», «¡Ring, ring!») y hay que elegir quién lo hace. En los niveles 1 y 2 se ve también escrito.
- **¿Qué falta?**: se ven 3 a 6 pictogramas unos segundos, se tapan y falta uno; hay que encontrarlo entre las opciones.

Tras un acierto, el juego espera a que la voz termine de hablar y deja una pausa antes de pasar al siguiente ejercicio. El nivel sube tras dos aciertos seguidos y baja tras dos fallos. También se puede elegir a mano. Las estrellas desbloquean logros. No hay comparaciones entre personas.

**Leer**: niveles 1-2 leer una palabra y tocar su dibujo, 3 elegir la palabra de un dibujo, 4 formarla con sílabas, 5 con letras. **Mi nombre**: escribir el nombre con letras; en los niveles 1-2 se ve el modelo, en el 5 aparece todo el abecedario.

**Sin frustración:** en una ronda nunca hay dos opciones con el mismo dibujo, ni emociones que también valdrían para la situación. Si la persona falla, esa opción se apaga; tras dos intentos se resalta la correcta para que termine con éxito. «¿Dónde está…?» y «Categorías» usan los tableros concretos (comida, personas, lugares, acciones, emociones y los creados por la familia), no el núcleo ni las frases.

## 😊 Emociones

- **Cómo me siento**: emoción + termómetro (1 muy bien – 5 muy mal) + qué necesito. **Decirlo** lo pronuncia; **Guardar** lo anota en el diario. Si el nivel es 4 o 5 se abre **Calmarme**.
- **Calmarme**: respiración guiada, contar hasta 10, pedir un descanso y otras estrategias.
- **Mi diario**: gráfico de los últimos 14 días y registros.

## 🏅 Motivación

- **Primero / Después**: el adulto elige dos pictogramas («Primero lavar manos, después jugar»). **Decir** lo anuncia y **«Primero» terminado** refuerza y anuncia lo siguiente.
- **Economía de fichas**: se elige una recompensa y cuántas fichas hacen falta (3–10). El adulto da las fichas; al completarlas se celebra y se registra.

## 📖 Historias sociales · 🛒 Practicar · 🆘 Ayuda · ↔️ Elegir

- **Historias**: se leen página a página con voz. Familia/profesional puede crear historias con fotos reales y grabar la narración de cada página con su propia voz.
- **📚 Historias ya escritas** (solo familia y profesorado): 20 historias para situaciones habituales, en cinco grupos. Al añadir una se guarda en el perfil y se cambia como las demás. Son borradores hechos con ayuda de IA: léela antes y ajústala a lo que va a pasar de verdad.
- **🖼️ Repasar pictogramas** (solo familia y profesorado): todas las historias con sus dibujos a la vista. Toca uno para cambiarlo.
- **Practicar**: situaciones (comprar el pan, perderse, conocer a alguien, pedir ayuda en clase) con opciones y refuerzo.
- **Pedir ayuda**: mensajes grandes y claros para enseñar a otra persona o enviar. Si se activa la **ficha de ayuda** (Ajustes → Ficha de ayuda) aparecen el nombre, la persona de contacto con botón para llamar y cómo ayudar. **No avisa automáticamente a nadie. En una emergencia, llama al 112.**
- **Elegir**: prepara 2–4 opciones con pictogramas para que la persona elija.

## 🏷️ Etiquetas NFC (familia y profesorado)

- En **Rutinas → Etiquetas NFC** se preparan pegatinas que, al acercar la tablet, abren una rutina, una historia o una pantalla del alumno, o dicen una frase corta. Hace falta una tablet con NFC y la app de Android; muchas tablets no lo tienen, y la pantalla lo dice.
- Sirven las etiquetas NTAG213 o NTAG215. Si la etiqueta ya tiene otro contenido, la app pregunta antes de borrarlo.
- La tablet tiene que estar encendida y desbloqueada. La rutina o la historia tiene que estar en el perfil abierto.
- Lo escrito en la etiqueta no va cifrado: no pongas datos personales. Una etiqueta nunca abre los espacios de adultos.

## 🤕 ¿Dónde me duele?

- Se abre desde el inicio o desde **Pedir ayuda**, también en modo bloqueado. Se toca en el dibujo dónde duele (cuerpo, cara o espalda), cuánto y cómo es, y **🔊 Decirlo** lo dice en voz alta.
- Al decirlo queda apuntado con fecha y hora. En **📋 Registro** (solo familia, profesional y profesorado) se añaden notas, se comparten los últimos 30 días y, con el vínculo, se envía por Casa y cole.
- El dibujo no distingue derecha e izquierda: compruébalo y apúntalo en la nota. **No es un diagnóstico.** Si el dolor es fuerte, no se pasa o te preocupa, consulta con un profesional sanitario; en una emergencia, llama al 112.

## 📈 Seguimiento (familia / profesional)

- **Objetivos**: título, área, criterio de logro, notas y estado. Cada intento se registra como *Conseguido*, *Con apoyo*, *En proceso* o *No conseguido*, con nota. Se muestra un índice de logro (con apoyo cuenta la mitad).
- **Observaciones**: notas fechadas, opcionalmente vinculadas a un objetivo.
- **🧭 Registro ABC**: para entender a qué responde una conducta. **A** (antecedente: qué pasó justo antes, con opciones frecuentes y texto libre), **B** (conducta: descripción objetiva, intensidad de 1 a 5 y duración) y **C** (consecuencia: qué pasó después). También cuándo y dónde. El resumen de los últimos 30 días muestra en qué franja del día pasa más y los antecedentes y consecuencias más frecuentes, con gráficas y tablas. Va incluido en el informe (PDF, HTML, TXT) y en el CSV.
- **🌙 Hábitos**: **sueño** (noche, hora de acostarse y levantarse, despertares), **comidas** (desayuno, comida, merienda o cena y cuánto: nada, poco, la mitad o todo) y **baño** (pis o caca; en el váter u orinal, escape o pañal). Resumen de 14 días con horas de sueño por noche, cuánto come de media y porcentaje en el váter, cada gráfica con su tabla. Incluido en el informe y el CSV. Son datos para llevar a la consulta, no un diagnóstico.
- **Actividad**: vocabulario más usado y pictogramas aún sin usar; **🗺️ Mapa de uso**: cada categoría del tablero tal cual, con cada pictograma coloreado según las veces que se ha usado (de blanco «sin usar» a verde azulado oscuro «30 o más»), su número y una tabla con los datos. Ayuda a ver qué vocabulario falta modelar; y lo registrado automáticamente (frases, agenda, rutinas, juegos, emociones…).
- **Evolución**: gráficos semanales de objetivos y autonomía, y termómetro medio.
- **Informe**: periodo y secciones; **Imprimir** (navegador), **Guardar informe** (HTML imprimible), **PDF**, **TXT** o **CSV** (para hojas de cálculo). En Android se abre «Compartir» para guardarlo en Drive, Archivos o enviarlo.

## 🔗 Casa y cole: vínculo y trabajo compartido (familia, profesional o profesor)

Une las tablets de un alumno (la de casa, la del cole, la de la logopeda…) para que se sincronicen solas cuando tienen internet. El apartado tiene pestañas:
- **💬 Mensajes**, con **mensajes rápidos** de un toque («Necesitamos ropa de cambio», «Hoy ha dormido poco»…) y aviso de **«✓✓ Visto por…»** cuando la otra tablet los ha leído.
- **🏠 Tareas para casa**: el cole manda una actividad (un juego, una rutina, una historia, un cuento…) con fecha e indicaciones. En casa se abre con «▶ Hacerla ahora», se marca como hecha con un comentario y el cole lo ve.
- **📋 Parte del día**: en unos toques, comida, descanso, ánimo, baño, qué ha hecho y qué hay que traer.
- **🎯 Objetivos**: los objetivos de Seguimiento se comparten. Casa y cole apuntan cómo ha ido cada vez (conseguido, con apoyo…), y cada registro dice si fue en 🏡 casa, en el 🏫 cole o en 🩺 terapia. También se comparten las observaciones.
- **📷 Fotos del día**: una foto de lo que ha hecho, para hablar de ello en casa. Se reduce de tamaño y viaja cifrada.
- **📊 Resumen de la semana**: une tareas, partes, objetivos (casa frente a cole) y observaciones. Se comparte como texto o se guarda en PDF para la tutoría.

Las tareas, el parte, los objetivos, las fotos y el resumen funcionan también sin vínculo, en una sola tablet. Además se sincronizan:
- **Cuaderno casa-cole**: la nota del colegio y el mensaje de casa llegan a todas las tablets (si dos escriben el mismo día, se queda la más reciente).
- **Agenda**: las actividades nuevas, cambiadas o quitadas (sin las fotos propias).
- **📦 Materiales**: rutinas, historias y categorías con sus fotos y audios (hasta 1,4 MB por envío con ntfy.sh, que la otra tablet debe recoger en 3 horas; hasta 2,5 MB con Supabase); quien los recibe decide si los añade.

**Cómo se vincula con QR (lo más fácil)**: en una tablet, Casa y cole → Vincular → escribe su nombre («Mamá») → **Crear un vínculo nuevo**: aparece el QR (también en ⚙️ Vínculo → **📱 Mostrar QR**). Arriba eliges **para quién** es:
- **🧒 Tablet del alumno**: la tablet que lo escanee será la del niño o la niña. Se abre siempre en su espacio, sin PIN.
- **🏡 Familia**: la tablet o el móvil que lo escanee entra en el espacio Familia de ese alumno y crea su PIN (o pide el que ya tenga).
- **🧑‍🏫 Profesorado**: igual, en el espacio Profesorado.

En la otra tablet: en la primera pantalla «¿Quién va a usar PICTOMARU?» → **📷 Unirme con un código QR** (o Casa y cole → Vincular → **📷 Escanear el QR de otra tablet**) y apunta con la cámara (o usa una foto del QR). Si esa tablet no tiene todavía la ficha del alumno, se crea sola con su nombre y avatar; si ya la tiene, se elige. Todas quedan unidas en la ficha del mismo alumno. 🔒 El QR da acceso a todo lo del vínculo: enséñalo solo a quien trabaja con el alumno.

**Accesos temporales o de solo ver**: al enseñar el QR de 🏡 Familia o 🧑‍🏫 Profesorado puedes elegir **Qué puede hacer** (ver y escribir, o 👀 solo ver) y **Hasta cuándo** (sin fin, 1 semana, 1 mes o 3 meses). Es útil para una sustituta, una logopeda que viene unas semanas o una cuidadora. Al caducar, la tablet que enseñó el QR cambia el código del vínculo sola (la próxima vez que tenga internet) y la temporal queda fuera. Una tablet de solo ver no puede escribir ni pasar el acceso a otras, y las demás tablets ignoran lo que mande.

**🔔 Avisos con la app cerrada** (solo en la app de Android): en Casa y cole → ⚙️ Vínculo, activa «Avisarme de las novedades aunque PICTOMARU esté cerrada» (Android pedirá permiso para enseñar avisos). Cada 15 minutos más o menos, si hay internet, Android mira si las otras tablets han mandado mensajes, tareas, partes del día, fotos, informes o cambios de agenda, y enseña un aviso por alumno («PICTOMARU · Lucas»). Se descifra en la propia tablet; en la pantalla de bloqueo solo pone «Novedades de casa y cole». Con la app abierta no hay aviso (ya lo enseña la app). Algunas marcas (Xiaomi, Huawei, Samsung con ahorro de batería) pueden retrasarlos: si no llegan, quita a PICTOMARU del ahorro de batería en los ajustes de Android.

**Quitar una tablet o cambiar el código**: en Casa y cole → ⚙️ Vínculo aparecen todas las tablets unidas. **Quitar** deja fuera a una (se ha perdido, ha cambiado la tutora…). **🔐 Cambiar el código** sirve si un QR o el código han llegado a quien no debía. En los dos casos el vínculo pasa a un código nuevo, que se manda cifrado solo a las tablets que se quedan, con la clave propia de cada una: pasan solas, sin hacer nada. Una tablet con una versión antigua de PICTOMARU tendrá que escanear el QR nuevo. Lo que la tablet retirada ya tenía se queda en ella (no se puede borrar a distancia).

**Cómo se vincula con el código**: en el perfil del alumno, inicio → 🔗 Casa y cole → pestaña Vincular → escribe el nombre de esta tablet («Mamá», «Tutora de 2.º B») → **Crear un vínculo nuevo** → **Enviar el código** (por WhatsApp, por ejemplo). En la otra tablet, en el perfil del mismo alumno: Casa y cole → pega el código → **Unirme**. Se sincroniza al abrir la app, cada minuto con la app abierta y con «Sincronizar ahora».

**Privacidad**: todo se cifra en la tablet (AES-GCM de 256 bits, con una clave que sale del código) antes de enviarse. El servidor solo guarda datos ilegibles y no puede saber de quién son. Quien tenga el código puede leerlo todo: compártelo solo con la familia y el profesorado del alumno. Al tratarse de datos de menores, conviene que el centro lo conozca y lo apruebe.

> ⚠️ **Desde el 16/12/2026 ntfy.sh rechaza los envíos desde páginas y apps web** ([aviso oficial](https://blog.ntfy.sh/2026/12/16/abuse-cross-site-publishing/)), también los de PICTOMARU. Hasta que haya otra solución, el vínculo necesita el servidor propio de más abajo. Lo pendiente de enviar no se pierde: sale al cambiar de servidor.

**Servidor**: por defecto se usa **ntfy.sh**, un servicio público y de código abierto que pasa los mensajes cifrados entre las tablets:
- Guarda los mensajes **12 horas** y los adjuntos (materiales grandes) **3 horas**. Si una tablet pasa más tiempo sin internet, al volver pide a las demás lo que le falta: los mensajes de las 2 últimas semanas, el cuaderno de las 3 últimas y la agenda, con lo cambiado y lo quitado. Le llega cuando otra tablet del vínculo abre PICTOMARU, así que puede tardar un poco. Las fotos y los materiales que caduquen sin recogerse sí se pierden: hay que volver a mandarlos.
- Es gratuito y no da garantías: si muchas tablets de la misma red envían mucho, puede frenar los envíos un rato (se reintentan solos).

**Servidor propio (necesario ahora)**: si el centro quiere que los mensajes se guarden más tiempo, puede usar un proyecto de Supabase (tiene plan gratuito):
1. Entra en supabase.com, crea una cuenta y un proyecto nuevo (región **Europa**, por ejemplo Frankfurt).
2. En **SQL Editor**, pega el contenido de `supabase/vinculo.sql` de este repositorio y pulsa **Run**.
3. En los ajustes del proyecto, apartado de API, copia la **Project URL** y la clave pública: **publishable** (`sb_publishable_…`) o, en proyectos antiguos, **anon**. Nunca uses la clave secreta (`sb_secret_…` o service_role).
4. Ponlas en Casa y cole → ⚙️ Vínculo → Servidor del vínculo **en una sola tablet** y pulsa **Guardar servidor**: la app comprueba que funciona. (También se pueden dejar puestas para todos en `src/js/core/sync-config.js`.)
5. Enseña el **QR** a las demás tablets, o usa **Enviar el código**: les pasa también el servidor. Las que ya estaban unidas deben escanearlo otra vez; no pierden mensajes ni lo pendiente de enviar.

Los proyectos gratuitos de Supabase [se pausan si apenas se usan durante 7 días](https://supabase.com/docs/guides/platform/free-plan-pausing) (en vacaciones, por ejemplo): se reactivan desde supabase.com. Los avisos con la app cerrada funcionan también con este servidor desde la 1.41.0.

## 📦 Pasar a otra tablet (sin internet)

- **Enviar materiales**: marca rutinas, historias, actividades de agenda o categorías del perfil en uso y pulsa «Crear archivo». Lleva sus fotos y audios, no datos de seguimiento.
- **Enviar alumnos** (solo familia): perfiles completos en un archivo **cifrado con contraseña**. Di la contraseña en persona.
- **Recibir**: en la otra tablet, «📂 Elegir archivo». Los materiales se añaden al perfil en uso (si ya se recibieron, se actualizan) y los alumnos se añaden como perfiles nuevos.
- El archivo se puede pasar por Bluetooth, Quick Share, cable, correo o una memoria USB.

## 🌍 Idioma de comunicación

En Ajustes → Voz y tablero → «Idioma de comunicación»: español, català, galego, euskara o English. Cambia la voz, la búsqueda de pictogramas en ARASAAC y, si lo aceptas, traduce el vocabulario núcleo (solo las palabras que no hayas cambiado). Los pictogramas no cambian. La pantalla de inicio, los títulos y los botones principales del comunicador («Hablar», «Escribir», «Escenas», «Sí / No») también se muestran en ese idioma. La conjugación automática solo funciona en español, y la parte de adultos, los menús y los mensajes de los juegos siguen en español. Necesitas tener instalada en la tablet una voz de ese idioma.

## 📒 Cuaderno casa‑colegio («Hoy he…»)

- Se rellena solo con lo que la persona ha hecho ese día: actividades de agenda marcadas, rutinas e historias terminadas, juegos, frases dichas y emociones registradas.
- **🔊 Contar mi día** lo dice con voz («Hoy he hecho: desayunar, … Me he sentido contento»). Cada pictograma también se puede tocar.
- **Nota del colegio** y **Mensaje de casa**: los escribe un adulto (pide el PIN si lo hay). La nota indica qué rol la escribió.
- **Compartir imagen** crea una imagen con los pictogramas y las notas para enviarla por mensajería; **PDF** para imprimir o archivar.
- «Hoy», «Ayer» o cualquier fecha anterior. Desde el panel de clase, **📒 Cuaderno** abre el de cada alumno.

## 🏫 Panel de clase (familia, profesional o profesor)

- **Crear aula** (profesor, familia o profesional): nombre, icono, alumnos de la tablet que forman parte y alumnos nuevos (un nombre por línea; se crea un perfil para cada uno). **Editar aula** permite cambiar alumnos o eliminar el aula (los perfiles no se borran). Las aulas viajan en las copias de seguridad.
- Arriba eliges el aula o «Todos». Muestra los alumnos con el resumen del periodo elegido (hoy, 7, 30 o 90 días): frases, % de vocabulario núcleo, agenda de hoy, rutinas y juegos, última emoción y objetivos.
- **Usar este perfil** cambia de alumno en un toque.
- **Registro rápido**: elige objetivo y resultado (o escribe solo una nota, que se guarda como observación) para cualquier alumno, sin cambiar el perfil en uso. Queda anotado el rol que lo registró.
- **✅ Pasar lista**: un toque por alumno (ha venido, tarde, no ha venido). Sale en la tarjeta, el PDF y el CSV.
- **🗓️ Asamblea y herramientas** (con un aula elegida): asamblea (día con pista, tiempo, quién ha venido, menú del comedor, lo que hacemos hoy y resumen con voz), **turnos** (solo los presentes; todos salen antes de repetir), **semáforo de ruido** (botones o micrófono; solo mide volumen, no graba) y **normas** con pictogramas (una por línea para cambiarlas).
- **🎯 Objetivo para el aula**: el mismo objetivo a todos los alumnos, escrito o elegido del **banco de objetivos** (también disponible al crear un objetivo individual).
- **📝 Evaluar en rejilla**: elige el objetivo y marca el resultado de cada alumno en una sola pantalla; los que quedan sin marcar no se registran.
- **🗂️ Trimestral** (en cada alumno): PDF por áreas con la evolución de cada objetivo en los últimos 90 días, asistencia, comunicación, emociones, observaciones, y la valoración y propuestas que escribas.
- **📤 Repartir al aula**: elige una rutina, historia social, actividad de agenda o categoría del perfil en uso y se copia a todos los alumnos del aula con sus fotos y audios. Si la vuelves a repartir tras cambiarla, se actualiza (no se duplica).
- **Informe PDF** de cada alumno e **Informe del aula** en PDF o CSV (solo los alumnos del aula elegida). Se generan en el dispositivo; contienen datos personales, compártelos solo con el equipo docente y las familias autorizadas.
- **🗳️ Votar** (en la Asamblea): pregunta («¿A qué jugamos?») y de 2 a 4 opciones elegidas entre los pictogramas del tablero. Se vota tocando la opción, por turnos en el orden de la lista (sin los que no han venido; se puede saltar a alguien) o libremente. Los votos no se ven hasta el final; el resultado se dice en voz alta y se muestra en barras (con empate si lo hay).
- **📈 Gráficas**: frases con pictogramas por día (suma del aula), frases por alumno, asistencia, índice de logro de objetivos y emociones, de los últimos 7, 14, 30 o 90 días. Pasa el dedo o el ratón por un punto o una barra para ver el valor; «Ver los datos en tabla» muestra los mismos datos en una tabla.
- **📽️ Modo proyector** (en la Asamblea): pantalla completa, sin menús y con todo más grande para la pizarra digital. Se quita con «Salir del modo proyector» o al cambiar de pantalla.

## 🧩 Texto a pictogramas (familia, profesional o profesor)

Escribe una frase (o díctala con el micrófono del teclado de Android) y pulsa **Convertir**: la app la muestra con pictogramas y la lee. Reconoce verbos conjugados («quieres», «vamos»), gerundios, participios e imperativos con pronombre («ponte», «lávate las manos»), plurales y frases del tablero. Las palabras de unión (el, la, de…) salen pequeñas; las que no tienen pictograma, solo con texto. **🔎 Buscar las que faltan en ARASAAC** (con internet) completa las demás. También: pantalla completa y compartir como imagen. Sirve para hablarle a la persona con su propio sistema (modelado).

## 🪪 Pasaporte de comunicación

Una página sobre la persona, escrita en primera persona, para quien la conoce por primera vez (profesorado nuevo, médico, monitor): cómo se comunica, cómo dice sí y no, sus gestos, lo que le gusta, lo que le agobia, lo que le calma, cómo ayudarle y algo importante. **📄 Crear PDF** genera un A4 con su foto o avatar. Lo editan familia, profesional o profesor; se guarda solo en la tablet.

## 🖨️ Imprimir tableros (familia, profesional o profesor)

Elige qué imprimir (una categoría del tablero, la agenda de hoy, una rutina o una historia social), el tamaño (de 2 a 6 pictogramas por fila) y si quieres texto debajo, borde de color por tipo de palabra o mayúsculas. «Crear PDF» genera un A4 en el propio dispositivo con la atribución de ARASAAC. Imprime al 100 % y plastifica.

**📱 Cartel QR**: un A4 con un código QR que lleva a la última versión de PICTOMARU, con los pasos para instalarla.

## Permisos por rol

| Acción | Usuario | Familia | Profesional | Profesor |
|---|:-:|:-:|:-:|:-:|
| Comunicar, agenda, rutinas, juegos, emociones, ayuda | ✓ | ✓ | ✓ | ✓ |
| Editar tablero, agenda, rutinas e historias | | ✓ | ✓ | ✓ |
| Crear, editar y eliminar perfiles | | ✓ | | solo crear |
| Copias de seguridad y restablecer | | ✓ | | |
| Ver seguimiento, añadir observaciones y registros ABC, exportar informes | | ✓ | ✓ | ✓ |
| Crear y evaluar objetivos | | ✓ (solo si no hay PIN profesional ni de profesor) | ✓ | ✓ |
| Ajustes de accesibilidad y voz | | ✓ | ✓ | |
| Panel de clase, gráficas y asamblea | | ✓ | ✓ | ✓ |
| Imprimir tableros y cartel QR | | ✓ | ✓ | ✓ |

## ⏱️ Tiempo de juegos (Ajustes → Secciones)

Máximo de minutos al día (de 10 minutos a 2 horas) y horario permitido para los **Juegos**. Al acabarse aparece «Ahora toca descansar de los juegos» con accesos a Comunicar, Cuentos y Calma; un adulto puede dar 15 minutos más. Solo cuenta el tiempo con la pantalla de un juego visible y solo para la persona usuaria. **Comunicar, Pedir ayuda, Calma y el resto de secciones nunca se limitan.**

## 📦 Descargar la app entera

La app de Android se instala ligera (unos 24 MB) para que la descarga sea rápida. Lo que funciona sin internet pero pesa mucho se baja después, de una vez, con **⬇️ Descargar todo** (en la primera pantalla, la primera vez, o en **Ajustes → Copias y descargas**): la voz natural (63 MB), «Apunta y aprende» (15 MB), el dictado por voz (250 MB) y, si se marca, el Asistente IA (1,3 GB). Se ve qué hay ya y qué falta; si algo falla, se sigue con lo demás y se puede repetir.

En GitHub también está la **versión completa** (PICTOMARU-completa.apk, con la voz natural ya dentro) y la **ligera** (para tablets con muy poco espacio, sin voz natural, dictado ni IA). Cada una se actualiza a la de su mismo tipo.

## 📱 Accesos directos (Android)

Mantén pulsado el icono de PICTOMARU: aparecen **Pedir ayuda** y **Comunicar**, que abren la app directamente en esa pantalla. Se pueden arrastrar al escritorio, o añadirlos desde **Ajustes → Secciones → Accesos directos** (Android pide confirmar dónde poner el icono). Abren la pantalla de la persona activa; con el modo bloqueado siguen funcionando porque son las dos pantallas permitidas.

**Widget**: mantén pulsado un hueco del escritorio → **Widgets** → **PICTOMARU**. Enseña la agenda de hoy de la persona activa (lo que toca ahora, marcado con ▶, y lo siguiente) y dos botones grandes: **🆘 Pedir ayuda** y **💬 Comunicar**. Tocar la agenda abre la Agenda. Se actualiza al abrir y cerrar PICTOMARU y, solo, cada media hora más o menos.

## 🧩 Secciones y modo bloqueado (familia)

Ajustes → Secciones y bloqueo:

- Ocultar secciones que la persona no necesita (familia y profesionales siguen viéndolas).
- **Modo bloqueado**: la persona usuaria solo puede usar Comunicar y Pedir ayuda. Para salir: 🔒 y PIN. Requiere tener un PIN. Para impedir además salir de la app, usar la fijación de pantalla de Android.

## 🔐 Proteger los datos (familia)

Ajustes → Copias → **Activar protección con contraseña**. Todo lo guardado (perfiles, fotos, grabaciones y copias internas) se cifra y se pide la contraseña al abrir la app y tras 15 minutos en segundo plano. Si se olvida, solo queda borrar los datos y restaurar una copia exportada: exporta una antes de activarlo.

## 💬 ¿Qué mejorarías? (Ajustes → Acerca de)

Escribe tu opinión y envíala por WhatsApp, correo… o ábrela en GitHub (necesita cuenta y es público). Se añaden la versión, el tipo de dispositivo y la voz; nada del perfil. La app no envía nada por sí sola.

## 🔄 Actualizaciones

Ajustes → Acerca de → **Buscar actualizaciones**. Si hay una versión nueva en GitHub Releases, aparece el botón **Descargar e instalar**; Android pide confirmar y los datos se conservan. La app también comprueba una vez al día (desactivable) y avisa en el inicio a familia/profesional. Solo funciona si las versiones del repositorio son públicas.

## 💾 Copias de seguridad (familia)

Ajustes → Copias. Si han pasado más de 7 días desde la última copia (o no hay ninguna), el inicio muestra un aviso con el botón «Hacer copia ahora».

- **Exportar** todos los perfiles o solo el actual (JSON con fotos y audios; sin los PIN). Por defecto se **cifra con una contraseña** (AES-256-GCM): sin ella no se puede abrir, así que apúntala. Se puede desactivar el cifrado. Si pasan 30 días sin exportar, el inicio lo recuerda a la familia.
- **Importar**: se valida el archivo (formato, tamaño máximo 200 MB, cada imagen, audio y vídeo). Se puede **añadir como perfiles nuevos** o **reemplazar todo**. También acepta copias de la versión anterior.
- **Copias internas automáticas**: una al día y antes de eliminar perfiles, importar o restablecer (se guardan las 4 últimas). Se restauran desde la misma pantalla. No sirven si se desinstala la app o se pierde el dispositivo: para eso, exporta.
