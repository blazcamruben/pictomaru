// Unirse a un alumno con un código QR: la tablet que ya tiene el vínculo enseña un QR con el código del vínculo y la
// ficha básica del alumno (nombre, avatar, edad); la otra lo escanea con la cámara (o con una foto) y queda unida en
// la ficha de ese mismo alumno. Lector: BarcodeDetector del sistema si existe y, si no, jsQR (Apache 2.0, incluido).
import { h, modal, toast } from './ui.js';

const PREFIX = 'PICTOMARU:';
const b64u = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));

// r: para quién es el QR: 'alumno' (la tablet del propio alumno), 'familia' o 'profesor'. Vacío: cada uno elige.
export const QR_ROLES = { alumno: '🧒 Tablet del alumno', familia: '🏡 Familia', profesor: '🧑‍🏫 Profesorado' };
// ro: solo ver; until: 'AAAA-MM-DD' (acceso temporal); by: tablet que da el acceso (es la que lo retira al caducar).
const DAY = /^\d{4}-\d{2}-\d{2}$/;
export function linkPayload({ code, name, avatar, ageGroup, role = '', ro = false, until = '', by = '', server = '' }) {
  const o = { v: 1, c: code, n: String(name || '').slice(0, 40), a: String(avatar || '').slice(0, 8), g: ageGroup || '', r: QR_ROLES[role] ? role : '' };
  if (role !== 'alumno') { if (ro) o.o = 1; if (DAY.test(until)) o.x = until; if ((ro || o.x) && by) o.b = String(by).slice(0, 40); }
  if (server) o.s = String(server).slice(0, 700);   // servidor propio del vínculo (packServer)
  return PREFIX + b64u(JSON.stringify(o));
}
// Acepta el QR de PICTOMARU o un código del vínculo escrito tal cual.
export function parsePayload(text) {
  text = String(text || '').trim();
  const full = text.match(/PICTOMARU:[A-Za-z0-9_-]{20,}/); if (full) text = full[0];   // aunque venga dentro de un mensaje
  if (text.startsWith(PREFIX)) {
    try { const o = JSON.parse(unb64u(text.slice(PREFIX.length))); if (o?.v === 1 && typeof o.c === 'string') return { code: o.c, name: String(o.n || '').slice(0, 40), avatar: String(o.a || '').slice(0, 8), ageGroup: String(o.g || ''), role: QR_ROLES[o.r] ? o.r : '', ro: o.o === 1, until: DAY.test(o.x) ? o.x : '', by: typeof o.b === 'string' ? o.b.slice(0, 40) : '', server: typeof o.s === 'string' ? o.s : '' }; } catch { /* nada */ }
    return null;
  }
  const m = text.toUpperCase().match(/PM-[A-Z0-9]{5}(-[A-Z0-9]{5}){4}/);
  return m ? { code: m[0], name: '', avatar: '', ageGroup: '', role: '', ro: false, until: '', by: '', server: '' } : null;
}

