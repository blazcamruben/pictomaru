/**
 * PICTOMARU · Publicador de paquetes de contenido en Google Drive.
 * Apps Script > Configuración del proyecto > Propiedades del script:
 * PICTOMARU_FOLDER_ID = ID de una carpeta exclusiva para contenido público.
 * Desplegar como aplicación web, ejecutar como propietario.
 * No guardar datos de usuarios en esa carpeta.
 *
 * NOTA: Apps Script puede redirigir respuestas y no garantiza CORS para
 * fetch desde Capacitor. No usar esta URL directamente en update-config.js
 * hasta probar un transporte compatible y verificado.
 */
const FOLDER_PROPERTY = 'PICTOMARU_FOLDER_ID';
const MAX_BYTES = 120000;
function doGet(e) {
  const action = String((e && e.parameter && e.parameter.action) || 'manifest');
  try {
    const id = PropertiesService.getScriptProperties().getProperty(FOLDER_PROPERTY);
    if (!id) throw new Error('Carpeta no configurada');
    const folder = DriveApp.getFolderById(id);
    const name = action === 'manifest' ? 'manifest.json' : action === 'pack' ? 'board.json' : '';
    if (!name) throw new Error('Acción no permitida');
    const files = folder.getFilesByName(name);
    if (!files.hasNext()) throw new Error('Archivo no encontrado');
    const file = files.next();
    if (files.hasNext()) throw new Error('Archivo duplicado');
    if (file.getSize() > MAX_BYTES) throw new Error('Archivo demasiado grande');
    const data = file.getBlob().getDataAsString('UTF-8');
    JSON.parse(data); // solo JSON válido
    return ContentService.createTextOutput(data).setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({error:'No disponible'}))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
