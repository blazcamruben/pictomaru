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

test('vínculo: estado reciente para ponerse al día (ntfy guarda solo 12 h)', async () => {
  const { stateOf } = await import('../../src/js/core/sync.js');
  const src = { diary: { '2026-11-30': { note: 'Ha pintado', noteAt: '2026-11-30T10:00:00.000Z', home: '', homeAt: '', by: 'profesor' }, '2026-01-01': { note: 'Antigua', noteAt: '2026-01-01T10:00:00.000Z' } },
    agenda: [{ id: 'a1', title: 'Piscina', days: [2], time: '17:00', img: 'data:image/png;base64,AAAA' }, { id: 'a2', title: 'Logopeda', days: [4], time: '16:00', img: 'arasaac:1234' }] };
  const st = stateOf(src, Date.parse('2026-12-01T12:00:00Z'));
  assert.deepEqual(Object.keys(st.diary), ['2026-11-30']);
  assert.equal(st.agenda[0].img, ''); assert.equal(st.agenda[1].img, 'arasaac:1234');
  const d = blank(); d.link.removed = ['a2'];
  d.diary['2026-11-30'] = { note: 'Más nueva', noteAt: '2026-11-30T11:00:00.000Z', home: '', by: '', at: '' };
  const t = applyEvent(d, { type: 'state', at: 'x', data: st });
  assert.equal(d.diary['2026-11-30'].note, 'Más nueva');            // no pisa lo más reciente
  assert.deepEqual(d.agenda.map(a => a.id), ['a1']);                  // no resucita lo que se quitó
  assert.match(t, /Recuperadas 1/);
  assert.equal(applyEvent(d, { type: 'state', at: 'x', data: st }), ''); // repetido: nada nuevo
  applyEvent(d, { type: 'agenda-del', data: { id: 'a1' } }); assert.ok(d.link.removed.includes('a1'));
});

