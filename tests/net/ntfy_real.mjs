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
// El servidor puede tardar en mostrar un mensaje: se reintenta hasta 30 s (la app vuelve a mirar los últimos 2 minutos).
let rows = [], waited = 0;
for (; waited <= 30000; waited += 1500) { await new Promise(r => setTimeout(r, 1500)); rows = await ntfy.pull(srv, channel, 0); if (rows.length >= 2) break; }
if (rows.length !== 2) fail('se esperaban 2 mensajes y llegaron ' + rows.length + ' tras ' + waited / 1000 + ' s');
console.log('Los 2 mensajes estaban disponibles tras ' + (waited + 1500) / 1000 + ' s');
// Los dos se publican en el mismo segundo: el orden en que se devuelven no está garantizado (la app no depende de él).
const inline = rows.find(r => r.payload), file = rows.find(r => r.url);
if (!inline || (await open(key, inline.payload)).data.text !== 'hola desde la CI') fail('mensaje corto');
if (!file) fail('el largo no llegó como adjunto');
const att = await ntfy.attachment(file.url);
if ((await open(key, att)).data.big !== big) fail('adjunto');
if ((await ntfy.pull(srv, channel, Math.max(...rows.map(r => r.time)) + 300)).length) fail('since');
const origin = { headers: { Origin: 'https://localhost' } };
for (const [what, url, o] of [['recoger', 'https://ntfy.sh/' + t + '/json?poll=1&since=all', origin], ['adjunto', file.url, origin],
  ['publicar', 'https://ntfy.sh/' + t + '?firebase=no', { method: 'POST', body: 'PM1 dPRUEBA cors', headers: { Origin: 'https://localhost' } }]]) {
  const r = await fetch(url, o), a = r.headers.get('access-control-allow-origin');
  // ntfy.sh bloquea los envíos desde páginas web desde el 16/12/2026. La app lo explica y pide un servidor propio; aquí se
  // deja constancia para enterarse si vuelve a admitirlos. Leer sí debe funcionar.
  if (what === 'publicar' && r.status === 403) { console.log('::warning::ntfy.sh sigue bloqueando los envíos desde la app (403): el vínculo necesita un servidor propio'); continue; }
  if (!r.ok || !(a === '*' || a === 'https://localhost')) fail('CORS en ' + what + ': ' + r.status + ' ' + a);
  console.log('CORS ' + what + ': ' + a);
}
console.log('OK ntfy.sh real: tema ' + t.slice(0, 12) + '…, corto en línea, largo como adjunto (' + att.length + ' bytes), descifrado correcto');
