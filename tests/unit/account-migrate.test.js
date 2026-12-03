import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.window = globalThis;
globalThis.addEventListener ||= () => {};
globalThis.document ||= { addEventListener() {}, documentElement: { classList: { toggle() {} } }, visibilityState: 'hidden' };
const { newCode, deriveLink, seal } = await import('../../src/js/core/sync.js');
const { legacyDekBytes, openLegacy, planMigration } = await import('../../src/js/core/account-migrate.js');

test('la clave del vínculo v1 se puede abrir con los mismos bytes, sin borrar el código', async () => {
  const code = newCode();
  const { key } = await deriveLink(code);
  const payload = await seal(key, { text: 'cuaderno de casa' });
  const dek = await legacyDekBytes(code);
  assert.equal((await openLegacy(dek, payload)).text, 'cuaderno de casa');
  const plan = planMigration({ link: { code }, diary: { a: 1 }, accountLink: null });
  assert.equal(plan.keepLocal, true);
  assert.equal(plan.codeStays, code);
  assert.equal(plan.retireAfterWrap, true);
});
