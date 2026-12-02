#!/usr/bin/env bash
# IA en la tablet para el profesorado: motor wllama (llama.cpp en WebAssembly, licencia MIT) en versión fija.
# Se descarga de npm en la integración continua y se copia en src/vendor/wllama. El modelo (Qwen3, Apache 2.0) NO va
# en la app: cada tablet lo descarga una vez desde Hugging Face cuando un adulto lo pide.
set -euo pipefail
WV=${WLLAMA_VERSION:-4.0.0}
V=src/vendor/wllama; rm -rf "$V"; mkdir -p "$V/wasm" "$V/compat"
T=${RUNNER_TEMP:-/tmp}/wllama && rm -rf "$T" && mkdir -p "$T"
(cd "$T" && npm pack "@wllama/wllama@$WV" --silent >/dev/null && npm pack "@wllama/wllama-compat@$WV" --silent >/dev/null && mkdir a b && tar xzf wllama-wllama-$WV.tgz -C a && tar xzf wllama-wllama-compat-$WV.tgz -C b)
echo "== Contenido del paquete"; (cd "$T/a/package" && find esm -maxdepth 2 -type f | sort | head -60); (cd "$T/b/package" && find . -maxdepth 2 -type f | sort | head)
# El código ES (sin mapas ni tipos) y el wasm, que ya lleva dentro el código del worker.
for f in "$T/a/package/esm/"*.js; do case "$f" in *.min.js) ;; *) cp "$f" "$V/";; esac; done
cp "$T/a/package/esm/wasm/wllama.wasm" "$V/wasm/wllama.wasm"
cp "$T/b/package/wasm/wllama.wasm" "$V/compat/wllama.wasm"
cp "$T/a/package/LICENCE" "$V/LICENCE" 2>/dev/null || cp "$T/a/package/LICENSE" "$V/LICENCE" 2>/dev/null || true
printf 'Motor de IA: wllama %s (https://github.com/ngxson/wllama), licencia MIT. Incluye llama.cpp (MIT).\n' "$WV" > "$V/LEEME.txt"
grep -qE "Wllama[ ,}]" "$V/index.js" || { echo "index.js no exporta Wllama"; exit 1; }; { grep -o "export {[^}]*}" "$V/index.js" || true; } | head -c 600; echo
du -sh "$V"; ls -la "$V" "$V/wasm" "$V/compat"
