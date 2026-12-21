# Informe de pruebas y limitaciones

Actualizado: 21/12/2026 · Versión 1.40.0

> **Resultados de la 1.40.0**: 63 pruebas unitarias y 115 de extremo a extremo en Chrome superadas. Las pruebas de la APK en emuladores Android 12 y 16 se ejecutan en GitHub Actions en cada Pull Request; su resultado está en la pestaña «Actions». La lista completa y al día de pruebas es la que escribe `tests/e2e/run_e2e.py`. Las tablas de los apartados 1 a 4 son el detalle histórico de la versión 1.10.1 (27/11/2026).

Este informe distingue entre lo **verificado de forma automática**, lo **verificado en emulador Android** y lo que **queda pendiente de comprobar en un dispositivo físico**. No se da por bueno nada que no se haya ejecutado.

## 1. Resumen

| Tipo de prueba | Dónde | Resultado |
|---|---|---|
| Comprobaciones estáticas (sintaxis, imports, recursos, patrones inseguros) | Local y GitHub Actions | ✅ 0 errores |
| Pruebas unitarias (validación, normalización, copias, migración, cifrado) | Local y GitHub Actions | ✅ 30/30 (incluye conjugación, generador PDF, aulas, cuaderno, plantillas de clase, asistencia, banco de objetivos, sílabas e idiomas) |
| Pruebas de extremo a extremo en Chrome (54 flujos) | Local y GitHub Actions | ✅ 54/54 |
| Actualización real en emulador: versión publicada anterior → nueva | GitHub Actions (tras cada publicación) | ✅ 1.4.0 → 1.4.1: se instala encima y conserva los datos |
| Auditoría de accesibilidad de 30 pantallas (nombres accesibles, alt, ids, diálogos, objetivos táctiles ≥ 44 px, título) | Local y GitHub Actions | ✅ 0 problemas |
| Rendimiento con perfil grande (2.774 pictogramas, 60 fotos) | Local | ✅ arranque 0,18 s · Comunicar 40 ms · cambio de categoría ≤ 90 ms · guardado 3 ms |
| Compilación de la APK de depuración (Capacitor 7, Java 21, SDK 35) | GitHub Actions | ✅ 5,3 MB, 96/96 pictogramas ARASAAC incluidos |
| Inspección de la APK (paquete, versión, permisos) | GitHub Actions (`aapt2`) | ✅ ver §3 |
| APK real en emulador Android 12: instalar, abrir, voz nativa, comunicador, archivos, notificaciones, IndexedDB | GitHub Actions | ✅ ver §4 |
| Pruebas en tablet/móvil físico | — | ⏳ Pendiente (necesita dispositivo) |

## 2. Pruebas de extremo a extremo (Chrome sin interfaz)

Script: `tests/e2e/run_e2e.py`. Cada ejecución guarda `resultados.json` y capturas (artefacto `resultados-pruebas` en Actions).

