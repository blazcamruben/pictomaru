# PICTOMARU

**Cada imagen, una voz.** Aplicación de comunicación aumentativa y alternativa (CAA) para Android y navegador, pensada para niños, adolescentes, adultos y personas mayores con distintas necesidades de comunicación, aprendizaje y autonomía.

Funciona en el propio dispositivo, sin cuentas. Los datos de cada persona se guardan por separado y solo salen de la tablet si se activa el vínculo casa-cole (cifrado de extremo a extremo) o si se comparten o exportan.


**📲 Descargar la app (Android 6 o superior):** https://github.com/blazcamruben/pictomaru/releases/latest/download/PICTOMARU.apk — siempre la última versión.

Versión **completa** (con la voz natural ya dentro): https://github.com/blazcamruben/pictomaru/releases/latest/download/PICTOMARU-completa.apk

Versión **ligera** (para tablets con muy poco espacio: sin voz natural, dictado ni IA; usa la voz de la tablet o la voz incluida eSpeak): https://github.com/blazcamruben/pictomaru/releases/latest/download/PICTOMARU-ligera.apk

## Descargar la APK

| Qué | Dónde |
|---|---|
| APK de pruebas (depuración), última de `main` | [Releases → «apk-pruebas»](https://github.com/blazcamruben/pictomaru/releases/tag/apk-pruebas) |
| APK de cualquier rama o PR | Actions → «Pruebas y APK de depuración» → artefacto `PICTOMARU-apk-debug` |
| **Versión publicada (recomendada)** | [Releases → última versión](https://github.com/blazcamruben/pictomaru/releases/latest): `PICTOMARU-<versión>-instalable.apk`. Se publica sola al crear una etiqueta `v*`. |

La APK de depuración sirve para probar en tablets y móviles. **No es la versión para distribuir**: ver [docs/PUBLICACION.md](docs/PUBLICACION.md).

## Módulos

| Módulo | Qué incluye |
|---|---|
| 💬 Comunicar | **Vocabulario núcleo en posiciones fijas** (primera página y barra fija en todas las categorías), **colores Fitzgerald** por tipo de palabra, **lenguaje progresivo** por niveles sin mover posiciones, **conjugación básica** (yo + querer → «yo quiero»), **modo modelado** para el adulto, **escenas visuales** con zonas táctiles, **práctica de frases** con el tablero real; tablero de pictogramas ARASAAC por categorías y **por situaciones** (médico, clase, tienda, parque, comer fuera), frase con voz, sugerencias según el uso, frases favoritas, **buscador**, **teclado para escribir con predicción**, **respuesta rápida Sí/No**, compartir, modo sencillo, **tablero imprimible en papel**, editor (ARASAAC, fotos propias, emoji, mensajes grabados con tu voz) |
| 📅 Agenda | Vista de hoy con «ahora / a continuación», vista semanal, actividades repetidas o de un día, recordatorios (notificaciones en Android), seguimiento de lo hecho |
| 🪜 Rutinas | Paso a paso con pictogramas, voz y temporizador por paso; editor; **9 plantillas de rutinas de clase** (asamblea, recreo, comedor, simulacro…) |
| ⏳ Temporizador | Anillo visual que cambia de verde a rojo, aviso por voz y vibración |
| 🧩 Juegos | **Leer** (palabra, sílabas, letras), **Mi nombre**, memoria, asociación, secuencias, categorías y **reconocer emociones** (por la cara y por situaciones), puzle, contar, el intruso, repite la serie, sombras, contrarios y sonidos; 200 niveles con ajuste automático; estrellas, logros y medallas cada 25 niveles; usan el tablero y las rutinas de cada persona |
| 😊 Emociones | Identificar emoción, termómetro emocional 1–5, necesidades, diario con gráfico, estrategias de autorregulación (respiración guiada, contar…) |
| 📖 Historias sociales | Lectura página a página con voz o **narración grabada** por una persona de confianza; creación con fotos reales o pictogramas |
| 🛒 Practicar | Situaciones reales con opciones y refuerzo |
| 🆘 Pedir ayuda | Mensajes grandes con voz, **ficha para quien ayude** (nombre, contacto, botón de llamar, cómo ayudarme) y compartir (no avisa automáticamente; no sustituye al 112) |
| ↔️ Elegir | Tablero de 2–4 opciones |
| 📦 Pasar a otra tablet | Materiales (con fotos y audios) y alumnos (cifrados) en un archivo, sin internet |
| 🌍 Idiomas | Voz, búsqueda de pictogramas y vocabulario núcleo en español, català, galego, euskara o English |
| 📒 Cuaderno | **«Hoy he…»** con pictogramas generado de la actividad del día, voz, nota del colegio y mensaje de casa; se comparte como imagen o PDF |
| 🏅 Motivación | Tablero **Primero / Después** y **economía de fichas** con recompensa |
| 📈 Seguimiento | Objetivos con criterio y registro por nivel de apoyo, observaciones, actividad, **estadísticas de vocabulario**, evolución semanal, informes **PDF**/HTML/TXT/CSV |
| 🏫 Panel de clase | **Aulas creadas por el profesor** (alta rápida de alumnos), varios alumnos en una tablet: resumen de cada uno, cambio rápido, **registro rápido** de objetivos y observaciones, **informe de la clase en PDF y CSV**, **repartir contenidos a toda el aula**, **asamblea** (día, tiempo, quién ha venido, menú), **pasar lista**, **turnos**, **semáforo de ruido**, **normas**, **objetivo para el aula con evaluación en rejilla**, **banco de objetivos** e **informe trimestral** |
| 👥 Perfiles | Hasta 20 personas por dispositivo, preajustes por edad, datos totalmente separados, **secciones visibles por perfil** y **modo bloqueado** (solo Comunicar y Ayuda, salir con PIN) |
| ⚙️ Ajustes | Accesibilidad, voz, roles y PIN, **copias de seguridad cifradas con contraseña** (AES-256) y aviso si no hay copia reciente |

Al abrir la app por primera vez, un **asistente** guía la configuración (persona usuaria, voz, PIN y secciones).

**Roles:** usuario (uso diario), familia (edita contenidos, perfiles y copias) profesional (objetivos, evaluación e informes) y **profesor** (panel de clase, objetivos e informes; no borra perfiles ni hace copias), con PIN guardado como hash PBKDF2 y bloqueo tras intentos fallidos.

**Accesibilidad:** subtítulos de la voz, botones grandes, tamaño de texto ajustable, alto contraste, tema oscuro, menos animaciones, pulsación mantenida contra toques accidentales, barrido para pulsadores, nombres accesibles para TalkBack, diseño para tablet y móvil.

## Documentación

- [Instalación y compilación](docs/INSTALACION.md)
- [Guía rápida en PDF](docs/GUIA_RAPIDA.pdf) (3 páginas, para imprimir)
- [Hoja para familias](docs/HOJA_FAMILIAS.pdf) y [hoja para el profesorado](docs/HOJA_PROFESORADO.pdf) (una página cada una)
- [Guía de uso](docs/USO.md)
- [Informe de pruebas y limitaciones](docs/INFORME_PRUEBAS.md)
- [Publicación y firma](docs/PUBLICACION.md)
- [Revisión externa de Grok y estado de sus propuestas](docs/REVISION_GROK.md)
- [Política de privacidad](docs/PRIVACIDAD.md) · [Preparación para Google Play](docs/GOOGLE_PLAY.md)
- [Cambios respecto a la versión anterior y migración de datos](docs/MIGRACION.md)
- [Colaboración entre agentes](COLABORACION.md)

## Desarrollo rápido

```bash
npm run serve          # abre http://localhost:8080 (app web desde src/)
npm run check          # comprobaciones estáticas
npm test               # pruebas unitarias
npm run android:prepare && npm run test:e2e   # pruebas de extremo a extremo en Chrome
```

## Créditos y licencias

Código de PICTOMARU: **GNU GPL v3 o posterior** (archivo `LICENSE`). Es software libre: se puede usar, estudiar, compartir y mejorar, y las versiones modificadas que se distribuyan deben seguir siendo libres.

Voz natural (IA) incluida: modelo [Piper](https://github.com/rhasspy/piper) «es_ES-davefx-medium» en castellano (pesos MIT; grabaciones del proyecto [OHF-Voice voice-datasets](https://github.com/OHF-Voice/voice-datasets), CC0) ejecutado con [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT); `scripts/fetch-piper.sh`.

Voz robótica incluida: [eSpeak NG](https://github.com/espeak-ng/espeak-ng) (GPL v3 o posterior), compilado desde su código oficial por `scripts/build-espeak.sh`; se usa cuando la tablet no tiene ninguna voz instalada.

Pictogramas: los símbolos pictográficos utilizados son propiedad del Gobierno de Aragón y han sido creados por Sergio Palao para [ARASAAC](https://arasaac.org), que los distribuye bajo licencia [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Por esta licencia, PICTOMARU no puede usarse con fines comerciales mientras incluya pictogramas ARASAAC.

PICTOMARU es una herramienta de apoyo; no es un producto sanitario ni sustituye la valoración profesional.
