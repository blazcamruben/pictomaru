import test from 'node:test';
import assert from 'node:assert/strict';
import { features, HeadPointer, OneEuro, Gesture, Dwell, pickTarget, calibrate, gaze, calOk, calQuality } from '../../src/js/core/facemath.js';

// Cara de juguete: ojos, nariz que sobresale e iris, proyectada como la ve la cámara.
function face({ yaw = 0, pitch = 0, roll = 0, gx = 0, gy = 0, scale = 100, cx = 320, cy = 240 } = {}) {
  const pts = { 33: [-1, 0, 0], 133: [-0.4, 0, 0.1], 362: [0.4, 0, 0.1], 263: [1, 0, 0], 1: [0, 0.9, 1.1], 468: [-0.7 + gx, gy, 0.1], 473: [0.7 + gx, gy, 0.1] };
  const lm = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
  for (const [i, [x, y, z]] of Object.entries(pts)) {
    const X = x * Math.cos(yaw) + z * Math.sin(yaw), Z = -x * Math.sin(yaw) + z * Math.cos(yaw), Y = y * Math.cos(pitch) + Z * Math.sin(pitch);
    lm[i] = { x: (cx + scale * (X * Math.cos(roll) - Y * Math.sin(roll))) / 640, y: (cy + scale * (X * Math.sin(roll) + Y * Math.cos(roll))) / 480 };
  }
  return lm;
}
const feat = o => features(face(o), 640, 480);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;

test('cara: las medidas no cambian con la distancia, la posición ni la inclinación hacia el hombro', () => {
  const a = feat({ yaw: 0.2, pitch: 0.1, gx: 0.05 }), b = feat({ yaw: 0.2, pitch: 0.1, gx: 0.05, scale: 45, cx: 200, cy: 150, roll: 0.35 });
  for (const k of ['yaw', 'pitch', 'eyeH', 'eyeV']) assert.ok(Math.abs(a[k] - b[k]) < 1e-9, k);
  assert.equal(features([], 640, 480), null);
});
test('cabeza: el puntero va hacia donde mira la persona, llega a las esquinas y se recoloca al pasarse', () => {
  const p = new HeadPointer(3); let t = 0; p.center(feat({}));
  const to = o => { let r; for (let i = 0; i < 40; i++) r = p.next(feat(o), t += 50); return r; };
  // En la imagen de la cámara, girar a la derecha de la persona lleva la nariz a la izquierda (yaw negativo).
  assert.ok(to({ yaw: -0.15 }).x > 0.7); assert.ok(to({ yaw: 0.15 }).x < 0.3); assert.ok(to({ pitch: 0.12 }).y > 0.65); assert.ok(to({ pitch: -0.12 }).y < 0.35);
  const c = to({ yaw: -0.5, pitch: 0.32 }); assert.ok(c.x > 0.95 && c.y > 0.95);
  to({ yaw: -0.8 }); assert.ok(to({ yaw: -0.5 }).x < 0.9, 'al volver responde enseguida');
});
test('cabeza: el temblor casi no mueve el puntero y un movimiento rápido llega pronto', () => {
  const f = new OneEuro(); let t = 0; const out = [];
  for (let i = 0; i < 100; i++) out.push(f.next(0.5 + rnd() * 0.04, t += 50));
  const span = Math.max(...out.slice(30)) - Math.min(...out.slice(30)); assert.ok(span < 0.025, 'temblor ' + span);
  let v; for (let i = 0; i < 8; i++) v = f.next(0.9, t += 50); assert.ok(v > 0.82, 'llega a ' + v);
});
test('gesto: hay que mantenerlo, un parpadeo normal no cuenta, no se repite sin soltar y se compara con el reposo', () => {
  const g = new Gesture(600); const run = (v, ms, s) => { let n = 0; for (let t = s; t < s + ms; t += 50) n += g.next(v, t); return n; };
  assert.equal(run(0.9, 200, 0), 0); run(0, 300, 200); assert.equal(run(0.9, 3000, 1000), 1); run(0, 200, 4000); assert.equal(run(0.9, 900, 5000), 1);
  const open = new Gesture(300); open.rest = 0.45; for (let t = 0; t < 2000; t += 50) assert.equal(open.next(0.5, t), false);
  let n = 0; for (let t = 3000; t < 4000; t += 50) n += open.next(0.95, t); assert.equal(n, 1);
});
test('mantenerse encima: elige una vez, aguanta un despiste y no repite el mismo botón sin salir', () => {
  const d = new Dwell(1000); let t = 0; const run = (id, ms) => { let n = 0; for (let e = t + ms; t < e; t += 50) n += d.next(id, t); return n; };
  assert.equal(run('a', 800), 0); run(null, 150); assert.ok(d.progress > 0.4); assert.equal(run('a', 600), 1);
  assert.equal(run('a', 5000), 0); run(null, 800); assert.equal(run('a', 1100), 1);
  run('b', 900); assert.equal(run('c', 900), 0, 'cambiar de botón empieza de cero');
});
test('botones: el de debajo gana, imanta el cercano, el actual no salta y lejos no hay ninguno', () => {
  const r = (el, left) => ({ el, left, top: 0, right: left + 100, bottom: 100 }), L = [r('a', 0), r('b', 110)];
  assert.equal(pickTarget(L, 50, 50, 60), 'a'); assert.equal(pickTarget(L, 250, 50, 60), 'b'); assert.equal(pickTarget(L, 400, 50, 60), null);
  assert.equal(pickTarget(L, 112, 50, 60, 'a'), 'a'); assert.equal(pickTarget(L, 150, 50, 60, 'a'), 'b');
  assert.equal(pickTarget([{ el: 'caja', left: 0, top: 0, right: 500, bottom: 500 }, { el: 'dentro', left: 10, top: 10, right: 90, bottom: 90 }], 50, 50, 60), 'dentro');
});
test('mirada: la calibración aprende, mide su error en puntos nuevos y avisa si no sirve', () => {
  const pts = [0.1, 0.5, 0.9].flatMap(x => [0.1, 0.5, 0.9].map(y => [x, y]));
  const look = (x, y, noise) => feat({ gx: (0.5 - x) * 0.18 + rnd() * noise, gy: (y - 0.5) * 0.12 + rnd() * noise, yaw: rnd() * 0.03, pitch: rnd() * 0.03 });
  const good = calibrate(pts.flatMap(([x, y]) => Array.from({ length: 15 }, () => ({ x, y, f: look(x, y, 0.015) }))));
  assert.ok(calOk(good)); assert.equal(calQuality(good.err), 'buena');
  const g = gaze(good, look(0.3, 0.7, 0)); assert.ok(Math.hypot(g.x - 0.3, g.y - 0.7) < 0.08);
  const bad = calibrate(pts.flatMap(([x, y]) => Array.from({ length: 15 }, () => ({ x, y, f: look(0.5, 0.5, 0.1) }))));
  assert.equal(calQuality(bad.err), 'mala'); assert.equal(calibrate([]), null);
  for (const v of [null, {}, { w: [[1], [1]], mean: [], sd: [] }]) assert.equal(calOk(v), false);
});
