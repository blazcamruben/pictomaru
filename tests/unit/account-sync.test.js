import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareHybrid, applyRemote, enqueue, HARD_CAP } from '../../src/js/core/account-sync.js';

const ev = (id, at, deviceId, seq, tombstone = false) => ({ id, at, deviceId, seq, tombstone, body: tombstone ? null : 'cifrado' });

test('el reloj híbrido desempata por dispositivo y la baja gana si todo lo demás es igual', () => {
  const a = ev('1', '2026-12-03T10:00:00Z', 'bbbb', 1);
  const b = ev('1', '2026-12-03T09:00:00Z', 'aaaa', 9);
  assert.ok(compareHybrid(a, b) > 0);
  const c = ev('1', '2026-12-03T10:00:00Z', 'aaaa', 2);
  const d = ev('1', '2026-12-03T10:00:00Z', 'bbbb', 1);
  assert.ok(compareHybrid(d, c) > 0);
  const live = ev('1', '2026-12-03T10:00:00Z', 'aaaa', 1, false);
  const dead = ev('1', '2026-12-03T10:00:00Z', 'aaaa', 1, true);
  assert.ok(compareHybrid(dead, live) > 0);
});

test('un cambio viejo no resucita una baja, y la bandeja no tira lo pendiente', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  const local = { [id]: ev(id, '2026-12-03T10:00:00Z', 'aaaa', 1, true) };
  const next = applyRemote(local, [ev(id, '2026-12-03T09:00:00Z', 'bbbb', 1, false)]);
  assert.equal(next[id].tombstone, true);
  const newer = applyRemote(next, [ev(id, '2026-12-03T11:00:00Z', 'bbbb', 1, false)]);
  assert.equal(newer[id].tombstone, false);
  const full = Array.from({ length: HARD_CAP }, (_, i) => ({ id: String(i) }));
  const rejected = enqueue(full, { id: 'nuevo' });
  assert.equal(rejected.accepted, false);
  assert.equal(rejected.overflow, true);
  assert.equal(rejected.outbox.length, HARD_CAP);
  assert.equal(rejected.outbox[0].id, '0');
});
