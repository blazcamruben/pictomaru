import { test } from 'node:test';
import assert from 'node:assert/strict';
import { qrMatrix } from '../../src/js/core/qr.js';

const URL = 'https://github.com/blazcamruben/pictomaru/releases/latest/download/PICTOMARU.apk';
test('qr: tamaño según versión y patrones de posición', () => {
  for (const [txt, n] of [['PICTOMARU', 21], [URL, 37], ['x'.repeat(200), 57]]) {
    const m = qrMatrix(txt); assert.equal(m.length, n, txt.slice(0, 20));
    const finder = (r, c) => { for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) assert.equal(!!m[r + i][c + j], i === 0 || i === 6 || j === 0 || j === 6 || (i > 1 && i < 5 && j > 1 && j < 5)); };
    finder(0, 0); finder(0, n - 7); finder(n - 7, 0);
    for (let i = 8; i < n - 8; i++) { assert.equal(!!m[6][i], i % 2 === 0); assert.equal(!!m[i][6], i % 2 === 0); }
    assert.equal(!!m[n - 8][8], true, 'módulo oscuro');
  }
});
test('qr: las dos copias de la información de formato coinciden', () => {
  const m = qrMatrix(URL), n = m.length;
  const a = [0, 1, 2, 3, 4, 5, 7, 8].map(i => !!m[i][8]).concat([7, 5, 4, 3, 2, 1, 0].map(x => !!m[8][x]));
  const b = Array.from({ length: 8 }, (_, i) => !!m[8][n - 1 - i]).concat(Array.from({ length: 7 }, (_, i) => !!m[n - 7 + i][8]));
  assert.deepEqual(a, b);
});
test('qr: texto demasiado largo da error', () => assert.throws(() => qrMatrix('x'.repeat(400))));
