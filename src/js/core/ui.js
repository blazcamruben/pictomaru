// Compatibilidad con WebView antiguos.
if (!globalThis.structuredClone) globalThis.structuredClone = v => JSON.parse(JSON.stringify(v));

// Utilidades de interfaz. Todo el texto se inserta con textContent (nunca innerHTML con datos).
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) el.style.setProperty(sk, String(sv)); else el.style[sk] = sv; } }
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  append(el, children);
  return el;
}
function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}
export const $ = (sel, root = document) => root.querySelector(sel);

export function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const a = new Uint8Array(16); crypto.getRandomValues(a);
  return [...a].map(b => b.toString(16).padStart(2, '0')).join('');
}

let toastTimer;
export function toast(msg, kind = 'info') {
  const t = $('#toast');
  if (!t) return;
  t.textContent = msg;
  t.className = 'toast show ' + kind;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = 'toast'), 3500);
}

// Diálogo modal accesible (usa <dialog>, gestiona foco y Escape de forma nativa).
export function modal(title, body, actions = [{ label: 'Cerrar', value: null }]) {
  return new Promise(resolve => {
    const dlg = h('dialog', { class: 'modal', 'aria-labelledby': 'modal-title' });
    const form = h('form', { method: 'dialog' },
      h('h2', { id: 'modal-title', text: title }),
      h('div', { class: 'modal-body' }, body),
      h('div', { class: 'modal-actions' }, actions.map(a =>
        h('button', { type: a.submit ? 'submit' : 'button', class: 'btn ' + (a.kind || ''), value: a.value ?? '', onclick: a.submit ? null : () => close(a.value), text: a.label })))
    );
    form.addEventListener('submit', e => { e.preventDefault(); const a = actions.find(x => x.submit); close(a?.collect ? a.collect(form) : a?.value); });
    dlg.append(form);
    dlg.addEventListener('cancel', e => { e.preventDefault(); close(null); });
    document.body.append(dlg);
    let done = false;
    function close(v) { if (done) return; done = true; dlg.close(); dlg.remove(); resolve(v); }
    dlg.showModal();
    const first = form.querySelector('input,select,textarea') || form.querySelector('.modal-actions button');
    first?.focus();
  });
}
export function confirmDialog(title, text, okLabel = 'Aceptar', danger = false) {
  return modal(title, h('p', { text }), [
    { label: 'Cancelar', value: false },
    { label: okLabel, value: true, kind: danger ? 'danger' : 'primary' }
  ]).then(Boolean);
}
export function promptDialog(title, label, value = '', { maxlength = 80, multiline = false } = {}) {
  const input = multiline
    ? h('textarea', { maxlength, rows: 5, name: 'v' })
    : h('input', { maxlength, name: 'v', autocomplete: 'off' });
  input.value = value;
  return modal(title, h('label', { class: 'field' }, label, input), [
    { label: 'Cancelar', value: null },
    { label: 'Aceptar', submit: true, kind: 'primary', collect: () => input.value.trim() || null }
  ]);
}

export function field(label, input, hint) {
  return h('label', { class: 'field' }, h('span', { class: 'field-label', text: label }), input, hint ? h('small', { class: 'hint', text: hint }) : null);
}
export function select(options, value, props = {}) {
  const s = h('select', props, options.map(([v, l]) => h('option', { value: v, text: l })));
  s.value = String(value);
  return s;
}
export function toggle(label, checked, onchange) {
  const input = h('input', { type: 'checkbox', role: 'switch', onchange: e => onchange(e.target.checked) });
  input.checked = !!checked;
  return h('label', { class: 'switch' }, input, h('span', { class: 'switch-ui', 'aria-hidden': 'true' }), h('span', { text: label }));
}

export function pageHeader(title, subtitle, ...extra) {
  return h('div', { class: 'page-head' },
    h('div', {}, h('h1', { text: title, tabindex: '-1', class: 'page-title' }), subtitle ? h('p', { class: 'muted', text: subtitle }) : null),
    h('div', { class: 'page-head-actions' }, extra));
}
export function card(...children) { return h('section', { class: 'card' }, children); }
export function empty(text) { return h('p', { class: 'empty', text }); }

export function readFileAsDataURL(file) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
}
// Reduce fotos a un máximo de lado para no agotar el almacenamiento.
export async function resizeImage(file, max = 640, quality = 0.82) {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) throw new Error('Formato de imagen no admitido');
  if (file.size > 15e6) throw new Error('La imagen supera 15 MB');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * scale)); c.height = Math.max(1, Math.round(img.height * scale));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', quality);
  } finally { URL.revokeObjectURL(url); }
}
export function todayKey(d = new Date()) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
export const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const DAYS_SHORT = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
export function fmtDate(iso) {
  try { return new Date(iso).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' }); } catch { return String(iso); }
}
