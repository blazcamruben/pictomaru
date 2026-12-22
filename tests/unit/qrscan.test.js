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
  assert.deepEqual(parsePayload(p), { code, name: 'Lucía Muñoz', avatar: '🦁', ageGroup: 'infantil', role: '', ro: false, until: '', by: '', server: '' });
  const t = parsePayload(linkPayload({ code, name: 'L', role: 'profesor', ro: true, until: '2026-12-31', by: 'dABC' }));   // QR temporal de solo ver
  assert.deepEqual([t.ro, t.until, t.by], [true, '2026-12-31', 'dABC']);
  const k = parsePayload(linkPayload({ code, name: 'L', role: 'alumno', ro: true, until: '2026-12-31', by: 'dABC' }));   // la tablet del alumno no lleva límites
  assert.deepEqual([k.ro, k.until, k.by], [false, '', '']);
  for (const role of ['alumno', 'familia', 'profesor']) assert.equal(parsePayload(linkPayload({ code, name: 'L', role })).role, role);   // el QR dice para quién es
  assert.equal(parsePayload(linkPayload({ code, name: 'L', role: 'admin' })).role, '');   // un rol desconocido no se acepta
  assert.ok(qrMatrix(p).length <= 57, 'cabe en un QR de versión 10 como mucho');
  assert.equal(parsePayload('código: ' + code.toLowerCase()).code, code);   // también un código escrito tal cual
  assert.equal(parsePayload('https://otra-cosa.example'), null);
  assert.equal(parsePayload('PICTOMARU:basura'), null);
});

test('QR del vínculo: pasa el servidor propio, con clave nueva o antigua, y cabe en el QR', async () => {
  const { packServer, unpackServer, okKey } = await import('../../src/js/core/sync.js');
  const u = o => Buffer.from(JSON.stringify(o)).toString('base64url'), ref = 'abcdefghijklmnopqrst', url = 'https://' + ref + '.supabase.co';
  const jwt = role => u({ alg: 'HS256', typ: 'JWT' }) + '.' + u({ iss: 'supabase', ref, role, iat: 1764600000, exp: 2080176000 }) + '.' + 'aB_-'.repeat(10) + 'xyz';
  for (const key of ['sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH', jwt('anon')]) {
    const s = packServer({ url, key }); assert.deepEqual(unpackServer(s), { url, key });
    const p = linkPayload({ code: 'PM-ABCDE-FGHJK-LMNPQ-RSTUV-WXYZ2', name: 'María de los Ángeles Fernández Muñoz G', avatar: '🧑‍🚀', ageGroup: 'adolescente', role: 'profesor', ro: true, until: '2026-12-31', by: 'dABCDEFGHIJKL', server: s });
    assert.ok(qrMatrix(p).length > 20); assert.equal(parsePayload('Código: ' + p + '\nPégalo entero').server, s);
  }
  const odd = u({ alg: 'HS256', typ: 'JWT' }) + '.' + u({ role: 'anon', ref, iss: 'supabase' }) + '.firmafirmafirma';   // no se puede acortar: va entera
  assert.deepEqual(unpackServer(packServer({ url, key: odd })), { url, key: odd });
  assert.equal(okKey(jwt('service_role')), false); assert.equal(okKey('sb_secret_aaaaaaaaaaaaaaaaaaaaaaaa'), false); assert.equal(okKey('corta'), false);
  for (const bad of ['', 'x', 'Mal.dominio~k~' + 'a'.repeat(30), ref + '~k~' + jwt('service_role')]) assert.equal(unpackServer(bad), null);
});
