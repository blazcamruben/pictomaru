// Control con la cara y los ojos: mover un puntero con la cabeza o con la mirada, o usar un gesto (cerrar los ojos, abrir
// la boca, sonreír, subir las cejas) como pulsador del barrido. La cara se analiza en la propia tablet con MediaPipe Face
// Landmarker (Google, Apache 2.0), que va dentro de la app: funciona sin internet y la imagen ni se guarda ni se envía.
import { store } from './store.js';
import { h, toast } from './ui.js';
import { scannerPress } from './scanner.js';
import { features, HeadPointer, OneEuro, Gesture, Dwell, pickTarget, calibrate as fitGaze, gaze, calOk } from './facemath.js';

const VENDOR = new URL('../../vendor/mediapipe/', import.meta.url).href;
const mock = () => (typeof window !== 'undefined' ? window.__pictomaruFaceMock : null);   // solo pruebas
const sleep = ms => new Promise(r => setTimeout(r, ms));
export const SOURCE = { blink: 'blink', mouth: 'mouth', smile: 'smile', brows: 'brows' };

export async function available() {
  if (mock()) return true;
  try { return (await fetch(VENDOR + 'vision_bundle.mjs', { method: 'HEAD' })).ok; } catch { return false; }
}

// ---------- Cámara y detector ----------
let detector = null;
async function loadDetector() {
  if (detector) return detector;
  const { FaceLandmarker } = await import(VENDOR + 'vision_bundle.mjs');
  detector = await FaceLandmarker.createFromOptions({ wasmLoaderPath: VENDOR + 'vision_wasm_internal.js', wasmBinaryPath: VENDOR + 'vision_wasm_internal.wasm' },
    { baseOptions: { modelAssetPath: VENDOR + 'face_landmarker.task', delegate: 'CPU' }, runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: true });
  return detector;
}
class Eye {
  async open() {
    if (mock()) return this;
    if (!(await available())) throw new Error('Esta versión de la app (ligera) no trae el control con la cara.');
    try { this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24 } }, audio: false }); }
    catch (e) { throw new Error(e?.name === 'NotAllowedError' ? 'Sin permiso para la cámara. Dalo en los ajustes de Android → Aplicaciones → PICTOMARU → Permisos.' : 'No se puede usar la cámara delantera. Puede que la esté usando otra app.'); }
    this.video = h('video', { playsinline: true, muted: true }); this.video.muted = true; this.video.srcObject = this.stream;
    try { await this.video.play(); await loadDetector(); }
    catch (e) { console.warn(e); this.close(); throw new Error('Esta tablet no puede usar el control con la cara.'); }
    return this;
  }
  // Medidas de la cara en este momento, o null si no se ve ninguna.
  read(t) {
    if (mock()) return mock().next(t);
    const v = this.video; if (!v || v.readyState < 2) return null;
    this.t = Math.max((this.t || 0) + 1, Math.round(t));
    const r = detector.detectForVideo(v, this.t), lm = r?.faceLandmarks?.[0]; if (!lm) return null;
    return features(lm, v.videoWidth, v.videoHeight, Object.fromEntries((r.faceBlendshapes?.[0]?.categories || []).map(c => [c.categoryName, c.score])));
  }
  get lost() { return !mock() && !!this.stream && this.stream.getVideoTracks().every(t => t.readyState === 'ended'); }
  close() { this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; if (this.video) this.video.srcObject = null; }
}
// Pide el permiso de la cámara y comprueba que todo carga (al activar la función en Ajustes).
export async function check() { const e = await new Eye().open(); e.close(); }

