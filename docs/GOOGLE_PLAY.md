# Publicar PICTOMARU en Google Play — guía paso a paso

Así PICTOMARU se instala desde Google Play como cualquier otra app: sin avisos de «aplicaciones desconocidas», en cualquier tablet o móvil, y con actualizaciones automáticas.

Todo lo que se puede preparar ya está en el repositorio. Lo que hay que hacer en Play Console (la cuenta, el pago, subir el paquete y rellenar los formularios) lo tiene que hacer la persona responsable con su cuenta de Google.

## Qué está preparado

| Qué | Dónde |
|---|---|
| Paquete firmado para Play (sin actualizador propio, como exige Google) | En cada versión de GitHub Releases: `PICTOMARU-<versión>-google-play.aab` |
| Nombre, descripción breve y descripción completa (español e inglés) | `fastlane/metadata/android/es-ES/` y `en-US/` (`title.txt`, `short_description.txt`, `full_description.txt`) |
| Icono 512 × 512 | `fastlane/metadata/android/es-ES/images/icon.png` |
| Gráfico destacado 1024 × 500 | `fastlane/metadata/android/es-ES/images/featureGraphic.png` |
| 8 capturas de móvil (1080 × 1920) y 8 de tablet de 10" (2560 × 1600) | `fastlane/metadata/android/es-ES/images/phoneScreenshots/` y `tenInchScreenshots/` |
| Política de privacidad | https://github.com/blazcamruben/pictomaru/blob/main/docs/PRIVACIDAD.md |

Las capturas se vuelven a hacer con `python3 scripts/play_assets.py` (después de `npm run android:prepare`).

**Android 16:** la app usa Android 16 (API 36), que es lo que Google Play exige desde el 31 de agosto de 2026 a las apps nuevas y a las actualizaciones.

**Diferencias de la versión de Google Play:** no tiene el permiso `REQUEST_INSTALL_PACKAGES` ni el botón «Actualizar ahora», porque Google Play no permite que una app se actualice sola fuera de la tienda. En Ajustes → Acerca de pone «Esta copia es de Google Play». Todo lo demás es igual. La voz natural, el dictado y la IA se descargan desde la app con «Descargar todo».

## Paso 1. Cuenta de desarrollador

1. Entra en https://play.google.com/console con la cuenta de Google que vaya a ser la responsable.
2. Elige cuenta **personal** u **organización** (un colegio o una asociación necesitan un número D-U-N-S, que es gratuito).
3. Paga la cuota única de 25 USD y verifica tu identidad (DNI y, a veces, un teléfono).
4. **Cuentas personales nuevas:** Google exige una **prueba cerrada con al menos 12 personas durante 14 días** antes de poder publicar. Basta con familias y profesorado que usen la app (paso 6).

## Paso 2. Crear la app

Play Console → **Crear app**:
- Nombre: `PICTOMARU – Pictogramas y voz`
- Idioma predeterminado: Español (España) – es-ES
- App o juego: **App**
- Gratis o de pago: **Gratis**. La licencia de los pictogramas ARASAAC (CC BY-NC-SA) no permite cobrar ni poner anuncios.
- Acepta las declaraciones.

## Paso 3. Firma de la app (lo más importante)

Al subir el primer `.aab`, Play Console pregunta por la **firma de apps de Google Play**. Hay dos opciones:

- **A) Usar tu propia clave (recomendado, si ya hay tablets con la app de GitHub).** Elige «Usar una clave de un almacén de claves Java» y sigue las instrucciones de Google: se descarga la herramienta PEPK y se ejecuta en tu ordenador con el archivo de la clave del proyecto. Así, las tablets que instalaron PICTOMARU desde GitHub se pueden actualizar desde Google Play sin desinstalar y sin perder datos.
  - Esto se hace en tu ordenador, con tu archivo `.jks`/`.keystore` y su contraseña. No compartas nunca la clave ni la contraseña por chat ni por correo.
- **B) Dejar que Google cree la clave.** Es lo más sencillo, pero la versión de Play y la de GitHub quedan con firmas distintas: quien la tenga de GitHub tendrá que hacer una copia de seguridad (Ajustes → Copias y descargas → Exportar), desinstalarla, instalar la de Play y restaurar la copia.

El `.aab` de GitHub Releases ya va firmado con la clave del proyecto, que Google usará como **clave de subida**.

## Paso 4. Ficha de Play Store (Hacer crecer → Presencia en la tienda → Ficha principal)

Copia los textos de `fastlane/metadata/android/es-ES/`:
- **Nombre** (30): `title.txt`
- **Descripción breve** (80): `short_description.txt`
- **Descripción completa** (4000): `full_description.txt`
- **Icono, gráfico destacado y capturas:** sube los archivos de `images/`. Las de móvil van en «Capturas de pantalla del teléfono» y las de tablet de 10" en «Tablet de 10 pulgadas». Puedes subir también las de tablet en «Tablet de 7 pulgadas».
- Añade la traducción al inglés (Gestionar traducciones → English) con los textos de `en-US/`.
- **Categoría:** Educación. **Correo de contacto:** el tuyo. **Sitio web:** https://github.com/blazcamruben/pictomaru

