import test from 'node:test';
import assert from 'node:assert/strict';
import { holidays, REGIONS, ISLANDS, HOLIDAY_KWS } from '../../src/js/data/holidays.js';
import { normAgendaItem } from '../../src/js/core/validate.js';
import { dropLeaks } from '../../src/js/core/leaks.js';

const Y = (r, i) => holidays(r, i, '2027-01-01').map(a => a.date.slice(5));
test('festivos: 9 nacionales y 3 de cada comunidad, como en el BOE; en Canarias, con el de la isla', () => {
  assert.equal(REGIONS.length, 19);
  for (const [r] of REGIONS) assert.equal(Y(r, 'tenerife').length, 12, r);
  assert.deepEqual(Y('clm'), ['01-01', '01-06', '03-25', '03-26', '05-01', '05-27', '05-31', '10-12', '11-01', '12-06', '12-08', '12-25']);
  assert.ok(!Y('cataluna').includes('03-25') && !Y('valencia').includes('03-25')); assert.equal(Y('canarias').length, 11);
  assert.deepEqual(ISLANDS.map(([i]) => Y('canarias', i).length), Array(7).fill(12));
});
test('festivos: caen en el día de la semana que dice el BOE y Semana Santa cuadra con la Pascua', () => {
  const dow = k => new Date('2027-' + k + 'T12:00:00Z').getUTCDay();
  assert.deepEqual(['03-25', '03-26', '03-29', '08-16', '10-11', '05-31', '05-27', '03-01'].map(dow), [4, 5, 1, 1, 1, 1, 4, 1]);
  const y = 2027, a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - (b >> 2) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30, l = (32 + 2 * (b % 4) + 2 * (c >> 2) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const easter = new Date(Date.UTC(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1)); assert.equal(easter.toISOString().slice(0, 10), '2027-03-28');
});
test('festivos: solo desde hoy, sin repetir y válidos para la agenda', () => {
  const l = holidays('madrid', '', '2026-12-23'); assert.equal(l[0].date, '2026-12-25'); assert.equal(new Set(l.map(a => a.id)).size, l.length);
  for (const [r] of REGIONS) for (const a of holidays(r, 'tenerife')) assert.ok(HOLIDAY_KWS.includes(a.kw), a.kw);
  for (const a of l) { const n = normAgendaItem(a); assert.equal(n.id, a.id); assert.equal(n.date, a.date); assert.deepEqual(n.days, []); }
  assert.deepEqual(holidays('madrid', '', '2028-01-01'), []);
});
test('asistente: quita las frases copiadas del ejemplo, salvo si vienen a cuento o no quedaría nada', () => {
  const leaks = [{ unless: /pisci|nata/, words: ['churro', 'banador', 'nado'] }], story = ['Voy al dentista.', 'Me pongo el bañador.', 'Abro la boca.', 'Llevo mi churro.', 'He ganado una pegatina.'];
  assert.deepEqual(dropLeaks(story, 'ir al dentista', leaks), ['Voy al dentista.', 'Abro la boca.', 'He ganado una pegatina.']);
  assert.deepEqual(dropLeaks(story, 'clase de natación', leaks), story); assert.deepEqual(dropLeaks(['Llevo mi churro.', 'Voy.'], 'dentista', leaks), ['Llevo mi churro.', 'Voy.']); assert.deepEqual(dropLeaks(['Compro un churro.', 'Voy.', 'Vuelvo.'], 'desayunar churros', leaks), ['Compro un churro.', 'Voy.', 'Vuelvo.']);
});
