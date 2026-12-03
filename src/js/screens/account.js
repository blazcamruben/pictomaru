// Cuenta vinculada, opcional. Quien no la configure sigue usando la app como hasta ahora.
import { h, pageHeader, field, toast, select } from '../core/ui.js';
import { store } from '../core/store.js';
import { db } from '../core/db.js';
import { micButton } from '../core/dictation.js';
import { drawQr } from '../core/qr.js';
import { accountServer, looksLikeServiceRole } from '../core/account-config.js';
import { createAccountClient, signUp, signInPassword, sessionFromToken, jwtSub } from '../core/account-api.js';
import { beginGoogle } from '../core/account-auth.js';
import { buildAccountQr, normalizeTyped, parseAccountQr, formatTyped } from '../core/account-link.js';
import { generateIdentity, newDek, wrapDek, wrapRecovery, newRecoveryCode, dekToText, dekFromText } from '../core/account-crypto.js';

const PENDING = 'pm-account-pending-qr';

export function openAccountFromQr(text) {
  if (!parseAccountQr(text)) { toast('Ese QR de cuenta no es válido.', 'error'); return false; }
  try { sessionStorage.setItem(PENDING, String(text).trim()); } catch { /* la pantalla lo pedirá a mano */ }
  location.hash = '#/account';
  toast('Entra con tu cuenta para aceptar la invitación.');
  return true;
}

function redraw() { location.hash = '#/account'; window.dispatchEvent(new HashChangeEvent('hashchange')); }

export function render(root) {
  const alert = h('p', { role: 'alert' });
  const slot = h('div', { class: 'stack' });
  const show = msg => { alert.textContent = msg || ''; };
  root.append(pageHeader('Cuenta', 'Opcional. Sin cuenta, la app sigue igual que hasta ahora.'), alert, slot);
  const srv = accountServer(store.meta);
  if (!srv) { slot.append(setupCard(show)); return; }
  slot.append(authCard(srv, show));
  db.get('accountSession').then(session => {
    if (!session?.accessToken || (session.expiresAt && session.expiresAt < Date.now())) return;
    slot.replaceChildren(hub(srv, session, show));
  }).catch(() => {});
}

function setupCard(show) {
  const url = h('input', { type: 'url', class: 'text', inputmode: 'url', autocomplete: 'off', spellcheck: 'false' });
  const key = h('input', { type: 'password', class: 'text', autocomplete: 'off', spellcheck: 'false' });
  url.value = store.meta.account?.url || '';
  return h('section', { class: 'card stack' },
    h('h2', { text: 'Sin servidor de cuentas' }),
    h('p', { text: 'Puedes seguir sin cuenta. Si tu familia ha preparado un proyecto, pega su dirección y la clave anónima. La clave de servicio no se acepta y no hace falta para usar la app.' }),
    field('Dirección (https://….supabase.co)', url),
    field('Clave anónima', key),
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn primary', text: 'Guardar servidor', onclick: async () => {
        if (looksLikeServiceRole(key.value)) { show('Esa clave es de servicio. En la app solo va la clave anónima.'); return; }
        const next = accountServer({ account: { url: url.value.trim(), key: key.value.trim() } });
        if (!next) { show('Revisa la dirección y la clave anónima. Sin ellas puedes seguir sin cuenta.'); return; }
        store.meta.account = { url: next.url, key: next.key }; await store.saveMeta(); show(''); redraw();
      } }),
      h('button', { type: 'button', class: 'btn', text: 'Seguir sin cuenta', onclick: () => { location.hash = '#/home'; } })));
}

