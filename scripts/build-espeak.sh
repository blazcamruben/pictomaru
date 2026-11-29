#!/usr/bin/env bash
# Compila la voz incluida (eSpeak NG, GPL-3.0-or-later) para el navegador/WebView a partir del código oficial
# https://github.com/espeak-ng/espeak-ng en una versión fija, siguiendo emscripten/README.md del propio proyecto.
# Solo se empaquetan los idiomas de PICTOMARU (es, ca, eu, en). Resultado: src/vendor/espeak/.
# Requiere emsdk activado (GitHub Actions: mymindstorm/setup-emsdk), cmake y un compilador nativo.
set -euo pipefail
REF=${ESPEAK_REF:-ee9fa7cc4704d683020526f47a9655f14c8d5f4c}
OUT=$(pwd)/src/vendor/espeak
WORK=${RUNNER_TEMP:-/tmp}/espeak-ng
rm -rf "$WORK" && git init -q "$WORK" && git -C "$WORK" remote add origin https://github.com/espeak-ng/espeak-ng
git -C "$WORK" fetch -q --depth 1 origin "$REF" && git -C "$WORK" checkout -q FETCH_HEAD
cd "$WORK"
# 1. Datos (fonemas y diccionarios) con una compilación nativa
cmake -S . -B build -DUSE_MBROLA=OFF -DUSE_LIBSONIC=OFF -DUSE_LIBPCAUDIO=OFF -DENABLE_TESTS=OFF >/dev/null
cmake --build build -j"$(nproc)" >/dev/null
# 2. Solo los idiomas necesarios
DATA=$WORK/data-min && rm -rf "$DATA" && mkdir -p "$DATA"
for f in phontab phonindex phondata intonations; do cp "build/espeak-ng-data/$f" "$DATA/"; done
cp -r build/espeak-ng-data/lang build/espeak-ng-data/voices "$DATA/" 2>/dev/null || cp -r build/espeak-ng-data/lang "$DATA/"
for l in es ca eu en; do cp "build/espeak-ng-data/${l}_dict" "$DATA/"; done
# 3. Biblioteca con emscripten y trabajador JS
emcmake cmake -S . -B build-em -DCMAKE_INSTALL_PREFIX=/usr -DBUILD_SHARED_LIBS=OFF -DUSE_ASYNC=OFF -DUSE_MBROLA=OFF -DUSE_LIBSONIC=OFF -DUSE_LIBPCAUDIO=OFF -DENABLE_TESTS=OFF >/dev/null
cmake --build build-em --target espeak-ng -j"$(nproc)" >/dev/null
# Emscripten moderno exige la firma en addFunction (callback int(short*, int, espeak_EVENT*)) y tabla ampliable.
sed -i "s/addFunction(cb)/addFunction(cb, 'iiii')/" emscripten/post.js
grep -q "addFunction(cb, 'iiii')" emscripten/post.js
cd emscripten && emmake make EM_CXXFLAGS="-s ALLOW_TABLE_GROWTH=1 --memory-init-file 0 -s FORCE_FILESYSTEM=1 -s WASM=0 -s ERROR_ON_UNDEFINED_SYMBOLS=0 -s EXPORTED_RUNTIME_METHODS=['addFunction','removeFunction','getValue']" EM_DATA_DIR="$DATA" EM_BUILD_DIR="$WORK/build-em" EM_WEBIDL_BINDER='python3 $(EMSCRIPTEN)/tools/webidl_binder.py' EM_FILE_PACKAGER='python3 $(EMSCRIPTEN)/tools/file_packager.py'
mkdir -p "$OUT"
cp js/espeakng.js js/espeakng.worker.js js/espeakng.worker.data "$OUT/"
cp "$WORK/COPYING" "$OUT/COPYING"
printf 'eSpeak NG (https://github.com/espeak-ng/espeak-ng), versión %s, compilado para PICTOMARU con emscripten.\nLicencia: GNU GPL v3 o posterior (COPYING). Código fuente: el repositorio indicado, en esa versión.\n' "$REF" > "$OUT/LEEME.txt"
ls -la "$OUT"
