// Cálculos del control con la cara y los ojos. Sin cámara ni pantalla, para poder probarlos solos (tests/unit).
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Puntos de MediaPipe (malla de 478): comisuras exteriores e interiores de los ojos, iris y punta de la nariz.
const P = { outA: 33, inA: 133, irisA: 468, inB: 362, outB: 263, irisB: 473, nose: 1 };
// De los puntos de la cara (0-1 sobre la imagen) a unas pocas medidas que no dependen de lo lejos que esté ni de si
// inclina la cabeza hacia un hombro. yaw y pitch: hacia dónde apunta la nariz; eyeH y eyeV: dónde está el iris.
export function features(lm, w, h, blend = {}) {
  if (!Array.isArray(lm) || lm.length < 474) return null;
  const pt = i => ({ x: lm[i].x * w, y: lm[i].y * h });
  const a = pt(P.outA), b = pt(P.outB), dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
  if (!(d > 1)) return null;
  const ux = dx / d, uy = dy / d, along = (p, o, s) => ((p.x - o.x) * ux + (p.y - o.y) * uy) / s, across = (p, o, s) => (-(p.x - o.x) * uy + (p.y - o.y) * ux) / s;
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, nose = pt(P.nose);
  const eye = (o1, o2, iris) => { const p = pt(o1), q = pt(o2), c = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, s = Math.hypot(q.x - p.x, q.y - p.y) || 1, i = pt(iris); return [along(i, c, s), across(i, c, s)]; };
  const e1 = eye(P.outA, P.inA, P.irisA), e2 = eye(P.inB, P.outB, P.irisB), g = k => Number(blend[k]) || 0, avg = k => (g(k + 'Left') + g(k + 'Right')) / 2;
  return { yaw: along(nose, mid, d), pitch: across(nose, mid, d), eyeH: (e1[0] + e2[0]) / 2, eyeV: (e1[1] + e2[1]) / 2, lookV: avg('eyeLookDown') - avg('eyeLookUp'),
    blink: Math.min(g('eyeBlinkLeft'), g('eyeBlinkRight')), mouth: g('jawOpen'), smile: avg('mouthSmile'), brows: g('browInnerUp') };
}

// Filtro «One Euro»: quita el temblor cuando la cabeza está quieta y no añade retraso cuando se mueve deprisa.
export class OneEuro {
  constructor(minCut = 1, beta = 6) { this.minCut = minCut; this.beta = beta; this.x = null; this.dx = 0; this.t = 0; }
  next(v, t) {
    if (this.x === null || t <= this.t) { if (this.x === null) { this.x = v; this.t = t; } return this.x; }
    const dt = Math.min(0.5, (t - this.t) / 1000), a = c => { const r = 2 * Math.PI * c * dt; return r / (r + 1); };
    this.dx += a(1) * ((v - this.x) / dt - this.dx);
    this.x += a(this.minCut + this.beta * Math.abs(this.dx)) * (v - this.x); this.t = t;
    return this.x;
  }
}

// Puntero con la cabeza. La cámara frontal ve a la persona de frente: si gira a su derecha, la nariz va a la izquierda
// de la imagen, por eso x va al revés. Si se empuja más allá del borde, el centro se corre: así se recoloca solo cuando
// la persona cambia de postura.
export const GAIN = [1.8, 2.4, 3.2, 4.2, 5.5];
export class HeadPointer {
  constructor(sens = 3) { this.gain = GAIN[clamp(Math.round(sens), 1, 5) - 1]; this.c = null; this.fx = new OneEuro(); this.fy = new OneEuro(); }
  center(f) { this.c = { yaw: f.yaw, pitch: f.pitch }; this.fx = new OneEuro(); this.fy = new OneEuro(); }
  next(f, t) {
    if (!this.c) this.center(f);
    const gy = this.gain * 1.25; let x = 0.5 - (f.yaw - this.c.yaw) * this.gain, y = 0.5 + (f.pitch - this.c.pitch) * gy;
    if (x < 0 || x > 1) { this.c.yaw += (x - clamp(x, 0, 1)) / -this.gain; x = clamp(x, 0, 1); }
    if (y < 0 || y > 1) { this.c.pitch += (y - clamp(y, 0, 1)) / gy; y = clamp(y, 0, 1); }
    return { x: this.fx.next(x, t), y: this.fy.next(y, t) };
  }
}

