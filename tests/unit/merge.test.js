import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeWork, workStateOf, applyWorkState } from '../../src/js/core/merge.js';
import { normProfileData } from '../../src/js/core/validate.js';

const blank = () => { const d = normProfileData({}); d.link = { removed: [], reads: {} }; return d; };
const T = (m) => new Date(Date.UTC(2026, 11, 2, 9, m)).toISOString();

test('objetivos: gana la versión más reciente y los registros de casa y cole se suman sin duplicarse', () => {
  const d = blank();
  assert.match(mergeWork(d, { type: 'goal', data: { goal: { id: 'g1', title: 'Pedir agua', updatedAt: T(1) } } }), /Nuevo objetivo/);
  assert.equal(mergeWork(d, { type: 'goal', data: { goal: { id: 'g1', title: 'Viejo', updatedAt: T(0) } } }), '');
  mergeWork(d, { type: 'goal', data: { goal: { id: 'g1', title: 'Pedir agua con pictograma', updatedAt: T(5) } } });
  assert.equal(d.goals[0].title, 'Pedir agua con pictograma');
  const log = (id, m, place) => ({ type: 'goal-log', data: { goal: 'g1', log: { id, at: T(m), result: 'conseguido', place, who: place } } });
  assert.match(mergeWork(d, log('l2', 7, 'casa')), /Conseguido en casa/);
  mergeWork(d, log('l1', 6, 'cole'));
  assert.equal(mergeWork(d, log('l1', 6, 'cole')), '');           // repetido
  assert.deepEqual(d.goals[0].logs.map(l => l.place), ['cole', 'casa']);   // ordenados por hora
  assert.equal(mergeWork(d, { type: 'goal-log', data: { goal: 'nada', log: { id: 'x', at: T(1), result: 'conseguido' } } }), '');
  mergeWork(d, { type: 'goal-del', data: { id: 'g1' } });
  assert.equal(d.goals.length, 0);
  assert.equal(mergeWork(d, { type: 'goal', data: { goal: { id: 'g1', title: 'Resucitado', updatedAt: T(9) } } }), '');  // lo quitado no vuelve
});

test('tareas: la definición y el «hecha» se fusionan por separado', () => {
  const d = blank();
  mergeWork(d, { type: 'task', data: { task: { id: 't1', title: 'Memoria', what: 'game:memory', at: T(1) } } });
  assert.match(mergeWork(d, { type: 'task-done', data: { id: 't1', done: true, doneAt: T(3), doneWho: 'Mamá', comment: 'Bien' } }), /Tarea hecha/);
  mergeWork(d, { type: 'task', data: { task: { id: 't1', title: 'Memoria (2 partidas)', what: 'game:memory', at: T(2) } } });
  assert.equal(d.tasks[0].title, 'Memoria (2 partidas)'); assert.equal(d.tasks[0].done, true);   // editar no borra el «hecha»
  assert.equal(mergeWork(d, { type: 'task-done', data: { id: 't1', done: false, doneAt: T(2) } }), '');   // más antiguo: no
  assert.equal(d.tasks[0].done, true);
  assert.equal(normProfileData({ tasks: [{ id: 't2', title: 'x', what: 'javascript:alert(1)' }] }).tasks[0].what, '');
});

test('parte del día por fecha (gana el último), fotos sin duplicar y «visto»', () => {
  const d = blank();
  mergeWork(d, { type: 'report', data: { report: { date: '2026-12-02', at: T(5), food: 3, mood: 0, who: 'Tutora' } } });
  assert.equal(mergeWork(d, { type: 'report', data: { report: { date: '2026-12-02', at: T(4), food: 0 } } }), '');
  assert.equal(d.reports[0].food, 3);
  const img = 'data:image/jpeg;base64,' + 'A'.repeat(100);
  assert.match(mergeWork(d, { type: 'photo', data: { photo: { id: 'p1', at: T(1), img, caption: 'Semillas' } } }), /Semillas/);
  assert.equal(mergeWork(d, { type: 'photo', data: { photo: { id: 'p1', at: T(1), img } } }), '');
  assert.equal(mergeWork(d, { type: 'photo', data: { photo: { id: 'p2', at: T(1), img: 'data:text/html;base64,AAAA' } } }), '');
  mergeWork(d, { type: 'read', device: 'dA', data: { upTo: T(3) } }); mergeWork(d, { type: 'read', device: 'dA', data: { upTo: T(2) } });
  assert.equal(d.link.reads.dA, T(3));
  assert.equal(mergeWork(d, { type: 'otra-cosa', data: {} }), null);
});

test('estado reenviado: otra tablet recupera objetivos, registros, observaciones, tareas y partes', () => {
  const a = blank(), now = Date.parse(T(30));
  a.goals.push(normProfileData({ goals: [{ id: 'g1', title: 'Saludar', updatedAt: T(1), logs: [{ id: 'l1', at: T(2), result: 'con-apoyo', place: 'casa' }] }] }).goals[0]);
  a.observations.push({ id: 'o1', at: T(3), text: 'Ha saludado a la conserje', by: 'familia', goal: '', place: 'casa', who: 'Mamá' });
  a.tasks.push({ id: 't1', title: 'Cuento', what: 'tale', due: '', note: '', by: 'profesor', who: 'Tutora', at: T(4), done: true, doneAt: T(6), doneWho: 'Mamá', comment: 'Ok', emoji: '📚' });
  a.reports.push({ date: '2026-12-02', at: T(7), who: 'Tutora', by: 'profesor', food: 2, rest: -1, mood: 1, toilet: '', did: '', bring: '', note: '' });
  const w = JSON.parse(JSON.stringify(workStateOf(a, now)));
  const b = blank();
  assert.equal(applyWorkState(b, w, T(30)), 6);
  assert.equal(b.goals[0].logs[0].place, 'casa'); assert.equal(b.tasks[0].done, true); assert.equal(b.tasks[0].comment, 'Ok');
  assert.equal(b.observations[0].who, 'Mamá'); assert.equal(b.reports[0].food, 2);
  assert.equal(applyWorkState(b, w, T(31)), 0);   // repetido: nada nuevo
});
