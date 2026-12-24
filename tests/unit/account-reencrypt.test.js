import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newDek, sealJson, openJson } from '../../src/js/core/account-crypto.js';
import { staleEvents, reencryptEvents, reencryptOutbox, persistReencryptedHistory } from '../../src/js/core/account-reencrypt.js';

test('el historial se abre con la clave vieja y queda sellado con la nueva', async () => {
  const oldDek = newDek(), newDekBytes = newDek();
  const payload = await sealJson(oldDek, { note: 'hoy ha comido' });
  const events = [
    { id: 1, event_id: '11111111-1111-4111-8111-111111111111', dek_version: 1, payload },
    { id: 2, event_id: '22222222-2222-4222-8222-222222222222', dek_version: 2, payload: await sealJson(newDekBytes, { note: 'ya nuevo' }) }
  ];
  assert.equal(staleEvents(events, 2).length, 1);
  const done = await reencryptEvents({ events, oldDek, newDek: newDekBytes, currentVersion: 2 });
  assert.equal(done[0].skipped, false);
  assert.equal(done[0].dek_version, 2);
  assert.equal((await openJson(newDekBytes, done[0].payload)).note, 'hoy ha comido');
  await assert.rejects(() => openJson(oldDek, done[0].payload));
  assert.equal(done[1].skipped, true);
  const again = await reencryptEvents({ events: done, oldDek, newDek: newDekBytes, currentVersion: 2 });
  assert.equal(again[0].skipped, true);
  assert.equal(again[0].payload, done[0].payload);
});

test('la bandeja local se reescribe y no se tira lo pendiente', async () => {
  const oldDek = newDek(), newDekBytes = newDek();
  const outbox = [{ id: 'a', payload: await sealJson(oldDek, { n: 1 }), dekVersion: 1 }];
  const next = await reencryptOutbox(outbox, oldDek, newDekBytes, 2);
  assert.equal(next.length, 1);
  assert.equal(next[0].dekVersion, 2);
  assert.equal((await openJson(newDekBytes, next[0].payload)).n, 1);
});

test('guardar el historial reescrito es idempotente si el servidor ya lo tenía', async () => {
  const oldDek = newDek(), newDekBytes = newDek();
  const payload = await sealJson(oldDek, { note: 'casa' });
  const calls = [];
  const client = {
    rpc: async (name, args) => {
      calls.push({ name, args });
      if (name === 'pm_pull_sync_events') {
        if (args._after) return { ok: true, events: [] };
        return { ok: true, events: [{ id: 7, event_id: '11111111-1111-4111-8111-111111111111', dek_version: 1, payload }] };
      }
      if (name === 'pm_reencrypt_sync_event') return { ok: true, duplicate: calls.filter(c => c.name === name).length > 1, dek_version: 2 };
      return { ok: false, error: name };
    }
  };
  const first = await persistReencryptedHistory({ client, studentId: 's', oldDek, newDek: newDekBytes, currentVersion: 2 });
  assert.equal(first.ok, true);
  assert.equal(first.rewritten, 1);
  const saved = calls.find(c => c.name === 'pm_reencrypt_sync_event');
  assert.equal((await openJson(newDekBytes, saved.args._payload)).note, 'casa');
  assert.ok(!JSON.stringify(saved.args).includes('casa'));
});
