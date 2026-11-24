import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encryptText, decryptText, isEncrypted, checkPassword } from '../../src/js/core/crypto.js';
import { normProfileData, normSettings } from '../../src/js/core/validate.js';

test('copia cifrada: ida y vuelta con la contraseña correcta', async () => {
  const plain = JSON.stringify({ format: 'pictomaru-backup', nombre: 'Lucía', datos: 'x'.repeat(100000) });
  const out = await encryptText(plain, 'contraseña-larga');
  const obj = JSON.parse(out);
  assert.ok(isEncrypted(obj));
  assert.ok(!out.includes('Lucía'));
  assert.equal(await decryptText(obj, 'contraseña-larga'), plain);
});
test('copia cifrada: contraseña incorrecta o datos alterados se rechazan', async () => {
  const obj = JSON.parse(await encryptText('{"a":1}', 'contraseña-larga'));
  await assert.rejects(decryptText(obj, 'otra-contraseña'), /incorrecta/);
  const tampered = { ...obj, data: obj.data.slice(0, -4) + 'AAAA' };
  await assert.rejects(decryptText(tampered, 'contraseña-larga'));
  await assert.rejects(decryptText({ ...obj, kdf: { ...obj.kdf, iterations: 10 } }, 'contraseña-larga'), /no válidos/);
});
test('contraseñas cortas no se aceptan', async () => {
  assert.ok(checkPassword('1234'));
  await assert.rejects(encryptText('x', 'corta'));
});
test('nuevos datos: ficha, fichas y módulos se normalizan', () => {
  const d = normProfileData({ card: { phone: '600<script>123', show: 'sí' }, tokens: { goal: 50, count: -3 }, settings: { hiddenModules: ['games', 'hack', 7], locked: true } });
  assert.equal(d.card.phone, '600123'); assert.equal(d.card.show, false);
  assert.equal(d.tokens.goal, 10); assert.equal(d.tokens.count, 0);
  assert.deepEqual(d.settings.hiddenModules, ['games']); assert.equal(d.settings.locked, true);
  assert.equal(normSettings({}).keyboard, true);
  assert.equal(d.games.categories, 1);
});
