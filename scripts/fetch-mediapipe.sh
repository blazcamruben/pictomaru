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
# Huellas de los archivos revisados (motor 1.4.0 y modelo float16/1): si cambian, la publicación se para.
(cd "$V" && sha256sum -c - <<'SUMAS'
64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff  face_landmarker.task
9d31dda2c40280ac6de56590b7a41a90f1d20587020107c7fa8d5299fa70cb8a  vision_bundle.mjs
6923fb81cd329cc178bf6431810b075a5318ed82d4727ed0c14b99b4657159bb  vision_wasm_internal.js
f576c8eb51efd419e700b13c5802cfb9df1d150e1ada442a73eb1194bb2683e3  vision_wasm_internal.wasm
SUMAS
)
printf 'Control con la cara: MediaPipe Tasks Vision %s y Face Landmarker (https://github.com/google-ai-edge/mediapipe), Apache 2.0.\n' "$MV" > "$V/LEEME.txt"
sha256sum "$V"/*; du -sh "$V"
