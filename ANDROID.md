# Android · PICTOMARU

PICTOMARU es actualmente una PWA, **no un APK**. Para instalarla en Android se necesita alojarla en HTTPS, servir el manifiesto y los recursos del service worker y comprobarla en Chrome para Android. El menú del navegador puede ofrecer «Instalar aplicación» o «Añadir a pantalla de inicio» cuando cumpla los requisitos.

## Pendiente antes de distribuir
1. Crear iconos originales PNG de 192×192 y 512×512, añadirlos al manifiesto y al caché.
2. Publicar en un dominio HTTPS de pruebas sin datos reales.
3. Verificar offline, voz española, accesibilidad con TalkBack, restauración de copias y permisos.
4. Revisar privacidad, tratamiento de fotos y controles para menores.
5. Si se requiere APK, configurar un empaquetado Android verificable (p. ej. Trusted Web Activity/Bubblewrap o Capacitor), compilar y firmar con claves propias y probar en tablet física.

No afirmar que existe una APK hasta compilarla y probarla. No conectar backend de mensajería sin revisión de autenticación, RLS y consentimiento.

## Compilación Android de pruebas (Capacitor)
Se han añadido `package.json`, `capacitor.config.json`, `scripts/prepare-android.mjs` y `.github/workflows/android-debug.yml`.

En GitHub, abre **Actions → Android APK de pruebas → Run workflow** (si GitHub Actions está habilitado). El flujo intenta compilar una APK de depuración y adjuntarla como artefacto `pictomaru-android-debug` durante 14 días. **La existencia del flujo no confirma que la compilación haya terminado correctamente**.

Para compilar en un PC con Node 22, Java 17 y Android SDK:

```bash
npm install
npm run android:prepare
npx cap add android
npx cap sync android
cd android
./gradlew assembleDebug
```

La APK de depuración no está firmada para distribución pública; no la publiques como versión final. Antes de distribuir, revisar permisos de micrófono, almacenamiento, voz, navegación y funcionamiento sin conexión en una tablet real.

## Comprobación antes de compilar
Ejecuta `npm run android:check` para comprobar sintaxis JavaScript, presencia de recursos empaquetados y archivos incluidos en la caché offline. GitHub Actions ejecuta esta comprobación antes de intentar crear la APK. Es una revisión estática: no reemplaza pruebas de funcionamiento en Android.
