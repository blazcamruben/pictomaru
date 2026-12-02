#!/usr/bin/env bash
# Dictado por voz en la tablet: Transformers.js (Hugging Face, Apache 2.0) con su ONNX Runtime Web (MIT), en versión
# fija. El modelo Whisper (MIT) NO va en la app: cada tablet lo descarga una vez cuando un adulto activa el dictado.
set -euo pipefail
TV=${TRANSFORMERS_VERSION:-3}
V=src/vendor/transformers; rm -rf "$V"; mkdir -p "$V"
T=${RUNNER_TEMP:-/tmp}/transformers && rm -rf "$T" && mkdir -p "$T"
(cd "$T" && npm pack "@huggingface/transformers@$TV" --silent >/dev/null && tar xzf huggingface-transformers-*.tgz)
echo "== dist del paquete"; ls -la "$T/package/dist" | head -40
# El módulo para navegador y los archivos .wasm/.mjs de ONNX Runtime que carga.
# transformers.min.js lleva dentro ONNX Runtime (la versión «web» espera tenerlo instalado aparte con npm).
cp "$T/package/dist/transformers.min.js" "$V/"
grep -q "onnxruntime-common\"" "$V/transformers.min.js" && grep -c "from\"onnxruntime" "$V/transformers.min.js" || true
cp "$T/package/dist/"*.wasm "$V/" 2>/dev/null || true
cp "$T/package/dist/"ort*.mjs "$V/" 2>/dev/null || true
cp "$T/package/LICENSE" "$V/LICENSE" 2>/dev/null || true
printf 'Dictado por voz: Transformers.js %s (https://github.com/huggingface/transformers.js), Apache 2.0. Incluye ONNX Runtime Web (MIT).\n' "$TV" > "$V/LEEME.txt"
ls "$V"/transformers*.js >/dev/null || { echo "No se encontró el módulo de Transformers.js para navegador"; exit 1; }
du -sh "$V"; ls -la "$V"
