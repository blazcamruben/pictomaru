#!/usr/bin/env bash
# Prueba en Java, sin emulador, de la lectura del servidor propio que usan los avisos con la app cerrada.
set -euo pipefail
cd "$(dirname "$0")/../.."; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
javac -encoding UTF-8 -Xlint:all -d "$T" tests/java/org/json/*.java resources/android/java/LinkServer.java tests/java/es/pictomaru/app/LinkServerTest.java
java -Dstdout.encoding=UTF-8 -cp "$T" es.pictomaru.app.LinkServerTest
