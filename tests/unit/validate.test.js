import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normProfileData, normSettings, validateBackup, isImageDataURL, isAudioDataURL, normAgendaItem, normProfileMeta } from '../../src/js/core/validate.js';
import { legacyBackupToProfiles } from '../../src/js/core/legacy.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

test('perfil vacío recibe contenido inicial completo', () => {
  const d = normProfileData({});
  assert.ok(d.board.length >= 8);
  assert.ok(d.board.every(c => c.items.length > 0));
  assert.ok(d.routines.length >= 3 && d.agenda.length >= 5 && d.stories.length >= 4);
  assert.equal(d.settings.columns, 4);
});
test('los ajustes fuera de rango se recortan', () => {
  const s = normSettings({ columns: 99, rate: -3, holdMs: 777, theme: 'neón', textScale: 'x' });
  assert.equal(s.columns, 8); assert.equal(s.rate, 0.5); assert.equal(s.holdMs, 0); assert.equal(s.theme, 'auto'); assert.equal(s.textScale, 1);
});
test('se descartan referencias de medios mal formadas y textos excesivos', () => {
  const d = normProfileData({ board: [{ name: 'x'.repeat(500), items: [{ label: 'a', img: 'javascript:alert(1)', audio: 'aud:ok.1' }] }] });
  const cat = d.board.find(c => !c.core);
  assert.equal(cat.name.length, 40);
  assert.equal(cat.items[0].img, '');
  assert.equal(cat.items[0].audio, 'aud:ok.1');
});
test('hora y días de agenda se validan', () => {
  const a = normAgendaItem({ title: 'X', time: '25:99', days: [1, 1, 9, -1, 3] });
  assert.equal(a.time, ''); assert.deepEqual(a.days, [1, 3]);
});
test('validación de data URLs', () => {
  assert.ok(isImageDataURL(PNG));
  assert.ok(!isImageDataURL('data:image/svg+xml;base64,PHN2Zz4='));
  assert.ok(!isImageDataURL('data:text/html;base64,PGI+'));
  assert.ok(isAudioDataURL('data:audio/webm;codecs=opus;base64,GkXfow=='));
  assert.ok(!isAudioDataURL('data:audio/webm;base64,<script>'));
});
test('copia v3 válida se acepta y normaliza', () => {
  const r = validateBackup({ format: 'pictomaru-backup', version: 3, createdAt: '2026-11-01T10:00:00Z',
    profiles: [{ meta: { id: 'p1', name: 'Ana', ageGroup: 'infantil' }, data: { favorites: [{ text: 'Hola' }] } }],
    media: { 'img:p1.a': PNG, 'img:p1.b': 'data:text/html;base64,AAAA', 'bad key': PNG } });
  assert.ok(r.ok); assert.equal(r.data.profiles[0].meta.name, 'Ana');
  assert.equal(Object.keys(r.data.media).length, 1); assert.equal(r.rejected, 2);
});
test('copias inválidas se rechazan', () => {
  assert.equal(validateBackup(null).ok, false);
  assert.equal(validateBackup({ format: 'otra' }).ok, false);
  assert.equal(validateBackup({ format: 'pictomaru-backup', version: 9 }).ok, false);
  assert.equal(validateBackup({ format: 'pictomaru-backup', version: 3, profiles: [] }).ok, false);
  assert.equal(validateBackup({ format: 'pictomaru-backup', version: 3, profiles: [{}] }).ok, false);
  assert.equal(validateBackup({ format: 'pictomaru-backup', version: 3, profiles: [{ meta: {} }] }, 210e6).ok, false);
});
test('metadatos de perfil seguros', () => {
  const m = normProfileMeta({ id: '../../x', name: '   ', ageGroup: 'bebé' });
  assert.notEqual(m.id, '../../x'); assert.equal(m.name, 'Perfil'); assert.equal(m.ageGroup, 'adulto');
});
test('copia antigua (v2) se convierte a perfiles', () => {
  const entries = {
    'pictomaru-favorites-v1': JSON.stringify(['Quiero agua']),
    'pictomaru-custom-phrases-v1': JSON.stringify([{ symbol: '🍕', label: 'Pizza', phrase: 'Quiero pizza' }]),
    'pictomaru-goals-v1': JSON.stringify([{ id: 'g', title: 'Pedir ayuda', notes: '', logs: [{ at: '2026-11-20T10:00:00Z', result: 'Con apoyo' }] }]),
    'pictomaru-profile-index-v1': JSON.stringify([{ id: 'abc', name: 'Leo' }]),
    'pictomaru-profile-data:abc:pictomaru-favorites-v1': JSON.stringify(['Hola Leo'])
  };
  const out = legacyBackupToProfiles({ format: 'pictomaru-backup', version: 2, entries });
  assert.equal(out.length, 2);
  assert.equal(out[0].data.favorites[0].text, 'Quiero agua');
  assert.ok(out[0].data.board.some(c => c.name === 'Mis mensajes' && c.items[0].text === 'Quiero pizza'));
  assert.equal(out[0].data.goals[0].logs[0].result, 'con-apoyo');
  assert.equal(out[1].meta.name, 'Leo'); assert.equal(out[1].data.favorites[0].text, 'Hola Leo');
});

