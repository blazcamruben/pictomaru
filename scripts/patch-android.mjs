// Ajusta el proyecto Android generado por «npx cap add android»:
//  - iconos y pantalla de inicio de PICTOMARU
//  - permisos necesarios (micrófono para mensajes grabados; notificaciones las añade su plugin)
//  - versión (versionCode/versionName) y firma de publicación si hay claves en variables de entorno
import { cp, readFile, writeFile, access } from 'node:fs/promises';
import { join } from 'node:path';
const root = process.cwd(), app = join(root, 'android', 'app');
await access(app).catch(() => { console.error('No existe android/app. Ejecuta antes: npx cap add android'); process.exit(1); });
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));

// 1. Recursos (iconos, splash)
await cp(join(root, 'resources', 'android', 'res'), join(app, 'src', 'main', 'res'), { recursive: true, force: true });

// 2. Permisos y consultas en AndroidManifest.xml
const manifestPath = join(app, 'src', 'main', 'AndroidManifest.xml');
let manifest = await readFile(manifestPath, 'utf8');
const perms = ['android.permission.RECORD_AUDIO', 'android.permission.MODIFY_AUDIO_SETTINGS', 'android.permission.REQUEST_INSTALL_PACKAGES', 'android.permission.CAMERA', 'android.permission.NFC'];
for (const p of perms) if (!manifest.includes(`"${p}"`)) manifest = manifest.replace('</manifest>', `    <uses-permission android:name="${p}" />\n</manifest>`);
// La cámara (para escanear el QR del vínculo) es opcional: la app se instala también en tablets sin cámara.
if (!manifest.includes('android.hardware.camera')) manifest = manifest.replace('</manifest>', '    <uses-feature android:name="android.hardware.camera" android:required="false" />\n</manifest>');
if (!manifest.includes('android.intent.action.TTS_SERVICE')) manifest = manifest.replace('</manifest>', '    <queries>\n        <intent>\n            <action android:name="android.intent.action.TTS_SERVICE" />\n        </intent>\n    </queries>\n</manifest>');
// NFC opcional: al acercar una etiqueta de PICTOMARU, Android abre la app. Solo las que empiezan por pictomaru://etiqueta/.
if (!manifest.includes('android.hardware.nfc')) manifest = manifest.replace('</manifest>', '    <uses-feature android:name="android.hardware.nfc" android:required="false" />\n</manifest>');
if (!manifest.includes('NDEF_DISCOVERED')) {
  manifest = manifest.replace(/(<activity[^>]*android:name="[\w.]*MainActivity"[\s\S]*?)(\s*<\/activity>)/, '$1\n            <intent-filter>\n                <action android:name="android.nfc.action.NDEF_DISCOVERED" />\n                <category android:name="android.intent.category.DEFAULT" />\n                <data android:scheme="pictomaru" android:host="etiqueta" />\n            </intent-filter>$2');
  if (!manifest.includes('NDEF_DISCOVERED')) { console.error('patch-android: no se pudieron declarar las etiquetas NFC'); process.exit(1); }
}
// Accesos directos (res/xml/shortcuts.xml) en la actividad principal.
if (!manifest.includes('android.app.shortcuts')) {
  manifest = manifest.replace(/(<activity[^>]*android:name="[\w.]*MainActivity"[\s\S]*?)(\s*<\/activity>)/, '$1\n            <meta-data android:name="android.app.shortcuts" android:resource="@xml/shortcuts" />$2');
  if (!manifest.includes('android.app.shortcuts')) { console.error('patch-android: no se pudieron declarar los accesos directos'); process.exit(1); }
}
// Widget de la pantalla de inicio (agenda de hoy, «Pedir ayuda», «Comunicar»)
if (!manifest.includes('PictoWidgetProvider')) {
  manifest = manifest.replace('</application>', `        <receiver android:name=".PictoWidgetProvider" android:exported="false" android:label="PICTOMARU">
            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/pm_widget_info" />
        </receiver>
    </application>`);
  if (!manifest.includes('PictoWidgetProvider')) { console.error('patch-android: no se pudo declarar el widget'); process.exit(1); }
}
// Evitar que Android restaure copias en la nube de datos personales sin control del usuario.
manifest = manifest.replace(/android:allowBackup="true"/, 'android:allowBackup="false"');
await writeFile(manifestPath, manifest);