// ---------- Lo que se ve encima de la pantalla ----------
const topDialog = () => { const l = document.querySelectorAll('dialog[open]'); return l[l.length - 1] || null; };
const CLICKABLE = 'button:not([disabled]), a[href], summary, [role=button]:not([aria-disabled=true])';
function targets() {
  const root = topDialog() || document.body, W = innerWidth, H = innerHeight, out = [];
  for (const el of root.querySelectorAll(CLICKABLE)) {
    // Cambiar de alumno o entrar en los espacios de adultos no se hace con la cara: bastaría un despiste.
    if (el.closest('[data-noface], #role-btn, #profile-chip, [data-screen="spaces"] button:not(.space-alumno)')) continue;
    const r = el.getBoundingClientRect(); if (r.width < 8 || r.height < 8) continue;
    const box = { el, left: Math.max(0, r.left), top: Math.max(0, r.top), right: Math.min(W, r.right), bottom: Math.min(H, r.bottom) };
    if (box.right - box.left < 8 || box.bottom - box.top < 8) continue;
    const hit = document.elementFromPoint((box.left + box.right) / 2, (box.top + box.bottom) / 2);   // tapado por otra cosa: no
    if (hit && (hit === el || el.contains(hit) || hit.contains(el))) out.push(box);
  }
  return out;
}
// Lo que se puede desplazar en este momento hacia arriba (-1) o hacia abajo (1).
function scroller(dir) {
  const d = topDialog(), list = d ? [d.querySelector('.modal-body'), d] : [document.getElementById('main'), document.scrollingElement];
  return list.find(e => e && e.scrollHeight > e.clientHeight + 4 && (dir < 0 ? e.scrollTop > 1 : e.scrollTop + e.clientHeight < e.scrollHeight - 2) && (e === document.scrollingElement || /auto|scroll/.test(getComputedStyle(e).overflowY)));
}