test('vínculo: transporte ntfy (mensaje corto en línea, largo como adjunto, solo parámetros en la dirección)', async () => {
  const { ntfy, deriveLink: dl, seal: sl, open: op } = await import('../../src/js/core/sync.js');
  const msgs = [], files = {}, calls = [];
  globalThis.fetch = async (url, o = {}) => {
    calls.push({ url, o }); const u = new URL(url);
    if (u.pathname.startsWith('/file/')) return new Response(files[u.pathname] ?? '', { status: files[u.pathname] ? 200 : 404 });
    const topic = u.pathname.split('/')[1];
    if (o.method === 'POST' || o.method === 'PUT') {
      const id = 'm' + msgs.length, fn = u.searchParams.get('filename');
      if (!fn && String(o.body).length > 4096) return new Response('', { status: 413 });
      const m = { id, time: 1764590000 + msgs.length, event: 'message', topic, message: fn ? u.searchParams.get('message') : String(o.body) };
      if (fn) { files['/file/' + id + '.txt'] = String(o.body); m.attachment = { name: fn, url: 'https://ntfy.sh/file/' + id + '.txt' }; }
      msgs.push(m); return new Response(JSON.stringify(m), { status: 200 });
    }
    const since = u.searchParams.get('since');
    const out = msgs.filter(m => m.topic === topic && (since === 'all' || m.time >= Number(since)));
    return new Response([{ event: 'open' }, ...out].map(x => JSON.stringify(x)).join('\n') + '\n', { status: 200 });
  };
  const srv = { kind: 'ntfy', url: 'https://ntfy.sh' }, { channel, key } = await dl(newCode());
  assert.match(ntfy.topic(channel), /^pm_[0-9a-f]{48}$/);
  await ntfy.post(srv, channel, 'dA', await sl(key, { type: 'msg', data: { text: 'hola' } }));
  await ntfy.post(srv, channel, 'dA', await sl(key, { type: 'materials', data: { blob: 'x'.repeat(20000) } }));
  assert.ok(calls.every(c => !c.o.headers), 'sin cabeceras propias (evita la comprobación CORS previa)');
  assert.ok(calls.every(c => c.url.includes('firebase=no')));
  const rows = await ntfy.pull(srv, channel, 0);
  assert.equal(rows.length, 2); assert.equal(rows[0].sender, 'dA');
  assert.equal((await op(key, rows[0].payload)).data.text, 'hola');
  assert.equal((await op(key, await ntfy.attachment(rows[1].url))).data.blob.length, 20000);
  assert.equal(await ntfy.attachment('https://malo.example/file/x.txt'), '');
  assert.equal(await ntfy.attachment('https://ntfy.sh/file/caducado.txt'), '');   // ya no existe: definitivo
  const f0 = globalThis.fetch; globalThis.fetch = async () => new Response('', { status: 503 });
  await assert.rejects(ntfy.attachment('https://ntfy.sh/file/x.txt')); globalThis.fetch = f0;   // fallo pasajero: se reintentará
  assert.equal((await ntfy.pull(srv, channel, rows[1].time + 5)).length, 2);     // margen de 2 minutos: se vuelven a pedir (y se descartan por id)
  assert.equal((await ntfy.pull(srv, channel, rows[1].time + 200)).length, 0);
  assert.ok(!JSON.stringify(msgs).includes('hola'));
});
test('vínculo seguro: lo de una tablet de «solo ver» no se aplica; el cambio de código deja fuera a quien sale', () => {
  const d = blank();
  applyEvent(d, { type: 'hello', device: 'dA', at: '2026-12-03T08:00:00.000Z', data: { name: 'Mamá', role: 'familia', pub: { x: 'a'.repeat(43), y: 'b'.repeat(43) } } });
  applyEvent(d, { type: 'hello', device: 'dS', at: '2026-12-03T08:00:00.000Z', data: { name: 'Sustituta', role: 'profesor', ro: true, until: '2026-12-31', by: 'dA' } });
  assert.deepEqual(d.link.members.map(m => [m.device, m.ro, m.until, !!m.pub]), [['dA', false, '', true], ['dS', true, '2026-12-31', false]]);
  assert.equal(applyEvent(d, { type: 'msg', id: 'm1', device: 'dS', at: '2026-12-03T09:00:00.000Z', data: { text: 'hola' } }), '');   // solo ver: ignorado
  assert.equal(d.link.msgs.length, 0);
  assert.match(applyEvent(d, { type: 'msg', id: 'm2', device: 'dA', at: '2026-12-03T09:00:00.000Z', data: { text: 'hola' } }), /Mamá|hola/);
  // Código nuevo recibido (la caja era para esta tablet): se cambia y la que sale desaparece de la lista
  const d2 = structuredClone(d);
  assert.match(applyEvent(d2, { type: 'rekey', device: 'dA', me: 'dB', _code: 'PM-AAAAA-BBBBB-CCCCC-DDDDD-EEEEE', data: { out: ['dS'], outNames: ['Sustituta'] } }), /código nuevo.*Sustituta/);
  assert.equal(d2.link.code, 'PM-AAAAA-BBBBB-CCCCC-DDDDD-EEEEE'); assert.deepEqual(d2.link.members.map(m => m.device), ['dA']); assert.equal(d2.link.revoked, undefined);
  // La tablet que sale: no tiene caja → queda fuera
  const d3 = structuredClone(d);
  assert.match(applyEvent(d3, { type: 'rekey', device: 'dA', me: 'dS', _code: '', data: { out: ['dS'] } }), /ya no está/);
  assert.equal(d3.link.revoked, 'out'); assert.equal(d3.link.code, undefined);
  // Una tablet de versión antigua (sin clave) que no sale: tendrá que escanear el QR nuevo
  const d4 = structuredClone(d);
  applyEvent(d4, { type: 'rekey', device: 'dA', me: 'dV', _code: '', data: { out: [] } });
  assert.equal(d4.link.revoked, 'qr');
  // Una tablet de «solo ver» no puede cambiar el código de las demás
  const d5 = structuredClone(d);
  assert.equal(applyEvent(d5, { type: 'rekey', device: 'dS', me: 'dB', _code: 'PM-AAAAA-BBBBB-CCCCC-DDDDD-EEEEE', data: { out: ['dA'] } }), '');
  assert.equal(d5.link.code, undefined); assert.equal(d5.link.members.length, 2);
});

