import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syllables } from '../../src/js/core/syllables.js';
const cases = { casa: 'ca-sa', mesa: 'me-sa', agua: 'a-gua', plátano: 'plá-ta-no', comer: 'co-mer', perro: 'pe-rro', pollo: 'po-llo', leche: 'le-che', árbol: 'ár-bol', patio: 'pa-tio',
  colegio: 'co-le-gio', manzana: 'man-za-na', jugar: 'ju-gar', baño: 'ba-ño', libro: 'li-bro', instrumento: 'ins-tru-men-to', león: 'le-ón', día: 'dí-a', tren: 'tren', pan: 'pan', hoy: 'hoy', rey: 'rey', abrigo: 'a-bri-go', fruta: 'fru-ta', sol: 'sol', dormir: 'dor-mir', pantalón: 'pan-ta-lón', ciudad: 'ciu-dad', huevo: 'hue-vo' };
test('sílabas del español en palabras habituales', () => {
  for (const [w, exp] of Object.entries(cases)) assert.equal(syllables(w).join('-'), exp, w);
  assert.deepEqual(syllables('Ir a casa'), ['ir a casa']);
});
import { translateCore, LANGS } from '../../src/js/data/languages.js';
import { defaultCore } from '../../src/js/data/defaults.js';
import { normBoard } from '../../src/js/core/validate.js';
test('idiomas: traduce el núcleo sin tocar lo personalizado y vuelve al español', () => {
  const board = [defaultCore()];
  board[0].items.find(i => i.label === 'Comer').label = 'Merendar';
  assert.ok(translateCore(board, 'ca') > 25);
  const get = l => board[0].items.find(i => i.id === l);
  assert.equal(get('nucleo-querer').label, 'Voler');
  assert.equal(get('nucleo-que').text, 'què?');
  assert.equal(get('nucleo-comer').label, 'Merendar');
  assert.equal(get('nucleo-querer').kw, 'querer', 'el pictograma sigue buscándose en español');
  translateCore(board, 'en'); assert.equal(get('nucleo-yo').label, 'I');
  translateCore(board, 'es'); assert.equal(get('nucleo-que').text, '¿qué?'); assert.equal(get('nucleo-yo').label, 'Yo');
  translateCore(board, 'fr'); assert.equal(get('nucleo-querer').label, 'Vouloir');
  translateCore(board, 'ar'); assert.equal(get('nucleo-yo').label, 'أنا'); assert.equal(get('nucleo-que').text, 'ماذا?');
  translateCore(board, 'uk'); assert.equal(get('nucleo-yo').label, 'Я');
  translateCore(board, 'es'); assert.equal(get('nucleo-yo').label, 'Yo'); assert.equal(get('nucleo-comer').label, 'Merendar');
  assert.equal(Object.keys(LANGS).length, 10);
});
test('ids repetidos en una categoría se corrigen (El / Él)', () => {
  const b = normBoard([{ id: 'nucleo', name: 'Núcleo', core: true, items: [{ id: 'nucleo-el', label: 'El' }, { id: 'nucleo-el', label: 'Él' }, { id: 'x', label: 'A' }, { id: 'x', label: 'B' }] }]);
  const ids = b[0].items.map(i => i.id);
  assert.equal(new Set(ids).size, 4); assert.equal(ids[1], 'nucleo-el-pron');
  assert.equal(new Set(defaultCore().items.map(i => i.id)).size, defaultCore().items.length);
});
