import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newDek, generateIdentity, wrapDek, unwrapDek, newRecoveryCode, parseRecoveryCode, wrapRecovery, unwrapRecovery, sealJson, openJson } from '../../src/js/core/account-crypto.js';

test('la clave del cuaderno viaja envuelta y el texto no aparece', async () => {
  const dek = newDek();
  const a = await generateIdentity();
  const b = await generateIdentity();
  const wrapped = await wrapDek(dek, b.publicKey);
  assert.ok(!wrapped.includes('Luca'));
  assert.notEqual(wrapped[0], '{');
  const back = await unwrapDek(wrapped, b.privateKey);
  assert.deepEqual(back, dek);
  await assert.rejects(() => unwrapDek(wrapped, a.privateKey));
  const secret = await sealJson(dek, { note: 'hoy ha comido' });
  assert.ok(!secret.includes('comido'));
  assert.equal((await openJson(dek, secret)).note, 'hoy ha comido');
});

test('el código de recuperación abre la clave y no se parece al envoltorio', async () => {
  const dek = newDek();
  const rec = newRecoveryCode();
  const parsed = parseRecoveryCode(rec.text.toLowerCase().replace(/0/g, 'o'));
  assert.deepEqual(parsed, rec.raw);
  const wrapped = await wrapRecovery(dek, rec.raw);
  assert.ok(!wrapped.includes(rec.text.replace(/-/g, '')));
  assert.deepEqual(await unwrapRecovery(wrapped, parsed), dek);
});
