import { store, APP_VERSION } from './core/store.js';
import { auth, ROLES } from './core/auth.js';
import { SPACES, spaceOf, startSpace } from './core/spaces.js';
import { t, setLang } from './core/i18n.js';
import { startTour, tourDone } from './core/guide.js';
import { h, $, toast, modal } from './core/ui.js';
import { loadBundled } from './core/arasaac.js';
import { speech } from './core/speech.js';
import { onBackButton, isNative, minimizeApp, plugin, hasPlugin } from './core/native.js';
import { startScanner, stopScanner } from './core/scanner.js';
import { startInAppReminders, syncReminders } from './screens/agenda.js';
import { autoCheck, installUpdate } from './core/updates.js';
import { installAudioUnlock } from './core/audio.js';
import { db } from './core/db.js';
import { vault } from './core/vault.js';

const SCREENS = {
  home: { title: 'Inicio', load: () => import('./screens/home.js') },
  communicate: { title: 'Comunicar', load: () => import('./screens/communicate.js') },
  agenda: { title: 'Agenda', load: () => import('./screens/agenda.js') },
  routines: { title: 'Rutinas', sub: { edit: 'edit-content' }, load: () => import('./screens/routines.js') },
  link: { title: 'Casa y cole', perm: 'view-panel', load: () => import('./screens/link.js') },
  textpicto: { title: 'Texto a pictogramas', perm: 'edit-content', load: () => import('./screens/textpicto.js') },
  calm: { title: 'Calma', load: () => import('./screens/calm.js') },
  tales: { title: 'Cuentos', load: () => import('./screens/tales.js') },
  lists: { title: 'Listas', load: () => import('./screens/lists.js') },
  passport: { title: 'Pasaporte de comunicación', perm: 'view-panel', load: () => import('./screens/passport.js') },
  countdown: { title: 'Cuenta atrás', load: () => import('./screens/countdown.js') },
  timer: { title: 'Temporizador', load: () => import('./screens/timer.js') },
  games: { title: 'Juegos', load: () => import('./screens/games.js') },
  look: { title: 'Apunta y aprende', load: () => import('./screens/look.js') },
  emotions: { title: 'Emociones', load: () => import('./screens/emotions.js') },
  stories: { title: 'Historias sociales', sub: { edit: 'edit-content', check: 'edit-content' }, load: () => import('./screens/stories.js') },
  practice: { title: 'Practicar situaciones', load: () => import('./screens/practice.js') },
  pain: { title: '¿Dónde me duele?', load: () => import('./screens/pain.js') },
  help: { title: 'Pedir ayuda', load: () => import('./screens/help.js') },
  choices: { title: 'Elegir', load: () => import('./screens/choices.js') },
  motivation: { title: 'Motivación', load: () => import('./screens/motivation.js') },
  welcome: { title: 'Bienvenida', load: () => import('./screens/welcome.js') },
  assistant: { title: 'Asistente IA', perm: 'edit-content', load: () => import('./screens/assistant.js') },
  tags: { title: 'Etiquetas NFC', perm: 'edit-content', load: () => import('./screens/tags.js') },
  spaces: { title: '¿Quién usa PICTOMARU?', load: () => import('./screens/spaces.js') },
  panel: { title: 'Seguimiento', perm: 'view-panel', load: () => import('./screens/panel.js') },
  diary: { title: 'Cuaderno', load: () => import('./screens/diary.js') },
  transfer: { title: 'Pasar a otra tablet', perm: 'edit-content', load: () => import('./screens/transfer.js') },
  assembly: { title: 'Asamblea', perm: 'view-class', load: () => import('./screens/assembly.js') },
  print: { title: 'Imprimir tableros', perm: 'edit-content', load: () => import('./screens/print.js') },
  stats: { title: 'Gráficas del aula', perm: 'view-class', load: () => import('./screens/stats.js') },
  class: { title: 'Panel de clase', perm: 'view-class', load: () => import('./screens/class.js') },
  profiles: { title: 'Perfiles', load: () => import('./screens/profiles.js') },
  settings: { title: 'Ajustes', perm: 'settings', load: () => import('./screens/settings.js') }
};
let cleanup = null, renderToken = 0;

export function go(path) { location.hash = '#/' + path; }
window.pictomaru = { go };

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [name, ...rest] = raw.split('/');
  return { name: SCREENS[name] ? name : (raw ? 'home' : store.settings.home), params: rest.map(decodeURIComponent) };
}

