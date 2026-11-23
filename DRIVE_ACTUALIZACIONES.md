# PICTOMARU: Google Drive + Apps Script (preparación)

## Objetivo
Guardar paquetes **públicos y no personales** de pictogramas/frases en Google Drive y servirlos mediante Apps Script. La APK mantiene siempre un tablero integrado y una copia local. **Todavía no está habilitada la descarga automática desde Drive**: Apps Script usa redirecciones de `ContentService` y no ofrece un contrato CORS fiable para `fetch` desde una WebView de Capacitor. El actual `content-updater.js` exige HTTPS, mismo origen para manifiesto y paquete y `redirect: 'error'`; por tanto, pegar una URL `script.google.com` en `update-config.js` no funcionará de forma garantizada.

## Preparación de Drive
1. Crear carpeta `PICTOMARU-Actualizaciones` en tu Drive; usarla solo para contenido público, **sin nombres de usuarios, fotos, grabaciones ni datos sensibles**.
2. Subir un `board.json` con el formato de `examples/board.json`. El archivo es una muestra mínima; para publicar la primera versión conviene incluir el tablero completo y revisar el contenido.
3. Calcular SHA-256 de los bytes exactos del archivo descargable. Crear `manifest.json` con `schema: 1`, `version`, `packUrl` y `sha256`. No inventar el hash: debe corresponder exactamente a `board.json`.
4. En [script.google.com](https://script.google.com), crear proyecto, pegar `google-apps-script/Code.gs`, definir propiedad `PICTOMARU_FOLDER_ID` con el ID real de la carpeta y desplegar aplicación web. Revisar permisos y **no conceder acceso de edición de la carpeta al público**.
5. Verificar desde navegador que `?action=manifest` y `?action=pack` devuelven únicamente JSON. El script no expone datos privados, pero su despliegue público debe tratarse como acceso público al contenido seleccionado.

## Pendiente de integración Android
- Elegir y probar un transporte compatible con Android para obtener el JSON de Apps Script, con control de redirecciones, límites de tamaño, validación y SHA-256. Una alternativa fiable es servir un espejo estático HTTPS del paquete en un alojamiento que admita CORS, manteniendo Drive como almacén maestro.
- No cambiar `manifestUrl` hasta que el transporte esté probado. No hay sincronización de APK ni ejecución de código remoto.
- Probar versión nueva, sin Internet, descarga interrumpida, archivo manipulado y vuelta a abrir la app en una tablet física.

## Importante
La verificación SHA-256 detecta diferencias respecto al manifiesto recibido, **no demuestra quién lo publicó**. Proteger cuenta de Google, Apps Script y la carpeta de Drive. Para una garantía más fuerte, se requiere un manifiesto firmado y verificación con clave pública incluida en la APK.
