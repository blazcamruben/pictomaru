import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inflect, joinWords, conjugate } from '../../src/js/core/morphology.js';
const W = (...a) => a.map(x => (Array.isArray(x) ? { text: x[0], pos: x[1] } : { text: x, pos: '' }));
const say = (...a) => joinWords(inflect(W(...a)));
test('conjugación tras pronombre', () => {
  assert.equal(say('yo', ['querer', 'verbo'], 'agua'), 'yo quiero agua');
  assert.equal(say('tú', ['ir', 'verbo'], 'casa'), 'tú vas casa');
  assert.equal(say('nosotros', ['jugar', 'verbo']), 'nosotros jugamos');
  assert.equal(say('ella', ['comer', 'verbo']), 'ella come');
  assert.equal(say('ellos', ['vivir', 'verbo']), 'ellos viven');
});
test('negación y segundo verbo en infinitivo', () => {
  assert.equal(say('yo', 'no', ['querer', 'verbo'], ['comer', 'verbo']), 'yo no quiero comer');
});
test('verbos tipo gustar', () => {
  assert.equal(say('yo', ['gustar', 'verbo'], ['jugar', 'verbo']), 'me gusta jugar');
  assert.equal(say('tú', 'no', ['gustar', 'verbo']), 'no te gusta');
  assert.equal(say('yo', ['doler', 'verbo'], 'la cabeza'), 'me duele la cabeza');
});
test('frases de varias palabras y casos que no se tocan', () => {
  assert.equal(say('yo', ['ver la televisión', 'verbo']), 'yo veo la televisión');
  assert.equal(say(['querer', 'verbo'], 'agua'), 'querer agua');
  assert.equal(say('yo', 'casa'), 'yo casa');
  assert.equal(say('yo', ['lavarme las manos', 'verbo']), 'yo lavarme las manos');
  assert.equal(say('yo', ['mar', 'sustantivo']), 'yo mar');
  assert.equal(conjugate('hablar', 4), 'habláis');
});
test('casos señalados por Grok', () => {
  assert.equal(say('tú', ['gustar', 'verbo'], 'eso'), 'te gusta eso');
  assert.equal(say('él', ['doler', 'verbo']), 'le duele');
  assert.equal(say('vosotros', ['querer', 'verbo'], ['jugar', 'verbo']), 'vosotros queréis jugar');
  assert.equal(say('yo', 'tú', ['querer', 'verbo']), 'yo tú querer');
  assert.equal(say('no', 'yo', ['querer', 'verbo']), 'no yo quiero');
  assert.equal(say(['querer', 'verbo'], 'no'), 'querer no');
  assert.equal(say('nosotros', 'no', ['ser', 'verbo']), 'nosotros no somos');
  assert.equal(say('ella', ['decir', 'verbo'], 'hola'), 'ella dice hola');
  assert.equal(say('tu', ['comer', 'verbo']), 'tu comer');
});