export function applySettings() {
  const s = store.settings, root = document.documentElement;
  root.style.setProperty('--text-scale', s.textScale);
  root.style.setProperty('--cols', s.columns);
  root.classList.toggle('contrast', s.contrast);
  root.classList.toggle('reduce-motion', s.reduceMotion);
  const dark = s.theme === 'dark' || (s.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  root.classList.toggle('dark', dark && !s.contrast);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', s.contrast ? '#000000' : dark ? '#101626' : '#ffffff');
}

function renderShell() {
  const p = store.profile, role = auth.role;
  const chip = $('#profile-chip');
  chip.replaceChildren(h('span', { class: 'avatar', 'aria-hidden': 'true', text: p.avatar }), h('span', { class: 'chip-name', text: p.name }));
  chip.setAttribute('aria-label', 'Perfil activo: ' + p.name + '. Cambiar de perfil');
  const rb = $('#role-btn');
  const sp = SPACES[spaceOf(role)];
  rb.textContent = (role === 'profesional' ? ROLES.profesional.icon : sp.icon) + ' ' + (role === 'profesional' ? ROLES.profesional.label : sp.label) + ' ⇄';
  rb.setAttribute('aria-label', 'Espacio: ' + (role === 'profesional' ? ROLES.profesional.label : sp.label) + '. Pulsa para cambiar de espacio');
  rb.classList.toggle('active', role !== 'usuario');
  const locked = isLocked();
  document.documentElement.classList.toggle('locked', locked);
  $('#home-btn').disabled = locked;
  chip.disabled = locked;
  if (locked) rb.setAttribute('aria-label', 'Modo bloqueado. Introduce el PIN para salir');
}
// Modo bloqueado: la persona usuaria solo puede usar Comunicar, Pedir ayuda y ¿Dónde me duele?; un adulto sale con PIN.
const isLocked = () => !!store.settings?.locked && auth.role === 'usuario';
const LOCKED_ALLOWED = ['communicate', 'help', 'pain', 'spaces'];

async function route() {
  const token = ++renderToken;
  const { name, params } = parseHash();
  const def = SCREENS[name];
  if (isLocked() && !LOCKED_ALLOWED.includes(name)) { go('communicate'); return; }
  // Módulos ocultos para este perfil: solo los ve familia/profesional.
  if (auth.role === 'usuario' && !isLocked() && store.settings.hiddenModules.includes(name)) { go('home'); return; }
  const perm = def.perm || def.sub?.[params[0]];
  if (perm && !auth.can(perm)) {
    const ok = await requestRole(perm);
    if (!ok) { if (token === renderToken) go('home'); return; }
  }
  try { cleanup?.(); } catch { /* nada */ }
  cleanup = null; stopScanner(); speech.stop();
  const main = $('#main');
  const mod = await def.load();
  if (token !== renderToken) return;
  main.replaceChildren();
  main.dataset.screen = name;
  $('#back-btn').hidden = name === 'home' || name === 'welcome' || name === 'spaces' || (isLocked() && name === 'communicate');
  setLang(store.settings?.lang);
  $('#screen-title').textContent = t(def.title);
  document.title = t(def.title) + ' · PICTOMARU';
  cleanup = mod.render(main, params) || null;
  renderShell();
  // Foco al título para lectores de pantalla tras cambiar de pantalla.
  requestAnimationFrame(() => (main.querySelector('.page-title') || $('#screen-title')).focus({ preventScroll: true }));
  main.scrollTop = 0; window.scrollTo(0, 0);
  const face = store.settings.face;
  if (store.settings.scan || (face.on && face.mode === 'switch' && !perm)) startScanner(main, store.settings.scanMs);
  syncFace({ screen: name, adult: !!perm });
}

// Control con la cara y los ojos: solo se carga si el perfil lo usa.
let faceMod = null;
function syncFace(where) {
  if (faceMod) return void faceMod.then(m => m.sync(where));
  if (store.settings?.face?.on) { faceMod = import('./core/facecontrol.js'); faceMod.then(m => m.sync(where)).catch(e => { console.warn(e); faceMod = null; }); }
}

// Accesos directos de Android («Pedir ayuda», «Comunicar»): al abrir la app desde uno se va a esa pantalla.
const SHORTCUT_ROUTES = ['help', 'communicate'];
function installShortcuts() {
  if (!(isNative() && hasPlugin('ApkInstaller'))) return;
  const P = plugin('ApkInstaller');
  const open = r => { if (SHORTCUT_ROUTES.includes(r) && store.meta?.profiles?.length) location.hash = '#/' + r; };
  P.getLaunchRoute?.().then(r => open(r?.route)).catch(() => {});
  P.addListener?.('route', e => open(e?.route));
}

// Etiquetas NFC: abren una pantalla del alumno o dicen una frase (ver core/nfctags.js). Las secciones ocultas y el modo
// bloqueado se respetan, porque se entra por la misma ruta que tocando el botón.
export async function openTag(uri) {
  const { parseTag, tagRoute } = await import('./core/nfctags.js'), tag = parseTag(uri);
  if (!tag || !store.meta?.profiles?.length || !store.data) return false;
  if (tag.kind === 'say') { speech.speak(tag.text, store.settings); toast('🔊 ' + tag.text); store.log('etiqueta', tag.text); return true; }
  const to = tagRoute(tag, store.data); if (!to) { toast('Esta etiqueta abre «' + (tag.name || 'algo') + '», que no está en el perfil de ' + store.profile.name + '.', 'warn'); return false; }
  if (location.hash === '#/' + to) route(); else go(to);
  return true;
}
function installTags() {
  if (!(isNative() && hasPlugin('NfcTags'))) return;
  const P = plugin('NfcTags');
  P.getLaunchTag?.().then(r => r?.uri && openTag(r.uri)).catch(() => {});
  P.addListener?.('tag', e => openTag(e?.uri));
}

// Pide entrar como familia/profesional cuando una acción lo requiere.
let pendingRole = null;   // solo puede haber un diálogo de PIN abierto
export async function requestRole(perm, only = null) {
  if (perm && auth.can(perm)) return true;
  pendingRole?.(false);
  if (!auth.anyPin() && !only) {
    const ok = await modal('Modo familia o profesional', h('div', {},
      h('p', { text: 'Esta sección es para familias y profesionales. Todavía no has configurado ningún PIN.' }),
      h('p', { class: 'muted', text: 'Puedes entrar ahora y crear un PIN en Ajustes → Roles y PIN para que la persona usuaria no modifique la configuración por error.' })),
      [{ label: 'Cancelar', value: false }, { label: 'Entrar como familia', value: true, kind: 'primary' }]);
    if (ok) { auth.enterWithoutPin(); renderShell(); }
    return ok && (!perm || auth.can(perm));
  }
  const roles = (only || Object.keys(ROLES)).filter(r => r !== 'usuario' && auth.hasPin(r));
  if (!roles.length) return false;
  let role = roles[0];
  const err = h('p', { class: 'error', role: 'alert' });
  const input = h('input', { type: 'password', inputmode: 'numeric', pattern: '[0-9]*', maxlength: 8, autocomplete: 'off', 'aria-label': 'PIN', name: 'pin', class: 'pin-input' });
  const roleSel = roles.length > 1 ? h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Rol' }, roles.map(r => {
    const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(r === role), text: ROLES[r].icon + ' ' + ROLES[r].label,
      onclick: () => { role = r; roleSel.querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', String(x === b))); } });
    return b; })) : h('p', { text: 'Rol: ' + ROLES[role].icon + ' ' + ROLES[role].label });
  return new Promise(resolve => {
    const dlg = h('dialog', { class: 'modal', 'aria-labelledby': 'pin-title' });
    const title = only ? 'PIN del espacio ' + (role === 'familia' ? 'de la familia' : 'del profesorado') : 'Introduce el PIN';
    const form = h('form', {}, h('h2', { id: 'pin-title', text: title }), roleSel, input, err,
      h('div', { class: 'modal-actions' }, h('button', { type: 'button', class: 'btn', text: 'Cancelar', onclick: () => done(false) }), h('button', { type: 'submit', class: 'btn primary', text: 'Entrar' })));
    form.onsubmit = async e => {
      e.preventDefault();
      const r = await auth.unlock(role, input.value);
      if (!r.ok) { err.textContent = r.error; input.value = ''; input.focus(); return; }
      if (perm && !auth.can(perm)) { err.textContent = 'El rol ' + ROLES[role].label + ' no tiene permiso para esta sección.'; return; }
      done(true);
    };
    dlg.addEventListener('cancel', e => { e.preventDefault(); done(false); });
    dlg.append(form); document.body.append(dlg); dlg.showModal(); input.focus();
    pendingRole = done;
    function done(v) { if (pendingRole === done) pendingRole = null; if (!dlg.isConnected) return; dlg.close(); dlg.remove(); renderShell(); resolve(v); }
  });
}

