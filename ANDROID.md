# Android · PICTOMARU

PICTOMARU es actualmente una PWA, **no un APK**. Para instalarla en Android se necesita alojarla en HTTPS, servir el manifiesto y los recursos del service worker y comprobarla en Chrome para Android. El menú del navegador puede ofrecer «Instalar aplicación» o «Añadir a pantalla de inicio» cuando cumpla los requisitos.

## Pendiente antes de distribuir
1. Crear iconos originales PNG de 192×192 y 512×512, añadirlos al manifiesto y al caché.
2. Publicar en un dominio HTTPS de pruebas sin datos reales.
3. Verificar offline, voz española, accesibilidad con TalkBack, restauración de copias y permisos.
4. Revisar privacidad, tratamiento de fotos y controles para menores.
5. Si se requiere APK, configurar un empaquetado Android verificable (p. ej. Trusted Web Activity/Bubblewrap o Capacitor), compilar y firmar con claves propias y probar en tablet física.

No afirmar que existe una APK hasta compilarla y probarla. No conectar backend de mensajería sin revisión de autenticación, RLS y consentimiento.
