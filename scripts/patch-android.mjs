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
const perms = ['android.permission.RECORD_AUDIO', 'android.permission.MODIFY_AUDIO_SETTINGS'];
for (const p of perms) if (!manifest.includes(`"${p}"`)) manifest = manifest.replace('</manifest>', `    <uses-permission android:name="${p}" />\n</manifest>`);
if (!manifest.includes('android.intent.action.TTS_SERVICE')) manifest = manifest.replace('</manifest>', '    <queries>\n        <intent>\n            <action android:name="android.intent.action.TTS_SERVICE" />\n        </intent>\n    </queries>\n</manifest>');
// Evitar que Android restaure copias en la nube de datos personales sin control del usuario.
manifest = manifest.replace(/android:allowBackup="true"/, 'android:allowBackup="false"');
await writeFile(manifestPath, manifest);

// 3. Versión y firma
const gradlePath = join(app, 'build.gradle');
let gradle = await readFile(gradlePath, 'utf8');
const [maj, min, pat] = pkg.version.split('.').map(Number);
const run = Number(process.env.GITHUB_RUN_NUMBER || 0);
const versionCode = maj * 1000000 + min * 10000 + pat * 100 + (run % 100);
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
await writeFile(gradlePath, gradle);
console.log(`patch-android: recursos copiados, permisos [${perms.join(', ')}], versión ${pkg.version} (${versionCode}).`);
