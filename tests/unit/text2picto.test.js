import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDict, textToPictos, verbCandidates, norm } from '../../src/js/core/text2picto.js';

const board = [{ items: [
  { label: 'Querer', pos: 'verbo', emoji: '🙏' }, { label: 'Ir', pos: 'verbo', emoji: '➡️' }, { label: 'Comer', pos: 'verbo', emoji: '🍽️' },
  { label: 'Poner', pos: 'verbo', emoji: '👕' }, { label: 'Lavarse las manos', pos: 'verbo', emoji: '🧼' }, { label: 'Agua', emoji: '💧' },
  { label: 'Zapato', emoji: '👟' }, { label: 'Parque', emoji: '🌳' }, { label: 'Oculto', emoji: '🙈', hidden: true }] }];
const d = buildDict(board, ['autobus', 'perro']);
const view = t => textToPictos(t, d).map(x => x.entry ? x.entry.label : x.glue ? '(' + x.text + ')' : '«' + x.text + '»');

test('text2picto: verbos conjugados, imperativos con pronombre y gerundios', () => {
  assert.deepEqual(view('Ponte los zapatos'), ['Poner', '(los)', 'Zapato']);
  assert.deepEqual(view('¿Quieres agua?'), ['Querer', 'Agua']);
  assert.deepEqual(view('vamos al parque comiendo'), ['Ir', '(al)', 'Parque', 'Comer']);
  assert.deepEqual(view('Lávate las manos'), ['Lavarse las manos']);
});
test('text2picto: pictogramas incluidos, palabras sin pictograma y ocultos', () => {
  assert.deepEqual(view('El perro en autobús'), ['(El)', 'perro', '(en)', 'autobus']);
  assert.deepEqual(view('Hoy oculto'), ['«Hoy»', '«oculto»']);
});
test('text2picto: «el» no toma el pictograma de «él»', () => {
  const d2 = buildDict([{ items: [{ label: 'Él', emoji: '👦' }, { label: 'Y', emoji: '➕' }, { label: 'Parque', emoji: '🌳' }] }]);
  assert.deepEqual(textToPictos('él y el parque', d2).map(x => x.entry ? x.entry.label : '(' + x.text + ')'), ['Él', 'Y', '(el)', 'Parque']);
});
test('text2picto: normalización y candidatos', () => {
  assert.equal(norm('¡Lávate, YA!'), 'lavate ya');
  assert.ok(verbCandidates('ponte').includes('poner'));
  assert.ok(verbCandidates('comiendo').includes('comer'));
  assert.ok(verbCandidates('lavado').includes('lavar'));
});
