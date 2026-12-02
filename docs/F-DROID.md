# Publicar PICTOMARU en F-Droid

F-Droid es la tienda de apps libres para Android. Las familias instalan y actualizan desde ella sin descargar la APK a mano.

## Lo que ya está preparado en el repositorio

- **Ficha de la tienda** en `fastlane/metadata/android/` (castellano e inglés): título, descripción corta y larga, y novedades por versión (`changelogs/<versionCode>.txt`). F-Droid la lee directamente del repositorio.
- **Licencia libre** (GPL-3.0-or-later), código fuente público y compilación con Gradle desde el proyecto de Capacitor.

## Lo que falta y quién lo hace

1. **Capturas de pantalla**: hay que copiar 4–6 capturas en `fastlane/metadata/android/es-ES/images/phoneScreenshots/` (1.png, 2.png…). Valen las que genera la CI en el artefacto «resultados-pruebas».
2. **Proponer la app en F-Droid** (lo hace la persona dueña del repositorio, con una cuenta de GitLab): abrir una solicitud en https://gitlab.com/fdroid/fdroiddata con el archivo `metadata/es.pictomaru.app.yml`. Abajo hay un borrador.
3. **Revisión de F-Droid**: comprueban que todo se compila desde el código. Aquí hay **tres puntos que van a revisar**:
   - **Binarios precompilados**: el motor de IA (wllama, `.wasm`), ONNX Runtime (voz natural) y eSpeak se descargan ya compilados de npm o de sus proyectos. F-Droid suele pedir compilarlos desde el código (con Emscripten) o quitarlos de su versión. La opción más sencilla es publicar en F-Droid la **versión ligera sin voz natural** y compilar el motor de IA desde su código en la receta.
   - **Pictogramas ARASAAC**: su licencia (CC BY-NC-SA) no permite el uso comercial, así que F-Droid marcará la app con el aviso «NonFreeAssets». Se puede publicar igualmente, con ese aviso.
   - **Servicios externos**: la descarga de pictogramas (ARASAAC), del modelo de IA (Hugging Face) y el vínculo casa-cole (ntfy.sh) usan servidores de terceros. Puede llevar el aviso «NonFreeNet».
4. **Número de versión fijo**: F-Droid compila sin las variables de la CI; el `versionCode` sale de la versión de `package.json` (1.28.0 → 1280000) sin el número de ejecución.

## Borrador de receta (`metadata/es.pictomaru.app.yml` en fdroiddata)

```yaml
Categories:
  - Science & Education
  - Accessibility
License: GPL-3.0-or-later
SourceCode: https://github.com/blazcamruben/pictomaru
IssueTracker: https://github.com/blazcamruben/pictomaru/issues
Changelog: https://github.com/blazcamruben/pictomaru/blob/main/CHANGELOG.md
AntiFeatures:
  NonFreeAssets:
    es: Pictogramas ARASAAC con licencia CC BY-NC-SA.
  NonFreeNet:
    es: Descarga de pictogramas, del modelo de IA y vínculo casa-cole mediante servicios de terceros.

RepoType: git
Repo: https://github.com/blazcamruben/pictomaru.git

Builds:
  - versionName: 1.28.0
    versionCode: 1280000
    commit: v1.28.0
    subdir: android/app
    sudo:
      - apt-get update
      - apt-get install -y npm
    prebuild:
      - cd ../..
      - npm ci
      - npx cap add android
      - npm run android:prepare
      - node scripts/patch-android.mjs
    gradle:
      - yes

AutoUpdateMode: Version
UpdateCheckMode: Tags
```

La receta es orientativa: F-Droid la ajusta durante la revisión, sobre todo en lo de los binarios precompilados.