function authCard(srv, show) {
  const email = h('input', { type: 'email', class: 'text', autocomplete: 'username', spellcheck: 'false' });
  const pass = h('input', { type: 'password', class: 'text', autocomplete: 'current-password' });
  const name = h('input', { type: 'text', class: 'text', maxlength: 80, autocomplete: 'name' });
  const kind = select([['familia', 'Familia'], ['profesor', 'Profesorado'], ['profesional', 'Profesional']], 'familia', { 'aria-label': 'Tipo de cuenta' });
  const enter = async mode => {
    show('');
    if (!email.value.includes('@') || pass.value.length < 8) { show('Escribe un correo y una contraseña de al menos 8 caracteres.'); return; }
    const data = mode === 'up'
      ? await signUp({ ...srv, email: email.value.trim(), password: pass.value })
      : await signInPassword({ ...srv, email: email.value.trim(), password: pass.value });
    if (!data.ok) { show(data.error || 'No se pudo entrar.'); return; }
    const session = sessionFromToken(data);
    if (!session) { show('Revisa el correo y confirma la cuenta antes de entrar.'); return; }
    await db.set('accountSession', session);
    if (mode === 'up') {
      const client = createAccountClient({ ...srv, session });
      const created = await client.rpc('pm_create_account', { _kind: kind.value, _display_name: name.value.trim() || email.value.split('@')[0], _locale: 'es' });
      if (created.ok === false) { show(created.error || 'Entras, pero la cuenta no se ha creado.'); return; }
    }
    show(''); redraw();
  };
  return h('section', { class: 'card stack' },
    h('h2', { text: 'Entrar' }),
    h('p', { text: 'El registro es opcional. El alumnado no necesita correo: usa su tablet como hasta ahora.' }),
    field('Correo', email), field('Contraseña', pass), field('Tu nombre', name), field('Tipo de cuenta', kind),
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn primary', text: 'Crear cuenta', onclick: () => enter('up') }),
      h('button', { type: 'button', class: 'btn', text: 'Entrar', onclick: () => enter('in') }),
      h('button', { type: 'button', class: 'btn', text: 'Continuar con Google', onclick: async () => {
        const url = await beginGoogle(srv);
        const a = h('a', { href: url, target: '_blank', rel: 'noopener' });
        a.click();
      } }),
      h('button', { type: 'button', class: 'btn', text: 'Seguir sin cuenta', onclick: () => { location.hash = '#/home'; } })));
}

function hub(srv, session, show) {
  const client = createAccountClient({ ...srv, session });
  const box = h('div', { class: 'stack' });
  const studentName = h('input', { type: 'text', class: 'text', maxlength: 40 });
  studentName.value = store.profile?.name || '';
  const purpose = select([['familia', 'Familia'], ['profesor', 'Profesorado'], ['profesional', 'Profesional'], ['dispositivo_alumno', 'Tablet del alumno']], 'familia', { 'aria-label': 'Para quién es la invitación' });
  const typed = h('input', { type: 'text', class: 'text', maxlength: 80, autocapitalize: 'characters', spellcheck: 'false', autocomplete: 'off' });
  const qrBox = h('div', { class: 'stack' });
  box.append(
    h('section', { class: 'card stack' }, h('h2', { text: 'Ficha' }),
      field('Nombre que verá la familia', studentName),
      h('button', { type: 'button', class: 'btn primary', text: 'Crear ficha en la cuenta', onclick: () => createStudent(client, jwtSub(session.accessToken), studentName.value, show) })),
    h('section', { class: 'card stack' }, h('h2', { text: 'Invitar' }),
      h('p', { text: 'El código caduca a los 5 minutos y solo sirve una vez. El QR no lleva el nombre.' }),
      field('Para quién es', purpose),
      h('button', { type: 'button', class: 'btn', text: 'Crear invitación', onclick: () => invite(client, purpose.value, qrBox, show) }),
      qrBox),
    h('section', { class: 'card stack' }, h('h2', { text: 'Aceptar una invitación' }),
      field('Código dictado', typed, 'También puedes dictarlo.'),
      h('div', { class: 'row' }, micButton(typed),
        h('button', { type: 'button', class: 'btn primary', text: 'Canjear código', onclick: () => redeem(client, typed.value, show) }))),
    h('section', { class: 'card stack', id: 'account-requests' }, h('h2', { text: 'Solicitudes' }), h('p', { class: 'muted', text: 'Cargando…' })),
    h('button', { type: 'button', class: 'btn', text: 'Cerrar sesión en esta tablet', onclick: async () => { await db.del('accountSession'); redraw(); } }),
    h('button', { type: 'button', class: 'btn', text: 'Seguir sin cuenta', onclick: () => { location.hash = '#/home'; } }));
  loadOverview(client, box, show);
  const pending = (() => { try { return sessionStorage.getItem(PENDING) || ''; } catch { return ''; } })();
  if (pending) { try { sessionStorage.removeItem(PENDING); } catch { /* nada */ } const info = parseAccountQr(pending); if (info) redeem(client, info.token, show); }
  return box;
}

