# Cambios respecto a la versión anterior y migración de datos

## Por qué se ha reconstruido

La versión anterior eran unas 35 páginas HTML independientes enlazadas desde una portada. Al revisarla se encontraron problemas que no se podían corregir pantalla a pantalla:

- **Separación de perfiles incompleta**: solo algunas páginas cargaban `profile-storage.js`; agenda de tareas, mensajes grabados, accesibilidad o lista de tareas eran comunes a todos los perfiles.
- **Voz poco fiable en Android**: `speechSynthesis` no está garantizado en el WebView de Android, y una app de comunicación no puede depender de ello.
- **Exportar archivos no funcionaba en la APK**: las descargas con `<a download>` no funcionan dentro del WebView.
- **localStorage** (unos 5 MB) se llena enseguida con fotos y audios.
- **La APK nunca llegó a compilar**: el workflow fallaba siempre en `android-actions/setup-android`.
- Navegación y estilos distintos en cada página.

## Correspondencia de funciones

Ninguna función se ha eliminado sin sustituirla, salvo las indicadas al final.

| Antes | Ahora |
|---|---|
| Comunicador (`index.html`, `app.js`), pictogramas personales, favoritas, sugerencias | 💬 Comunicar (editor integrado, sugerencias por frecuencia y por palabra anterior) |
| ARASAAC · búsqueda y guardado (`resources.html`) | Editor de pictogramas + pictogramas iniciales incluidos en la APK |
| Mi mundo (fotos) | Pictogramas con foto en cualquier categoría (los antiguos se migran a la categoría «Mi mundo») |
| Mensajes grabados (`voice.html`) | Mensaje grabado dentro de cualquier pictograma (los antiguos se migran a «Grabados») |
| Frases rápidas, tableros por situaciones | Categorías del tablero + favoritas |
| Modo sencillo · 8 botones (`focus.html`) | Modo sencillo del comunicador |
| Agenda, lista de tareas (`agenda.html`, `checklist.html`) | 📅 Agenda (hoy y semana, recordatorios) |
| Rutinas, tareas paso a paso, crear actividades (`routines`, `steps`, `professional`) | 🪜 Rutinas con editor |
| Temporizador | ⏳ Temporizador |
| Juegos, memoria y secuencias (`games`, `adaptive-games`) | 🧩 Juegos adaptativos |
| Termómetro/diario emocional, momento tranquilo (`diary`, `breathing`) | 😊 Emociones (sentir, calmarme, diario) |
| Historias sociales | 📖 Historias |
| Practicar situaciones (`simulator.html`) | 🛒 Practicar |
| Ayuda rápida | 🆘 Pedir ayuda |
| Elegir entre dos opciones | ↔️ Elegir (2 a 4 opciones) |
| Objetivos e informe (PR #6, `progress-report`) | 📈 Seguimiento (objetivos, observaciones, evolución, informes HTML/TXT/CSV) |
| Logros/estrellas | Estrellas y logros en juegos y rutinas |
| Perfiles, accesibilidad avanzada | 👥 Perfiles y ⚙️ Ajustes (por perfil) |
| Copias de seguridad | 💾 Copias (formato v3 validado, copias internas automáticas) |

### Funciones retiradas (y motivo)

- **«PICTOMARU Amigos» / «Mis amigos»** (contactos y mensajes de demostración guardados en el propio dispositivo): no había red ni contactos reales, por lo que simulaba un chat que no existía y podía confundir. Se conservan sus frases en la categoría **Conversar** y la opción de **compartir** la frase con cualquier app. El borrador de backend sigue en `supabase/` para una futura fase con autenticación, consentimiento y moderación.
- **Actualización remota de contenido** (`content-updater.js`, Google Apps Script): nunca estuvo activa (URL vacía) y descargar contenido remoto sin firma ni revisión supone un riesgo. El contenido se actualiza publicando nuevas versiones de la app.

## Migración automática de datos

La primera vez que se abre la nueva versión en un dispositivo donde se usó la anterior (mismo origen), PICTOMARU **lee** los datos antiguos de `localStorage` y los convierte:

- Perfil principal y perfiles adicionales (`pictomaru-profile-index-v1`) con sus datos separados.
- Pictogramas personales → categoría «Mis mensajes»; Mi mundo → «Mi mundo»; ARASAAC guardados → «Guardados»; mensajes grabados → «Grabados».
- Favoritas, uso para sugerencias, agenda, rutinas y actividades, diario emocional, historias (con foto), estrellas y objetivos con sus registros.
- Ajustes de columnas, velocidad de voz y accesibilidad.

Los datos antiguos **no se borran**. Las copias de seguridad de la versión anterior (formato `pictomaru-backup` v1/v2) también se pueden importar.
