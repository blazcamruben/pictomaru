#!/usr/bin/env bash
# Firma una APK con la clave privada del proyecto y una «cadena de rotación» (APK Signature Scheme v3) desde la
# clave de pruebas anterior. Así las tablets con Android 9 o superior que tienen una versión antigua (firmada con la
# clave de pruebas) pueden actualizar sin desinstalar, y la clave antigua deja de poder publicar actualizaciones
# para ellas. En Android 6-8 el sistema solo entiende la firma antigua (v1/v2), que se mantiene.
# --rotation-min-sdk-version 28: sin esto, apksigner solo usa la clave nueva desde Android 13, y en Android 9-12 seguiría
# valiendo la clave de pruebas, que es pública.
# --set-installed-data y --set-permission true: Android 9+ los exige para que la versión con la clave nueva se instale
# encima de una firmada con la antigua, conserve sus datos y herede el permiso interno que declara la propia app (sin él:
# INSTALL_FAILED_DUPLICATE_PERMISSION). No permiten lo contrario: volver a la clave antigua es «rollback», que está desactivado.
# Uso (en GitHub Actions, con PICTOMARU_KEYSTORE_FILE, PICTOMARU_KEYSTORE_PASSWORD, PICTOMARU_KEY_ALIAS y
# PICTOMARU_KEY_PASSWORD en el entorno): bash scripts/sign-rotated.sh ruta/app.apk
set -euo pipefail
APK=$1
AS=$(ls -d "$ANDROID_HOME"/build-tools/*/ | sort -V | tail -1)apksigner
OLD=resources/android/debug.keystore
LIN=${RUNNER_TEMP:-/tmp}/pictomaru-lineage.bin
OLDS=(--ks "$OLD" --ks-pass pass:android --ks-key-alias androiddebugkey --key-pass pass:android)
NEWS=(--ks "$PICTOMARU_KEYSTORE_FILE" --ks-pass env:PICTOMARU_KEYSTORE_PASSWORD --ks-key-alias "$PICTOMARU_KEY_ALIAS" --key-pass env:PICTOMARU_KEY_PASSWORD)
"$AS" rotate --out "$LIN" --old-signer "${OLDS[@]}" --set-installed-data true --set-shared-uid false --set-permission true --set-rollback false --set-auth false --new-signer "${NEWS[@]}"
"$AS" sign --v4-signing-enabled false --rotation-min-sdk-version 28 "${OLDS[@]}" --next-signer "${NEWS[@]}" --lineage "$LIN" "$APK"
"$AS" verify -v --print-certs "$APK" | grep -E "^Verified using|^Signer #1 certificate SHA-256|Number of signers"
"$AS" lineage --in "$LIN" --print-certs | grep -E "SHA-256|Signer" || true
