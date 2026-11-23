# Fase de finalización pre-APK

Implementado en esta rama sobre `codex/pre-apk-foundations`:
- Rutinas visuales locales con pasos, temporizador opcional y aviso visual mientras la pantalla permanece abierta. No hay notificaciones del sistema ni recordatorios en segundo plano.
- Historias sociales con fotografía opcional JPEG/PNG/WebP de hasta 250 KB, texto y voz sintética.
- Juego de memoria con 2–4 parejas y secuencia de higiene sin cronómetro ni penalizaciones.
- Panel profesional local: registro de actividad realizada por perfil, sin autenticación ni asignación entre dispositivos.
- Tableros contextuales Casa, Colegio, Trabajo, Médico y Supermercado con síntesis de voz.
- Perfil local para rutinas y progreso; recursos añadidos al paquete y caché offline.

Pendiente de pruebas reales: ejecutar `npm run android:check`, generar APK mediante GitHub Actions, probar Android y ARASAAC en línea y sin conexión, revisar accesibilidad con TalkBack y permisos. No hay cifrado ni control de acceso por roles. No introducir datos sensibles en dispositivos compartidos. La exportación JSON de copias contiene fotos y datos personales sin cifrar.

La rama es incremental y depende de la PR #2 (fundamentos pre-APK); revisar/fusionar en ese orden o cambiar la base de esta PR a la rama anterior.
