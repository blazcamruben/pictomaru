// «¿Quién va a usar PICTOMARU?»: elegir espacio. El alumno entra con un toque; familia y profesorado, con su PIN.
import { h, toast, modal, field } from '../core/ui.js';
import { store } from '../core/store.js';
import { auth, ROLES } from '../core/auth.js';
import { SPACES, spaceOf } from '../core/spaces.js';

export function render(root) {
  const p = store.profile, cur = spaceOf();
  const card = (key, title, sub, lockText, onclick, extra) => h('button', { type: 'button', class: 'space-card space-' + key + (cur === key && auth.role !== 'usuario' ? ' current' : ''), onclick },
    h('span', { class: 'space-icon', 'aria-hidden': 'true', text: key === 'alumno' ? (p?.avatar || SPACES.alumno.icon) : SPACES[key].icon }),
    h('span', { class: 'space-text' }, h('strong', { text: title }), h('span', { text: sub }), h('small', { class: 'space-lock', text: lockText })), extra || '');
  const pinText = roles => roles.some(r => auth.hasPin(r)) ? '🔒 Con PIN' : '⚠️ Sin PIN todavía: se creará al entrar';
  root.append(h('div', { class: 'spaces' },
    h('h1', { class: 'page-title', tabindex: '-1', text: '¿Quién va a usar PICTOMARU?' }),
    store.meta.profiles.length > 1 ? h('p', { class: 'muted', text: 'Alumno: ' + p.name + ' (cámbialo con el botón de arriba a la derecha)' }) : '',
    h('div', { class: 'space-list' },
      card('alumno', p.name, 'Comunicar, agenda, rutinas, juegos y cuentos', '🙂 Entra sin PIN', () => enter('alumno')),
      card('familia', 'Familia', 'Casa y cole, cuaderno, agenda y seguimiento en casa', pinText(['familia']), () => enter('familia')),
      card('profesor', 'Profesorado', 'Aula, objetivos, informes, materiales y casa y cole', pinText(['profesor', 'profesional']), () => enter('profesor'))),
    packOffer(),
    h('p', { class: 'center' }, h('button', { type: 'button', class: 'btn big', 'data-qr-join': '1', text: '📷 Unirme con un código QR', onclick: async () => { (await import('../core/qrscan.js')).joinFromQR(); } })),
    h('p', { class: 'center' }, h('button', { type: 'button', class: 'btn ghost', text: '🩺 Soy profesional (logopeda, terapeuta…)', onclick: () => enter('profesor', 'profesional') }))));
}

export async function enter(space, prefer) {
  const { go } = await import('../main.js');
  if (space === 'alumno') { if (auth.role !== 'usuario') auth.lock(); go('home'); return true; }
  const roles = prefer ? [prefer] : SPACES[space].roles;
  if (roles.includes(auth.role)) { go('home'); return true; }
  const withPin = roles.filter(r => auth.hasPin(r));
  let ok;
  if (withPin.length) ok = await (await import('../main.js')).requestRole(null, withPin);
  else ok = await createPin(roles[0]);
  if (ok) go('home');
  return ok;
}

// El espacio todavía no tiene PIN: se crea ahora (así el alumno no puede entrar). Si la tablet no tiene ningún PIN,
// se puede entrar sin él, como hasta ahora.
async function createPin(role) {
  const a = h('input', { type: 'password', inputmode: 'numeric', pattern: '[0-9]*', maxlength: 8, autocomplete: 'new-password', class: 'pin-input', name: 'p1' });
  const b = h('input', { type: 'password', inputmode: 'numeric', pattern: '[0-9]*', maxlength: 8, autocomplete: 'new-password', class: 'pin-input', name: 'p2' });
  const err = h('p', { class: 'error', role: 'alert' });
  const free = !auth.anyPin();
  for (;;) {
    const r = await modal('PIN del espacio ' + (role === 'familia' ? 'de la familia' : role === 'profesional' ? 'profesional' : 'del profesorado'), h('div', { class: 'stack' },
      h('p', { text: 'Para que ' + store.profile.name + ' no pueda entrar aquí, crea un PIN de 4 a 8 números. Solo lo sabréis los adultos de este espacio.' }),
      field('PIN nuevo', a), field('Repite el PIN', b), err,
      free ? h('p', { class: 'muted', text: 'Si prefieres, puedes entrar sin PIN y crearlo más tarde en Ajustes → Roles y PIN.' }) : ''),
      [{ label: 'Cancelar', value: null }, ...(free ? [{ label: 'Entrar sin PIN', value: 'free' }] : []), { label: 'Crear PIN y entrar', submit: true, kind: 'primary', collect: () => 'pin' }]);
    if (!r) return false;
    if (r === 'free') { auth.enterWithoutPin(role); return auth.role === role; }
    if (!/^\d{4,8}$/.test(a.value)) { err.textContent = 'El PIN debe tener entre 4 y 8 números.'; continue; }
    if (a.value !== b.value) { err.textContent = 'Los dos PIN no coinciden.'; b.value = ''; continue; }
    await auth.setPin(role, a.value);
    const u = await auth.unlock(role, a.value);
    if (u.ok) toast('PIN creado. Espacio: ' + ROLES[role].label);
    return u.ok;
  }
}

// En la app de Android: aviso para bajar de una vez lo que no va dentro de la APK (voz natural, dictado, reconocimiento…).
function packOffer() {
  const box = h('div', { class: 'pack-offer', hidden: true });
  if (store.meta.fullPackAsked) return box;
  Promise.all([import('../core/native.js'), import('../core/fullpack.js')]).then(async ([n, fp]) => {
    if (!n.isNative() || !(await fp.missing()).length) return;
    box.replaceChildren(h('div', { class: 'card row', role: 'region', 'aria-label': 'Descargar la app entera' },
      h('span', { class: 'grow' }, h('strong', { text: '📦 Descarga la app entera' }), h('br'), h('span', { class: 'muted', text: 'Voz natural, dictado y «Apunta y aprende», para usarlos sin internet.' })),
      h('button', { type: 'button', class: 'btn primary', text: '⬇️ Descargar todo', onclick: async () => { await fp.openDialog({ first: true }); box.hidden = true; } }),
      h('button', { type: 'button', class: 'btn small', 'aria-label': 'No volver a mostrar este aviso', text: '✕', onclick: async () => { store.meta.fullPackAsked = true; await store.saveMeta(); box.hidden = true; } })));
    box.hidden = false;
  }).catch(() => {});
  return box;
}
