#!/usr/bin/env bash
# Descarga la APK instalable de la última versión publicada anterior a package.json.
# Así una rama que va por detrás de main no intenta instalarse encima de una versión más nueva.
set -euo pipefail
dest="${1:-old}"
root="$(cd "$(dirname "$0")/.." && pwd)"
ver="$(python3 -c "import json;print(json.load(open('${root}/package.json'))['version'])")"
mkdir -p "$dest"
tag="$(python3 - "$ver" <<'PY'
import json, subprocess, sys
cur = tuple(int(x) for x in sys.argv[1].split('.'))
raw = subprocess.check_output(['gh', 'release', 'list', '--exclude-pre-releases', '--limit', '30', '--json', 'tagName'], text=True)
best = None
for item in json.loads(raw):
    tag = item['tagName'].lstrip('v')
    parts = tag.split('.')
    if len(parts) != 3 or not all(p.isdigit() for p in parts):
        continue
    parsed = tuple(int(p) for p in parts)
    if parsed < cur and (best is None or parsed > best[0]):
        best = (parsed, item['tagName'])
if not best:
    raise SystemExit('No hay una versión publicada anterior a ' + sys.argv[1])
print(best[1])
PY
)"
gh release download "$tag" -p '*instalable.apk' -D "$dest"
echo "Prueba de actualización: $tag → $ver"
if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  echo "Prueba de actualización: $tag → $ver" >> "$GITHUB_STEP_SUMMARY"
fi
