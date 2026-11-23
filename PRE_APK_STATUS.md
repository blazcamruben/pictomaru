# Preparación pre-APK: estado verificable

## Implementado en esta rama
- Almacenamiento por perfil para agenda, pictogramas personalizados, favoritos, emociones, actividades, juegos, historias y logros en las pantallas integradas. El perfil principal conserva sus claves originales; no se borran datos al eliminar el perfil del selector.
- Buscador online de pictogramas ARASAAC (API pública), favoritos descargados como imágenes de datos locales (máximo 30, 180 KB por archivo). Los resultados online requieren conexión; la disponibilidad depende de API/CORS y licencia ARASAAC CC BY-NC-SA.
- Historias personalizadas con texto y narración por voz; no incorpora todavía fotos a las historias.
- Estrellas personales sin ranking.
- Copia JSON v2 de claves PICTOMARU, incluidas las de perfiles. Importación con comprobaciones básicas y restauración best-effort si falla; **no es una importación transaccional ni una validación completa del esquema**. La copia no está cifrada.
- Los juegos existentes ya permiten seleccionar niveles; el panel profesional ya permite crear actividades. **No hay aún asignación segura de actividades por profesional, estadísticas verificadas, ni juegos nuevos de memoria/asociación.**
- Se conservan las rutinas de agenda existentes; **no hay temporizadores ni avisos visuales nuevos por actividad**.

## Pruebas imprescindibles antes de publicar
1. Ejecutar `npm run android:check` y compilar APK de prueba.
2. Verificar creación de dos perfiles y aislamiento de agenda/favoritos, incluida compatibilidad con datos antiguos.
3. Buscar y guardar ARASAAC con red; activar modo avión y abrir los pictogramas guardados.
4. Exportar, importar y comprobar una copia en un dispositivo de pruebas (no con datos reales).
5. Probar con TalkBack, teclado/pulsador y almacenamiento casi lleno.
6. Revisar licencia y atribución de pictogramas, privacidad y permisos Android.
7. No declarar la app apta para producción hasta completar estas pruebas.

## Privacidad
No se implementa autenticación, cifrado de almacenamiento, permisos profesionales ni sincronización segura. La separación local de perfiles evita mezcla accidental en pantallas integradas, pero **no constituye una barrera de seguridad**. Evitar datos clínicos o sensibles en dispositivos compartidos.