| # | Prueba | Resultado |
|---|---|---|
| 1 | Arranque: crea el perfil inicial y muestra el inicio | ✅ |
| 2 | Comunicador: formar una frase con pictogramas y decirla («Quiero Agua») | ✅ |
| 3 | Frase favorita y borrar la última palabra | ✅ |
| 4 | Sugerencias: predice la palabra que se usó a continuación | ✅ |
| 5 | Editor de tablero: añadir un pictograma personalizado (modo familia) | ✅ |
| 6 | Persistencia tras recargar (IndexedDB) | ✅ |
| 7 | Perfiles: crear un perfil infantil (3 columnas) sin datos de otro perfil | ✅ |
| 8 | Volver al perfil principal conserva sus datos | ✅ |
| 9 | PIN de familia guardado como hash PBKDF2, rechazo de PIN incorrecto y acceso | ✅ |
| 10 | Panel: objetivo, 2 registros, observación, informe y CSV | ✅ |
| 11 | Bloqueo temporal tras 5 PIN incorrectos | ✅ |
| 12 | Agenda: marcar actividad hecha y vista semanal | ✅ |
| 13 | Rutina de 7 pasos hasta el final | ✅ |
| 14 | Temporizador visual (cuenta atrás) | ✅ |
| 15 | Juego de asociación con refuerzo y memoria por niveles | ✅ |
| 16 | Juego de secuencias con las rutinas del perfil | ✅ |
| 17 | Emociones: termómetro, diario y paso automático a «Calmarme» con nivel alto | ✅ |
| 18 | Historias sociales, pedir ayuda y practicar situaciones | ✅ |
| 19 | Copias: exportar (sin PIN), rechazar archivo inválido, restablecer, importar y recuperar todo | ✅ |
| 20 | Accesibilidad: todos los controles con nombre accesible, ningún botón < 40 px, alto contraste | ✅ |
| 21 | Móvil 390 px sin desbordamiento horizontal | ✅ |
| 22 | PWA sin conexión: recarga y navegación offline | ✅ |
| 23 | Migración de datos de la versión anterior (2 perfiles, mensajes, favoritas, rutinas) | ✅ |
| 24 | Sin errores JavaScript en toda la sesión | ✅ |
| 25 | Buscar pictogramas en todas las categorías | ✅ |
| 26 | Teclado: panel oculto por defecto, predicción («quie» → «quiero») y voz | ✅ |
| 27 | Respuesta rápida Sí / No | ✅ |
| 28 | Economía de fichas (3 fichas → recompensa) y Primero/Después | ✅ |
| 29 | Estadísticas de vocabulario en el panel | ✅ |
| 30 | Ficha de ayuda con enlace de llamada `tel:` | ✅ |
| 31 | Modo bloqueado (redirige a Comunicar, inicio deshabilitado, salida con PIN) y secciones ocultas | ✅ |
| 32 | Juego de categorías | ✅ |
| 33 | Asistente de primer uso (perfil, voz, PIN, secciones; no reaparece al recargar) | ✅ |
| 34 | Núcleo: «Yo» primera posición, color Fitzgerald, barra núcleo de 6 palabras, «yo quiero galleta», «no me gusta» | ✅ |
| 35 | Modo modelado: dice y resalta sin añadir a la frase | ✅ |
| 36 | Lenguaje progresivo: nivel 1 muestra 7 palabras y el resto como huecos; «Sí» conserva su posición al pasar a nivel 5 | ✅ |
| 37 | Escenas visuales: 6 zonas, barra núcleo visible, «yo quiero leche» combinando barra y escena | ✅ |
| 38 | Práctica de frases: pista «Busca: yo», resaltado del pictograma esperado y frase conseguida | ✅ |
| 39 | Juego de reconocer emociones | ✅ |
| 40 | Tableros por situaciones (5) y frase «Tengo fiebre» | ✅ |
| 41 | Subtítulos de la voz visibles en pantalla | ✅ |
| 42 | Nivel 0: solo yo, querer, más, no, sí | ✅ |
| 43 | Plantilla por edad: perfil infantil sin «Trabajo» | ✅ |
| 45 | Protección de datos: valores cifrados en IndexedDB sin texto legible, pide contraseña al abrir, rechaza la errónea, abre con la correcta y descifra al quitarla | ✅ |
| — | Android (emulador, CI): la última versión publicada (1.10.0, clave de pruebas) se actualiza a una APK firmada con rotación de clave v3 (clave de pruebas → clave nueva) sin desinstalar y conservando los datos | ✅ |
| 54 | Idiomas: cambiar a català traduce el núcleo (35 palabras), la voz habla en catalán, la frase no se conjuga, el pictograma sigue igual y se vuelve al español | ✅ |
| 53 | Pasar a otra tablet con dos navegadores distintos: archivo de materiales con foto (se recibe en la otra tablet con la foto, repetir actualiza sin duplicar) y archivo de alumnos cifrado (sin datos legibles) que se abre con contraseña | ✅ |
| 52 | Leer (niveles 1 a 5: palabra, dibujo, sílabas y letras con un fallo previo) y Mi nombre con modelo | ✅ |
| 51 | Objetivo para el aula desde el banco (3 alumnos), evaluación en rejilla con nota (solo se registran los marcados, firmados por el rol) e informe trimestral PDF con áreas y valoración (texto comprobado leyendo el PDF) | ✅ |
| 50 | Asamblea: pasar lista, día con pista tras dos fallos, tiempo guardado, cambio de asistencia tocando al alumno, resumen con voz, turnos sin repetir, semáforo, normas editadas y asistencia en el CSV | ✅ |
| 49 | Plantillas de rutinas de clase: ocultas a la persona usuaria; un adulto añade «Recreo» y luego «todas» (12 rutinas, sin duplicados) y la rutina se reproduce | ✅ |
| 48 | Cuaderno casa‑colegio: 4 pictogramas del día (agenda, rutina, juego, emoción), «Contar mi día» con voz, nota firmada por Familia, imagen PNG con pictogramas y PDF; repartir una historia al aula dos veces deja una sola copia actualizada en el otro alumno; cuaderno de otro alumno desde el panel | ✅ |
| 47 | Juegos justos: 12 rondas de «¿Dónde está…?» en nivel 5 sin dos dibujos iguales; la opción fallada se apaga y no cuenta dos veces; tras dos fallos se resalta la correcta y al tocarla se celebra; Categorías no ofrece núcleo, frases ni situaciones | ✅ |
| 46 | Profesorado: sin PIN de familia no se puede crear el de profesor; el profesor entra con su PIN, crea el aula «2º B» con una alumna existente y dos nuevas, ve 3 tarjetas en el aula y 4 en «Todos», registra una observación en un perfil no activo (queda firmada como «profesor»), descarga CSV y PDF solo del aula, y no puede borrar perfiles, hacer copias ni entrar en Ajustes | ✅ |
| 44 | Actualizaciones: detecta una versión nueva y el caso de repositorio privado (respuesta de GitHub simulada en la prueba) | ✅ |