async function keysOf() { return (await db.get('accountKeys')) || {}; }
async function saveKeys(all) { await db.set('accountKeys', all); }

async function createStudent(client, accountId, name, show) {
  const clean = name.trim();
  if (!clean) { show('Escribe el nombre de la ficha.'); return; }
  if (!accountId) { show('La sesión no tiene identificador. Vuelve a entrar.'); return; }
  const created = await client.rpc('pm_create_student', { _display_name: clean });
  if (!created.ok) { show(created.error || 'No se pudo crear la ficha.'); return; }
  const ident = await generateIdentity();
  const dek = newDek();
  const recovery = newRecoveryCode();
  const wrapped = await wrapDek(dek, ident.publicKey);
  const rec = await wrapRecovery(dek, recovery.raw);
  const own = await client.rpc('pm_put_key_wrap', { _student: created.student_id, _dek_version: created.dek_version, _wrap_kind: 'account', _account: accountId, _device: null, _wrapped: wrapped });
  if (own.ok === false) { show(own.error || 'La ficha existe, pero no se guardó tu clave.'); return; }
  const saved = await client.rpc('pm_put_key_wrap', { _student: created.student_id, _dek_version: created.dek_version, _wrap_kind: 'recovery', _account: null, _device: null, _wrapped: rec });
  if (saved.ok === false) { show(saved.error || 'No se guardó la recuperación.'); return; }
  const reg = await client.rpc('pm_register_device', { _student: created.student_id, _public_key: ident.publicKey, _label: 'Esta tablet' });
  const all = await keysOf();
  all[created.student_id] = { dek: dekToText(dek), privateKey: ident.privateKey, publicKey: ident.publicKey, dekVersion: created.dek_version };
  await saveKeys(all);
  await store.updateProfileData(store.meta.active, d => {
    d.accountLink = { studentId: created.student_id, publicCode: created.public_code, status: 'active', role: 'familia', dekVersion: created.dek_version, deviceId: reg.device_id || '', legacyRetired: false, cursor: 0, overflow: false, outbox: [] };
  });
  show('Apunta este código de recuperación. No se vuelve a mostrar: ' + recovery.text);
}

async function invite(client, purpose, qrBox, show) {
  const link = store.data?.accountLink;
  if (!link?.studentId) { show('Crea primero la ficha en la cuenta.'); return; }
  const r = await client.rpc('pm_create_link_token', { _student: link.studentId, _purpose: purpose });
  if (!r.ok) { show(r.error || 'No se pudo crear la invitación.'); return; }
  let payload = '';
  try { payload = buildAccountQr({ token: r.token, publicCode: r.student_public_code || link.publicCode, purpose, expiresAt: r.expires_at }); }
  catch { show('La invitación no cabe en un QR.'); return; }
  const canvas = h('canvas', { role: 'img', 'aria-label': 'Código QR de invitación. Caduca en 5 minutos. No incluye el nombre.' });
  drawQr(canvas, payload, 8);
  const code = h('p', { class: 'muted', text: 'Código para dictar: ' + (r.typed || formatTyped(r.token)) });
  qrBox.replaceChildren(canvas, code);
  show('');
}