// 2b. Complemento nativo de actualización (ApkInstaller): copia la clase, la registra en MainActivity y se asegura
// de que el FileProvider de Capacitor comparte la caché (donde se descarga la APK).
const javaDir = join(app, 'src', 'main', 'java', 'es', 'pictomaru', 'app');
await cp(join(root, 'resources', 'android', 'java', 'ApkInstallerPlugin.java'), join(javaDir, 'ApkInstallerPlugin.java'));
// Avisos del vínculo con la app cerrada (WorkManager)
for (const f of ['LinkNotifyPlugin.java', 'LinkNotifyWorker.java', 'LinkServer.java', 'PictoWidgetProvider.java', 'PictoWidgetPlugin.java', 'NfcTagsPlugin.java']) await cp(join(root, 'resources', 'android', 'java', f), join(javaDir, f));
const mainPath = join(javaDir, 'MainActivity.java');
let mainAct = await readFile(mainPath, 'utf8');
if (!mainAct.includes('ApkInstallerPlugin')) {
  mainAct = mainAct.replace(/public class MainActivity extends BridgeActivity \{\s*\}/, `public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(ApkInstallerPlugin.class);
        registerPlugin(LinkNotifyPlugin.class);
        registerPlugin(PictoWidgetPlugin.class);
        registerPlugin(NfcTagsPlugin.class);
        super.onCreate(savedInstanceState);
        // Si Android cierra el visor web por falta de memoria (p. ej. con el modelo de IA cargado), la app no se
        // cierra: se vuelve a abrir la actividad y la página avisa (la marca «pm-ai-loading» queda en localStorage).
        getBridge().addWebViewListener(new com.getcapacitor.WebViewListener() {
            @Override
            public boolean onRenderProcessGone(android.webkit.WebView view, android.webkit.RenderProcessGoneDetail detail) {
                android.util.Log.w("PICTOMARU", "El visor web se ha cerrado (memoria): se vuelve a abrir");
                try { if (view.getParent() instanceof android.view.ViewGroup) ((android.view.ViewGroup) view.getParent()).removeView(view); view.destroy(); } catch (Exception e) { /* nada */ }
                runOnUiThread(() -> recreate());
                return true;
            }
        });
    }
}`);
  if (!mainAct.includes('ApkInstallerPlugin') || !mainAct.includes('LinkNotifyPlugin') || !mainAct.includes('PictoWidgetPlugin') || !mainAct.includes('NfcTagsPlugin') || !mainAct.includes('onRenderProcessGone')) { console.error('patch-android: no se pudo registrar ApkInstallerPlugin en MainActivity'); process.exit(1); }
  await writeFile(mainPath, mainAct);
}
const fpPath = join(app, 'src', 'main', 'res', 'xml', 'file_paths.xml');
let fp = await readFile(fpPath, 'utf8').catch(() => '');
if (!fp.includes('<cache-path')) {
  fp = fp ? fp.replace('</paths>', '    <cache-path name="cache" path="." />\n</paths>') : '<?xml version="1.0" encoding="utf-8"?>\n<paths xmlns:android="http://schemas.android.com/apk/res/android">\n    <cache-path name="cache" path="." />\n</paths>\n';
  await writeFile(fpPath, fp);
}
if (!manifest.includes('.fileprovider')) { console.error('patch-android: falta el FileProvider de Capacitor en el manifiesto'); process.exit(1); }

