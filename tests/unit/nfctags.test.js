import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTag, parseTag, tagRoute, TAG_SCREENS } from '../../src/js/core/nfctags.js';

test('etiquetas: lo que se escribe se lee igual y cabe en una NTAG213', () => {
  const r = { kind: 'routine', id: '123e4567-e89b-12d3-a456-426614174000', name: 'Lavarme las manos' }, u = buildTag(r);
  assert.ok(u.length <= 130, u.length + ''); assert.deepEqual(parseTag(u), r);
  assert.deepEqual(parseTag(buildTag({ kind: 'say', text: ' ¿Vamos al baño? & ya\n' })), { kind: 'say', text: '¿Vamos al baño? & ya' });
  for (const [id] of TAG_SCREENS) assert.deepEqual(parseTag(buildTag({ kind: 'open', id })), { kind: 'open', id });
  assert.equal(buildTag({ kind: 'say', text: '  ' }), ''); assert.equal(buildTag({ kind: 'open', id: 'settings' }), '');
});
test('etiquetas: las ajenas o manipuladas no abren nada', () => {
  const B = 'pictomaru://etiqueta/';
  for (const u of [null, 5, '', 'https://x.es', 'pictomaru://help', B, B + 'open/settings', B + 'open/panel', B + 'open/pain/x', B + 'routine/', B + 'routine/..%2F..', B + 'routine/a/edit', B + 'story/<b>', B + 'say', B + 'say?t=%E0%A4%A', B + 'open/constructor', B + 'say?t=' + 'a'.repeat(700)]) { const t = parseTag(u); assert.ok(t === null || (t.kind === 'say' && t.text.length <= 80), String(u)); }
});
test('etiquetas: en otra tablet se encuentra la rutina compartida o la que se llama igual', () => {
  const d = { routines: [{ id: 'x', name: 'Ducharme' }, { id: 'y', shared: 'orig', name: 'Otra' }], stories: [{ id: 's', title: 'Voy al médico' }] };
  assert.equal(tagRoute({ kind: 'routine', id: 'x' }, d), 'routines/play/x'); assert.equal(tagRoute({ kind: 'routine', id: 'orig', name: 'Otra' }, d), 'routines/play/y'); assert.equal(tagRoute({ kind: 'routine', id: 'zz', name: 'Ducharme' }, d), 'routines/play/x');
  assert.equal(tagRoute({ kind: 'story', id: 's' }, d), 'stories/read/s'); assert.equal(tagRoute({ kind: 'story', id: 'nada', name: '' }, d), '');
});