let jsqr = null;
async function loadJsQR() {
  if (jsqr) return jsqr;
  if (window.jsQR) return (jsqr = window.jsQR);
  await new Promise((res, rej) => { const s = document.createElement('script'); s.src = new URL('../../vendor/jsqr/jsQR.js', import.meta.url).href; s.onload = res; s.onerror = () => rej(new Error('No se pudo cargar el lector de QR.')); document.head.append(s); });
  return (jsqr = window.jsQR);
}
let detector;
async function systemDetector() {
  if (detector !== undefined) return detector;
  try { detector = 'BarcodeDetector' in window && (await window.BarcodeDetector.getSupportedFormats()).includes('qr_code') ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null; } catch { detector = null; }
  return detector;
}
// Lee un QR de un vídeo, imagen o canvas. Devuelve el texto o ''.
export async function decode(source, canvas = document.createElement('canvas')) {
  const det = await systemDetector();
  if (det) { try { const r = await det.detect(source); if (r[0]?.rawValue) return r[0].rawValue; } catch { /* se prueba con jsQR */ } }
  const w = source.videoWidth || source.naturalWidth || source.width, hh = source.videoHeight || source.naturalHeight || source.height;
  if (!w || !hh) return '';
  const scale = Math.min(1, 900 / Math.max(w, hh));
  canvas.width = Math.round(w * scale); canvas.height = Math.round(hh * scale);
  const g = canvas.getContext('2d', { willReadFrequently: true }); g.drawImage(source, 0, 0, canvas.width, canvas.height);
  const img = g.getImageData(0, 0, canvas.width, canvas.height);
  const J = await loadJsQR();
  return J(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' })?.data || '';
}

// Abre la cámara y busca un QR. Devuelve el texto leído o null si se cancela.
export async function scanQR(title = 'Escanea el código QR') {
  const video = h('video', { playsinline: true, muted: true, autoplay: true, class: 'qr-video', 'aria-label': 'Imagen de la cámara' });
  const status = h('p', { class: 'muted', 'aria-live': 'polite', text: 'Abriendo la cámara…' });
  const file = h('input', { type: 'file', accept: 'image/*', capture: 'environment', class: 'visually-hidden', 'aria-hidden': 'true', tabindex: '-1' });
  let stream = null, done = false, resolveScan;
  const found = new Promise(r => (resolveScan = r));
  const finish = text => { if (done) return; done = true; resolveScan(text); document.querySelector('dialog.modal .modal-actions button')?.click(); };
  file.addEventListener('change', async () => {
    const f = file.files?.[0]; if (!f) return;
    status.textContent = 'Leyendo la foto…';
    const img = new Image(); img.src = URL.createObjectURL(f); await img.decode().catch(() => {});
    const t = await decode(img).catch(() => ''); URL.revokeObjectURL(img.src);
    if (t) finish(t); else status.textContent = 'No se ve ningún QR en la foto. Prueba otra vez, más cerca y con luz.';
  });
  const body = h('div', { class: 'stack qr-scan' }, video, status,
    h('button', { type: 'button', class: 'btn', text: '🖼️ Usar una foto del QR', onclick: () => file.click() }), file);
  const dlg = modal(title, body, [{ label: 'Cancelar', value: null }]);
  (async () => {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
      video.srcObject = stream; await video.play().catch(() => {});
      status.textContent = 'Apunta al QR que enseña la otra tablet.';
      const cv = document.createElement('canvas');
      while (!done) {
        if (video.readyState >= 2) {
          const t = await decode(video, cv).catch(() => '');
          if (t && (parsePayload(t) || String(t).trim().startsWith('PICTOMARU2:'))) { finish(t); break; }
        }
        await new Promise(r => setTimeout(r, 250));
      }
    } catch (e) { status.textContent = e?.name === 'NotAllowedError' ? 'Sin permiso para la cámara. Puedes usar una foto del QR.' : 'No se pudo abrir la cámara. Puedes usar una foto del QR.'; }
  })();
  const closed = await Promise.race([dlg.then(() => null), found]);
  done = true; stream?.getTracks().forEach(t => t.stop());
  if (closed === null) await dlg;
  return closed;
}

