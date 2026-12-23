# Cambios

## 1.47.0 (23/12/2026)
- **🏷️ Etiquetas NFC** (Rutinas → Etiquetas NFC, en los espacios de adultos): prepara pegatinas que, al acercar la tablet, abren una rutina, una historia o una pantalla, o dicen una frase. Hace falta una tablet con NFC y la app de Android.

## 1.46.0 (23/12/2026)
- **🤕 ¿Dónde me duele?**: se toca en un dibujo (cuerpo, cara o espalda) dónde duele, cuánto y cómo es, y la app lo dice en voz alta. Queda apuntado con fecha y hora para la familia y el profesorado, que pueden añadir notas, compartirlo o enviarlo por Casa y cole. No es un diagnóstico.
- **🖼️ Repasar pictogramas** (Historias sociales): todas las historias con sus dibujos a la vista, para cambiar el que no pegue.
- **Arreglado**: al elegir un emoji en el editor se seguía viendo el pictograma anterior.

## 1.45.0 (23/12/2026)
- **📚 20 historias ya escritas** (Historias sociales → Historias ya escritas, en los espacios de familia y profesorado): dentista, vacuna, simulacro, excursión, otro profe, piscina, supermercado, si me pierdo, petardos, cumpleaños, si alguien me molesta… Con pictogramas, y se pueden cambiar. Son borradores hechos con ayuda de IA: conviene leerlos antes de usarlos.
- **🤖 Asistente IA**: si el tema ya tiene una historia o una rutina escrita, la ofrece antes de inventar otra.

## 1.44.0 (23/12/2026)
- **🎉 Festivos de tu comunidad** (Agenda → Editar → Añadir festivos): los nacionales, los autonómicos y los de cada isla de Canarias hasta diciembre de 2027, según el BOE. Esos días no salen en la agenda las actividades del cole.
- **🤖 Asistente IA**: las historias y las rutinas ya no traen frases sueltas de otro tema. A veces el modelo copiaba los ejemplos con los que aprende (un churro de piscina en la visita al dentista).

## 1.43.0 (23/12/2026)
- **📥 Importar el calendario del cole** (Agenda → Editar): lee archivos `.ics` y el `.zip` que da Google Calendar. Se elige qué entra, cada actividad lleva su pictograma y, si se vuelve a importar, se actualiza en vez de repetirse. El archivo no sale de la tablet.
- **🏠 Días sin cole**: los festivos y las vacaciones quitan de la agenda las actividades del cole, también en el widget y en los recordatorios. Antes, un festivo la agenda seguía diciendo «Colegio».
- **Actividades de varios días** (vacaciones, campamentos) y repeticiones con fecha de final.
- **🔘 Barrido en las ventanas emergentes**: con pulsador o con un gesto de la cara ya se puede elegir en ellas; antes el barrido se quedaba en la pantalla de detrás. También llega a botones que se saltaba, y no entra en los espacios de adultos.

## 1.42.0 (22/12/2026)
- **🙂 Control con la cara y los ojos** (Ajustes → Accesibilidad), para quien no puede tocar la pantalla: un puntero que se mueve con la **cabeza**, con la **mirada** (experimental, con calibración que mide su precisión) o un **gesto como pulsador** del barrido. Se elige quedándose quieto encima o cerrando los ojos, abriendo la boca, sonriendo o subiendo las cejas.
- Funciona sin internet con la cámara delantera: la imagen se analiza en la tablet y ni se guarda ni se envía. Un cartel avisa siempre de que la cámara está activa.
- Con la cara no se puede entrar en los espacios de adultos ni cambiar de alumno. La versión ligera no lo trae.

## 1.41.0 (22/12/2026)
- **🔔 Avisos con la app cerrada también con el servidor propio (Supabase)**: Android revisa cada 15 minutos más o menos y avisa de mensajes, tareas, fotos o partes del día nuevos. Se activan en Casa y cole → ⚙️ Vínculo → Avisos. Al activarlos no avisa de lo antiguo, y si falla la conexión sigue por donde iba.

## 1.40.0 (22/12/2026)
- **🖧 Servidor propio mucho más fácil**: se configura en una sola tablet y el QR y el código del vínculo se lo pasan a las demás. Al guardarlo se comprueba que funciona y, si no, se dice qué falta (la tabla, la clave, el proyecto en pausa…).
- **👥 Varios alumnos en una tablet**: dos cambios a la vez en un alumno que no está abierto (por ejemplo, al sincronizar y al apuntar algo en el panel de clase) ya no se pisan.
- Admite las claves nuevas de Supabase (`sb_publishable_…`).
- Al cambiar de servidor o volver a escanear el QR del mismo vínculo no se pierden mensajes ni lo pendiente de enviar, y se actualizan todos los alumnos de la tablet, no solo el que está abierto.

## 1.39.0 (21/12/2026)
- **🔐 Proteger los datos con contraseña, sin riesgo**: si la app se cerraba mientras cifraba los datos, no se podían volver a abrir ni con la contraseña correcta. Ahora se puede cerrar en cualquier momento: al abrir se pide la contraseña y termina sola. Si falta espacio, se queda todo como estaba. Además, los nombres de los perfiles y las aulas también se guardan cifrados.
- **🔗 Casa y cole, tras un fin de semana sin conexión**: cuando una tablet vuelve después de muchas horas, las demás le reenvían también los mensajes (hasta 2 semanas) y los cambios y borrados de la agenda, que antes se perdían. Los mensajes que alguien aún no ha visto se repiten solos.
- **⚠️ ntfy.sh ya no admite envíos desde apps web** (desde el 16/12/2026), así que el vínculo casa-cole necesita un servidor propio (Supabase). La app ahora lo explica, en vez de decir solo que no hay conexión, y conserva lo pendiente para enviarlo al cambiar de servidor.
- **✍️ Casa y cole ya no borra lo que se está escribiendo**: al sincronizar en segundo plano, cada minuto, la pantalla se redibujaba y se perdían el mensaje, el parte del día o la tarea a medio escribir.
- **📷 Fotos y materiales**: si falla la descarga un momento, se reintenta; antes se perdían.
- **💾 Restaurar una copia** es ahora todo o nada: si falla, los datos de antes siguen ahí. Ya no quedan vídeos antiguos ocupando espacio.
- **🧹 Restablecer**: se puede elegir eliminar también las copias internas, y hay un botón para quitarlas en Ajustes → Copias y descargas.
- **Firma**: en Android 9 a 12 la app deja de aceptar actualizaciones firmadas con la antigua clave de pruebas, que es pública (en Android 13 y posteriores ya era así). La prueba en el emulador comprueba que se rechazan.
- **Publicación**: una versión nueva solo se publica si pasan también las pruebas de la app en Chrome, y las dependencias quedan fijadas en `package-lock.json`.

