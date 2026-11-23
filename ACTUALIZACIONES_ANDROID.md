# Actualizaciones de contenido Android (fase preparada)

PICTOMARU conserva su tablero incluido en la APK. Al abrir la pantalla principal, intenta descargar un manifiesto HTTPS **solo si** se configura `manifestUrl` en `update-config.js`. Si no hay conexión, falla la descarga o la verificación, conserva el contenido previamente guardado o el integrado en la APK. También hay un botón para comprobar manualmente.

## Alcance
Actualiza **únicamente el tablero base de pictogramas y frases** (JSON). No descarga ni ejecuta JavaScript, HTML, CSS ni APK. Los datos personales del usuario no se envían al servidor de actualizaciones. Los cambios de código, permisos y componentes Android requieren otra APK y su distribución normal.

## Configuración pendiente
1. Disponer de un alojamiento HTTPS controlado por el proyecto (por ejemplo, un subdominio propio) que sirva JSON con CORS si se usa desde la APK.
2. Publicar un paquete `board.json` con `schema:1`, `version: "2026.11.23"` y `board` (categorías; cada entrada es `[emoji, etiqueta, frase]`). Los límites se validan en `content-updater.js`.
3. Calcular SHA-256 de los **bytes exactos** del JSON publicado. Ejemplo: `sha256sum board.json`.
4. Publicar `manifest.json` como `{"schema":1,"version":"2026.11.23","packUrl":"./board.json","sha256":"<64 dígitos hexadecimales>"}`.
5. Configurar `manifestUrl` en `update-config.js` con la URL HTTPS completa del manifiesto y recompilar la APK inicial. Los paquetes deben estar alojados en el mismo origen que el manifiesto.
6. Probar instalación inicial sin red, actualización correcta, interrupción de red, hash incorrecto, contenido corrupto y almacenamiento lleno en una tablet real.

**Seguridad:** SHA-256 protege frente a corrupción y alteraciones respecto al manifiesto recibido, pero **no autentica por sí mismo al editor**: la confianza depende de HTTPS y de proteger el servidor/manifiesto. No habilitar actualizaciones de código ejecutable sin diseñar una cadena de firma y validación adecuada. No publicar contenido real de menores ni información privada en los paquetes.

**Estado:** mecanismo de contenido implementado en la rama `codex/review-and-fixes`; aún sin URL de alojamiento configurada ni pruebas reales Android. No se fusiona automáticamente a `main`.
