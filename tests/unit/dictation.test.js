import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.window = globalThis; globalThis.addEventListener ||= () => {};
globalThis.document ||= { addEventListener() {}, documentElement: { classList: { toggle() {} } }, visibilityState: 'hidden' };
const { dedupe } = await import('../../src/js/core/dictation.js');

test('dictado: se quitan los bucles de Whisper sin tocar las repeticiones normales', () => {
  assert.equal(dedupe('Hoy a mí me foro, me foro, me foro, me foro. Hoy a mí me foro muy bien.'), 'Hoy a mí me foro, Hoy a mí me foro muy bien.');
  assert.equal(dedupe('Hoy ha comido muy bien.'), 'Hoy ha comido muy bien.');
  assert.equal(dedupe('Está muy muy contento'), 'Está muy muy contento');
  assert.equal(dedupe('sí sí sí sí vale'), 'sí vale');
  assert.equal(dedupe('Ha venido a clase. Ha venido a clase. Ha venido a clase.'), 'Ha venido a clase.');
  assert.equal(dedupe(''), '');
});