// Puntero con la mirada: con la calibración (mirar varios puntos) se ajusta una recta entre las medidas y la pantalla.
const row = f => [1, f.eyeH, f.eyeV, f.lookV, f.yaw, f.pitch];
function solve(A, b) {   // Gauss con pivote
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
    [M[i], M[p]] = [M[p], M[i]]; if (Math.abs(M[i][i]) < 1e-12) return null;
    for (let k = 0; k < n; k++) if (k !== i) { const q = M[k][i] / M[i][i]; for (let j = i; j <= n; j++) M[k][j] -= q * M[i][j]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
function fit(samples) {
  const R = samples.map(s => row(s.f)), n = R[0].length;
  // Cada medida se lleva a la misma escala: se mueven muy poco y, si no, la corrección las anularía.
  const mean = [], sd = [];
  for (let j = 0; j < n; j++) { const c = R.map(r => r[j]), m = c.reduce((x, y) => x + y, 0) / c.length; mean[j] = j ? m : 0; sd[j] = j ? Math.max(1e-3, Math.sqrt(c.reduce((x, y) => x + (y - m) ** 2, 0) / c.length)) : 1; }
  const Z = R.map(r => r.map((v, j) => (v - mean[j]) / sd[j])), lam = samples.length * 0.01;
  const A = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => Z.reduce((s, r) => s + r[i] * r[j], 0) + (i === j && i ? lam : 0)));
  const w = ['x', 'y'].map(k => solve(A, Array.from({ length: n }, (_, i) => Z.reduce((s, r, q) => s + r[i] * samples[q][k], 0))));
  return w.every(Boolean) ? { w, mean, sd } : null;
}
export function gaze(cal, f) { const z = row(f).map((v, j) => (v - cal.mean[j]) / cal.sd[j]), v = k => cal.w[k].reduce((s, c, j) => s + c * z[j], 0); return { x: clamp(v(0), 0, 1), y: clamp(v(1), 0, 1) }; }
// samples: [{ x, y, f }] con x e y del punto mirado (0-1). El error se mide en puntos que no se usaron para ajustar.
export function calibrate(samples) {
  const key = s => s.x + ',' + s.y, points = [...new Set(samples.map(key))];
  if (points.length < 5) return null;
  const cal = fit(samples); if (!cal) return null;
  let sum = 0;
  for (const p of points) {
    const c = fit(samples.filter(s => key(s) !== p)), test = samples.filter(s => key(s) === p); if (!c) return null;
    sum += test.reduce((a, s) => { const g = gaze(c, s.f); return a + Math.hypot(g.x - s.x, g.y - s.y); }, 0) / test.length;
  }
  return { ...cal, err: Math.round(sum / points.length * 1000) / 1000 };
}
export const calOk = c => !!c && Array.isArray(c.w) && c.w.length === 2 && [...c.w, c.mean, c.sd].every(a => Array.isArray(a) && a.length === 6 && a.every(Number.isFinite)) && c.sd.every(v => v > 0);
export const calQuality = err => err <= 0.1 ? 'buena' : err <= 0.18 ? 'justa' : 'mala';

// Un gesto (cerrar los ojos, abrir la boca…) cuenta una vez cuando se mantiene; hay que soltarlo para repetirlo. Se
// compara con la cara en reposo, porque hay quien tiene la boca abierta o los ojos entornados.
export class Gesture {
  constructor(hold = 600, on = 0.5) { this.hold = hold; this.on = on; this.rest = 0; this.since = null; this.fired = false; }
  level(v) { return clamp((v - this.rest) / Math.max(0.2, 1 - this.rest), 0, 1); }
  next(v, t) {
    const l = this.level(v);
    if (l < this.on * (this.since === null ? 1 : 0.7)) { this.since = null; this.fired = false; return false; }
    if (this.since === null) this.since = t;
    if (this.fired || t - this.since < this.hold) return false;
    this.fired = true; return true;
  }
  get active() { return this.since !== null; }
}

// Elegir manteniéndose encima. Si se sale un momento, el tiempo baja poco a poco en vez de empezar de cero. Tras elegir
// hay una pausa y no se repite el mismo botón hasta salir de él.
export class Dwell {
  constructor(ms = 1500) { this.ms = ms; this.id = null; this.acc = 0; this.t = null; this.block = null; this.until = 0; }
  get progress() { return clamp(this.acc / this.ms, 0, 1); }
  next(id, t) {
    const dt = this.t === null ? 0 : Math.min(200, t - this.t); this.t = t;
    if (this.block !== null && id !== this.block) this.block = null;
    if (t < this.until || (id !== null && id === this.block)) { this.acc = 0; this.id = id; return false; }
    if (id === null) { this.acc = Math.max(0, this.acc - dt * 1.5); if (!this.acc) this.id = null; return false; }
    if (id !== this.id) { this.id = id; this.acc = 0; }
    this.acc += dt;
    if (this.acc < this.ms) return false;
    this.acc = 0; this.block = id; this.until = t + 700; return true;
  }
  pause(t, ms = 700) { this.until = t + ms; this.acc = 0; }
}

// Botón al que apunta: el que está debajo o el más cercano. El actual tiene ventaja para no saltar entre dos vecinos.
export function pickTarget(rects, x, y, reach, current = null, stick = 28) {
  let best = null, bd = Infinity;
  for (const r of rects) {
    const dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom);
    const d = Math.hypot(dx, dy) - (r.el === current ? stick : 0) + (dx || dy ? 0 : Math.min(r.right - r.left, r.bottom - r.top) * 1e-4 - 0.5);
    if (d < bd && Math.hypot(dx, dy) <= reach + (r.el === current ? stick : 0)) { bd = d; best = r.el; }
  }
  return best;
}