async function profileSwitcher() {
  const list = h('div', { class: 'profile-pick' }, store.meta.profiles.map(p =>
    h('button', { type: 'button', class: 'profile-card' + (p.id === store.meta.active ? ' current' : ''), 'aria-current': p.id === store.meta.active ? 'true' : null,
      onclick: async () => { dlgClose(); if (p.id !== store.meta.active) { await store.switchProfile(p.id); toast('Perfil: ' + p.name); } } },
    h('span', { class: 'avatar big', text: p.avatar, 'aria-hidden': 'true' }), h('span', { text: p.name }))));
  let dlgClose;
  const pr = modal('¿Quién usa PICTOMARU?', h('div', {}, list,
    h('button', { type: 'button', class: 'btn ghost', text: '⚙️ Gestionar perfiles', onclick: () => { dlgClose(); go('profiles'); } })),
    [{ label: 'Cerrar', value: null }]);
  dlgClose = () => document.querySelector('dialog.modal')?.querySelector('.modal-actions button')?.click();
  await pr;
}

// Pantalla de desbloqueo cuando los datos del dispositivo están protegidos con contraseña.
async function unlockScreen(meta) {
  return new Promise(resolve => {
    const err = h('p', { class: 'error', role: 'alert' });
    const pw = h('input', { type: 'password', autocomplete: 'current-password', class: 'pin-input', style: { letterSpacing: 'normal', fontSize: '1.3rem' }, 'aria-label': 'Contraseña' });
    const form = h('form', { class: 'card stack', style: { maxWidth: '520px', margin: '40px auto' } },
      h('img', { src: 'icon.svg', alt: '', width: 72, height: 72, style: { justifySelf: 'center' } }),
      h('h1', { class: 'page-title', tabindex: '-1', text: 'Datos protegidos' }),
      h('p', { text: 'Introduce la contraseña de este dispositivo para abrir PICTOMARU.' }), pw, err,
      h('button', { type: 'submit', class: 'btn primary big', text: 'Abrir' }),
      h('details', {}, h('summary', { text: '¿Has olvidado la contraseña?' }),
        h('p', { class: 'muted', text: 'Sin la contraseña no es posible recuperar los datos. Puedes borrarlo todo y restaurar después una copia de seguridad exportada.' }),
        h('button', { type: 'button', class: 'btn danger', text: 'Borrar todos los datos de PICTOMARU', onclick: async () => {
          if (!confirm('Se borrarán TODOS los datos de PICTOMARU de este dispositivo. ¿Continuar?')) return;
          for (const k of await db.keys()) await db.del(k);
          location.reload();
        } })));
    form.onsubmit = async e => {
      e.preventDefault(); err.textContent = 'Comprobando…';
      const r = await vault.unlock(meta, pw.value);
      if (r.ok) { form.remove(); resolve(); } else { err.textContent = r.error; pw.value = ''; pw.focus(); }
    };
    $('#main').replaceChildren(form); $('#screen-title').textContent = 'PICTOMARU'; pw.focus();
  });
}

