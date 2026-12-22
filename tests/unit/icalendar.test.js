import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, toAgenda, when, look, isDayOff, isSchool, isAdult, readCalendar } from '../../src/js/core/icalendar.js';
import { forDate, onDate, reminderItems, dowOf } from '../../src/js/core/agendadate.js';
import { normAgendaItem } from '../../src/js/core/validate.js';

const Z = 'Europe/Madrid', cal = (...ev) => 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\n' + ev.map((e, i) => 'BEGIN:VEVENT\r\n' + (/UID:/.test(e) ? '' : 'UID:u' + i + '\r\n') + e.trim().replace(/\n\s*/g, '\r\n').replace('⏎', '\r\n ') + '\r\nEND:VEVENT\r\n').join('') + 'END:VCALENDAR\r\n';
const agenda = (text, today = '2026-12-23') => toAgenda(parse(text, Z), { today, zone: Z });

test('calendario: horas de otra zona y UTC pasan a la hora de la tablet, con el cambio de hora', () => {
  assert.deepEqual(when({ value: '20260115T080000Z', params: {} }, Z), { date: '2026-01-15', time: '09:00' });
  assert.deepEqual(when({ value: '20260715T080000Z', params: {} }, Z), { date: '2026-07-15', time: '10:00' });
  assert.deepEqual(when({ value: '20260115T233000Z', params: {} }, Z), { date: '2026-01-16', time: '00:30' });
  assert.deepEqual(when({ value: '20260115T090000', params: { TZID: 'Atlantic/Canary' } }, Z), { date: '2026-01-15', time: '10:00' });
  assert.deepEqual(when({ value: '20260115T090000', params: { TZID: 'Zona inventada' } }, Z), { date: '2026-01-15', time: '09:00' });
  for (const v of ['20260231', '20261301', 'x', '20260115T996000']) assert.equal(when({ value: v, params: {} }, Z), null, v);
});
test('calendario: vacaciones de varios días, texto partido y con signos, cancelados y pasados fuera', () => {
  const a = agenda(cal('SUMMARY:VACACIONES DE NAVIDAD\nDTSTART;VALUE=DATE:20261223\nDTEND;VALUE=DATE:20270108', 'SUMMARY:Teatro\\, música\\; y⏎ baile\nDTSTART;TZID="Europe/Madrid":20270115T103000\nDTEND;TZID="Europe/Madrid":20270115T120000',
    'SUMMARY:Anulado\nSTATUS:CANCELLED\nDTSTART;VALUE=DATE:20270110', 'SUMMARY:Antiguo\nDTSTART;VALUE=DATE:20260110', 'SUMMARY:Ya empezado\nDTSTART;VALUE=DATE:20261220\nDTEND;VALUE=DATE:20261226', 'DTSTART;VALUE=DATE:20270110',
    'SUMMARY:Con alarma\nDTSTART:20270120T090000\nBEGIN:VALARM\nSUMMARY:No\nEND:VALARM'));
  assert.deepEqual(a.map(x => [x.title, x.date, x.until, x.time]), [['Ya empezado', '2026-12-20', '2026-12-25', ''], ['Vacaciones de navidad', '2026-12-23', '2027-01-07', ''], ['Teatro, música; y baile', '2027-01-15', '', '10:30'], ['Con alarma', '2027-01-20', '', '09:00']]);
  assert.throws(() => parse('hola', Z), /No es un archivo/);
});
test('calendario: lo que se repite cada semana es una sola actividad; lo demás, por fechas', () => {
  const [swim] = agenda(cal('SUMMARY:Natación\nDTSTART;TZID=Europe/Madrid:20260915T160000\nRRULE:FREQ=WEEKLY;BYDAY=TU,TH;UNTIL=20270617T220000Z\nEXDATE;TZID=Europe/Madrid:20270202T160000'));
  assert.deepEqual([swim.days, swim.until, swim.from, swim.skip, swim.time], [[2, 4], '2027-06-17', '', ['2027-02-02'], '16:00']);
  const [ten] = agenda(cal('SUMMARY:Taller\nDTSTART;VALUE=DATE:20270111\nRRULE:FREQ=WEEKLY;COUNT=10')); assert.deepEqual([ten.days, ten.from, ten.until], [[1], '2027-01-11', '2027-03-15']);
  const dates = s => agenda(cal(s)).map(x => x.date);
  assert.deepEqual(dates('SUMMARY:Cada dos\nDTSTART;VALUE=DATE:20270104\nRRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=3'), ['2027-01-04', '2027-01-18', '2027-02-01']);
  assert.deepEqual(dates('SUMMARY:Primer lunes\nDTSTART;VALUE=DATE:20270104\nRRULE:FREQ=MONTHLY;BYDAY=1MO;COUNT=3'), ['2027-01-04', '2027-02-01', '2027-03-01']);
  assert.deepEqual(dates('SUMMARY:Último viernes\nDTSTART;VALUE=DATE:20270129\nRRULE:FREQ=MONTHLY;BYDAY=-1FR;COUNT=2'), ['2027-01-29', '2027-02-26']);
  assert.deepEqual(dates('SUMMARY:Cumpleaños de Ana\nDTSTART;VALUE=DATE:20100305\nRRULE:FREQ=YEARLY'), ['2027-03-05']);
  assert.deepEqual(dates('SUMMARY:Terminado\nDTSTART;VALUE=DATE:20250101\nRRULE:FREQ=WEEKLY;UNTIL=20251231'), []);
  // Una clase cambiada de día: ese día no está y el nuevo sí
  const m = agenda(cal('UID:m\nSUMMARY:Logopeda\nDTSTART;TZID=Europe/Madrid:20270104T170000\nRRULE:FREQ=WEEKLY', 'UID:m\nSUMMARY:Logopeda\nRECURRENCE-ID;TZID=Europe/Madrid:20270111T170000\nDTSTART;TZID=Europe/Madrid:20270112T180000'));
  assert.deepEqual([m[0].skip, m[1].date, m[1].time], [['2027-01-11'], '2027-01-12', '18:00']);
});
test('calendario: al volver a importar los identificadores son los mismos y valen para la agenda', () => {
  const t = cal('SUMMARY:Excursión\nDTSTART;VALUE=DATE:20270110'), a = agenda(t)[0], b = agenda(t.replace('20270110', '20270111'))[0];
  assert.equal(a.id, b.id); assert.equal(normAgendaItem(a).id, a.id); assert.deepEqual(normAgendaItem({ ...a, until: '2027-01-12', hides: ['a-cole', 5], skip: ['x', '2027-01-01'] }).hides, ['a-cole']);
});
test('calendario: propone pictograma, días sin cole y cosas de adultos', async () => {
  assert.equal(look('Excursión a la granja').kw, 'excursión'); assert.equal(look('Algo raro').emoji, '📌');
  const day = title => ({ title, days: [], time: '' });
  for (const t of ['Festivo local', 'Vacaciones de Navidad', 'Día no lectivo', 'Puente de la Constitución', 'Semana Santa']) assert.ok(isDayOff(day(t)), t);
  for (const t of ['Fiesta de Navidad', 'Excursión', 'Festival de fin de curso']) assert.ok(!isDayOff(day(t)), t);
  assert.ok(isSchool({ title: 'Colegio o trabajo' })); assert.ok(!isSchool({ title: 'Desayunar', kw: 'desayunar' })); assert.ok(isAdult({ title: 'Reunión de padres' })); assert.ok(!isAdult({ title: 'Teatro' }));
  const latin = Uint8Array.from(cal('SUMMARY:Excursi\u00f3n\nDTSTART;VALUE=DATE:20270110'), c => c.charCodeAt(0)); assert.match(JSON.stringify(await readCalendar(latin)), /Excursión/);
});
test('agenda: días sin cole, varios días, final, principio y días sueltos', () => {
  const n = normAgendaItem, A = [n({ id: 'cole', title: 'Cole', days: [1, 2, 3, 4, 5], time: '09:00', reminder: true }), n({ id: 'cena', title: 'Cena', days: [0, 1, 2, 3, 4, 5, 6], time: '20:00', reminder: true }),
    n({ id: 'vac', title: 'Vacaciones', date: '2026-12-23', until: '2027-01-07', days: [], hides: ['cole', 'exc'] }), n({ id: 'exc', title: 'Cine', date: '2026-12-29', days: [] }), n({ id: 'nat', title: 'Natación', days: [2], from: '2027-01-12', until: '2027-02-02', skip: ['2027-01-19'] })];
  const on = k => forDate(A, k, dowOf(k)).map(a => a.id);
  assert.deepEqual(on('2026-12-22'), ['cole', 'cena']); assert.deepEqual(on('2026-12-29'), ['cena', 'vac', 'exc']); assert.deepEqual(on('2027-01-07'), ['cena', 'vac']); assert.deepEqual(on('2027-01-08'), ['cole', 'cena']);
  assert.deepEqual(['2027-01-05', '2027-01-12', '2027-01-19', '2027-02-02', '2027-02-09'].map(k => onDate(A[4], k, 2)), [false, true, false, true, false]);
  const r = reminderItems(A, '2027-01-04'), cole = r.filter(a => a.id === 'cole');
  assert.deepEqual(cole.map(a => a.date), ['2027-01-08', '2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15']); assert.ok(cole.every(a => !a.days.length));
  assert.deepEqual(r.filter(a => a.id === 'cena').map(a => a.days.length), [7]);   // lo que no cambia sigue repitiéndose
  assert.deepEqual(reminderItems(A.slice(0, 2), '2027-01-04').map(a => a.days.length), [5, 7]);
});
