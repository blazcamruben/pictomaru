#!/usr/bin/env bash
# Prueba de humo de la APK en emulador: instala, abre, comprueba textos visibles, navega y busca cierres.
set -u
APK=$(ls "$1"/*.apk | head -1)
OUT=emulador; mkdir -p "$OUT"
PKG=es.pictomaru.app
fail=0
log() { echo "$@" | tee -a "$OUT/resultado.txt"; }
ui() { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb shell cat /sdcard/ui.xml > "$OUT/ui.xml" 2>/dev/null; grep -o 'text="[^"]*"\|content-desc="[^"]*"' "$OUT/ui.xml" | sed 's/^[a-z-]*="//;s/"$//' | grep -v '^$' | tr '\n' '|'; }
tap_text() { # toca el centro del primer nodo cuyo texto o descripción contiene $1
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb shell cat /sdcard/ui.xml > "$OUT/ui.xml"
  b=$(python3 - "$1" "$OUT/ui.xml" <<'PY'
import sys,re
t,f=sys.argv[1],open(sys.argv[2],encoding='utf-8').read()
for m in re.finditer(r'<node [^>]*>',f):
    n=m.group(0)
    if t in (re.search(r'text="([^"]*)"',n).group(1)+' '+re.search(r'content-desc="([^"]*)"',n).group(1)):
        x1,y1,x2,y2=map(int,re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',n).groups()); print((x1+x2)//2,(y1+y2)//2); break
PY
)
  [ -n "$b" ] && adb shell input tap $b && return 0; return 1
}
log "== Instalación"; adb install -r -g "$APK" 2>&1 | tee -a "$OUT/resultado.txt" | grep -q Success || { log "FALLO instalación"; exit 1; }
log "== Versión instalada: $(adb shell dumpsys package $PKG | grep -m1 versionName | tr -d ' ')"
adb logcat -c
adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
sleep 20
adb exec-out screencap -p > "$OUT/01-inicio.png"
# El emulador a veces muestra «System UI isn't responding»: se descarta antes de comprobar la interfaz.
dismiss_anr() { local U; U=$(ui); if echo "$U" | grep -q "isn't responding"; then log "(aviso del emulador «System UI isn't responding» descartado)"; tap_text "Wait"; sleep 3; fi; }
# Primer arranque: aparece el asistente de bienvenida; se comprueba y se salta.
W=""; for n in 1 2 3 4 5 6; do dismiss_anr; W=$(ui); echo "$W" | grep -q "Bienvenido" && break; sleep 8; done
echo "$W" | grep -q "Bienvenido a PICTOMARU" && log "OK: asistente de primer uso visible" || { log "FALLO: no aparece el asistente"; fail=1; }
tap_text "Saltar asistente" && sleep 4
T=""; for n in 1 2 3 4 5 6; do
  dismiss_anr; T=$(ui); echo "$T" | grep -q "Juegos" && break
  # Si sigue en el asistente (el toque no llegó), se reintenta saltarlo; si no, botón atrás lleva al inicio.
  if echo "$T" | grep -q "Saltar asistente"; then tap_text "Saltar asistente" || adb shell input keyevent KEYCODE_BACK; fi
  # Tras el asistente se elige quién usa la app: se entra en el espacio del alumno (sin PIN).
  if echo "$T" | grep -q "Quién va a usar"; then log "OK: pregunta quién usa la app (espacios)"; tap_text "Entra sin PIN"; fi
  sleep 8
done   # el árbol de accesibilidad del WebView tarda en poblarse
log "== Textos en inicio: ${T:0:600}"
for w in "Comunicar" "Agenda" "Emociones" "Juegos"; do echo "$T" | grep -q "$w" && log "OK: se ve «$w»" || { log "FALLO: no se ve «$w»"; fail=1; }; done
if tap_text "Comunicar"; then sleep 4; adb exec-out screencap -p > "$OUT/02-comunicar.png"; T=$(ui)
  log "== Textos en Comunicar: ${T:0:400}"
  echo "$T" | grep -q "Decir la frase" && log "OK: pantalla Comunicar abierta" || { log "FALLO: Comunicar no se abrió"; fail=1; }
  adb exec-out screencap -p > "$OUT/03-frase.png"
fi
adb shell input keyevent KEYCODE_BACK; sleep 2
tap_text "Pedir ayuda" && sleep 3 && { T=$(ui); echo "$T" | grep -q "Necesito ayuda" && log "OK: pantalla de ayuda" || { log "FALLO: ayuda"; fail=1; }; adb exec-out screencap -p > "$OUT/04-ayuda.png"; }
adb shell appops set $PKG REQUEST_INSTALL_PACKAGES allow >/dev/null 2>&1
log "== Comprobaciones dentro del WebView (DevTools)"
PID=$(adb shell pidof $PKG | tr -d '\r')
# El de PICTOMARU (por su número de proceso): en Android 16 puede haber otros WebView abiertos.
SOCK=$(adb shell cat /proc/net/unix | grep -o "webview_devtools_remote_$PID\b" | head -1)
[ -z "$SOCK" ] && SOCK=$(adb shell cat /proc/net/unix | grep -o "webview_devtools_remote_[0-9]*" | head -1)
if [ -n "$SOCK" ]; then
  adb forward tcp:9222 localabstract:$SOCK >/dev/null
  pip install --quiet websocket-client >/dev/null 2>&1
  python3 tests/android/cdp_check.py 9222 2>&1 | tee -a "$OUT/resultado.txt" | tee /tmp/cdp.txt
  grep -q "^FALLO" /tmp/cdp.txt && fail=1
  grep -q "^OK" /tmp/cdp.txt || { log "FALLO: no se pudieron ejecutar las comprobaciones"; fail=1; }
else log "FALLO: no se encontró el socket de depuración del WebView"; fail=1; fi
adb exec-out screencap -p > "$OUT/05-tras-comprobaciones.png"
# El instalador tarda en tener el foco: se espera hasta 15 s.
INST=""; for i in $(seq 1 15); do F=$(adb shell dumpsys window 2>/dev/null | grep -m1 mCurrentFocus | tr -s ' '); echo "$F" | grep -qi packageinstaller && { INST=$F; break; }; sleep 1; done
log "== Ventana tras abrir el instalador: ${INST:-$F}"
[ -z "$INST" ] && adb logcat -d 2>/dev/null | grep -qE "START u0.*(packageinstaller|PackageInstaller)" && INST="(visto en el registro del sistema)"
[ -n "$INST" ] && log "OK: se abre el instalador de Android con la actualización" || { log "FALLO: no se abrió el instalador de Android"; fail=1; }
adb shell input keyevent KEYCODE_BACK >/dev/null 2>&1
log "== Accesos directos"
SC=$(adb shell dumpsys shortcut 2>/dev/null | tr -d '\r' | grep -oE "id=(ayuda|comunicar)" | sort -u | tr '\n' ' ')
echo "$SC" | grep -q "id=ayuda" && echo "$SC" | grep -q "id=comunicar" && log "OK: accesos directos «Pedir ayuda» y «Comunicar» declarados" || { log "FALLO: no aparecen los accesos directos ($SC)"; fail=1; }
# Con la app abierta (onNewIntent) y en frío (getLaunchRoute).
wait_text() { local T=""; for n in $(seq 1 8); do T=$(ui); echo "$T" | grep -q "$1" && return 0; sleep 3; done; return 1; }
adb shell am start -n $PKG/.MainActivity -a android.intent.action.VIEW -d pictomaru://communicate >/dev/null 2>&1
wait_text "Decir la frase" && log "OK: el acceso directo «Comunicar» abre Comunicar con la app abierta" || { log "FALLO: el acceso directo no abrió Comunicar"; fail=1; }
adb exec-out screencap -p > "$OUT/06-acceso-comunicar.png"
adb shell am force-stop $PKG; sleep 2
adb shell am start -n $PKG/.MainActivity -a android.intent.action.VIEW -d pictomaru://help >/dev/null 2>&1
wait_text "Necesito ayuda" && log "OK: el acceso directo «Pedir ayuda» abre la ayuda al arrancar la app" || { log "FALLO: el acceso directo no abrió la ayuda en frío"; fail=1; }
adb exec-out screencap -p > "$OUT/07-acceso-ayuda.png"
log "== Etiquetas NFC (el emulador no tiene lector: se manda el mismo aviso que manda Android al leer una)"
tag() { adb shell am start -a android.nfc.action.NDEF_DISCOVERED -d "$1" -p $PKG >/dev/null 2>&1; }
tag pictomaru://etiqueta/open/pain
wait_text "Toca en el dibujo" && log "OK: una etiqueta abre su pantalla con la app abierta" || { log "FALLO: la etiqueta no abrió la pantalla"; fail=1; }
tag pictomaru://etiqueta/open/settings; sleep 4
wait_text "Toca en el dibujo" && log "OK: una etiqueta que pide Ajustes no abre nada" || { log "FALLO: la etiqueta ha cambiado de pantalla"; fail=1; }
adb shell am force-stop $PKG; sleep 2
tag pictomaru://etiqueta/routine/r-manos
wait_text "Paso 1\\|pasos" && log "OK: una etiqueta abre su rutina al arrancar la app" || { log "FALLO: la etiqueta no abrió la rutina en frío"; fail=1; }
adb exec-out screencap -p > "$OUT/08-etiqueta-rutina.png"
log "== Motor de voz (TTS) disponible: $(adb shell cmd package query-services -a android.intent.action.TTS_SERVICE 2>/dev/null | grep -c packageName)"
adb logcat -d > "$OUT/logcat.txt"
# Solo cuenta un cierre de PICTOMARU: a veces falla la propia herramienta de pruebas (UiAutomation) u otro proceso del sistema.
grep "FATAL EXCEPTION" "$OUT/logcat.txt"
grep -A2 "FATAL EXCEPTION" "$OUT/logcat.txt" | grep "Process: $PKG" && { log "FALLO: la app se cerró"; fail=1; } || log "OK: sin cierres de PICTOMARU"
grep -iE "Capacitor/Console.*(error|Uncaught)" "$OUT/logcat.txt" | head -5 | tee -a "$OUT/resultado.txt"
grep -iE "Capacitor/Console.*Uncaught" "$OUT/logcat.txt" >/dev/null && { log "FALLO: errores JavaScript"; fail=1; } || log "OK: sin errores JavaScript no capturados"
log "== Plugins nativos registrados:"; grep -oE "Registering plugin instance: [A-Za-z]+" "$OUT/logcat.txt" | sort -u | tee -a "$OUT/resultado.txt"
pidof=$(adb shell pidof $PKG); [ -n "$pidof" ] && log "OK: la app sigue en ejecución (pid $pidof)" || { log "FALLO: la app no está en ejecución"; fail=1; }
cat "$OUT/resultado.txt" >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
exit $fail
