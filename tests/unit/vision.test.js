import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.window = globalThis; globalThis.addEventListener ||= () => {};
globalThis.document ||= { addEventListener() {}, documentElement: { classList: { toggle() {} } }, visibilityState: 'hidden' };
const { toWord } = await import('../../src/js/core/vision.js');

test('Apunta y aprende: las clases de ImageNet se traducen a palabras sencillas', () => {
  assert.deepEqual(toWord('banana'), { word: 'plátano', emoji: '🍌' });
  assert.equal(toWord('Granny Smith').word, 'manzana');
  assert.equal(toWord('coffee mug').word, 'taza');
  assert.equal(toWord('running shoe').word, 'zapato');
  assert.equal(toWord('tiger, Panthera tigris').word, 'tigre');
  assert.equal(toWord('tiger cat', 282).word, 'gato');          // por número de clase: gato
  assert.equal(toWord('golden retriever', 207).word, 'perro');  // y perro
  assert.equal(toWord('soccer ball').word, 'pelota');
  assert.equal(toWord('lifeboat').word, 'barco');            // «boa» no es «lifeboat»
  assert.equal(toWord('boa constrictor').word, 'serpiente');
  assert.equal(toWord('spaceship'), null);                      // lo que no está en la lista no se enseña
});
