import test from 'node:test';
import assert from 'node:assert/strict';
import { storyLibrary, storyFor, routineFor, GROUPS } from '../../src/js/data/stories.js';
import { normStory } from '../../src/js/core/validate.js';

test('historias escritas: ids únicos, 5 a 8 páginas cortas, con pictograma y sin cambiar al guardarlas', () => {
  const l = storyLibrary(); assert.equal(l.length, 20); assert.equal(new Set(l.map(s => s.id)).size, 20);
  for (const s of l) {
    assert.ok(GROUPS[s.group] && s.steps.length >= 5 && s.steps.length <= 8, s.title);
    for (const x of s.steps) assert.ok(x.text.length <= 90 && /[.»]$/.test(x.text) && x.emoji && x.kw, s.title + ': ' + x.text);
    const n = normStory(s); assert.equal(n.id, s.id); assert.deepEqual(n.steps.map(x => [x.text, x.emoji, x.kw]), s.steps.map(x => [x.text, x.emoji, x.kw]));
  }
});
test('historias escritas: cada tema lleva a la suya y lo que no está no se fuerza', () => {
  const want = { 'ir al dentista': 'sl-dentista', 'el simulacro de incendios': 'sl-simulacro', 'cuando cambia la profe': 'sl-profe', 'viene un profe nuevo': 'sl-profe', 'Ir a la PISCINA con el cole': 'sl-piscina', 'excursión al zoo': 'sl-excursion', 'cambio de planes': 'sl-planes', 'el cumpleaños de Lucía': 'sl-cumple',
    'perder en un juego': 'sl-perder', 'me pierdo en el súper': 'sl-perdido', 'cuando pierdo en un juego': 'sl-perder', 'ir al súper': 'sl-super', 'acabar los deberes': null, 'visita al museo': 'sl-excursion', 'ponerse el pijama': null, 'si me pierdo en la calle': 'sl-perdido', 'vienen visitas a casa': 'sl-visitas', 'análisis de sangre': 'sl-sangre', 'ir al médico': 'st-medico', 'cortarme el pelo': 'st-pelo', 'mudanza a otra ciudad': null, 'ha muerto el abuelo': null, 'mi hermana tiene un bebé': null, '': null };
  for (const [t, id] of Object.entries(want)) assert.equal(storyFor(t)?.id ?? null, id, t);
  const r = { 'lavarse los dientes': 'rh-dientes', 'prepararse para el recreo': 'rc-recreo', 'ir al baño': 'rh-bano', 'ir al baño en el cole': 'rc-bano', 'poner la mesa': 'rh-mesa', 'hacer un bizcocho': null };
  for (const [t, id] of Object.entries(r)) assert.equal(routineFor(t)?.id ?? null, id, t);
});
