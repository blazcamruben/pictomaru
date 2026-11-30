import { test } from 'node:test';
import assert from 'node:assert/strict';
// store.js espera un navegador: entorno mínimo para poder importar el módulo de sincronización.
globalThis.window = globalThis; globalThis.addEventListener ||= () => {};
globalThis.document ||= { addEventListener() {}, documentElement: { classList: { toggle() {} } }, visibilityState: 'hidden' };
const { newCode, normCode, deriveLink, seal, open, applyEvent } = await import('../../src/js/core/sync.js');

const blank = () => ({ diary: {}, agenda: [], link: { members: [], msgs: [], pending: [], unread: 0 } });

test('vínculo: código con 125 bits, normalización y canal/clave deterministas', async () => {
  const c = newCode();
  assert.match(c, /^PM-[A-Z2-9]{5}(-[A-Z2-9]{5}){4}$/);
  assert.equal(normCode(c.toLowerCase().replace(/-/g, ' ')), c);
  assert.equal(normCode('PM-123'), '');
  const a = await deriveLink(c), b = await deriveLink(c), x = await deriveLink(newCode());
  assert.equal(a.channel, b.channel); assert.match(a.channel, /^[0-9a-f]{64}$/); assert.notEqual(a.channel, x.channel);
  assert.ok(!a.channel.includes(c.replace(/-/g, '')));
});
test('vínculo: cifrado de extremo a extremo (solo abre quien tiene el código)', async () => {
  const c = newCode(), { key } = await deriveLink(c), other = (await deriveLink(newCode())).key;
  const p = await seal(key, { type: 'msg', data: { text: 'Hoy ha comido todo' } });
  assert.ok(!p.includes('comido'));
  assert.equal((await open(key, p)).data.text, 'Hoy ha comido todo');
  await assert.rejects(open(other, p));
  await assert.rejects(open(key, p.slice(0, -4) + 'AAAA'));
});
test('vínculo: cuaderno con la versión más reciente, agenda, mensajes y materiales', () => {
  const d = blank();
  assert.match(applyEvent(d, { type: 'diary', at: '2026-11-30T10:00:00.000Z', data: { date: '2026-11-30', field: 'note', text: 'Ha pintado', by: 'profesor' } }), /Nota del cole/);
  applyEvent(d, { type: 'diary', at: '2026-11-30T09:00:00.000Z', data: { date: '2026-11-30', field: 'note', text: 'Vieja', by: 'profesor' } });
  assert.equal(d.diary['2026-11-30'].note, 'Ha pintado');
  applyEvent(d, { type: 'diary', at: '2026-11-30T18:00:00.000Z', data: { date: '2026-11-30', field: 'home', text: 'Ha dormido bien' } });
  assert.equal(d.diary['2026-11-30'].home, 'Ha dormido bien'); assert.equal(d.diary['2026-11-30'].note, 'Ha pintado');
  applyEvent(d, { type: 'agenda', at: 'x', data: { item: { id: 'a1', title: 'Piscina', days: [2], time: '17:00' } } });
  applyEvent(d, { type: 'agenda', at: 'x', data: { item: { id: 'a1', title: 'Piscina (cambiada)', days: [2], time: '18:00' } } });
  assert.equal(d.agenda.length, 1); assert.equal(d.agenda[0].title, 'Piscina (cambiada)');
  applyEvent(d, { type: 'agenda-del', data: { id: 'a1' } }); assert.equal(d.agenda.length, 0);
  applyEvent(d, { type: 'msg', id: 'm1', at: 'x', from: 'Tutora', data: { text: 'Mañana excursión', role: 'profesor' } });
  applyEvent(d, { type: 'msg', id: 'm1', at: 'x', from: 'Tutora', data: { text: 'Mañana excursión' } });
  assert.equal(d.link.msgs.length, 1); assert.equal(d.link.unread, 1);
  applyEvent(d, { type: 'hello', device: 'd1', at: 'x', data: { name: 'Mamá', role: 'familia' } });
  applyEvent(d, { type: 'hello', device: 'd1', at: 'y', data: { name: 'Mamá', role: 'familia' } });
  assert.equal(d.link.members.length, 1);
  applyEvent(d, { type: 'materials', id: 'p1', at: 'x', from: 'Tutora', data: { materials: { format: 'pictomaru-materiales', items: [] } } });
  assert.equal(d.link.pending.length, 1);
  assert.equal(applyEvent(d, { type: 'raro', data: {} }), '');
});
