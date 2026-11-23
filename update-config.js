"use strict";
// Configurar únicamente una URL HTTPS de confianza controlada por PICTOMARU.
// Sin URL, la app usa exclusivamente el contenido incluido en la APK.
window.PICTOMARU_UPDATE_CONFIG=Object.freeze({
  manifestUrl: "",
  maxBytes: 120000,
  timeoutMs: 8000
});
