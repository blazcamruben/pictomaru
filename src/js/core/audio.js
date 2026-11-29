// Un único AudioContext para toda la app (voz natural, voz incluida y mensajes grabados). Android y los navegadores lo
// crean «suspendido» hasta que hay un gesto: se desbloquea en el primer toque con un sonido vacío y se reanuda en cada
// toque posterior (Android lo vuelve a suspender al pasar la app a segundo plano).
let ctx = null, current = null;
const wait = ms => new Promise(r => setTimeout(r, ms));
export function getCtx() {
  if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) throw new Error('Este dispositivo no permite reproducir audio'); ctx = new C(); }
  return ctx;
}
export function unlockAudio() {
  try {
    const c = getCtx();
    if (c.state !== 'running') c.resume().catch(() => {});
    const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0);
  } catch { /* sin audio */ }
}
export function installAudioUnlock() {
  for (const ev of ['pointerdown', 'touchstart', 'keydown']) document.addEventListener(ev, unlockAudio, { capture: true, passive: true });
}
export const audioState = () => (ctx ? ctx.state : 'sin crear');
// Asegura que el contexto suena; si sigue bloqueado lanza un error para que se use otra voz.
async function running() {
  const c = getCtx();
  if (c.state !== 'running') await Promise.race([c.resume().catch(() => {}), wait(500)]);
  if (c.state !== 'running') throw new Error('El audio está bloqueado (estado: ' + c.state + ')');
  return c;
}
function start(c, buffer) {
  stopAudio();
  current = c.createBufferSource(); current.buffer = buffer; current.connect(c.destination); current.start();
}
export async function playSamples(samples, rate) {
  const c = await running();
  const buf = c.createBuffer(1, samples.length, rate); buf.getChannelData(0).set(samples);
  start(c, buf);
}
export async function playEncoded(arrayBuffer) {
  const c = await running();
  const buf = await c.decodeAudioData(arrayBuffer);
  start(c, buf);
}
export function stopAudio() { try { current?.stop(); } catch { /* ya parado */ } current = null; }