test('vínculo: la agenda se pone al día tras muchas horas (cambios y borrados), sin perder la foto propia ni lo más nuevo', async () => {
  const { stateOf } = await import('../../src/js/core/sync.js');
  const item = (id, title, updatedAt = '', extra = {}) => ({ id, title, days: [1], time: '10:00', updatedAt, ...extra });
  const cole = blank(); cole.link.removed = ['borrada', 'g1'];
  cole.agenda = [item('a1', 'Piscina a las 11', '2026-12-20T10:00:00.000Z'), item('a2', 'Vieja en el cole', '2026-12-18T10:00:00.000Z')];
  const casa = { ...blank(), goals: [{ id: 'g1' }], tasks: [], photos: [], observations: [] };
  casa.agenda = [item('a1', 'Piscina', '', { img: 'img:p.foto' }), item('a2', 'Nueva en casa', '2026-12-19T10:00:00.000Z'), item('borrada', 'Excursión')];
  const st = JSON.parse(JSON.stringify(stateOf(cole)));
  assert.match(applyEvent(casa, { type: 'state', at: '2026-12-21T08:00:00.000Z', data: st }), /Recuperadas 3/);
  assert.deepEqual(casa.agenda.map(a => a.title), ['Piscina a las 11', 'Nueva en casa']);
  assert.equal(casa.agenda[0].img, 'img:p.foto'); assert.equal(casa.goals.length, 0);
  assert.equal(applyEvent(casa, { type: 'state', at: '2026-12-21T08:00:00.000Z', data: st }), '');
  assert.equal(applyEvent(casa, { type: 'agenda', at: '2026-12-21T09:00:00.000Z', data: { item: item('borrada', 'Excursión') } }), '');   // lo quitado no vuelve
  assert.equal(applyEvent(casa, { type: 'agenda', at: '2026-12-21T09:00:00.000Z', data: { item: item('a2', 'Atrasada', '2026-12-18T09:00:00.000Z') } }), '');
  assert.equal(casa.agenda[1].title, 'Nueva en casa');
});
test('vínculo: los mensajes sin ver se repiten, sin duplicarse y sin mandar los anteriores a quien acaba de entrar', async () => {
  const { msgsToRepeat, packMsgs } = await import('../../src/js/core/sync.js');
  const now = Date.now(), ago = h => new Date(now - h * 3600e3).toISOString();
  const link = { reads: { dA: ago(30) }, members: [{ device: 'dA', at: ago(1), since: ago(500) }],
    msgs: [{ id: 'm0', at: ago(400), text: 'de hace más de 2 semanas', mine: true }, { id: 'm1', at: ago(40), text: 'visto', mine: true }, { id: 'm2', at: ago(20), text: 'sin ver', mine: true }, { id: 'm3', at: ago(10), text: 'de otra', mine: false }] };
  assert.deepEqual(msgsToRepeat(link).map(m => m.id), ['m2']);
  assert.deepEqual(msgsToRepeat(link, { since: ago(25) }).map(m => m.id), ['m2', 'm3']);
  assert.deepEqual(msgsToRepeat({ ...link, reads: {}, members: [{ device: 'dN', at: ago(1), since: ago(2) }] }), []);   // acaba de entrar
  const d = blank(), ev = { type: 'msgs', at: ago(0), from: 'Mamá', data: { msgs: msgsToRepeat(link, { since: ago(25) }) } };
  assert.match(applyEvent(d, ev), /2 mensajes/); assert.equal(applyEvent(d, ev), '');
  assert.deepEqual(d.link.msgs.map(m => m.id), ['m2', 'm3']); assert.equal(d.link.unread, 2);
  assert.equal(applyEvent(d, { type: 'msgs', data: { msgs: [null, { id: 'x' }, { id: 'y', text: 'sin fecha' }] } }), '');
  const packs = packMsgs(Array.from({ length: 30 }, (_, i) => ({ id: 'p' + i, text: 'ñ'.repeat(500) })));
  assert.ok(packs.length <= 12 && packs.at(-1).at(-1).id === 'p29');
  const { key } = await deriveLink(newCode());
  for (const msgs of packs) assert.ok((await seal(key, { id: 'x'.repeat(36), type: 'msgs', at: ago(0), from: 'x'.repeat(40), device: 'x'.repeat(13), data: { msgs } })).length < 3850, 'cabe en un mensaje normal de ntfy');
});

test('vínculo: si ntfy.sh bloquea los envíos se explica; si no hay conexión, no se confunde', async () => {
  const { ntfy, NTFY_BLOCKED } = await import('../../src/js/core/sync.js');
  const f0 = globalThis.fetch, srv = { kind: 'ntfy', url: 'https://ntfy.sh' };
  globalThis.fetch = async (u, o = {}) => { if (o.method) throw new TypeError('Failed to fetch'); return new Response(''); };
  await assert.rejects(ntfy.post(srv, 'c'.repeat(64), 'dA', 'v1.a.b'), { message: NTFY_BLOCKED });
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  await assert.rejects(ntfy.post(srv, 'c'.repeat(64), 'dA', 'v1.a.b'), /Failed to fetch/);
  globalThis.fetch = f0;
});
