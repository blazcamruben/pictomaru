import test from 'node:test';
import assert from 'node:assert/strict';
import { VIEWS, SPOTS, PARTS, painText } from '../../src/js/data/body.js';
import { normProfileData } from '../../src/js/core/validate.js';

test('dolor: puntos con id único, dentro del dibujo, sin taparse y con tamaño para el dedo', () => {
  const all = Object.values(VIEWS).flatMap(v => v.spots); assert.equal(new Set(all.map(s => s[0])).size, all.length);
  for (const v of Object.values(VIEWS)) for (const [i, [id, part, x, y, w, h]] of v.spots.entries()) {
    assert.ok(PARTS[part] && x >= 0 && y >= 0 && x + w <= 240 && y + h <= v.h && w * 1.2 >= 40 && h * 1.2 >= 40, id);
    for (const [id2, , x2, y2, w2, h2] of v.spots.slice(i + 1)) assert.ok(x + w <= x2 || x2 + w2 <= x || y + h <= y2 || y2 + h2 <= y, id + ' tapa a ' + id2);
  }
});
test('dolor: la frase concuerda', () => {
  const T = (spots, level, kind) => painText({ spots, level, kind });
  assert.equal(T([]), ''); assert.equal(T(['barriga']), 'Me duele la barriga.'); assert.equal(T(['barriga'], 4, 'pinchazos'), 'Me duele mucho la barriga. Siento pinchazos.');
  assert.equal(T(['dientes'], 2), 'Me duelen un poco los dientes.'); assert.equal(T(['brazo1']), 'Me duele el brazo.'); assert.equal(T(['brazo1', 'brazo2']), 'Me duelen los dos brazos.');
  assert.equal(T(['cabeza', 'barriga', 'pie1'], 5), 'Me duelen muchísimo la cabeza, la barriga y el pie.'); assert.equal(T(['pierna1', 'espinilla1']), 'Me duele la pierna.'); assert.equal(T(['frente', 'cabeza']), 'Me duele la cabeza.');
});
test('dolor: al cargar un perfil se conserva lo bueno y se tira lo que no vale', () => {
  const d = normProfileData({ pains: [{ at: '2026-12-23T10:00:00.000Z', spots: ['barriga', 'barriga', 'x', 'constructor'], level: 9, kind: 'raro', note: 'n' }, { spots: [] }, null] });
  assert.deepEqual(d.pains, [{ at: '2026-12-23T10:00:00.000Z', spots: ['barriga'], level: 5, kind: '', note: 'n' }]); assert.deepEqual(normProfileData({}).pains, []); assert.ok(SPOTS.barriga);
});