// Muestra el QR del vínculo en grande, con un QR para cada uno: la tablet del alumno, la familia y el profesorado.
export async function showLinkQR(base, name) {
  const { drawQr } = await import('./qr.js');
  const cv = h('canvas', { class: 'qr-big', role: 'img' });
  const help = h('p', { 'aria-live': 'polite' });
  const HELP = {
    alumno: 'Escanéalo con la tablet que va a usar ' + name + ': quedará como su tablet, en su espacio y sin PIN.',
    familia: 'Escanéalo con la tablet o el móvil de la familia: entrará en el espacio Familia de ' + name + ' (se crea su PIN).',
    profesor: 'Escanéalo con la tablet del profesor o la profesora: entrará en el espacio Profesorado de ' + name + ' (se crea su PIN).'
  };
  const tabs = h('div', { class: 'seg', role: 'tablist', 'aria-label': '¿Para quién es el QR?' });
  const access = h('select', { class: 'text', 'aria-label': 'Qué puede hacer' }, h('option', { value: 'full', text: 'Ver y escribir' }), h('option', { value: 'ro', text: '👀 Solo ver' }));
  const days = h('select', { class: 'text', 'aria-label': 'Hasta cuándo' }, ...[['0', 'Sin fecha de fin'], ['7', '⏳ 1 semana'], ['30', '⏳ 1 mes'], ['90', '⏳ 3 meses']].map(([v, t]) => h('option', { value: v, text: t })));
  const opts = h('div', { class: 'row qr-opts' }, h('label', { class: 'stack' }, h('span', { text: 'Qué puede hacer' }), access), h('label', { class: 'stack' }, h('span', { text: 'Hasta cuándo' }), days));
  let cur = 'familia';
  access.onchange = days.onchange = () => show(cur);
  const untilOf = () => { const n = Number(days.value); if (!n) return ''; const t = new Date(Date.now() + n * 864e5); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
  const show = r => {
    cur = r; opts.hidden = r === 'alumno';
    const ro = r !== 'alumno' && access.value === 'ro', until = r === 'alumno' ? '' : untilOf();
    drawQr(cv, linkPayload({ ...base, role: r, ro, until }), 10); cv.setAttribute('aria-label', 'Código QR para ' + QR_ROLES[r] + ' de ' + name);
    help.textContent = HELP[r] + (ro ? ' Solo podrá ver: no podrá escribir ni cambiar nada.' : '') + (until ? ' El acceso termina el ' + until.split('-').reverse().join('/') + ': esta tablet cambiará el código y la dejará fuera.' : '');
    tabs.replaceChildren(...Object.entries(QR_ROLES).map(([k, l]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(k === r), 'data-role': k, text: l, onclick: () => show(k) })));
  };
  show('familia');
  await modal('Asignar a ' + name, h('div', { class: 'stack center' }, tabs, opts, cv, help,
    h('p', { class: 'muted', text: 'En la otra tablet: en la primera pantalla «¿Quién va a usar PICTOMARU?» → 📷 Unirme con un código QR (o Casa y cole → Vincular → Escanear). 🔒 Este QR da acceso a todo lo del vínculo: enséñalo solo a quien trabaja con ' + name + '.' })),
    [{ label: 'Cerrar', value: null, kind: 'primary' }]);
}

// Pone en esta tablet el servidor propio que venga en el QR o en el código. Devuelve false si la persona no quiere.
export async function adoptServer(packed) {
  if (!packed) return true;
  const sync = await import('./sync.js'), { store } = await import('./store.js'), srv = sync.unpackServer(packed), cur = sync.server();
  if (!srv) throw new Error('Los datos del servidor de este QR no son válidos. Pide uno nuevo.');
  if (srv.url === cur.url && srv.key === cur.key) return true;
  const others = store.meta.profiles.length > 1 && (await Promise.all(store.meta.profiles.map(async p => (await store.loadProfileData(p.id)).link))).filter(Boolean).length;
  if (cur.kind === 'supabase' && srv.url !== cur.url && others) {
    const { confirmDialog } = await import('./ui.js');
    if (!(await confirmDialog('Este vínculo usa otro servidor', 'Esta tablet ya usa ' + sync.serverLabel(cur) + '. Si sigues, usará ' + sync.serverLabel({ kind: 'supabase', ...srv }) + ' para todos sus alumnos, y los vínculos que sigan en el servidor anterior dejarán de sincronizarse aquí.', 'Cambiar de servidor', true))) return false;
  }
  await sync.setServer(srv.url, srv.key);
  return true;
}

