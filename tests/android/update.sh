#!/usr/bin/env bash
# Prueba de actualización real en emulador: versión publicada anterior → versión nueva, conservando datos.
# Uso: bash tests/android/update.sh <apk_anterior> <apk_nueva>
set -u
OLD=$1; NEW=$2; PKG=es.pictomaru.app; OUT=emulador; mkdir -p $OUT; fail=0
log() { echo "$@" | tee -a "$OUT/actualizacion.txt"; }
pip install --quiet websocket-client >/dev/null 2>&1
devtools() { # espera a la app y redirige su socket de DevTools al puerto 9222
  for i in $(seq 1 20); do P=$(adb shell pidof $PKG | tr -d '\r'); S=$(adb shell cat /proc/net/unix | grep -o "webview_devtools_remote_${P:-x}\b" | head -1); [ -n "$S" ] && break; sleep 3; done
  adb forward --remove-all >/dev/null 2>&1; adb forward tcp:9222 localabstract:$S >/dev/null; sleep 6; }
launch() { adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 15; devtools; }
log "== 1. Instalar versión anterior: $(basename $OLD)"
timeout 300 adb install -r -g "$OLD" | grep -q Success || { log "FALLO instalando la versión anterior"; exit 1; }
launch
SEED=$(python3 tests/android/cdp.py 9222 seed); log "Datos de prueba guardados: $SEED"
CHECK=$(python3 tests/android/cdp.py 9222 check); log "Comprobación de actualizaciones en la versión anterior: $CHECK"
adb shell am force-stop $PKG
log "== 2. Instalar la versión nueva encima: $(basename $NEW)"
R=$(timeout 300 adb install -r -g "$NEW" 2>&1); echo "$R" | grep -q Success && log "OK: la versión nueva se instala encima (firma compatible)" || { log "FALLO: no se pudo actualizar: $R"; fail=1; }
launch
VER=$(python3 tests/android/cdp.py 9222 verify); log "Tras actualizar: $VER"
echo "$VER" | grep -q '"favorita": true' && log "OK: los datos se conservan tras la actualización" || { log "FALLO: se han perdido datos"; fail=1; }
echo "$VER" | grep -q '"nucleo": true' && log "OK: el perfil recibe el contenido nuevo (núcleo)" || { log "FALLO: falta el núcleo"; fail=1; }
# Una APK firmada solo con la clave de pruebas (pública en el repositorio) no debe poder instalarse encima (Android 9+).
AS=$(ls -d "${ANDROID_HOME:-/x}"/build-tools/*/ 2>/dev/null | sort -V | tail -1)apksigner; SDK=$(adb shell getprop ro.build.version.sdk | tr -d '\r')
if [ -x "$AS" ] && [ "${SDK:-0}" -ge 28 ]; then
  if "$AS" sign --v4-signing-enabled false --ks resources/android/debug.keystore --ks-pass pass:android --ks-key-alias androiddebugkey --key-pass pass:android --out "$OUT/falsa.apk" "$NEW"; then
    R=$(timeout 300 adb install -r -d "$OUT/falsa.apk" 2>&1); rm -f "$OUT/falsa.apk"
    if echo "$R" | grep -q "INSTALL_FAILED_UPDATE_INCOMPATIBLE\|signatures do not match"; then log "OK: Android $SDK rechaza una APK firmada con la clave de pruebas"; else log "FALLO: una APK con la clave de pruebas no se rechazó por la firma: $R"; fail=1; fi
  else log "FALLO: no se pudo preparar la APK de prueba con la clave antigua"; fail=1; fi
else log "Aviso: sin apksigner o Android < 9, no se prueba el rechazo de la clave antigua"; fi
adb logcat -d > "$OUT/logcat.txt"
# Solo cuenta un cierre de PICTOMARU (en el emulador a veces fallan servicios del sistema que no son de la app).
if grep -A2 "FATAL EXCEPTION" "$OUT/logcat.txt" | grep -q "Process: $PKG"; then log "FALLO: cierre de la app"; grep -A25 "FATAL EXCEPTION" "$OUT/logcat.txt" | grep -A25 -B1 "Process: $PKG" | head -40 | tee -a "$OUT/actualizacion.txt"; fail=1
else grep -q "FATAL EXCEPTION" "$OUT/logcat.txt" && log "Aviso: cierre de otro proceso: $(grep -A2 'FATAL EXCEPTION' "$OUT/logcat.txt" | grep -o 'Process: [^,]*' | sort -u | tr '\n' ' ')"; log "OK: sin cierres de PICTOMARU"; fi
cat "$OUT/actualizacion.txt" >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
exit $fail