No probado automáticamente: la narración grabada de historias (necesita micrófono). Pendiente de comprobar en dispositivo.

La prueba de copias (19) cubre ahora también la **copia cifrada**: el archivo no contiene texto legible, una contraseña errónea se rechaza y la correcta permite importar.

Capturas de ejemplo: `docs/capturas/` (generadas sin conexión a ARASAAC, por eso muestran emojis; la APK incluye las imágenes ARASAAC).

## 3. Inspección de la APK compilada en Actions

```
package: name='es.pictomaru.app' versionName='1.0.0' compileSdkVersion='35'
targetSdkVersion:'35'
uses-permission: INTERNET, RECORD_AUDIO, MODIFY_AUDIO_SETTINGS, VIBRATE,
                 RECEIVE_BOOT_COMPLETED, WAKE_LOCK, POST_NOTIFICATIONS
Pictogramas ARASAAC incluidos: 96 · Tamaño: 5,3 MB
```

Justificación de permisos: INTERNET (buscar pictogramas ARASAAC), RECORD_AUDIO y MODIFY_AUDIO_SETTINGS (mensajes grabados, solo cuando se pulsa «Grabar»), POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED y WAKE_LOCK (recordatorios de la agenda, los añade el plugin de notificaciones), VIBRATE (respuesta táctil). No se piden cámara, ubicación, contactos ni almacenamiento externo. `allowBackup` está desactivado para que Android no copie datos personales a la nube sin control.

## 4. Prueba de la APK en emulador Android (job `emulador`)

Emulador Android 12 (API 31, x86_64, Google APIs) en GitHub Actions. Script `tests/android/smoke.sh`: instala la APK, la abre, la recorre con el árbol de accesibilidad (uiautomator) y después ejecuta JavaScript **dentro del WebView de la propia app** mediante DevTools (`tests/android/cdp_check.py`, posible solo en la compilación de depuración).

| Comprobación (APK real en Android) | Resultado |
|---|---|
| Instalar la APK y abrirla | ✅ |
| Inicio visible para accesibilidad («Comunicar», «Agenda», «Emociones», «Juegos») | ✅ |
| Abrir Comunicar y Pedir ayuda tocando la pantalla | ✅ |
| Plataforma nativa Capacitor y plugins registrados (App, Filesystem, Haptics, LocalNotifications, Share, TextToSpeech) | ✅ |
| Motor de voz de la app = voz nativa de Android; idiomas `es-ES`, `es-US` disponibles | ✅ |
| Decir una frase con la voz nativa (la llamada termina sin error) | ✅ |
| Comunicador: tocar «Sí» y «No» añade 2 pictogramas a la frase | ✅ |
| Imágenes ARASAAC incluidas cargadas en el tablero (16 de 16 en Básico) | ✅ |
| Escribir archivo en caché para exportar copias e informes | ✅ |
| Permiso de notificaciones y programación de un recordatorio | ✅ |
| Guardar en IndexedDB y volver a leerlo | ✅ |
| Recorrer 12 pantallas sin errores | ✅ |
| (1.1) Asistente de primer uso visible y saltable | ✅ |
| (1.1) Copia cifrada con WebCrypto AES-GCM dentro del WebView | ✅ |
| (1.1) Teclado con predicción («quie» → «quiero») | ✅ |
| Sin cierres (FATAL EXCEPTION) ni errores JavaScript | ✅ |

