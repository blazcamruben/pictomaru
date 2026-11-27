import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diaryEntries, diaryText } from '../../src/js/core/diary.js';
import { normProfileData } from '../../src/js/core/validate.js';

const key = '2026-11-27', at = h => new Date(2026, 10, 27, h).toISOString(), ayer = new Date(2026, 10, 26, 10).toISOString();
test('cuaderno: agenda, rutinas, juegos, frases y emociones del día, sin repetir ni mezclar días', () => {
  const d = normProfileData({});
  const it = d.agenda[0];
  d.agendaDone[key] = [it.id];
  d.activity = [{ at: at(12), type: 'juego', detail: 'Memoria nivel 2', ok: true }, { at: at(11), type: 'juego', detail: 'Memoria nivel 1', ok: true },
    { at: at(10), type: 'rutina', detail: d.routines[0].name, ok: true }, { at: at(9), type: 'frase', detail: 'Quiero agua' }, { at: at(9), type: 'frase', detail: 'Más' },
    { at: ayer, type: 'historia', detail: 'Voy al médico' }];
  d.moods = [{ at: at(13), emotion: 'contento', level: 1, need: '', note: '' }];
  const e = diaryEntries(d, key);
  const labels = e.map(x => x.label);
  assert.ok(labels.includes(it.title));
  assert.ok(labels.includes(d.routines[0].name));
  assert.equal(labels.filter(l => l === 'Jugar a memoria').length, 1);
  assert.ok(labels.includes('Decir 2 frases con pictogramas'));
  assert.ok(labels.includes('Me he sentido contento'));
  assert.ok(!labels.some(l => l.includes('médico')), 'no mezcla otros días');
  const t = diaryText(key, e);
  assert.match(t, /he hecho: .*jugar a memoria/);
  assert.match(t, /Me he sentido contento\./);
});
test('cuaderno: notas normalizadas y contenido repartido conserva su origen', () => {
  const d = normProfileData({ diary: { '2026-11-27': { note: 'Ha comido solo', by: 'profesor', home: 'Durmió poco' }, 'mal': { note: 'x' } },
    routines: [{ id: 'r1', name: 'Lavar manos', shared: 'orig-1', steps: [] }] });
  assert.deepEqual(Object.keys(d.diary), ['2026-11-27']);
  assert.equal(d.diary['2026-11-27'].home, 'Durmió poco');
  assert.equal(d.routines[0].shared, 'orig-1');
  assert.deepEqual(diaryEntries(normProfileData({}), key), []);
});
import { classRoutines } from '../../src/js/data/defaults.js';
import { normRoutine } from '../../src/js/core/validate.js';
test('plantillas de clase: 9 rutinas válidas, ids únicos y sin perder pasos al normalizar', () => {
  const r = classRoutines();
  assert.equal(r.length, 9);
  assert.equal(new Set(r.map(x => x.id)).size, 9);
  for (const t of r) { const n = normRoutine(t); assert.equal(n.id, t.id); assert.equal(n.steps.length, t.steps.length); assert.ok(n.steps.length >= 4); }
});
import { GOAL_BANK } from '../../src/js/data/defaults.js';
import { normClasses, normGoal } from '../../src/js/core/validate.js';
test('banco de objetivos, asistencia, asamblea y objetivos de grupo se normalizan', () => {
  const all = Object.values(GOAL_BANK).flat();
  assert.ok(all.length === 23 && all.every(g => g.title && g.criteria));
  const c = normClasses([{ id: 'a', name: 'A', rules: [{ text: 'Escuchar', emoji: '👂' }, 'mal'], days: { '2026-11-27': { weather: 'sol', menu: [{ label: 'Sopa' }] }, 'x': {} } }], []);
  assert.deepEqual(c[0].rules, [{ text: 'Escuchar', emoji: '👂', kw: '' }]);
  assert.deepEqual(Object.keys(c[0].days), ['2026-11-27']);
  assert.equal(c[0].days['2026-11-27'].menu[0].label, 'Sopa');
  assert.deepEqual(normProfileData({ attendance: { '2026-11-27': 'retraso', '2026-11-26': 'raro', x: 'presente' } }).attendance, { '2026-11-27': 'retraso' });
  assert.equal(normGoal({ title: 'T', group: 'grupo1' }).group, 'grupo1');
});