test('núcleo: se añade una vez a perfiles antiguos y no vuelve si se borra', () => {
  const old = normProfileData({ board: [{ id: 'x', name: 'X', items: [{ label: 'a' }] }] });
  assert.equal(old.board[0].core, true); assert.equal(old.coreInit, true);
  const borrado = normProfileData({ ...old, board: old.board.filter(c => !c.core) });
  assert.ok(!borrado.board.some(c => c.core));
  const core = normProfileData({}).board.find(c => c.core);
  assert.ok(core.items.length >= 30);
  assert.ok(core.items.filter(i => i.pinned).length >= 4);
  assert.ok(core.items.every(i => i.pos && i.level >= 0 && i.level <= 5));
  assert.equal(core.items.filter(i => i.level === 0).length, 5);
});
test('nivel 0: perfiles anteriores pasan sus 5 primeras palabras a nivel 0', () => {
  const old = normProfileData({ coreInit: true, board: [{ id: 'nucleo', core: true, name: 'Núcleo', items: [{ id: 'nucleo-yo', label: 'Yo', level: 1 }, { id: 'nucleo-ayudar', label: 'Ayudar', level: 1 }] }] });
  assert.equal(old.board[0].items[0].level, 0); assert.equal(old.board[0].items[1].level, 1); assert.equal(old.level0Init, true);
  assert.equal(normProfileData({ settings: { langLevel: 0 } }).settings.langLevel, 0);
  assert.equal(normProfileData({ board: [{ name: 'x', items: [{ label: 'a', rate: 9 }] }] }).board.find(c => !c.core).items[0].rate, 1.5);
});

import { normClasses } from '../../src/js/core/validate.js';
test('aulas: se normalizan y solo conservan alumnos existentes', () => {
  const c = normClasses([{ id: 'a1', name: '  2º B ', students: ['p1', 'p1', 'fantasma', 'p2'], createdBy: 'profesor' }, null, { name: '' }], ['p1', 'p2']);
  assert.equal(c.length, 2);
  assert.deepEqual(c[0].students, ['p1', 'p2']);
  assert.equal(c[0].name, '2º B');
  assert.equal(c[1].name, 'Aula');
  assert.deepEqual(normClasses('basura', []), []);
});
test('1.16: eventos, franjas, registro ABC, avisos y vídeo se validan', async () => {
  const { normProfileData, normAgendaItem, normRoutine, mediaOk, refOk } = await import('../../src/js/core/validate.js');
  const d = normProfileData({
    events: [{ id: 'e1', title: 'Cumple', date: '2026-12-03', createdAt: 'mal' }, { title: 'Sin fecha' }],
    timeBoards: [{ from: '13:00', to: '14:30', cat: 'comida' }, { from: '25:00', to: '14:30', cat: 'x' }, { from: '09:00', to: '10:00', cat: '../x' }],
    abc: [{ behavior: '  ', intensity: 3 }, { behavior: 'Grita', intensity: 9, minutes: -4, antecedents: ['Espera', 5], by: 'familia' }],
    games: { sort: 250, missing: 0, puzzle: 137 }
  });
  assert.equal(d.events.length, 1); assert.equal(d.events[0].createdAt, '2026-12-03');
  assert.deepEqual(d.timeBoards, [{ from: '13:00', to: '14:30', cat: 'comida' }]);
  assert.equal(d.abc.length, 1); assert.equal(d.abc[0].intensity, 5); assert.equal(d.abc[0].minutes, 0); assert.deepEqual(d.abc[0].antecedents, ['Espera']);
  assert.equal(d.games.sort, 200); assert.equal(d.games.missing, 1); assert.equal(d.games.puzzle, 137);   // niveles del 1 al 200
  assert.equal(normAgendaItem({ title: 'Recreo', warn: 5 }).warn, 5); assert.equal(normAgendaItem({ warn: 7 }).warn, 0);
  assert.equal(normRoutine({ steps: [{ text: 'a', video: 'vid:p1.abc' }, { text: 'b', video: 'javascript:x' }] }).steps.map(s => s.video).join('|'), 'vid:p1.abc|');
  assert.ok(refOk('vid:p1.abc'));
  assert.ok(mediaOk('vid:x', 'data:video/mp4;base64,AAAA')); assert.ok(!mediaOk('vid:x', 'data:text/html;base64,AAAA')); assert.ok(!mediaOk('vid:x', 'data:image/png;base64,AAAA'));
});