class Session {
  constructor(cfg, cal) {
    this.cfg = cfg; this.on = true; this.paused = false; this.state = '';
    this.mode = cfg.mode === 'eyes' && !calOk(cal) ? 'head' : cfg.mode; this.cal = cal;
    this.head = new HeadPointer(cfg.sens); this.dwell = new Dwell(cfg.dwell);
    this.kind = cfg.select === 'dwell' ? (this.mode === 'switch' ? 'blink' : null) : cfg.select;
    this.gesture = this.kind ? new Gesture(cfg.hold) : null;
    this.gx = new OneEuro(0.5, 2); this.gy = new OneEuro(0.5, 2);
    this.warm = []; this.seenAt = null; this.current = null; this.boxes = []; this.boxesAt = -1e9;
    this.dot = h('div', { class: 'face-dot', hidden: true }); this.ring = h('div', { class: 'face-ring', hidden: true });
    this.label = h('span', {});
    this.pauseBtn = h('button', { type: 'button', class: 'face-btn', onclick: () => this.setPaused(!this.paused) });
    this.ui = h('div', { class: 'face-ui' }, this.ring, this.dot, h('div', { class: 'face-chip', 'data-noface': '', 'data-noscan': '' }, this.label, this.pauseBtn,
      h('button', { type: 'button', class: 'face-btn', 'data-noscan': '', 'aria-label': 'Volver a centrar', title: 'Volver a centrar', text: '🎯', onclick: () => this.recenter() })));
    this.pauseBtn.dataset.noscan = '';
    this.setPaused(false); this.say('Abriendo la cámara…');
    document.body.append(this.ui);
  }
  say(t) { if (this.state !== t) { this.state = t; this.label.textContent = '📷 ' + t; } }
  setPaused(v) { this.paused = v; this.pauseBtn.textContent = v ? '▶' : '⏸'; this.pauseBtn.setAttribute('aria-label', v ? 'Seguir con el control con la cara' : 'Pausar el control con la cara'); if (v) { this.hide(); this.say('En pausa'); } else this.recenter(); }
  recenter() { this.warm = []; this.ready = false; }
  hide() { this.dot.hidden = this.ring.hidden = true; this.current = null; }
  async run() {
    this.eye = new Eye();
    try { await this.eye.open(); } catch (e) { if (this.on) { this.say('Sin cámara'); toast(e.message, 'warn'); this.failed = true; } return; }
    if (!this.on) return this.eye.close();
    while (this.on) {
      const t = performance.now();
      if (!this.paused) {
        let f = null; try { f = this.eye.read(t); } catch (e) { console.warn(e); }
        if (this.eye.lost) { this.hide(); this.say('Sin cámara'); this.failed = true; break; }
        this.tick(f, t);
      }
      const spent = performance.now() - t;   // como mucho, algo más de la mitad del tiempo: la app tiene que seguir fluida
      await sleep(Math.max(15, 55 - spent, spent * 0.8));
    }
    this.eye.close();
  }
  tick(f, t) {
    const d = topDialog() || document.body; if (this.ui.parentNode !== d) d.append(this.ui);   // siempre por encima, también en los diálogos
    if (!f) {
      this.dwell.next(null, t); this.gesture?.next(0, t); this.hide();
      if (this.seenAt === null || t - this.seenAt > 1000) this.say('No veo la cara');
      if (this.seenAt !== null && t - this.seenAt > 4000) this.recenter();   // vuelve en otra postura: se centra otra vez
      return;
    }
    this.seenAt = t;
    if (!this.ready) {   // un segundo mirando al centro, con la cara en reposo
      this.say('Mira al centro'); this.hide(); this.warm.push({ t, f });
      if (t - this.warm[0].t < 1000 || this.warm.length < 6) return;
      const mean = k => this.warm.reduce((s, w) => s + w.f[k], 0) / this.warm.length;
      this.head.center({ yaw: mean('yaw'), pitch: mean('pitch') });
      if (this.gesture) this.gesture.rest = Math.min(0.5, mean(this.kind));
      this.dwell.pause(t); this.ready = true;
    }
    this.say('Cámara activa');
    const wasActive = this.gesture?.active, fired = this.gesture ? this.gesture.next(f[this.kind], t) : false;
    if (this.mode === 'switch') { if (fired) { this.flash(); scannerPress(); } return; }
    // Con los ojos cerrados o durante el gesto el puntero se queda quieto: si no, se iría del botón.
    if (!this.pos || !(this.gesture?.active || f.blink > 0.45)) {
      if (this.mode === 'eyes') { const g = gaze(this.cal, f); this.pos = { x: this.gx.next(g.x, t), y: this.gy.next(g.y, t) }; } else this.pos = this.head.next(f, t);
    } else this.dwell.t = t;
    const x = this.pos.x * innerWidth, y = this.pos.y * innerHeight, edge = this.mode === 'eyes' ? 0.07 : 0.03;
    this.dot.hidden = false; this.dot.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    const dir = this.pos.y < edge ? -1 : this.pos.y > 1 - edge ? 1 : 0, sc = dir && !this.gesture?.active ? scroller(dir) : null;
    if (sc) { this.edgeAt ??= t; if (t - this.edgeAt > 500) { sc.scrollTop += dir * 18; this.ring.hidden = true; this.current = null; this.boxesAt = -1e9; this.dwell.next(null, t); return; } } else this.edgeAt = null;
    if (t - this.boxesAt > 200) { this.boxes = targets(); this.boxesAt = t; }
    if (!(wasActive && this.gesture.active)) this.current = pickTarget(this.boxes, x, y, this.mode === 'eyes' ? Math.max(innerWidth, innerHeight) * 0.3 : 70, this.current, this.mode === 'eyes' ? 60 : 28);
    const el = this.current?.isConnected ? this.current : null, go = this.gesture ? fired && !!el : this.dwell.next(el, t);
    const box = el && el.getBoundingClientRect(); this.ring.hidden = !box;
    if (box) Object.assign(this.ring.style, { left: box.left - 6 + 'px', top: box.top - 6 + 'px', width: box.width + 12 + 'px', height: box.height + 12 + 'px' });
    this.ring.style.setProperty('--p', Math.round((this.gesture ? (this.gesture.active ? 1 : 0) : this.dwell.progress) * 100) + '%');
    if (go) { this.flash(); this.boxesAt = -1e9; this.current = null; el.click(); }
  }
  flash() { this.ring.classList.remove('hit'); void this.ring.offsetWidth; this.ring.classList.add('hit'); }
  stop() { this.on = false; this.eye?.close(); this.ui.remove(); }
}