// Escanea un QR de vínculo y une esta tablet a la ficha del alumno, en el espacio que indique el QR.
export async function joinFromQR({ defaultName = '' } = {}) {
  const { store } = await import('./store.js');
  const { auth } = await import('./auth.js');
  const { field, select } = await import('./ui.js');
  const sync = await import('./sync.js');
  const text = await scanQR('Escanea el QR de la otra tablet');
  if (!text) return false;
  if (String(text).trim().startsWith('PICTOMARU2:')) {
    const { openAccountFromQr } = await import('../screens/account.js');
    return openAccountFromQr(text);
  }
  const info = parsePayload(text);
  if (!info) { toast('Ese QR no es de un vínculo de PICTOMARU.', 'error'); return false; }
  const t = new Date(), todayKey = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
  if (info.until && info.until < todayKey) { toast('Este QR era temporal y ya ha caducado. Pide uno nuevo.', 'error'); return false; }
  const limitsNote = (info.ro ? '👀 Solo podrás ver lo del vínculo, sin escribir. ' : '') + (info.until ? '⏳ Acceso hasta el ' + info.until.split('-').reverse().join('/') + '.' : '');
  const who = info.name || 'el alumno', role = info.role;
  const same = store.meta.profiles.find(x => info.name && x.name.trim().toLowerCase() === info.name.trim().toLowerCase());
  const opts = [['new', '➕ Crear la ficha de ' + who + ' en esta tablet'], ...store.meta.profiles.map(x => [x.id, 'Usar el perfil «' + x.name + '» de esta tablet'])];
  const pick = select(opts, same ? same.id : (info.name ? 'new' : store.meta.active), { 'aria-label': 'Ficha del alumno' });
  const dev = h('input', { class: 'text', maxlength: 40, 'aria-label': 'Nombre de esta tablet', placeholder: role === 'profesor' ? 'Ej.: Tutora de 2.º B' : 'Ej.: Mamá, Papá, Abuela' });
  dev.value = role === 'alumno' ? 'Tablet de ' + who : (defaultName || sync.deviceName() || '');
  const as = { alumno: 'Esta será la tablet de ' + who + ': se abrirá siempre en su espacio, sin PIN.', familia: 'Entrarás en el espacio Familia de ' + who + '. Si no tiene PIN, lo crearás ahora.', profesor: 'Entrarás en el espacio Profesorado de ' + who + '. Si no tiene PIN, lo crearás ahora.' }[role] || '';
  const ok = await modal('Unirse a ' + (info.avatar ? info.avatar + ' ' : '') + who, h('div', { class: 'stack' },
    as ? h('p', { class: 'space-as', text: (QR_ROLES[role] || '') + ' · ' + as }) : '',
    limitsNote ? h('p', { class: 'qr-limits', text: limitsNote.trim() }) : '',
    h('p', { text: 'Esta tablet quedará unida con la que enseña el QR: mensajes, tareas, parte del día, objetivos, agenda y cuaderno de ' + who + ' llegarán a las dos.' }),
    field('¿En qué ficha de esta tablet?', pick), role === 'alumno' ? '' : field('Nombre de esta tablet (lo verán las demás)', dev)),
    [{ label: 'Cancelar', value: null }, { label: '🔗 Unirme', submit: true, kind: 'primary', collect: () => 'ok' }]);
  if (!ok) return false;
  if (!dev.value.trim()) { toast('Escribe cómo se llama esta tablet (por ejemplo «Mamá» o «Tutora»).', 'warn'); return false; }
  try {
    let id = pick.value;
    if (id === 'new') { const m = await store.createProfile({ name: info.name || 'Alumno', avatar: info.avatar || '🙂', ageGroup: info.ageGroup || undefined }); id = m.id; }
    if (id !== store.meta.active) await store.switchProfile(id);
    // El espacio antes de unirse: así el nombre de la tablet queda guardado en el espacio correcto.
    const spaces = await import('../screens/spaces.js');
    if (role === 'alumno') { if (auth.role !== 'usuario') auth.lock(); const { setStartSpace } = await import('./spaces.js'); await setStartSpace('alumno'); }
    else if (role === 'familia' || role === 'profesor') { if (!(await spaces.enter(role))) { toast('Sin entrar en el espacio no se puede terminar. Vuelve a escanear cuando quieras.', 'warn'); return false; } }
    if (!(await adoptServer(info.server))) return false;
    await sync.joinLink(id, info.code, { name: dev.value.trim(), role: auth.role, limits: { ro: info.ro, until: info.until, by: info.by } });
    toast('Unida a ' + who + (QR_ROLES[role] ? ' · ' + QR_ROLES[role] : '') + '. Ya se sincronizan.');
    sync.syncAll().catch(() => {});
    (await import('../main.js')).go(role ? 'home' : 'link');
    return true;
  } catch (e) { toast(e?.message || 'No se pudo unir.', 'error'); return false; }
}
export { toast };