## Paso 5. Contenido de la app (Política → Contenido de la app)

**Política de privacidad:** https://github.com/blazcamruben/pictomaru/blob/main/docs/PRIVACIDAD.md

**Acceso a la app:** «Toda la funcionalidad está disponible sin acceso especial». Los PIN los crea quien instala la app; no hay cuentas.

**Anuncios:** No, la app no contiene anuncios.

**Clasificación del contenido** (cuestionario IARC):
- Categoría: **Referencia, noticias o educación**.
- Violencia, miedo, sexualidad, lenguaje soez, sustancias, juegos de apuestas: **No** a todo.
- ¿Los usuarios pueden interactuar o intercambiar contenido? **Sí**: el vínculo casa-cole permite enviar mensajes y fotos entre tablets que se han unido a propósito con un código o un QR. No hay chat con desconocidos.
- ¿Comparte la ubicación? **No**. ¿Compras digitales? **No**.
- Resultado esperado: apta para todos (PEGI 3 o similar), con el aviso de «los usuarios interactúan».

**Público objetivo y contenido:**
- Grupos de edad: marca los que correspondan. Si incluyes menores de 13 años, la app tiene que cumplir la **política de Familias**, y PICTOMARU la cumple: no tiene anuncios ni SDK de publicidad o de análisis, tiene política de privacidad, y la cámara y el micrófono solo se usan en el dispositivo y cuando se pide.
- ¿Atrae a niños? Sí.

**Seguridad de los datos.** Respuestas, según la ayuda de Google:
- *Datos cifrados de extremo a extremo:* Google no obliga a declararlos. Lo que se envía por el vínculo casa-cole (mensajes, fotos, partes del día…) va cifrado de extremo a extremo y el servidor no puede leerlo, así que **no se declara**.
- *Procesado solo en el dispositivo:* no se declara. Incluye la cámara (QR, Apunta y aprende), el micrófono (grabaciones, dictado) y todos los datos de la app.
- *Búsquedas de pictogramas en ARASAAC:* la palabra buscada sale del dispositivo hacia ARASAAC. Declárala en **Actividad en apps → Historial de búsquedas en la app**:
  - Recogido: sí. Compartido: sí, con ARASAAC (servicio de pictogramas). Procesado de forma efímera: **sí**. Obligatorio u opcional: opcional (solo al buscar). Finalidad: funcionalidad de la app.
  - Al ser efímero, Google no lo enseña en la ficha.
- ¿Se cifran los datos en tránsito? **Sí** (HTTPS en todas las conexiones).
- ¿Se pueden borrar los datos? **Sí**, desde la app (perfiles, Restablecer) o desinstalándola.
- Revisa estas respuestas antes de enviarlas: quien responde ante Google es la persona responsable de la cuenta.

**Permisos especiales:** la versión de Play no pide ninguno de los que exigen declaración. Para cámara, micrófono, notificaciones y NFC basta con la política de privacidad.

**Declaración de apps de salud** (Contenido de la app → Apps de salud): Google la pide a **todas** las apps, también en prueba cerrada, aunque no tengan funciones de salud. Desde la 1.46.0 no marques «no ofrece funciones de salud»: la app guarda un registro de dolor («¿Dónde me duele?»), un diario de emociones y hábitos de sueño, comidas y baño.
- Marca las categorías que más se parezcan entre las que ofrezca el formulario (síntomas, salud mental o bienestar, sueño). Los nombres pueden cambiar: léelos allí.
- **No** es un producto sanitario: no diagnostica, no mide y no da consejos de tratamiento. Solo ayuda a contarlo. La descripción de la tienda lo dice, porque Google exige ese aviso a las apps con funciones médicas sin certificado.
- Los datos se quedan en la tablet. Si se envían por Casa y cole, van cifrados de extremo a extremo.
- Si tienes dudas con esta declaración, consúltalas con Google o con alguien que conozca la normativa: responde la persona titular de la cuenta.

## Paso 6. Pruebas y publicación

1. **Pruebas → Prueba cerrada → Crear canal**. Sube `PICTOMARU-<versión>-google-play.aab` (de la última versión de GitHub Releases).
2. Añade a quienes la vayan a probar (correos de Gmail, o un Grupo de Google) y comparte con ellos el enlace de participación.
3. Con una cuenta personal nueva: espera los **14 días con 12 personas o más** y pide el acceso a producción (Play Console te lo indica).
4. **Producción → Crear versión** → sube el mismo `.aab` (o el de la versión más nueva) → «Revisar y publicar». La primera revisión de Google suele tardar unos días.

## Versiones siguientes

Cada vez que se publica una versión en GitHub, la CI genera el `.aab` nuevo. Súbelo en Producción → Crear versión. Las tablets se actualizan solas desde Google Play. El número de versión sube solo en cada compilación.

Más adelante se puede automatizar la subida con fastlane `supply` y una cuenta de servicio de Google Cloud. Hace falta una clave de API en los secretos de GitHub, que también tiene que crear la persona responsable.