// ---------- Encender y apagar ----------
let session = null, key = '', trialOn = false, where = { adult: true, screen: '' };
const calFor = id => store.meta?.faceCal?.[id] || null;
// En los espacios de adultos no hace falta, y «Apunta y aprende» necesita la cámara para ella.
const wanted = () => !trialOn && !!store.settings?.face?.on && !where.adult && !['look', 'welcome'].includes(where.screen) && document.visibilityState === 'visible';
export function sync(w) {
  if (w) where = w;
  if (trialOn) return;
  const k = wanted() ? JSON.stringify([store.meta.active, store.settings.face, calFor(store.meta.active)?.at]) : '';
  if (k === key) return;
  key = k; session?.stop(); session = null;
  if (k) { session = new Session(store.settings.face, calFor(store.meta.active)); session.run(); }
}
export const active = () => session;
document.addEventListener('visibilitychange', () => sync());

// Probar con botones grandes desde Ajustes, sin salir ni cambiar nada. Devuelve al cerrar.
export async function trial(cfg, showDialog) {
  trialOn = true; session?.stop(); key = '';
  const s = session = new Session(cfg, calFor(store.meta.active)); s.run();
  try { await showDialog(); } finally { s.stop(); session = null; trialOn = false; sync(); }
}

// Calibración de la mirada: se miran 9 puntos. Devuelve { err } o null si se cancela o no se ha visto bien la cara.
const POINTS = [[0.5, 0.5], [0.08, 0.1], [0.5, 0.1], [0.92, 0.1], [0.92, 0.5], [0.92, 0.9], [0.5, 0.9], [0.08, 0.9], [0.08, 0.5]];
export async function calibrateGaze(ms = 1700) {
  trialOn = true; session?.stop(); session = null; key = '';
  const eye = new Eye(), dot = h('div', { class: 'cal-dot' }), msg = h('p', { class: 'cal-msg', role: 'status', text: 'Abriendo la cámara…' });
  let cancel = false;
  const dlg = h('dialog', { class: 'cal', 'aria-label': 'Calibrar la mirada' }, dot, msg, h('button', { type: 'button', class: 'btn cal-stop', text: 'Cancelar', onclick: () => { cancel = true; } }));
  dlg.addEventListener('cancel', e => { e.preventDefault(); cancel = true; });
  document.body.append(dlg); dlg.showModal();
  try {
    await eye.open();
    const samples = [];
    for (const [i, [x, y]] of POINTS.entries()) {
      dot.style.left = x * 100 + '%'; dot.style.top = y * 100 + '%'; dot.classList.remove('go'); void dot.offsetWidth; dot.classList.add('go');
      msg.textContent = 'Mira el punto y mueve solo los ojos (' + (i + 1) + ' de ' + POINTS.length + ')';
      const t0 = performance.now(), got = []; let extra = 0;
      while (performance.now() - t0 < ms + extra) {
        if (cancel) return null;
        const t = performance.now(), f = eye.read(t);
        if (f && f.blink < 0.45) { if (t - t0 > ms * 0.4) got.push({ x, y, f }); } else if (extra < 4000) extra += 60;   // si parpadea o no se ve, se espera un poco más
        await sleep(45);
      }
      if (got.length < 6) throw new Error('No se ve bien la cara. Ponla de frente a la cámara, con luz delante, y prueba otra vez.');
      samples.push(...got);
    }
    const cal = fitGaze(samples); if (!cal) throw new Error('No se ha podido calibrar. Prueba otra vez.');
    store.meta.faceCal = { ...(store.meta.faceCal || {}), [store.meta.active]: { ...cal, at: new Date().toISOString() } }; await store.saveMeta();
    return { err: cal.err };
  } finally { eye.close(); dlg.close(); dlg.remove(); trialOn = false; sync(); }
}
export const calibration = () => { const c = calFor(store.meta.active); return calOk(c) ? c : null; };
