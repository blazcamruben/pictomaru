import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.window = globalThis; globalThis.addEventListener ||= () => {};
globalThis.document ||= { addEventListener() {}, documentElement: { classList: { toggle() {} } }, visibilityState: 'hidden' };
const { linkPayload, parsePayload } = await import('../../src/js/core/qrscan.js');
const { qrMatrix } = await import('../../src/js/core/qr.js');

test('QR del vínculo: código y ficha del alumno (con tildes y emoji) ida y vuelta, y cabe en un QR', () => {
  const code = 'PM-ABCDE-FGHJK-LMNPQ-RSTUV-WXYZ2';
  const p = linkPayload({ code, name: 'Lucía Muñoz', avatar: '🦁', ageGroup: 'infantil' });
  assert.ok(p.startsWith('PICTOMARU:'));
  assert.deepEqual(parsePayload(p), { code, name: 'Lucía Muñoz', avatar: '🦁', ageGroup: 'infantil' });
  assert.ok(qrMatrix(p).length <= 57, 'cabe en un QR de versión 10 como mucho');
  assert.equal(parsePayload('código: ' + code.toLowerCase()).code, code);   // también un código escrito tal cual
  assert.equal(parsePayload('https://otra-cosa.example'), null);
  assert.equal(parsePayload('PICTOMARU:basura'), null);
});