// 2c. Android 16 (API 36): Google Play exige que las apps nuevas y las actualizaciones lo usen desde el 31/08/2026.
const varsPath = join(root, 'android', 'variables.gradle');
let vars = await readFile(varsPath, 'utf8');
vars = vars.replace(/compileSdkVersion\s*=\s*\d+/, 'compileSdkVersion = 36').replace(/targetSdkVersion\s*=\s*\d+/, 'targetSdkVersion = 36');
if (!/targetSdkVersion = 36/.test(vars) || !/compileSdkVersion = 36/.test(vars)) { console.error('patch-android: no se pudo poner Android 16 (API 36)'); process.exit(1); }
await writeFile(varsPath, vars);
const propsPath = join(root, 'android', 'gradle.properties');
let props = await readFile(propsPath, 'utf8').catch(() => '');
if (!props.includes('android.suppressUnsupportedCompileSdk')) await writeFile(propsPath, props.trimEnd() + '\nandroid.suppressUnsupportedCompileSdk=36\n');

// 3. Versión y firma
const gradlePath = join(app, 'build.gradle');
let gradle = await readFile(gradlePath, 'utf8');
const [maj, min, pat] = pkg.version.split('.').map(Number);
const run = Number(process.env.GITHUB_RUN_NUMBER || 0);
// Las APK de pruebas (PICTOMARU_DEBUG_BUILD=1) llevan el número más alto de su versión para poder instalarse
// encima de la versión publicada con el mismo número (prueba de actualización en emulador).
const versionCode = maj * 1000000 + min * 10000 + pat * 100 + (process.env.PICTOMARU_DEBUG_BUILD ? 99 : run % 100);
gradle = gradle.replace(/versionCode \d+/, 'versionCode ' + versionCode).replace(/versionName "[^"]*"/, `versionName "${pkg.version}"`);
if (!gradle.includes('signingConfigs')) {
  gradle = gradle.replace(/buildTypes \{/, `signingConfigs {
        debug {
            // Si hay clave privada del proyecto (secretos de GitHub), también las APK de pruebas se firman con ella y se
            // pueden instalar encima de las versiones publicadas. Si no (copias del repositorio), clave de depuración pública.
            def pks = System.getenv("PICTOMARU_KEYSTORE_FILE")
            if (pks) {
                storeFile file(pks)
                storePassword System.getenv("PICTOMARU_KEYSTORE_PASSWORD")
                keyAlias System.getenv("PICTOMARU_KEY_ALIAS")
                keyPassword System.getenv("PICTOMARU_KEY_PASSWORD")
            } else {
                storeFile file("../../resources/android/debug.keystore")
                storePassword "android"
                keyAlias "androiddebugkey"
                keyPassword "android"
            }
        }
        release {
            def ks = System.getenv("PICTOMARU_KEYSTORE_FILE")
            if (ks) {
                storeFile file(ks)
                storePassword System.getenv("PICTOMARU_KEYSTORE_PASSWORD")
                keyAlias System.getenv("PICTOMARU_KEY_ALIAS")
                keyPassword System.getenv("PICTOMARU_KEY_PASSWORD")
            }
        }
    }
    buildTypes {`);
  gradle = gradle.replace(/release \{\n(\s*)minifyEnabled false/, `release {\n$1if (System.getenv("PICTOMARU_KEYSTORE_FILE")) { signingConfig signingConfigs.release }\n$1minifyEnabled false`);
}
// WorkManager para revisar el vínculo en segundo plano (avisos con la app cerrada)
if (!gradle.includes('androidx.work:work-runtime')) gradle = gradle.replace(/dependencies \{/, 'dependencies {\n    implementation "androidx.work:work-runtime:2.9.1"');
if (!gradle.includes('androidx.work:work-runtime')) { console.error('patch-android: no se pudo añadir WorkManager'); process.exit(1); }
await writeFile(gradlePath, gradle);
console.log(`patch-android: recursos copiados, permisos [${perms.join(', ')}], versión ${pkg.version} (${versionCode}).`);
