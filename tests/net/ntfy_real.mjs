// Prueba contra el ntfy.sh REAL (se ejecuta en la CI, que tiene internet): publica un mensaje corto y uno largo
// (adjunto) con el mismo código que usa la app, los recoge, descarga el adjunto, descifra y comprueba las cabeceras CORS
// que necesita la app (origen https://localhost en Android).
globalThis.window = globalThis; globalThis.addEventListener ||= () => {};
globalThis.document ||= { addEventListener() {}, documentElement: { classList: { toggle() {} } }, visibilityState: 'hidden' };
const { ntfy, deriveLink, seal, open, newCode } = await import('../../src/js/core/sync.js');
const fail = m => { console.error('FALLO:', m); process.exit(1); };
const srv = { kind: 'ntfy', url: 'https://ntfy.sh' }, { channel, key } = await deriveLink(newCode()), t = ntfy.topic(channel);
const big = 'x'.repeat(9000);
await ntfy.post(srv, channel, 'dPRUEBA', await seal(key, { type: 'msg', data: { text: 'hola desde la CI' } }));
await ntfy.post(srv, channel, 'dPRUEBA', await seal(key, { type: 'materials', data: { big } }));
await new Promise(r => setTimeout(r, 1500));
const rows = await ntfy.pull(srv, channel, 0);
if (rows.length !== 2) fail('se esperaban 2 mensajes y llegaron ' + rows.length);
if ((await open(key, rows[0].payload)).data.text !== 'hola desde la CI') fail('mensaje corto');
if (!rows[1].url) fail('el largo no llegó como adjunto');
const att = await ntfy.attachment(rows[1].url);
if ((await open(key, att)).data.big !== big) fail('adjunto');
if ((await ntfy.pull(srv, channel, rows[1].time + 2)).length) fail('since');
const origin = { headers: { Origin: 'https://localhost' } };
for (const [what, url, o] of [['recoger', 'https://ntfy.sh/' + t + '/json?poll=1&since=all', origin], ['adjunto', rows[1].url, origin],
  ['publicar', 'https://ntfy.sh/' + t + '?firebase=no', { method: 'POST', body: 'PM1 dPRUEBA cors', headers: { Origin: 'https://localhost' } }]]) {
  const r = await fetch(url, o), a = r.headers.get('access-control-allow-origin');
  if (!r.ok || !(a === '*' || a === 'https://localhost')) fail('CORS en ' + what + ': ' + r.status + ' ' + a);
  console.log('CORS ' + what + ': ' + a);
}
console.log('OK ntfy.sh real: tema ' + t.slice(0, 12) + '…, corto en línea, largo como adjunto (' + att.length + ' bytes), descifrado correcto');
