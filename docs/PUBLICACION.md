# Publicación y firma

Hay dos tipos de compilación y **no deben confundirse**:

| | APK de pruebas (depuración) | Versión de publicación (release) |
|---|---|---|
| Workflow | `android-debug.yml` | `android-release.yml` |
| Firma | Clave de depuración **pública** del repositorio (`resources/android/debug.keystore`) | Clave privada del proyecto (secretos de GitHub) |
| Uso | Probar en dispositivos propios | Distribuir a usuarios / Google Play |
| Depuración | Activada | Desactivada |
| Archivo | `PICTOMARU-pruebas-debug-N.apk` | `PICTOMARU-1.0.0-release-firmada.apk` y `.aab` (o `-SIN-FIRMAR` si no hay clave) |

## Crear la clave de publicación (una sola vez)

Hazlo en tu ordenador y **guarda el archivo y las contraseñas en un lugar seguro**: si se pierde la clave, no se podrán publicar actualizaciones de la misma app en Google Play.

```bash
keytool -genkeypair -v -keystore pictomaru-release.jks -alias pictomaru \
  -keyalg RSA -keysize 4096 -validity 10000 -storetype PKCS12
base64 -w0 pictomaru-release.jks > pictomaru-release.jks.b64   # en macOS: base64 -i pictomaru-release.jks
```

En GitHub → Settings → Secrets and variables → Actions → *New repository secret*:

| Secreto | Valor |
|---|---|
| `PICTOMARU_KEYSTORE_BASE64` | contenido de `pictomaru-release.jks.b64` |
| `PICTOMARU_KEYSTORE_PASSWORD` | contraseña del almacén |
| `PICTOMARU_KEY_ALIAS` | `pictomaru` |
| `PICTOMARU_KEY_PASSWORD` | contraseña de la clave (en PKCS12 suele ser la misma) |

Nunca subas el `.jks` ni las contraseñas al repositorio (`.gitignore` ya excluye `*.jks` y `*.keystore`, salvo la clave de depuración).

## Publicar una versión

1. Actualiza `version` en `package.json` y `APP_VERSION` en `src/js/core/store.js`.
2. Fusiona en `main` y comprueba que el workflow de pruebas está en verde.
3. Crea y sube una etiqueta: `git tag v1.0.0 && git push origin v1.0.0`.
4. El workflow de publicación compila APK + AAB firmados y crea un **borrador** de Release con ambos archivos. Revisa y publica el borrador.
5. Para Google Play sube el `.aab`. Antes: ficha de la tienda, política de privacidad (ver «Privacidad» en Ajustes → Acerca de), clasificación de contenido y declaración de datos (la app no recoge ni comparte datos).

## Consideraciones antes de distribuir

- Licencia ARASAAC CC BY-NC-SA: distribución **no comercial** y con atribución (ya incluida en la app).
- Probar en al menos una tablet y un móvil reales (ver checklist en INFORME_PRUEBAS.md).
- Si va dirigida a menores en Google Play, revisar la política de Familias.


## Clave de firma (desde 1.10.1)

- La app se firma con una **clave privada** (`pictomaru-release.jks`, alias `pictomaru`, RSA 4096, válida hasta 2054). No está en el repositorio: va en los secretos de GitHub `PICTOMARU_KEYSTORE_BASE64`, `PICTOMARU_KEYSTORE_PASSWORD`, `PICTOMARU_KEY_ALIAS` y `PICTOMARU_KEY_PASSWORD` (Settings → Secrets and variables → Actions).
- **Guarda una copia del archivo y de la contraseña fuera de GitHub.** Si se pierde, ninguna versión futura podrá instalarse encima de las tablets que ya la tengan, ni actualizarse en Google Play.
- `resources/android/debug.keystore` es una clave de pruebas pública: solo se usa si faltan los secretos (por ejemplo, en una copia del repositorio). Las APK firmadas con ella no se instalan encima de las oficiales.
- Cambio de clave (1.10.0 → 1.10.1): copia de seguridad → desinstalar → instalar → restaurar. La prueba de actualización en emulador detecta el cambio de firma y se omite en esa versión.
