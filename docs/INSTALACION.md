# Instalación y compilación

## 1. Instalar la APK de pruebas en una tablet o móvil Android

1. En el dispositivo, abre la **descarga directa** https://github.com/blazcamruben/pictomaru/releases/latest/download/PICTOMARU.apk (siempre la última versión), o [Releases → última versión](https://github.com/blazcamruben/pictomaru/releases/latest) y descarga `PICTOMARU-<versión>-instalable.apk` (o la de pruebas más reciente en [apk-pruebas](https://github.com/blazcamruben/pictomaru/releases/tag/apk-pruebas)).
   - Alternativa: GitHub → Actions → ejecución «Pruebas y APK de depuración» → artefacto `PICTOMARU-apk-debug` (descarga un .zip; descomprímelo).
2. Abre el archivo. Android pedirá permitir «Instalar aplicaciones desconocidas» para el navegador o el gestor de archivos: acéptalo solo para esta instalación.
3. Las APK de pruebas se firman con una clave de depuración fija del repositorio, así que cada APK nueva **se instala encima de la anterior conservando los datos**. Excepción: si tenías una APK de depuración compilada antes del 23/11/2026 (otra firma), Android mostrará «conflicto con un paquete existente»: exporta una copia, desinstala e instala de nuevo.
4. Requisitos: Android 6.0 o superior (API 23+, mínimo de Capacitor 7). Recomendado Android 10+ y WebView actualizado.

### Primera configuración recomendada

1. **Voz**: Ajustes de Android → Accesibilidad → Salida de texto a voz → motor de Google con idioma Español (España) y, si se quiere sin conexión, descargar la voz.
2. En PICTOMARU: 🔒 → «Entrar como familia» → Ajustes → **Roles y PIN** → crear PIN de familia (y de profesional si procede).
3. **Perfiles** → crear un perfil por persona con su grupo de edad.
4. Ajustes → **Accesibilidad / Voz y tablero** para cada perfil.
5. Si se usarán recordatorios, aceptar el permiso de notificaciones cuando se pida (Android 13+).

## 2. Usar la versión web (PWA)

Cualquier servidor estático HTTPS sirve la carpeta `www/` (generada con `npm run android:prepare`). En localhost:

```bash
npm run serve   # http://localhost:8080
```

En Chrome/Edge se puede «Instalar aplicación». Tras la primera carga funciona sin conexión.

## 3. Compilar la APK en un ordenador

Requisitos: Node 22, Java 21 (Temurin) y Android SDK (Android Studio o command-line tools) con `ANDROID_HOME` definido.

```bash
npm install
npm run android:prepare      # copia src/ a www/ y descarga los pictogramas ARASAAC iniciales
npx cap add android          # solo la primera vez (la carpeta android/ no se versiona)
node scripts/patch-android.mjs   # iconos, permisos, versión y firma
npx cap sync android
cd android && ./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

Para abrir en Android Studio: `npx cap open android`.

Si `npx cap add android` ya se ejecutó, para cambios en la app basta con `npm run android:sync` y volver a compilar.

## 4. Compilación automática (GitHub Actions)

| Workflow | Cuándo | Resultado |
|---|---|---|
| `Pruebas y APK de depuración` (`android-debug.yml`) | Cada push a `main`, `claude/**`, `codex/**`, cada PR y manual | Job **pruebas** (comprobaciones, unitarias, E2E en Chrome) y job **apk** (APK de depuración como artefacto). En `main` actualiza la descarga directa `apk-pruebas`. |
| `Prueba de actualización` (`android-update-test.yml`) | Tras cada versión publicada | En emulador: instala la versión anterior, guarda datos, instala la nueva encima y comprueba que se conservan. |
| `Versión publicada` (`android-release.yml`) | Etiqueta `v*` (también manual) | Publica en GitHub Releases `PICTOMARU-<versión>-instalable.apk` (clave de pruebas, o clave privada si hay secretos) y el `.aab`. |

## 5. Estructura del proyecto

```
src/                 App web (lo que se empaqueta)
  index.html, css/app.css, sw.js, manifest.webmanifest, icons/
  js/main.js         Arranque, navegación, roles
  js/core/           Almacenamiento (IndexedDB), validación, voz, ARASAAC, PIN, puente nativo…
  js/screens/        Una pantalla por módulo
  js/data/defaults.js  Contenido inicial (tablero, rutinas, historias…)
resources/android/   Iconos y pantalla de inicio nativos
scripts/             prepare-android, fetch-arasaac, patch-android, check
tests/unit/          Pruebas unitarias (node --test)
tests/e2e/           Pruebas de extremo a extremo (Playwright + Chrome)
supabase/            Esquema opcional del vínculo casa-cole si se usa Supabase (por defecto se usa ntfy.sh)
```