const openedAt = (location.hash.replace(/^#\/?/, '').split('/')[0] || '');   // pantalla con la que se abrió la app
async function boot() {
  try {
    const rawMeta = await db.get('meta');
    if (vault.enabled(rawMeta)) await unlockScreen(rawMeta);
    await store.init();
    // Si la app se cerró mientras cifraba o descifraba los datos, se termina ahora en segundo plano.
    vault.resume(store).then(done => { if (done) toast('Se ha terminado el cambio de protección que quedó a medias.'); }).catch(e => { console.warn(e); toast('No se pudo terminar el cambio de protección. Se intentará otra vez al volver a abrir.', 'warn'); });
  } catch (e) {
    console.error(e);
    $('#main').replaceChildren(h('div', { class: 'card error-card' }, h('h1', { text: 'No se pudo abrir el almacenamiento' }),
      h('p', { text: 'PICTOMARU necesita almacenamiento local para guardar los datos. Comprueba que no estás en modo privado y que hay espacio libre.' }),
      h('p', { class: 'muted', text: String(e?.message || e) })));
    return;
  }
  await loadBundled();
  applySettings();
  store.onChange(() => { applySettings(); route(); });
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applySettings);
  $('#back-btn').onclick = () => (history.length > 1 ? history.back() : go('home'));
  $('#home-btn').onclick = () => go('home');
  $('#profile-chip').onclick = profileSwitcher;
  // Cambiar de espacio: se sale del espacio de adulto (habrá que volver a poner el PIN) y se elige quién la usa.
  $('#role-btn').onclick = async () => {
    if (isLocked()) { if (await requestRole()) { toast('Espacio: ' + ROLES[auth.role].label); go('home'); } return; }
    if (auth.role !== 'usuario') auth.lock();
    if (isLocked()) { toast('Modo bloqueado'); go('communicate'); return; }   // tablet bloqueada: vuelve a comunicar
    go('spaces');
  };
  let lastRole = auth.role;
  document.addEventListener('pictomaru:role', () => {
    renderShell();
    queueMicrotask(() => { lastRole = auth.role; });
    // Si se sale del modo familia/profesional (manual o por inactividad) en una pantalla protegida, volver al inicio.
    const { name, params } = parseHash(), def = SCREENS[name], perm = def.perm || def.sub?.[params[0]];
    if (perm && !auth.can(perm) && !pendingRole) go(auth.role === 'usuario' && lastRole !== 'usuario' ? 'spaces' : 'home');
    else if (isLocked() && !LOCKED_ALLOWED.includes(name)) go('communicate');
    else if (name === 'home' || name === '') route();   // el buscador de acciones solo se ve en modo familia/profesional
    // Primera vez como familia o profesional en esta tablet: visita guiada.
    if (auth.role !== 'usuario' && !tourDone()) setTimeout(() => { if (auth.role !== 'usuario' && !document.querySelector('dialog[open]')) startTour(); }, 700);
  });
  setInterval(() => auth.role, 30000); // comprueba la inactividad aunque no se toque la pantalla
  // Con los datos protegidos, si la app pasa más de 15 minutos en segundo plano se vuelve a pedir la contraseña.
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') hiddenAt = Date.now();
    else if (store.meta?.vault && hiddenAt && Date.now() - hiddenAt > 15 * 60000) location.reload();
  });
  document.addEventListener('pictomaru:toast', e => toast(e.detail.msg, e.detail.kind));
  // Subtítulos: muestra en grande lo que dice la voz (personas sordas o con hipoacusia, entornos ruidosos).
  let capTimer;
  document.addEventListener('pictomaru:spoken', e => {
    if (!store.settings?.captions) return;
    const c = $('#caption'); c.textContent = e.detail.text; c.hidden = false;
    clearTimeout(capTimer); capTimer = setTimeout(() => (c.hidden = true), Math.min(9000, 2500 + e.detail.text.length * 70));
  });
  document.addEventListener('pictomaru:save-error', () => toast('No se pudieron guardar los cambios: el almacenamiento está lleno o no disponible.', 'error'));
  window.addEventListener('hashchange', route);
  onBackButton(() => {
    const open = document.querySelector('dialog[open]');
    if (open) { open.dispatchEvent(new Event('cancel', { cancelable: true })); return; }   // cerrar diálogo
    if (parseHash().name === 'home') { minimizeApp(); return; }                          // en inicio: minimizar sin perder el estado
    if (history.length > 1) history.back(); else go('home');
  });
  $('#app-version').textContent = 'v' + APP_VERSION + (isNative() ? ' · Android' : '');
  await route();
  startInAppReminders();
  const offerUpdate = async up => {
    if (parseHash().name === 'home') route();
    if (offerUpdate.shown === up.version || store.meta.firstRun && !store.meta.onboarded) return;
    offerUpdate.shown = up.version;
    const r = await modal('Hay una versión nueva', h('div', { class: 'stack' }, h('p', { text: 'PICTOMARU ' + up.version + ' está disponible (tienes la ' + APP_VERSION + ').' }),
      h('p', { class: 'muted', text: 'Se descarga y Android te pedirá confirmar la instalación. Los datos se conservan.' })),
      [{ label: 'Más tarde', value: null }, { label: '⬇️ Actualizar ahora', value: 'ok', kind: 'primary' }]);
    if (r !== 'ok') return;
    const bar = h('div', { class: 'toast', role: 'status', style: { position: 'fixed', bottom: '16px', left: '50%', transform: 'translateX(-50%)', zIndex: 9999 }, text: 'Descargando la actualización…' });
    document.body.append(bar);
    try {
      const res = await installUpdate(up.url, pct => { if (pct >= 0) bar.textContent = 'Descargando la actualización… ' + pct + ' %'; });
      if (res.mode === 'permission') toast('Activa «Permitir de esta fuente» para PICTOMARU, vuelve y pulsa otra vez «Actualizar ahora».', 'warn');
      offerUpdate.shown = res.mode === 'permission' ? null : offerUpdate.shown;
    } catch (e) { toast(e.message || 'No se pudo descargar la actualización.', 'error'); offerUpdate.shown = null; }
    finally { bar.remove(); }
  };
  installAudioUnlock();
  installShortcuts(); installTags();
  import('./core/linknotify.js').then(m => m.init()).catch(() => {});
  import('./core/widget.js').then(m => m.init()).catch(() => {});
  // Desde la 1.33 la voz natural no va dentro de la APK (para que instalar y actualizar sea rápido). Quien la usaba
  // puede descargarla con un toque; mientras tanto se usa la voz de la tablet.
  import('./core/piper.js').then(async m => {
    if (!String(store.settings.voice || '').startsWith('piper') || store.meta.voiceMovedAsked || (await m.piperAvailable()) || !(await m.piperDownloadable())) return;
    store.meta.voiceMovedAsked = true; await store.saveMeta();
    const r = await modal('La voz natural se descarga aparte', h('div', { class: 'stack' },
      h('p', { text: 'Para que PICTOMARU se descargue y se actualice mucho más rápido, la voz natural con IA ya no va dentro de la app.' }),
      h('p', { text: 'Se descarga una sola vez (' + m.VOICE_MB + ' MB, mejor con wifi) y después funciona sin internet. Mientras tanto se usa la voz de la tablet.' })),
      [{ label: 'Más tarde', value: null }, { label: '⬇️ Descargar la voz', value: 'ok', kind: 'primary' }]);
    if (r !== 'ok') { toast('Puedes descargarla cuando quieras en Ajustes → Voz.'); return; }
    const bar = h('div', { class: 'toast', role: 'status', style: { position: 'fixed', bottom: '16px', left: '50%', transform: 'translateX(-50%)', zIndex: 9999 }, text: 'Descargando la voz natural…' });
    document.body.append(bar);
    try { await m.piperDownload(p => { bar.textContent = 'Descargando la voz natural… ' + p + ' %'; }); toast('Voz natural descargada. Ya funciona sin internet.'); }
    catch (e) { toast((e.message || 'No se pudo descargar la voz.') + ' Inténtalo en Ajustes → Voz.', 'error'); }
    finally { bar.remove(); }
  }).catch(() => {});
  // ¿Se cerró la app la última vez mientras trabajaba la IA? (falta de memoria) → se avisa y se usa menos memoria.
  import('./core/ai.js').then(async m => {
    if (!(await m.checkCrash())) return;
    await modal('La IA necesitó más memoria', h('div', { class: 'stack' },
      h('p', { text: 'La última vez, la tablet se quedó sin memoria mientras trabajaba el Asistente IA y PICTOMARU tuvo que volver a abrirse. No se ha perdido nada.' }),
      h('p', { text: 'A partir de ahora el asistente usa el modo de poca memoria. Antes de usarlo, cierra las demás apps abiertas en la tablet.' })),
      [{ label: 'Entendido', value: 'ok', kind: 'primary' }]);
  }).catch(() => {});
  // Vínculo casa-cole: sincroniza en segundo plano y avisa de las novedades.
  import('./core/sync.js').then(m => { m.startSync(); m.onSync(notes => { for (const n of notes.slice(0, 3)) toast((store.meta.profiles.length > 1 ? n.profile + ': ' : '') + n.text); if (notes.length && parseHash().name === 'home') route(); }); }).catch(() => {});
  import('./core/updates.js').then(m => m.loadBuildInfo()).catch(() => {});
  autoCheck(offerUpdate).catch(() => {});
  setTimeout(() => speech.warmup(store.settings).catch(() => {}), 2500);
  if (isNative() && hasPlugin('App')) plugin('App').addListener('resume', () => autoCheck(offerUpdate, { minGapMs: 3600e3 }).catch(() => {}));
  if (isNative()) syncReminders(true);
  if (store.meta.firstRun && !store.meta.onboarded) go('welcome');
  // Al abrir la app se elige quién la usa (salvo que la tablet sea solo del alumno o se abra desde un acceso directo).
  else if (startSpace() === 'ask' && ['', 'home'].includes(openedAt) && !isLocked()) go('spaces');
  if (store.meta.migratedCount) { toast('Se han recuperado los datos de la versión anterior (' + store.meta.migratedCount + ' perfil/es).'); delete store.meta.migratedCount; store.saveMeta(); }
  if (!isNative() && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('./sw.js').catch(() => {});
  document.documentElement.classList.add('ready');
}
boot();