async function redeem(client, raw, show) {
  const token = /^[A-Za-z0-9_-]{43}$/.test(String(raw).trim()) ? String(raw).trim() : normalizeTyped(raw);
  if (!token) { show('El código no es válido. Si es un código PM-…, úsalo en Casa y cole.'); return; }
  const ident = await generateIdentity();
  const r = await client.rpc('pm_redeem_link_token', { _token: token, _device_public_key: ident.publicKey, _device_label: 'Esta tablet' });
  if (!r.ok) { show(r.error || 'No se pudo canjear.'); return; }
  const all = await keysOf();
  all[r.student_id] = { ...(all[r.student_id] || {}), privateKey: ident.privateKey, publicKey: ident.publicKey, dekVersion: all[r.student_id]?.dekVersion || 1 };
  await saveKeys(all);
  await store.updateProfileData(store.meta.active, d => {
    d.accountLink = { ...(d.accountLink || {}), studentId: r.student_id, status: r.status || 'pending', role: r.kind || 'familia', deviceId: r.device_id || '', dekVersion: d.accountLink?.dekVersion || 1, publicCode: d.accountLink?.publicCode || '', legacyRetired: !!d.accountLink?.legacyRetired, cursor: d.accountLink?.cursor || 0, overflow: !!d.accountLink?.overflow, outbox: d.accountLink?.outbox || [] };
  });
  show(r.status === 'active' ? 'Vinculación activa en esta tablet.' : 'Solicitud enviada. Quien cuida la ficha tiene que aceptarla.');
}

async function loadOverview(client, box, show) {
  const r = await client.rpc('pm_overview');
  const host = box.querySelector('#account-requests');
  if (!host) return;
  if (!r.ok) { host.replaceChildren(h('h2', { text: 'Solicitudes' }), h('p', { role: 'alert', text: r.error || 'No se pudieron cargar.' })); return; }
  const incoming = r.incoming || [];
  const devices = (r.devices || []).filter(d => !d.approved_at && !d.account_id);
  const requests = incoming.length ? incoming.map(item => h('div', { class: 'row' },
      h('span', { text: (item.account_name || 'Alguien') + ' pide acceso' }),
      h('button', { type: 'button', class: 'btn small primary', text: 'Aceptar', onclick: () => approve(client, item, r.devices || [], show) }),
      h('button', { type: 'button', class: 'btn small', text: 'Rechazar', onclick: async () => { const x = await client.rpc('pm_reject_membership', { _membership: item.membership_id }); show(x.ok ? 'Solicitud rechazada.' : (x.error || 'No se pudo rechazar.')); } }),
      h('button', { type: 'button', class: 'btn small', text: 'Revocar', onclick: async () => { const x = await client.rpc('pm_revoke_membership', { _membership: item.membership_id, _reason: '' }); show(x.ok ? 'Acceso revocado. La clave anterior deja de aceptarse en los envíos nuevos.' : (x.error || 'No se pudo revocar.')); } })))
    : [h('p', { class: 'muted', text: 'No hay solicitudes de otras cuentas.' })];
  const tablets = devices.map(d => h('div', { class: 'row' },
      h('span', { text: 'Tablet pendiente' }),
      h('button', { type: 'button', class: 'btn small primary', text: 'Aprobar tablet', onclick: async () => {
        const keys = await keysOf(); const mine = keys[d.student_id];
        if (mine?.dek && d.public_key) {
          const wrapped = await wrapDek(dekFromText(mine.dek), d.public_key);
          await client.rpc('pm_put_key_wrap', { _student: d.student_id, _dek_version: mine.dekVersion || 1, _wrap_kind: 'device', _account: null, _device: d.id, _wrapped: wrapped });
        }
        const x = await client.rpc('pm_approve_device', { _device: d.id });
        show(x.ok ? 'Tablet aprobada.' : (x.error || 'No se pudo aprobar.'));
      } })));
  host.replaceChildren(h('h2', { text: 'Solicitudes' }), ...requests, ...tablets);
}

async function approve(client, item, devices, show) {
  const keys = await keysOf();
  const mine = keys[item.student_id];
  const dev = devices.find(d => d.account_id === item.account_id && d.student_id === item.student_id && d.public_key);
  if (mine?.dek && dev) {
    const wrapped = await wrapDek(dekFromText(mine.dek), dev.public_key);
    const put = await client.rpc('pm_put_key_wrap', { _student: item.student_id, _dek_version: mine.dekVersion || 1, _wrap_kind: 'account', _account: item.account_id, _device: null, _wrapped: wrapped });
    if (put.ok === false) { show(put.error || 'No se pudo entregar la clave.'); return; }
  }
  const x = await client.rpc('pm_approve_membership', { _membership: item.membership_id });
  show(x.ok ? 'Invitación aceptada. Los datos ya cifrados con la clave anterior siguen siendo legibles para quien la tuvo.' : (x.error || 'No se pudo aceptar.'));
}
