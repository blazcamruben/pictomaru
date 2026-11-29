#!/usr/bin/env bash
# Voz natural (IA) para PICTOMARU: modelo Piper «es_ES-davefx-medium» (castellano peninsular; pesos MIT, grabaciones
# del proyecto OHF-Voice voice-datasets con licencia CC0) y el motor ONNX Runtime Web (MIT). Se descargan en versiones fijas en la integración continua.
set -euo pipefail
ORT=${ORT_VERSION:-1.20.1}
REV=${PIPER_REV:-main}
V=src/vendor; mkdir -p "$V/ort" "$V/piper"
T=${RUNNER_TEMP:-/tmp}/ort && rm -rf "$T" && mkdir -p "$T"
(cd "$T" && npm pack "onnxruntime-web@$ORT" --silent >/dev/null && tar xzf onnxruntime-web-*.tgz)
ls "$T/package/dist" | grep -E "^ort(-wasm-simd-threaded)?\.(wasm\.min\.js|wasm|mjs)$|^ort\.wasm\.min\.js$" || true
cp "$T/package/dist/ort.wasm.min.js" "$T/package/dist/ort-wasm-simd-threaded.wasm" "$T/package/dist/ort-wasm-simd-threaded.mjs" "$V/ort/"
cp "$T/package/LICENSE" "$V/ort/LICENSE" 2>/dev/null || true
B="https://huggingface.co/rhasspy/piper-voices/resolve/$REV/es/es_ES/davefx/medium"
curl -fsSL --retry 3 -o "$V/piper/voz.onnx" "$B/es_ES-davefx-medium.onnx"
curl -fsSL --retry 3 -o "$V/piper/voz.onnx.json" "$B/es_ES-davefx-medium.onnx.json"
curl -fsSL --retry 3 -o "$V/piper/MODEL_CARD.txt" "$B/MODEL_CARD"
printf 'Voz natural: Piper es_ES-davefx-medium, castellano (rhasspy/piper-voices %s). Pesos del modelo: MIT. Grabaciones: OHF-Voice voice-datasets (https://github.com/OHF-Voice/voice-datasets), CC0.\nMotor: ONNX Runtime Web %s (MIT).\n' "$REV" "$ORT" > "$V/piper/LEEME.txt"
cat "$V/piper/MODEL_CARD.txt"
sha256sum "$V/piper/voz.onnx" "$V/ort/"*
python3 -c "import json;c=json.load(open('$V/piper/voz.onnx.json'));print('muestreo',c['audio']['sample_rate'],'hablantes',c.get('num_speakers'),c.get('speaker_id_map'),'inferencia',c.get('inference'),'fonemas',len(c['phoneme_id_map']),c.get('phoneme_type'),c.get('espeak'))"
