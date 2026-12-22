#!/usr/bin/env bash
# Control con la cara y los ojos: MediaPipe Tasks Vision (Google, Apache 2.0) en versión fija y su modelo Face Landmarker.
# Todo va dentro de la app: funciona sin internet y no se descarga nada en la tablet.
set -euo pipefail
MV=${MEDIAPIPE_VERSION:-1.4.0}
V=src/vendor/mediapipe; rm -rf "$V"; mkdir -p "$V"
T=${RUNNER_TEMP:-/tmp}/mediapipe && rm -rf "$T" && mkdir -p "$T"
(cd "$T" && npm pack "@mediapipe/tasks-vision@$MV" --silent >/dev/null && tar xzf mediapipe-tasks-vision-*.tgz)
echo "== Contenido del paquete"; (cd "$T/package" && find . -maxdepth 2 -type f -exec ls -la {} +)
cp "$T/package/vision_bundle.mjs" "$V/"; sed -i '/^\/\/# sourceMappingURL/d' "$V/vision_bundle.mjs"
cp "$T/package/wasm/vision_wasm_internal.js" "$T/package/wasm/vision_wasm_internal.wasm" "$V/"
curl -fsSL --retry 3 -o "$V/face_landmarker.task" https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
[ "$(stat -c %s "$V/face_landmarker.task")" -gt 3000000 ] || { echo "El modelo no se ha descargado bien"; exit 1; }
printf 'Control con la cara: MediaPipe Tasks Vision %s y Face Landmarker (https://github.com/google-ai-edge/mediapipe), Apache 2.0.\n' "$MV" > "$V/LEEME.txt"
sha256sum "$V"/*; du -sh "$V"