## 1.38.1 (07/12/2026)
- **Arreglo para Android 15 y 16**: la app se dibujaba por debajo de la barra de estado (hora, batería) y de la barra de navegación, de modo que la cabecera y los botones de abajo quedaban tapados. Ahora queda siempre entre las dos barras. Lo encontró la nueva prueba en el emulador con Android 16.
- **Pruebas en Android 16**: la CI prueba ahora la APK en dos emuladores, Android 12 y Android 16: interfaz, voz, voz natural descargada, avisos del vínculo con la app cerrada, widget, actualizador y actualización conservando los datos.

## 1.38.0 (05/12/2026)
- **🏪 Lista para Google Play**: paquete `.aab` propio para la tienda, sin el actualizador de la app ni el permiso para instalar paquetes, porque Google Play no permite que una app se actualice sola. En esa versión, Ajustes → Acerca de dice que las actualizaciones llegan por Google Play.
- **Android 16 (API 36)**: Google Play lo exige desde el 31/08/2026 a las apps nuevas y a las actualizaciones.
- Ficha de la tienda en español e inglés, icono, gráfico destacado y 16 capturas (móvil y tablet de 10") hechas con la app real (`scripts/play_assets.py`).
- **Política de privacidad actualizada**: vínculo casa-cole cifrado de extremo a extremo, avisos, descargas para usar sin internet, cámara y micrófono procesados en el dispositivo.
- **Guía paso a paso para publicar** (`docs/GOOGLE_PLAY.md`): cuenta, firma, ficha, clasificación, público objetivo, seguridad de los datos y prueba cerrada.

## 1.37.0 (04/12/2026)
- **📷 Apunta y aprende** (en Juegos): se apunta con la cámara a un objeto (una manzana, una taza, una pelota, un zapato, un perro…) y la tablet dice qué es y enseña su pictograma; si esa palabra está en su tablero, usa su propio pictograma o foto. Reconoce más de 150 cosas del día a día con MobileNetV4 (Apache 2.0) en la propia tablet: se descarga una vez (unos 15 MB) y después funciona sin internet; la imagen no sale de la tablet. También con una foto de la galería.
- **📦 La app entera**: botón **«Descargar todo»** (Ajustes → Copias y descargas, y un aviso en la primera pantalla de la app de Android) que baja de una vez la voz natural, el dictado y «Apunta y aprende» —y, si se marca, el Asistente IA— para usarlo todo sin internet. Y en GitHub, además de la normal (24 MB) y la ligera, una **versión completa** (PICTOMARU-completa.apk) con la voz natural ya dentro; se actualiza siempre a la completa.
- **📱 Widget de Android**: en la pantalla de inicio de la tablet, la agenda de hoy (lo que toca ahora marcado con ▶ y lo siguiente) y dos botones grandes, «🆘 Pedir ayuda» y «💬 Comunicar», que abren PICTOMARU directamente. Se añade como cualquier widget (mantener pulsado el escritorio → Widgets → PICTOMARU).

## 1.36.0 (04/12/2026)
- **🎮 200 niveles en cada juego**: del 1 al 8 hechos a mano (cada uno se nota más difícil) y del 9 al 200 la dificultad sigue subiendo poco a poco: más cartas y opciones, series más largas, puzles de hasta 49 piezas, contar hasta 30, menos tiempo para mirar… El nivel sigue ajustándose solo (2 aciertos seguidos suben, 2 fallos bajan). Nuevo selector «◀ Nivel 37 de 200 ▶» con botones de diez en diez y **medalla cada 25 niveles** (bronce, plata, oro, trofeo del 100…).
- **🌍 Idiomas para familias**: francés, portugués, rumano, árabe y ucraniano en la parte del niño o la niña (inicio, comunicador), en el vocabulario núcleo y en la voz. Si ARASAAC no encuentra un pictograma en ese idioma, se busca en castellano.
- **🎵 Canciones populares** en Cuentos: 8 canciones infantiles de siempre (Los pollitos dicen, Cinco lobitos, Debajo de un botón, Cucú cantaba la rana, Al corro de la patata, Palmas palmitas, Tengo una muñeca, El patio de mi casa) con un pictograma en cada palabra y «Palabra a palabra» para cantarlas juntos.

## 1.35.0 (03/12/2026)
- **🎮 Tres juegos nuevos**:
  - **🧩 Puzle**: el dibujo de un pictograma, o una foto propia del tablero, partido en piezas (de 2 a 12). Se toca una pieza y luego el hueco donde va; en los primeros niveles se ve el modelo.
  - **↔️ Contrarios**: grande y pequeño, frío y caliente, día y noche… 15 parejas.
  - **🔉 ¿Quién hace este sonido?**: la tablet dice «¡Guau, guau!», «¡Chu, chu!», «¡Ring, ring!»… y hay que elegir quién suena así (16 sonidos).
- **🪜 Rutinas**: temporizador visual (un círculo que se vacía, con los minutos en grande); botón **📷** en cada paso para hacerle una foto con la cámara directamente; y 7 **rutinas de casa** ya hechas (lavarse los dientes, vestirse, ir al baño, ducharse, preparar la mochila, recoger los juguetes, poner la mesa).
- **🔔 Avisos con la app cerrada** (app de Android): en Casa y cole → ⚙️ Vínculo → «Avisarme de las novedades aunque PICTOMARU esté cerrada». Android revisa cada 15 minutos más o menos (con internet) si las otras tablets han mandado mensajes, tareas, partes del día, fotos, informes o cambios de agenda, los descifra en la propia tablet y enseña un aviso por alumno. En la pantalla de bloqueo solo pone «Novedades de casa y cole». Se puede elegir si el aviso enseña el texto del mensaje. Funciona con el servidor sin cuenta (ntfy).
- **📈 Evolución** (Seguimiento): ahora con frases con pictogramas por semana, palabras por frase, porcentaje de aciertos en los juegos por semana y aciertos y nivel de cada juego; periodo de 8 semanas, 12 semanas o 6 meses. El informe imprimible incluye todos los juegos.

## 1.34.0 (03/12/2026)
- **🎮 Cuatro juegos nuevos**, con 5 niveles que se ajustan solos como los demás:
  - **🔢 ¿Cuántos hay?**: contar dibujos (tocándolos se numeran) y elegir el número, hasta 10.
  - **🕵️ El intruso**: cuál no es del grupo (usa las categorías del tablero).
  - **🎵 Repite la serie**: se iluminan unos pictogramas en orden, con su nombre, y hay que tocarlos igual (memoria y atención).
  - **🌑 Las sombras**: de quién es la silueta (discriminación visual).
- **📚 Biblioteca de cuentos**: 12 cuentos nuevos y originales para situaciones del día a día (el cumpleaños, el médico, la lluvia, el primer día de cole, pedir ayuda, esperar turno, el súper, la tormenta, cortarse el pelo, el parque, el baño…). Se leen desde cualquier perfil y se pueden copiar a «Mis cuentos» para cambiarlos.

## 1.33.0 (03/12/2026)
- **⚡ Descarga y actualización mucho más rápidas**: la voz natural con IA (63 MB) ya no va dentro de la APK. Se descarga una sola vez desde Ajustes → Voz y tablero → «⬇️ Descargar la voz natural con IA», se guarda en la tablet y funciona sin internet. Quien ya la usaba ve un aviso para descargarla con un toque; mientras tanto se usa la voz de la tablet. También se puede quitar para liberar espacio.

## 1.32.0 (03/12/2026)
- **🔐 Quitar una tablet del vínculo**: en ⚙️ Vínculo se ven todas las tablets, cada una con su botón «Quitar». El vínculo cambia de código y las tablets que se quedan pasan solas al nuevo; la que se quita deja de recibir y enviar. Cada tablet tiene ahora su propia clave (ECDH P-256, del sistema), y el código nuevo viaja cifrado solo para las que se quedan: la que sale lo recibe, pero no puede abrirlo.
- **🔐 Cambiar el código**: si un QR o el código han llegado a quien no debía, se cambia y los antiguos dejan de servir.
- **⏳👀 QR temporal o de solo ver** (para una sustituta, una logopeda unas semanas, una cuidadora…): al enseñar el QR de familia o profesorado se elige «Qué puede hacer» (ver y escribir, o solo ver) y «Hasta cuándo» (sin fin, 1 semana, 1 mes, 3 meses). Al caducar, la tablet que dio el acceso cambia el código sola y deja fuera a la temporal. Una tablet de solo ver no puede escribir, ni enseñar el QR, ni compartir el código, y las demás ignoran lo que mande.
- Las tablets con versiones anteriores presentan su clave solas al actualizar. Si una no se actualiza antes de un cambio de código, tendrá que escanear el QR nuevo.

## 1.31.0 (03/12/2026)
- **🧒🏡🧑‍🏫 Un QR para cada uno**: «Mostrar QR» enseña tres códigos: para la **tablet del alumno**, para la **familia** y para el **profesorado**. La tablet que lo escanea queda unida en la ficha del mismo alumno y entra directamente en su espacio: la del alumno se queda fija en el espacio del alumno, sin PIN; la de la familia o la del profesorado crea (o pide) su PIN.
- **📷 Unirme con un código QR** también en la primera pantalla, «¿Quién va a usar PICTOMARU?»: una tablet nueva se configura escaneando un solo código.

## 1.30.0 (02/12/2026)
- **📱 Unirse con código QR**: al crear el vínculo (o en ⚙️ Vínculo → «Mostrar QR») la tablet enseña un QR. El profesorado, la otra casa o la logopeda lo escanean con la cámara (o con una foto) desde Casa y cole → Vincular → «Escanear el QR de otra tablet», y quedan unidos en la ficha del mismo alumno. Si esa tablet no tiene la ficha, se crea sola con su nombre y avatar.
- Lector de QR: el del sistema si lo hay y, si no, jsQR (Apache 2.0), incluido en la app. La cámara es opcional: la app se sigue instalando en tablets sin cámara.

## 1.29.0 (02/12/2026)
- **🎙️ Dictado por voz en la tablet**: botón «Dictar» junto a los campos de texto de los adultos (cuaderno, observaciones, parte del día, mensajes, registro ABC y asistente IA). Funciona sin internet y la voz no sale de la tablet. Usa Whisper (MIT) con Transformers.js (Apache 2.0); el reconocimiento se descarga una vez (unos 250 MB). La versión ligera no lo trae: ahí se usa el micrófono del teclado.
- El aviso del modo de memoria del Asistente IA ahora dice a qué se refiere.

## 1.28.0 (02/12/2026)
- **🧩 Tableros creados por la IA**: escribes un tema («excursión al zoo») y el asistente propone el vocabulario y crea una categoría nueva del tablero con sus pictogramas. Los que no hay en la tablet se buscan en ARASAAC.
- **🤖 Búsqueda de pictogramas por significado** en Texto a pictogramas: para las palabras sin pictograma, la IA propone una equivalente («automóvil» → coche).
- **Modelo de IA opcional de más calidad** (Qwen3 4B, unos 2,5 GB) para tablets potentes, y botón para cambiar de modelo.
- **Guía para probar Casa y cole con dos tablets** en 10 minutos (`docs/PRUEBA-VINCULO.md`).
- **Preparación para F-Droid**: ficha de la tienda en castellano e inglés y guía con los pasos pendientes (`docs/F-DROID.md`).

## 1.27.1 (02/12/2026)
- **Asistente IA: la app ya no se cierra sola** cuando a la tablet no le llega la memoria.
  - La IA gasta bastante menos memoria: contexto más corto, memoria de atención comprimida y sin usar la GPU en Android, donde comparte memoria con el resto y duplicaría el modelo.
  - Al salir del asistente se libera la memoria del modelo.
  - Si aun así Android cierra el visor por falta de memoria, PICTOMARU se vuelve a abrir en vez de cerrarse. Avisa de lo que ha pasado y activa el **modo de poca memoria**, que también se puede activar a mano.
  - Aviso antes de descargar si la tablet tiene menos de 4 GB de memoria.

## 1.27.0 (02/12/2026)
- **🤖 Asistente IA para el profesorado, dentro de la tablet.** Funciona sin internet y nada sale del dispositivo. Usa el motor libre wllama (llama.cpp, MIT) y un modelo abierto Qwen3 1,7B (Apache 2.0, unos 1,3 GB) que se descarga una sola vez.
  - **Historia social** a partir de una situación («ir al dentista»), guardada con pictogramas.
  - **Rutina paso a paso** a partir de una tarea, guardada con pictogramas.
  - **Lectura fácil**: adapta una circular o un texto y lo muestra con pictogramas.
  - **Objetivo de aprendizaje** observable con su criterio, que se crea en Seguimiento.
  - **Ideas de actividades** para clase y para casa.
  - **Mensaje para la familia** y **resumen de la semana**, que se pueden enviar por Casa y cole.
- Todo lo generado se puede revisar y editar antes de guardarlo. El alumno no puede entrar en el asistente.

## 1.26.0 (02/12/2026)
- **Tres espacios independientes en la misma app.** Al abrir se elige quién la usa:
  - **🧒 Alumno**: sin PIN, solo con lo suyo (y sus tareas para casa).
  - **🏡 Familia**: con su PIN y su propio inicio (Casa y cole, cuaderno, agenda, seguimiento en casa…).
  - **🧑‍🏫 Profesorado**: con su propio PIN y su inicio (panel de clase, seguimiento, informes, materiales…). Las y los profesionales entran por «Soy profesional».
- El PIN de un espacio no abre el otro. Si un espacio no tiene PIN, se crea al entrar.
- Botón **⇄** arriba para cambiar de espacio y **«Pasar al espacio del alumno»** para dejarle la tablet.
- En el vínculo, cada espacio firma con su nombre aunque se comparta la tablet.
- Ajuste para que una tablet que es solo del alumno abra directamente su espacio.

## 1.25.0 (02/12/2026)
- **🔗 Casa y cole**: el vínculo pasa a ser un espacio de trabajo con pestañas para la familia y el profesorado.
  - **🏠 Tareas para casa**: el cole manda una actividad de la app (juego, rutina, historia, cuento…) con fecha e indicaciones. En casa se abre con un toque y se marca como hecha con un comentario.
  - **📋 Parte del día**: comida, descanso, ánimo, baño, logros y qué hay que traer, en unos toques.
  - **🎯 Objetivos compartidos**: los objetivos y observaciones de Seguimiento llegan a todas las tablets. Cada registro dice si fue en casa, en el cole o en terapia, y la familia también puede apuntar cómo ha ido en casa.
  - **📷 Fotos del día**, reducidas y cifradas.
  - **📊 Resumen de la semana** (casa frente a cole), para compartir o guardar en PDF.
  - **Mensajes rápidos** de un toque y aviso de **«Visto por…»**.
- Todo esto funciona también sin vínculo, en una sola tablet. Con vínculo, si una tablet pasa más de 12 horas sin conexión, recupera las tareas, partes, objetivos y observaciones recientes.
- **Accesibilidad**: la auditoría automática revisa ahora todas las pestañas. Arregla campos sin nombre para el lector de pantalla (registro ABC, hábitos, observaciones), el contraste de los avisos de error, campos de menos de 44 px y desbordes en el móvil con letra grande.

## 1.24.1 (01/12/2026)
- **Accesibilidad**: los botones principales, la pestaña elegida, el botón «Decir la frase», el acceso destacado del inicio y los avisos de error tienen ahora un **contraste suficiente** (WCAG AA, al menos 4,5:1). Antes el blanco sobre turquesa se quedaba en 2,5:1.
- Las zonas táctiles de los desplegables, los selectores y el botón de inicio miden al menos **44 × 44 px**.
- En el móvil con letra grande nada se sale de la pantalla: en la **agenda** los botones bajan a otra fila, y las tarjetas de rutinas e historias ocupan todo el ancho. Las actividades hechas se distinguen sin hacer el texto casi ilegible.
- **Vínculo**: cada consulta a ntfy.sh vuelve a mirar los últimos 2 minutos, por si algún mensaje tarda en aparecer en el servidor (lo hemos visto en la prueba real).
- **Auditoría automática** en cada cambio. Recorre 40 pantallas en tres temas, en tablet y móvil y con letra al 160 %. Comprueba contraste, nombres para el lector de pantalla, tamaño de botones, que nada se salga de la pantalla, uso con teclado o pulsador, diálogos y velocidad con la CPU 6 veces más lenta y con un perfil de casi 2.800 pictogramas.

## 1.24.0 (01/12/2026)
- **🔗 Vínculo casa-cole sin cuenta**: ya funciona sin configurar nada. Por defecto usa **ntfy.sh** (servicio público y de código abierto, sin registro), siempre con cifrado de extremo a extremo. Los materiales grandes viajan como adjunto.
- Como ntfy.sh guarda los mensajes solo 12 horas, las tablets **reenvían el cuaderno de las últimas 3 semanas y la agenda** una vez al día y cuando se une una tablet, para que quien estuvo desconectado se ponga al día. Lo que se quita de la agenda no vuelve a aparecer.
- **Supabase pasa a ser opcional** («Servidor del vínculo (opcional)»), para centros que quieran guardar los mensajes más tiempo.

## 1.23.0 (30/11/2026)
- **🔗 Vínculo casa-cole**: nuevo apartado para unir las tablets de un alumno (familia y profesorado) con un código. Se sincronizan solas el cuaderno casa-cole, la agenda y los mensajes, y se pueden enviar materiales. Todo va **cifrado de extremo a extremo** en la tablet; el servidor (Supabase, `supabase/vinculo.sql`) solo guarda datos ilegibles. Hace falta configurar un servidor (ver la guía de uso).

## 1.22.0 (30/11/2026)
- **🕘 Frases recientes** en Comunicar: las últimas 20 frases dichas, para repetirlas con un toque o guardarlas como favoritas.
- **Dos juegos de conciencia fonológica**: «¿Con qué letra empieza?» y «¿Cuántas sílabas?» (con palmadas), con 5 niveles.
- **⏱️ Tiempo de juegos**: límite diario y horario para los juegos, con pantalla de descanso; un adulto puede dar 15 minutos más. Comunicar y Pedir ayuda nunca se limitan.

## 1.21.0 (30/11/2026)
- **🧭 Visita guiada** la primera vez que se entra como familia o profesional (7 pasos; se puede repetir) y **buscador «¿Qué quieres hacer?»** en el inicio para adultos.
- **🇬🇧 Inglés del cole**: tableros de Inglés en cada ciclo de Primaria; cada pictograma puede tener su idioma y se dice con esa voz (las frases mixtas, por trozos).
- **🤟 Lengua de signos**: vídeo o foto del signo en cada pictograma, que aparece al tocarlo (opción «Mostrar signos»).
- **📦 Versión ligera** (sin la voz natural, unos 60 MB menos): `PICTOMARU-ligera.apk` en cada versión; se actualiza a la ligera.
- **💬 ¿Qué mejorarías?** en Ajustes → Acerca de: opinión con datos técnicos (sin datos personales) para enviar por WhatsApp, correo o GitHub.

## 1.20.0 (30/11/2026)
- **🎓 Pictogramas por cursos**: vocabulario de aula para Infantil y para cada ciclo de Primaria, por áreas del currículo LOMLOE (21 categorías, 190 pictogramas), para añadir por categoría o por curso entero.
- **🌐 Núcleo universal de 36 palabras** (adaptación al castellano del Universal Core vocabulary de la Universidad de Carolina del Norte), como alternativa al núcleo por niveles.
- **🤝 Tablero según el apoyo** en Ajustes → Accesibilidad: cuatro configuraciones (de muchísimo a poco apoyo) que ajustan juntos tamaño, pictogramas por fila, nivel de lenguaje y opciones.
- **Juegos más pausados**: tras un acierto se espera a que la voz termine de hablar y una pausa antes del siguiente ejercicio (antes saltaba a los 1-2 segundos aunque la voz no hubiera terminado).
- Corregido: en «Pedir ayuda», «Pasar a otra tablet», «Perfiles» y en Comunicar con el modo sencillo aparecía el texto «null». Nueva prueba que revisa todas las pantallas.

## 1.19.0 (30/11/2026)
- **🧘 Rincón de calma**: respirar con un globo (con voz), contar despacio, sonidos suaves generados sin internet (lluvia, mar, ruido suave) y «lo que me calma» con pictogramas que elige la familia.
- **🗺️ Mapa de uso del vocabulario** en Seguimiento → Actividad: el tablero coloreado según cuánto se usa cada pictograma, con número y tabla de datos.

## 1.18.0 (30/11/2026)
- **📥 📤 Tableros en formato abierto OBF/OBZ** (Open Board Format), el que usan otras apps de comunicación: exportar una categoría o todo el tablero (con textos, colores Fitzgerald e imágenes) e importar tableros de otras apps como categorías nuevas. Sin conexión.
- **🗳️ Votación del aula** en la Asamblea: 2 a 4 opciones con pictograma, votos por turnos o libres, resultado en voz alta y en barras.
- **📆 Vista de mes** en la Agenda con los días especiales y el detalle de cada día.

## 1.17.0 (30/11/2026)
- **🧩 Texto a pictogramas** (adultos): escribe o dicta una frase y la app la muestra con pictogramas y la lee. Reconoce verbos conjugados, gerundios, imperativos con pronombre («ponte», «lávate las manos»), plurales y frases del tablero; las palabras sin pictograma se pueden buscar en ARASAAC con internet.
- **📚 Cuentos adaptados**: pictograma encima de cada palabra, lectura entera o palabra a palabra resaltando la que suena. Tres cuentos originales de ejemplo; los adultos crean los suyos con fotos. Se reparten al aula y se pasan a otra tablet.
- **🪪 Pasaporte de comunicación**: una página (PDF) sobre cómo se comunica la persona, qué le gusta, qué le agobia y qué le calma, para quien la conoce por primera vez.
- **🌙 Registro de hábitos** en Seguimiento: sueño, comidas y baño, con resumen y gráficas de 14 días, en el informe y el CSV.
- **📝 Listas con pictogramas** («La compra», «Recoger mi cuarto»…) para tachar; se añaden varias cosas a la vez escribiéndolas separadas por comas.
- **📱 Accesos directos de Android**: al mantener pulsado el icono salen «Pedir ayuda» y «Comunicar»; también se pueden poner en el escritorio desde Ajustes.

## 1.16.0 (30/11/2026)
- **🎉 Cuenta atrás de eventos**: «faltan 3 días para el cumpleaños», con un calendario de bolitas que se van tachando y voz. El próximo evento aparece en el inicio.
- **🕒 Tablero según la hora**: franjas (por ejemplo, Comida de 13:00 a 14:30) en las que Comunicar se abre en esa categoría. Si la persona cambia de categoría, se respeta.
- **Dos juegos nuevos**: **Clasificar** (arrastrar o tocar cada pictograma y su caja) y **¿Qué falta?** (memoria visual). Se adaptan solos de nivel, como los demás.
- **🎬 Vídeo en los pasos de rutina** (vídeo-modelado): grabar o elegir un vídeo corto (máx. 20 MB) que se ve al hacer la rutina. Se guarda en la tablet y va en las copias (el límite de las copias sube a 200 MB).
- **🧭 Registro ABC de conducta** en Seguimiento: antecedente, conducta (intensidad y duración) y consecuencia, con resumen y gráficas de los últimos 30 días; incluido en el informe y el CSV.
- **📚 Tableros temáticos**: dentista, peluquería, piscina, cumpleaños, supermercado, autobús y playa, listos para añadir.
- **📤 Compartir un tablero como imagen** (JPG con la atribución de ARASAAC) por WhatsApp, correo, etc.
- **⏳ Avisos de transición** en la agenda: 5, 10 o 15 minutos antes, pantalla con el pictograma, cuenta atrás, sonido suave y voz. En Android también como notificación.
- Corregido: los colores y columnas que se pasaban como variables CSS (`--c`, `--gcols`) no se aplicaban; ahora las fichas del inicio y las cuadrículas de juego usan su color y sus columnas.

## 1.15.0 (30/11/2026)
- **Imprimir tableros** (familia y profesorado): PDF A4 con los pictogramas de una categoría, la agenda del día, una rutina o una historia social, de 2 a 6 por fila, con texto, borde de color Fitzgerald y la atribución de ARASAAC. Para plastificar y usar sin tablet.
- **Cartel con código QR** que lleva a la última versión de la app, para el tablón del aula o las familias (el código se comprueba en las pruebas leyéndolo con OpenCV y comparándolo con la biblioteca «qrcode»).
- **Gráficas del aula** (desde el Panel de clase): frases con pictogramas por día, frases por alumno, asistencia, índice de logro de objetivos y emociones, de los últimos 7 a 90 días. Cada gráfica tiene su tabla de datos para lectores de pantalla.
- **Modo proyector** en la Asamblea: pantalla completa, sin menús y con todo más grande para la pizarra digital.
- **Copia semanal**: el aviso de copia de seguridad aparece cada 7 días y lleva directamente a Ajustes → Copias.
- **La parte del niño o la niña en su idioma**: el inicio, los títulos y el comunicador se muestran en catalán, gallego, euskera o inglés cuando se elige ese idioma de comunicación. La parte de adultos sigue en castellano.
- **Guía rápida en PDF** para familias y profesorado: `docs/GUIA_RAPIDA.pdf`.
- Corregido «1 alumnos» en la Asamblea y las gráficas.

## 1.14.0 (29/11/2026)
- **Sonido más fiable en tablets**: un único sistema de audio para toda la app que se desbloquea con el primer toque (Android lo crea en silencio). La voz natural, la voz incluida y los **mensajes grabados** suenan por él; si el audio sigue bloqueado, se usa la voz de la tablet en lugar de quedarse en silencio.
- La comprobación de las voces incluidas ya no depende de peticiones HEAD (el servidor interno de Android no siempre las admite) y no recuerda un «no» para siempre.
- **Ajustes → Voz → «Voz de Google (la más natural)»**: muestra si está instalada y si tiene castellano, y guía paso a paso: instalar «Servicios de voz de Google» (abre Play Store directamente), descargar la voz en castellano, abrir los ajustes de voz de Android y **«Usar la voz de Google»** con un toque.

## 1.13.2 (29/11/2026)
- **Castellano en toda la app**: con la voz en «Automática», PICTOMARU habla siempre en castellano de España. Si la tablet solo tiene voces de otra variante de español (por ejemplo, de Estados Unidos o México), usa su voz castellana incluida en lugar de esas. Una voz elegida a mano en Ajustes se sigue respetando. El vocabulario ya era peninsular (zumo, vosotros…).

## 1.13.1 (29/11/2026)
- **Voz natural en castellano peninsular**: se cambia el modelo por «davefx» (voz de hombre, España), con un acento más natural que el anterior, que se entrenó partiendo de una voz en inglés. Grabaciones con licencia CC0. La app pesa unos 13 MB menos.

## 1.13.0 (29/11/2026)
- **Voz natural con inteligencia artificial, incluida y sin internet**: modelo neuronal Piper (voz de España, de mujer y de hombre) que funciona dentro de la app. Se usa automáticamente cuando la tablet no tiene voz en español, y se puede elegir en Ajustes → Voz. La app pesa unos 70 MB más. La voz robótica (eSpeak) queda como último recurso.
- La voz natural se precarga al abrir la app para que la primera frase salga antes, y las frases repetidas salen al instante.

## 1.12.0 (29/11/2026)
- **Voz incluida en PICTOMARU** (eSpeak NG, libre y sin internet): si la tablet no tiene ninguna voz instalada en el idioma, la app habla igualmente con su propia voz. También se puede elegir en Ajustes → Voz («Voz incluida en PICTOMARU»). Suena más robótica que la voz de Google, que se sigue usando cuando está instalada.
- PICTOMARU pasa a publicarse como **software libre con licencia GNU GPL v3 o posterior** (necesaria para incluir eSpeak NG).

## 1.11.0 (29/11/2026)
- **Actualización al abrir la app**: cada vez que se abre (y al volver a ella tras una hora) PICTOMARU busca si hay versión nueva; si la hay, ofrece «Actualizar ahora», la **descarga dentro de la app** (con porcentaje) y abre el instalador de Android, que solo pide confirmar. La primera vez hay que permitir que PICTOMARU instale apps. Los datos se conservan. Funciona desde esta versión en adelante.
- **Voz predeterminada automática**: si no se ha elegido ninguna voz, se usa la mejor voz instalada del idioma (primero la de España, y la que funciona sin internet antes que la de red). En Ajustes → Voz se ve cuál es.
- Prueba de actualización en emulador: solo cuenta los cierres de PICTOMARU y muestra el detalle si ocurre alguno.

## 1.10.4 (sin publicar, incluida en 1.11.0)
- **Voz predeterminada automática**: si no se ha elegido ninguna voz, PICTOMARU usa la mejor voz instalada del idioma (primero la de España, y la que funciona sin internet antes que la de red). En Ajustes → Voz se ve cuál es y se puede cambiar.

## 1.10.3 (29/11/2026)
- **Voz más robusta en tablets reales**: si la voz es-ES no está instalada se usa la variante disponible (es-US, es…); reintentos automáticos cuando el motor de voz tarda en arrancar o la voz elegida ya no existe.
- **Ajustes → Voz**: diagnóstico (motor, idioma que se usará, idiomas instalados) y botón **«Instalar voces»**, que abre la descarga de voces de Android. Mensajes de ayuda más claros (volumen multimedia, motor de voz de Google).

## 1.10.2 (29/11/2026)
- **Enlace de descarga directa** que siempre baja la última versión: https://github.com/blazcamruben/pictomaru/releases/latest/download/PICTOMARU.apk
- La publicación ya no incluye el archivo `.idsig`, que no sirve para instalar.

## 1.10.1 (28/11/2026)
- **Nueva clave de firma privada** del proyecto (solo en los secretos de GitHub y en poder de la responsable). Las versiones anteriores estaban firmadas con una clave de pruebas pública.
- **Rotación de clave (APK Signature Scheme v3)**: la APK lleva la prueba de que la clave nueva sustituye a la antigua, así que **se instala encima de las versiones anteriores sin desinstalar ni perder datos**. En Android 9 o superior, la clave antigua deja de poder publicar actualizaciones; en Android 6-8 el sistema solo entiende la firma antigua.
- Las APK de pruebas también se firman con la clave privada cuando está disponible.

## 1.10.0 (28/11/2026)
- **Pasar a otra tablet** sin internet: archivo de **materiales** (rutinas, historias, actividades de agenda y categorías, con sus fotos y audios; al recibirlo otra vez se actualiza sin duplicar) y archivo de **alumnos** completos, siempre cifrado con contraseña (solo rol familia).
- **Juegos de lectura y escritura**: «Leer» (palabra → dibujo, dibujo → palabra, formar la palabra con sílabas y con letras) y «Mi nombre» (escribir el nombre con letras, con modelo en los primeros niveles). Se adaptan solos y usan pistas tras dos intentos.
- **Idioma de comunicación** por perfil: español, català, galego, euskara o English para la voz, la búsqueda de pictogramas en ARASAAC y el vocabulario núcleo (las palabras cambiadas por la familia no se tocan). La interfaz para adultos sigue en español.
- Corregido: el núcleo tenía «El» y «Él» con el mismo identificador; se separan automáticamente. Repartir al aula ya no sustituye una rutina propia del alumno que tuviera el mismo origen de fábrica. En «Categorías» el pictograma ya no se sale de su recuadro. Al cambiar de nivel justo después de acertar, el juego ya no salta a otra ronda por su cuenta.

## 1.9.0 (27/11/2026)
- **Asamblea del aula**: ¿qué día es hoy? (con pista tras dos intentos), ¿qué tiempo hace?, ¿quién ha venido? (marca la asistencia), menú del comedor, «Hoy hacemos» desde la agenda y resumen con voz.
- **Pasar lista** desde el Panel de clase (ha venido, tarde, no ha venido). La asistencia aparece en cada tarjeta, en los informes PDF y en el CSV.
- **Turnos justos** («¿a quién le toca?»: solo los presentes y todos salen antes de repetir), **semáforo de ruido** manual o con el micrófono (solo mide el volumen, no graba) y **normas de clase** con pictogramas editables.
- **Banco de objetivos** (23 objetivos en 5 áreas con criterio de logro) al crear objetivos.
- **Objetivo para el aula** (el mismo para todos los alumnos) y **evaluación en rejilla**: una fila por alumno, resultados y notas en una sola pantalla.
- **Informe trimestral** en PDF por áreas: evolución de cada objetivo, asistencia, comunicación, emociones, observaciones, valoración y propuestas.

## 1.8.0 (27/11/2026)
- **Plantillas de rutinas de clase** (9): llegar a clase, asamblea, trabajar en la mesa, ir al baño en el cole, recreo, comedor, cambiar de actividad, irme a casa y simulacro de evacuación, con pictogramas y tiempos. Las ven solo los adultos en «Rutinas»; se añaden de una en una o todas, sin duplicarse, y se reparten al aula desde el Panel de clase.

## 1.7.0 (27/11/2026)
- **Cuaderno casa‑colegio («Hoy he…»)**: cada día reúne con pictogramas lo que ha hecho la persona (agenda, rutinas, historias, juegos, frases y emociones). Botón «Contar mi día» con voz, **nota del colegio** (queda firmada con el rol) y **mensaje de casa**. Se comparte como **imagen con los pictogramas** o PDF, generados en el dispositivo. Se puede ver cualquier día anterior y abrir el cuaderno de cada alumno desde el panel de clase.
- **Repartir al aula**: una rutina, historia social, actividad de la agenda o categoría del tablero se copia de una vez a todos los alumnos del aula, con sus fotos y audios. Si se vuelve a repartir, se actualiza en lugar de duplicarse.

## 1.6.1 (27/11/2026)
- Juegos más justos: ya no se da por mala una respuesta «bien vista». En una misma ronda nunca salen dos opciones con el mismo dibujo (p. ej. «Agua» y «Beber agua», o «Ayuda» y «Ayudar»).
- «¿Dónde está…?» y «Categorías» usan solo tableros concretos (comida, personas, lugares, acciones, emociones y los propios); se excluyen el núcleo, las frases y las situaciones. En Categorías no salen pictogramas que valgan para dos grupos.
- Emociones por situaciones: las otras emociones razonables (p. ej. nervioso o miedo ante una vacuna) ya no aparecen como respuesta incorrecta.
- Secuencias: dos pasos con el mismo texto se aceptan en cualquier orden.
- Aprendizaje sin error: la opción fallada se apaga y no se puede volver a pulsar; tras dos intentos se resalta la correcta («Es este…») para terminar siempre con éxito. Mensajes variados y en positivo; cada ronda cuenta una sola vez para el ajuste de nivel.

## 1.6.0 (27/11/2026)
- **Aulas**: el profesor crea su aula (nombre e icono), elige los alumnos de la tablet y da de alta alumnos nuevos escribiendo un nombre por línea. Las aulas se guardan en las copias de seguridad.
- **Panel de clase** para el profesorado, filtrado por aula: todos los alumnos de la tablet de un vistazo (frases, núcleo, agenda de hoy, rutinas, juegos, última emoción y objetivos), cambio rápido de alumno y **registro rápido** de objetivos u observaciones de cualquier alumno sin cambiar el perfil activo.
- **Rol «Profesor»** con su propio PIN: crea y evalúa objetivos, añade observaciones, crea perfiles de alumnos y exporta informes; no puede borrar perfiles, hacer copias ni cambiar los ajustes. Cada registro indica qué rol lo hizo.
- **Informes en PDF** generados en el propio dispositivo (sin servicios externos): informe individual desde Seguimiento y desde el panel de clase, e **informe de la clase** en PDF y CSV para tutorías y equipos de orientación.

## 1.5.0 (27/11/2026)
- Protección opcional de los datos del dispositivo: cifrado AES-256-GCM de perfiles, fotos, grabaciones y copias internas con una contraseña que se pide al abrir la app y tras 15 minutos en segundo plano.
- Dos escenas visuales de ejemplo más: baño y parque.
- Cuatro situaciones nuevas para practicar: consulta del médico, coger el autobús, pedir en un restaurante y esperar en una cola.

## 1.4.1 (27/11/2026)
- Prueba automática de actualización en emulador Android tras cada publicación: instala la versión anterior, guarda datos, comprueba la detección de la nueva versión, la instala encima y verifica que los datos se conservan.

## 1.4.0 (27/11/2026)
- Nivel 0 de lenguaje: cinco palabras para empezar (yo, querer, más, no, sí), sin mover posiciones.
- Plantillas por edad: al crear un perfil se ocultan pictogramas que no encajan (p. ej. «colegio» para una persona mayor).
- Velocidad de voz por pictograma.
- Actualizaciones: comprobación de versiones nuevas en GitHub Releases (manual y diaria), aviso en el inicio y descarga directa.
- Auditoría automática de accesibilidad y rendimiento en todas las pantallas (añadida a GitHub Actions); botones de la barra de frase ampliados a 48 px.
- Documentación: política de privacidad y preparación para Google Play.

## 1.3.0 (27/11/2026)
- Tableros por situaciones cotidianas: en el médico, en clase o en el trabajo, en la tienda, en el parque y comiendo fuera (se añaden una vez a los perfiles existentes).
- Nuevo juego «Emociones»: reconocer emociones por el pictograma (niveles 1-3) y deducirlas a partir de situaciones (niveles 4-5).
- Historias sociales con narración grabada por una persona de confianza en cada página (si no hay grabación, voz del dispositivo).
- Subtítulos: opción para mostrar en grande todo lo que dice la voz (accesibilidad auditiva).
- Tablero impreso con los colores por tipo de palabra.
- GitHub Releases: al crear una etiqueta v*, se publica automáticamente una APK instalable.

## 1.2.0 (24/11/2026) · a partir de la revisión de Grok (ver docs/REVISION_GROK.md)
- Vocabulario núcleo (36 palabras) en posiciones fijas como primera página y barra núcleo fija en todas las categorías.
- Colores Fitzgerald por tipo de palabra, con leyenda y opción de desactivar; tipo editable en cada pictograma.
- Lenguaje progresivo: niveles 1-5 por pictograma y por perfil, conservando los huecos para no mover posiciones.
- Conjugación básica del español tras pronombre (incluye negación y verbos tipo «gustar»).
- Sugerencias que priorizan el vocabulario núcleo.
- Modo modelado para el adulto.
- Métricas de comunicación en Seguimiento y en el informe.
- Escenas visuales con zonas táctiles (foto propia + escena de ejemplo).
- Práctica de frases con el tablero real, con pista y resaltado del siguiente pictograma.
- Segunda revisión de Grok: núcleo ampliado a 48 palabras, adverbios en marrón, conjugación más prudente.

## 1.1.0 (24/11/2026)
- Asistente de primer uso (persona usuaria, voz, PIN de familia, secciones).
- Comunicar: buscador de pictogramas, teclado con predicción de palabras, respuesta rápida Sí/No, tablero imprimible en papel.
- Nuevo módulo Motivación: Primero/Después y economía de fichas.
- Nuevo juego: Categorías.
- Secciones visibles por perfil y modo bloqueado (solo Comunicar y Ayuda; salir con PIN).
- Ficha de ayuda con datos de contacto y botón de llamar en «Pedir ayuda».
- Copias de seguridad cifradas con contraseña (AES-256-GCM) y aviso si no hay copia en 30 días.
- Panel: estadísticas de vocabulario.
- Aviso de fin de temporizador con la app en segundo plano (Android).
- Correcciones: los paneles marcados como ocultos podían mostrarse por la hoja de estilos; el asistente se reiniciaba al guardar el perfil.

## 1.0.0 (23/11/2026)
- Reconstrucción completa como app unificada; ver docs/MIGRACION.md.