Limitación de esta prueba: el emulador no tiene audio, así que **no se ha escuchado** la voz; se ha comprobado que el motor de voz español existe y que la llamada termina correctamente. Tampoco cubre micrófono, cámara, notificaciones con la app cerrada ni TalkBack.

## 5. Checklist para la prueba en dispositivo físico (pendiente)

Hay que hacerla en al menos una tablet (p. ej. Xiaomi Pad 6 Pro) y un móvil:

- [ ] Instalar desde `apk-pruebas`; abrir sin conexión desde el primer momento.
- [ ] **Voz**: al tocar pictogramas y «Hablar» se oye en español; cambiar velocidad, tono y voz en Ajustes.
- [ ] **Grabar mensaje** y **narración de historias**: Android pide permiso de micrófono; la grabación se reproduce.
- [ ] **Foto**: añadir pictograma desde galería (y cámara si el sistema la ofrece).
- [ ] **Buscar ARASAAC** con Internet y usar el resultado sin conexión después.
- [ ] **Recordatorio**: crear actividad con aviso dentro de 2 minutos; llega la notificación con la app cerrada (Android 13+ pide permiso). Comprobar tras reiniciar el dispositivo.
- [ ] **Exportar copia** e **informe**: se abre «Compartir» y se puede guardar en Drive/Archivos; importar la copia de vuelta.
- [ ] **TalkBack**: navegar por inicio, comunicador y agenda.
- [ ] **Pulsación mantenida** y **barrido** con teclado o pulsador Bluetooth.
- [ ] Rotación horizontal/vertical, tamaños de texto grandes y alto contraste.
- [ ] Botón atrás de Android: cierra diálogos, vuelve atrás y en Inicio minimiza la app.
- [ ] Instalar una APK posterior encima y comprobar que los datos se conservan.

## 6. Limitaciones conocidas y tareas pendientes

**Seguridad y privacidad (dicho con claridad)**
- Los datos del dispositivo **solo se cifran si se activa** «Proteger los datos» (contraseña al abrir). Sin activarlo, el PIN impide entrar desde la app, pero no protege frente a alguien con acceso técnico. Si se olvida la contraseña, los datos no se pueden recuperar.
- Los roles son locales al dispositivo: no hay cuentas ni identificación de cada profesional; los registros indican el rol, no la persona.
- Las copias exportadas se cifran con contraseña por defecto (AES-256-GCM, PBKDF2 250 000 iteraciones); si se desactiva, o en los informes HTML/TXT/CSV, los archivos quedan sin cifrar. Si se olvida la contraseña, la copia no se puede recuperar.

**Funcionalidad**
- Actualizaciones: Android no permite que una APK instalada fuera de Google Play se actualice sola; la app avisa y descarga, y la persona confirma. **Mientras el repositorio sea privado, la comprobación automática no puede leer las versiones** (lo indica en pantalla).
- Vínculo casa-cole: con ntfy.sh, lo que una tablet se pierde tras 12 horas sin conexión le llega cuando otra tablet del vínculo abre la app. Las fotos y los materiales caducan a las 3 horas.
- En Android 6 a 8 el sistema solo entiende la firma antigua, hecha con la clave de pruebas pública: en esas tablets conviene instalar PICTOMARU solo desde el enlace oficial.
- La búsqueda de nuevos pictogramas ARASAAC necesita Internet; los 96 iniciales y los descargados funcionan sin conexión.
- Recordatorios: en Android 12+ el sistema puede retrasar unos minutos las notificaciones (alarmas inexactas). En el navegador solo avisan con la app abierta.
- La voz depende del motor de voz instalado en el dispositivo (normalmente Google). Si no hay voz española, la app avisa.
- La impresión directa solo está en la versión web; en Android el informe se guarda como HTML y se imprime desde otra app.
- La predicción de palabras se basa en frecuencia y en la palabra anterior; no usa inteligencia artificial.
- Los juegos y situaciones de práctica tienen contenido inicial limitado (4 situaciones); se amplía con historias sociales personalizadas.

**Publicación**
- La versión de publicación necesita que se configure la clave de firma en los secretos de GitHub (ver PUBLICACION.md). Sin ella se genera sin firmar.
- No se ha evaluado con usuarios reales ni con profesionales; se recomienda antes de un uso generalizado.
- Licencia ARASAAC: solo uso no comercial.
