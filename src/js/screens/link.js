// Apartado «Vínculo casa-cole»: une las tablets de un alumno (familia y profesorado) para que se sincronicen solas
// el cuaderno, la agenda, los mensajes y los materiales. Todo va cifrado con el código del vínculo.
import { withMic } from '../core/dictation.js';
import { h, pageHeader, toast, confirmDialog, modal, field, select, fmtDate } from '../core/ui.js';
import { store } from '../core/store.js';
import { auth, ROLES } from '../core/auth.js';
import { shareText } from '../core/native.js';
import { goalsTab, tasksTab, reportTab, photosTab, summaryTab } from './linkwork.js';
import { server, serverLabel, newCode, normCode, joinLink, leaveLink, emit, syncAll, onSync, deviceName, deviceId, rotateLink, okPub, packServer, okKey, setServer, testServer } from '../core/sync.js';
import { parsePayload, adoptServer, linkPayload } from '../core/qrscan.js';
import { migrationStatus, legacyStopped } from '../core/account-migrate.js';

let tab = '';
const QUICK = {
  cole: ['Hoy ha estado muy bien 😊', 'Ha tenido un día difícil; os cuento mañana', 'Necesitamos ropa de cambio 👕', 'Mañana hay excursión 🚌', 'Recordad traer el almuerzo 🍎', 'Se ha hecho una pequeña herida, ya está curada 🩹'],
  casa: ['Hoy ha dormido poco 😴', 'Viene un poco malito 🤒', 'Ha desayunado bien 🥣', 'Hoy le recoge otra persona', 'Esta tarde tiene médico', '¡Gracias! 🙏']
};
const ROLE_LABEL = { familia: '🏡 Familia', profesor: '🧑‍🏫 Profesorado', profesional: '🩺 Profesional' };

export function render(root) {
  const p = store.profile;
  const area = h('div', { class: 'stack' });
  root.append(pageHeader('Casa y cole', 'Familia y profesorado de ' + p.name + ' trabajando juntos: mensajes, tareas, parte del día, objetivos y fotos'));
  // La sincronización en segundo plano (cada minuto) no debe borrar lo que se está escribiendo: si hay algo a medias, solo
  // se actualiza la lista de mensajes; el resto se verá al enviar, guardar o cambiar de pestaña.
  let typing = false;
  area.addEventListener('input', () => { typing = true; });
  const off = onSync(() => {
    if (!document.body.contains(area)) return;
    if (!typing) return draw();
    const old = area.querySelector('.link-msgs'), link = store.data.link;
    if (old && link && !link.revoked) { const fresh = msgList(link); old.replaceWith(fresh); fresh.scrollTop = fresh.scrollHeight; if (link.unread) { link.unread = 0; store.save(); } sendRead(link); }
  });
  const tabs = h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Secciones del vínculo' });
  root.append(tabs, h('div', { style: { height: '12px' } }), area);
  async function draw() {
    const d = store.data, link = d.link, srv = server();
    const pendTasks = d.tasks.filter(t => !t.done).length;
    const list = [...(link ? [['mensajes', '💬 Mensajes' + (link.unread ? ' (' + link.unread + ')' : '')]] : [['vincular', '🔗 Vincular']]),
      ['tareas', '🏠 Tareas' + (pendTasks ? ' (' + pendTasks + ')' : '')], ['parte', '📋 Parte del día'], ['objetivos', '🎯 Objetivos'], ['fotos', '📷 Fotos'], ['resumen', '📊 Resumen'],
      ...(link ? [['materiales', '📦 Materiales'], ['ajustes', '⚙️ Vínculo']] : [])];
    if (!list.some(([k]) => k === tab)) tab = list[0][0];
    tabs.replaceChildren(...list.map(([k, l]) => h('button', { type: 'button', role: 'tab', id: 'linktab-' + k, 'aria-selected': String(tab === k), text: l, onclick: () => { tab = k; draw(); } })));
    typing = false; area.replaceChildren();
    area.setAttribute('role', 'tabpanel'); area.setAttribute('aria-labelledby', 'linktab-' + tab);
    if (link?.revoked) return area.replaceChildren(revokedCard(link));
    if (legacyStopped(d)) area.append(h('p', { class: 'muted', role: 'status', text: migrationStatus(d).text }));
    if (link && tab !== 'ajustes') area.append(miniStatus(link));
    const redraw = () => draw();
    ({
      vincular: () => area.append(startCard(), serverCard()),
      mensajes: () => { if (link.unread) { d.link.unread = 0; store.save(); } area.append(messagesCard(link)); sendRead(link); },
      tareas: () => tasksTab(area, redraw), parte: () => reportTab(area, redraw), objetivos: () => goalsTab(area, redraw), fotos: () => photosTab(area, redraw), resumen: () => summaryTab(area),
      materiales: () => area.append(materialsCard(link)),
      ajustes: () => area.append(statusCard(link, srv), codeCard(link), serverCard())
    })[tab]();
    if (!link && tab !== 'vincular') area.prepend(h('p', { class: 'muted', text: 'ℹ️ Esto se guarda en esta tablet. Al vincular las tablets de ' + p.name + ' (pestaña «Vincular»), también llegará a las demás.' }));
  }
  // Esta tablet ya no está en el vínculo (la han quitado, ha cambiado el código o ha terminado su acceso temporal).
  function revokedCard(link) {
    const why = { out: 'Otra tablet ha quitado esta del vínculo de ' + p.name + '.', qr: 'El vínculo de ' + p.name + ' ha cambiado de código y esta tablet no ha podido recibirlo.', expired: 'Ha terminado el acceso temporal de esta tablet al vínculo de ' + p.name + '.' }[link.revoked];
    return h('section', { class: 'card stack', 'aria-label': 'Vínculo cerrado' }, h('h2', { text: '🔒 Esta tablet ya no está vinculada' }),
      h('p', { text: why + ' Ya no recibe ni envía nada. Lo que ya tenía se queda en esta tablet.' }),
      h('p', { class: 'muted', text: 'Si tiene que seguir, pide a la familia o al profesorado que te enseñen el QR nuevo.' }),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn primary', text: '📷 Escanear el QR nuevo', onclick: () => joinByQR(null) }),
        h('button', { type: 'button', class: 'btn', text: 'Cerrar el vínculo en esta tablet', onclick: async () => { await leaveLink(store.meta.active); draw(); } })));
  }
  const badges = m => [m.ro ? '👀 solo ver' : '', m.until ? '⏳ hasta el ' + m.until.split('-').reverse().join('/') : '', okPub(m.pub) ? '' : '⚠️ versión antigua'].filter(Boolean).join(' · ');
  function miniStatus(link) {
    const n = link.members.length;
    if (link.me?.ro || link.me?.until) return h('div', { class: 'stack' }, h('p', { class: 'qr-limits', text: (link.me.ro ? '👀 Esta tablet solo puede ver lo del vínculo: lo que escribas aquí no se envía. ' : '') + (link.me.until ? '⏳ Acceso hasta el ' + link.me.until.split('-').reverse().join('/') + '.' : '') }), miniStatusRow(link, n));
    return miniStatusRow(link, n);
  }
  function miniStatusRow(link, n) {
    return h('div', { class: 'row link-mini', 'aria-label': 'Estado del vínculo' }, h('span', { class: 'muted grow', text: (link.error ? '⚠️ Sin sincronizar (' + link.error + ')' : '✅ Vinculado con ' + n + (n === 1 ? ' tablet' : ' tablets')) + (link.syncedAt ? ' · ' + fmtDate(link.syncedAt) : '') + (link.outbox.length ? ' · ' + link.outbox.length + ' por enviar' : '') }),
      h('button', { type: 'button', class: 'btn small', text: '🔄 Sincronizar ahora', onclick: async e => {
        e.currentTarget.disabled = true; const r = await syncAll(); toast(r.ok ? 'Sincronizado.' + (r.notes?.length ? ' ' + r.notes.length + ' novedades.' : '') : 'No se pudo sincronizar ahora.', r.ok ? 'ok' : 'warn'); draw(); } }));
  }
  // «Visto»: avisa a las demás tablets de que se han leído sus mensajes (solo la hora del último, sin contenido).
  function sendRead(link) {
    const last = link.msgs.filter(m => !m.mine).slice(-1)[0];
    if (!last || (link.readSent && link.readSent >= last.at)) return;
    store.data.link.readSent = last.at; store.save();
    emit(store.meta.active, 'read', { upTo: last.at }).catch(() => {});
  }

  function startCard() {
    const name = h('input', { class: 'text', maxlength: 40, value: deviceName() || ROLES[auth.role]?.label || '', 'aria-label': 'Nombre de esta tablet', placeholder: 'Ej.: Mamá, Tutora de 2.º B' });
    name.value = deviceName() || '';
    const code = h('input', { class: 'text', maxlength: 2000, 'aria-label': 'Código del vínculo', placeholder: 'PM-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false' });
    const go = async (c, info) => {
      if (!name.value.trim()) { name.focus(); return toast('Escribe cómo se llama esta tablet (por ejemplo «Mamá» o «Tutora»).', 'warn'); }
      try { await joinLink(store.meta.active, c, { name: name.value.trim(), role: auth.role, limits: { ro: info?.ro, until: info?.until, by: info?.by } }); toast('Vínculo activado.'); await syncAll(); draw(); }
      catch (e) { toast(e.message, 'error'); }
    };
    return h('div', { class: 'card stack' }, h('h2', { text: '🔗 Vincular las tablets de ' + p.name }),
      h('p', { text: 'Una tablet crea el vínculo y manda el código a las demás (por WhatsApp, por ejemplo). Las demás lo pegan aquí, en el perfil de ' + p.name + '. Desde ese momento se sincronizan solas cuando tienen internet.' }),
      field('Nombre de esta tablet (lo verán las demás)', name),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn big primary', text: '📷 Escanear el QR de otra tablet', onclick: () => joinByQR(name) }),
        h('button', { type: 'button', class: 'btn big', text: '➕ Crear un vínculo nuevo', onclick: async () => { await go(newCode()); if (store.data.link) offerQR(); } })),
      h('p', { class: 'muted', text: '📱 Lo más fácil: crea el vínculo en una tablet, pulsa «Mostrar QR» y escanéalo desde las demás. Quedan unidas en la ficha del mismo alumno.' }),
      h('h3', { text: 'O únete con un código' }), field('Código que te han enviado', code),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn big', text: '🔗 Unirme', onclick: async () => {
        const info = parsePayload(code.value), c = normCode(info?.code || code.value);
        if (!c) return toast('El código no es válido. Cópialo entero, con sus guiones.', 'error');
        if (!name.value.trim()) return go(c);
        try { if (await adoptServer(info?.server)) await go(c, info); } catch (e) { toast(e.message, 'error'); } } })),
      h('p', { class: 'muted', text: '🔒 Todo se cifra en la tablet con el código antes de salir: el servidor no puede leer las notas, la agenda ni los mensajes. Quien tenga el código puede leerlo todo: compártelo solo con la familia y el profesorado del alumno.' }),
      h('p', { class: 'muted', text: '⚠️ Desde el 16 de diciembre de 2026, ntfy.sh, el servicio que se usa por defecto, no admite envíos desde apps web como esta. Para que el vínculo funcione, configura antes un servidor propio de Supabase (gratuito) en ⚙️ Vínculo → Servidor del vínculo; los pasos están en la guía de uso.' }),
      h('p', { class: 'muted', text: '🌐 ntfy.sh guarda los mensajes cifrados 12 horas. Si una tablet pasa más tiempo sin internet, al volver las demás le reenvían los mensajes, el cuaderno, la agenda y las tareas recientes, en cuanto abran PICTOMARU. Las fotos y los materiales solo se guardan 3 horas.' }),
      h('p', { class: 'muted', text: migrationStatus(store.data).text }),
      h('a', { class: 'btn', href: '#/account', text: '👤 Cuenta vinculada (opcional)' }));
  }

  // Avisos con la app cerrada (solo en la app de Android).
  function notifyBox() {
    const box = h('div', { class: 'stack notify-box' });
    import('../core/linknotify.js').then(async ln => {
      if (!ln.available()) return box.replaceChildren(h('p', { class: 'muted', text: '🔔 Los avisos con la app cerrada solo funcionan en la app de Android.' }));
      const sw = (label, checked, onchange) => { const c = h('input', { type: 'checkbox', onchange }); c.checked = checked; return h('label', { class: 'switch' }, c, h('span', { class: 'switch-ui', 'aria-hidden': 'true' }), h('span', { text: label })); };
      const paint = () => box.replaceChildren(
        h('h3', { text: '🔔 Avisos' }),
        sw('Avisarme de las novedades aunque PICTOMARU esté cerrada', ln.isOn(), async e => {
          const ok = await ln.setOn(e.target.checked);
          if (!ok) { e.target.checked = false; return toast('Android no deja enseñar avisos. Actívalos en los ajustes de Android → Aplicaciones → PICTOMARU → Notificaciones.', 'warn'); }
          toast(e.target.checked ? 'Hecho. Android revisará cada 15 minutos más o menos si hay mensajes, tareas o partes del día nuevos.' : 'Avisos apagados.'); paint();
        }),
        ln.isOn() ? sw('Enseñar el texto de los mensajes en el aviso', store.meta.linkNotify?.text !== false, async e => { await ln.setOn(true, e.target.checked); }) : '',
        h('p', { class: 'muted', text: 'Avisa de mensajes, tareas, partes del día, fotos, informes y cambios de agenda de las otras tablets. Se lee y se descifra en esta tablet; en la pantalla de bloqueo solo pone «Novedades de casa y cole». Algunas marcas de Android retrasan los avisos para ahorrar batería.' }));
      paint();
    });
    return box;
  }
  function statusCard(link, srv) {
    const canManage = !link.me?.ro && !link.me?.until;
    const rotate = async (out, msg) => {
      if (!(await requireAdult())) return;
      if (!(await confirmDialog(out.length ? 'Quitar del vínculo' : 'Cambiar el código', msg, out.length ? 'Quitar' : 'Cambiar el código', true))) return;
      try {
        const r = await rotateLink(store.meta.active, out);
        toast('Hecho. ' + r.moved + (r.moved === 1 ? ' tablet sigue' : ' tablets siguen') + ' unidas con el código nuevo.' + (r.noKey.length ? ' ' + r.noKey.join(', ') + ' tiene una versión antigua: tendrá que escanear el QR nuevo.' : ''), r.noKey.length ? 'warn' : 'ok');
        draw();
      } catch (e) { toast(e.message, 'error'); }
    };
    const list = link.members.length ? h('div', { class: 'stack', role: 'list', 'aria-label': 'Tablets vinculadas' }, ...link.members.map(m => h('div', { class: 'list-item', role: 'listitem' },
      h('span', { class: 'grow' }, h('strong', { text: (ROLE_LABEL[m.role] || '📱') + ' ' + m.name }), badges(m) ? h('span', { class: 'muted', text: ' · ' + badges(m) }) : ''),
      canManage ? h('button', { type: 'button', class: 'btn small danger', 'aria-label': 'Quitar ' + m.name + ' del vínculo', text: 'Quitar', onclick: () => rotate([m.device], 'El vínculo cambiará de código y ' + m.name + ' dejará de recibir y enviar cosas de ' + p.name + '. Las demás tablets pasan solas al código nuevo. Lo que ' + m.name + ' ya tenía se queda en su tablet.') }) : ''))) : h('p', { text: 'Todavía no se ha unido ninguna otra tablet.' });
    return h('section', { class: 'card stack', 'aria-label': 'Detalles del vínculo' }, h('h2', { text: '✅ Vínculo activo' }),
      h('h3', { text: 'Tablets vinculadas' }), list,
      notifyBox(),
      canManage ? h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', text: '🔐 Cambiar el código', onclick: () => rotate([], 'Úsalo si el código o un QR ha llegado a quien no debía. Las tablets de la lista pasan solas al código nuevo; nadie más podrá entrar con el código o los QR antiguos.') })) : '',
      h('p', { class: 'muted', text: (link.syncedAt ? 'Última sincronización: ' + fmtDate(link.syncedAt) : 'Aún no se ha sincronizado.') + (link.outbox.length ? ' · Pendientes de enviar: ' + link.outbox.length : '') + ' · Servidor: ' + serverLabel(srv) }),
      link.error ? h('p', { class: 'error', text: 'No se pudo sincronizar: ' + link.error + '. Se volverá a intentar solo.' }) : '',
      h('p', { class: 'muted', text: 'Se sincronizan solas: las notas del cuaderno casa-cole, la agenda (las actividades nuevas, cambiadas o quitadas) y los mensajes. Con ntfy.sh, si una tablet pasa más de 12 horas sin internet, lo que le falte le llega cuando otra tablet del vínculo abra PICTOMARU; las fotos y los materiales de más de 3 horas hay que volver a mandarlos. Las fotos propias de la agenda no viajan; para eso usa «Enviar materiales».' }),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', text: '🔄 Sincronizar ahora', onclick: async e => {
        e.currentTarget.disabled = true; const r = await syncAll(); toast(r.ok ? 'Sincronizado.' + (r.notes?.length ? ' ' + r.notes.length + ' novedades.' : '') : 'No se pudo sincronizar ahora.', r.ok ? 'ok' : 'warn'); draw(); } })));
  }

  function msgList(link) {
    const list = h('div', { class: 'link-msgs', role: 'log', 'aria-label': 'Mensajes' }, link.msgs.length ? link.msgs.slice(-50).map(m => h('div', { class: 'link-msg' + (m.mine ? ' mine' : '') },
      h('div', { class: 'muted', text: (m.mine ? 'Tú' : (ROLE_LABEL[m.role] || '') + ' ' + m.from) + ' · ' + fmtDate(m.at) }), h('div', { text: m.text }))) : h('p', { class: 'muted', text: 'Sin mensajes todavía.' }));
    const lastMine = link.msgs.filter(m => m.mine).slice(-1)[0];
    const seenBy = lastMine ? link.members.filter(m => (link.reads || {})[m.device] >= lastMine.at).map(m => m.name) : [];
    if (lastMine && list.lastElementChild) list.append(h('p', { class: 'muted link-seen', text: seenBy.length ? '✓✓ Visto por ' + seenBy.join(', ') : '✓ Enviado' }));
    return list;
  }

  function messagesCard(link) {
    const list = msgList(link);
    const ta = h('textarea', { rows: 2, maxlength: 1000, 'aria-label': 'Escribe un mensaje', placeholder: 'Ej.: Hoy ha dormido poco. / Mañana hay excursión, traed gorra.' });
    const quick = h('div', { class: 'row quick-msgs', role: 'group', 'aria-label': 'Mensajes rápidos' }, QUICK[auth.role === 'familia' ? 'casa' : 'cole'].map(q => h('button', { type: 'button', class: 'btn small', text: q, onclick: () => { ta.value = q; ta.focus(); } })));
    const send = async () => {
      const text = ta.value.trim(); if (!text) return;
      try {
        const ev = await emit(store.meta.active, 'msg', { text, role: auth.role });
        store.data.link.msgs.push({ id: ev.id, at: ev.at, from: deviceName(), role: auth.role, text, mine: true }); store.save();
        ta.value = ''; draw();
      } catch (e) { toast(e.message, 'error'); }
    };
    setTimeout(() => { list.scrollTop = list.scrollHeight; }, 0);
    if (link.me?.ro) return h('section', { class: 'card stack', 'aria-label': 'Mensajes entre casa y el cole' }, h('h2', { text: '💬 Mensajes' }), list, h('p', { class: 'muted', text: '👀 Esta tablet solo puede ver: no puede enviar mensajes.' }));
    return h('section', { class: 'card stack', 'aria-label': 'Mensajes entre casa y el cole' }, h('h2', { text: '💬 Mensajes' }), list, quick, withMic(ta),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn primary', text: 'Enviar', onclick: send })),
      h('p', { class: 'muted', text: 'Para avisos del día a día. En una urgencia, llama por teléfono.' }));
  }

  function materialsCard(link) {
    const d = store.data;
    const KINDS = [['routine', '🪜 Rutinas', d.routines, x => x.emoji + ' ' + x.name], ['story', '📖 Historias sociales', d.stories, x => x.emoji + ' ' + x.title],
      ['category', '🗂️ Categorías del tablero', d.board.filter(c => !c.core), x => x.emoji + ' ' + x.name]];
    const checks = {};
    const pend = link.pending.map(pk => h('div', { class: 'list-item' }, h('span', { class: 'grow', text: '📦 De ' + (pk.from || 'otra tablet') + ' · ' + fmtDate(pk.at) + ' · ' + (pk.materials?.items?.length || 0) + ' materiales' }),
      h('button', { type: 'button', class: 'btn small primary', text: 'Añadir a este perfil', onclick: async () => {
        const parsed = store.parseMaterials(pk.materials);
        if (!parsed.ok) { toast(parsed.error, 'error'); return; }
        const r = await store.importMaterials(parsed); store.data.link.pending = store.data.link.pending.filter(x => x !== pk); store.save();
        toast('Añadidos ' + r.added + ', actualizados ' + r.updated + '.'); draw(); } }),
      h('button', { type: 'button', class: 'btn small', text: 'Descartar', onclick: () => { store.data.link.pending = store.data.link.pending.filter(x => x !== pk); store.save(); draw(); } })));
    return h('section', { class: 'card stack', 'aria-label': 'Materiales' }, h('h2', { text: '📦 Materiales' }),
      ...(pend.length ? [h('h3', { text: 'Recibidos' }), ...pend] : []),
      h('details', {}, h('summary', { text: 'Enviar materiales a las tablets vinculadas' }),
        h('div', { class: 'stack' }, ...KINDS.map(([k, label, list, lab]) => list.length ? h('fieldset', { class: 'stack' }, h('legend', { text: label }),
          ...list.map(x => { const c = h('input', { type: 'checkbox', value: x.id }); (checks[k] ||= []).push(c); return h('label', { class: 'check' }, c, h('span', { text: lab(x) })); })) : ''),
          h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn primary', text: '📤 Enviar lo marcado', onclick: async e => {
            const sel = {}; let n = 0; for (const [k, cs] of Object.entries(checks)) { sel[k] = cs.filter(c => c.checked).map(c => c.value); n += sel[k].length; }
            if (!n) return toast('Marca al menos un material.', 'warn');
            e.currentTarget.disabled = true;
            try { const materials = await store.exportMaterials(sel); await emit(store.meta.active, 'materials', { materials }); toast('Enviado. Las otras tablets lo verán en «Materiales recibidos».'); }
            catch (err) { toast(err.message, 'error'); }
            e.currentTarget.disabled = false;
          } })),
          h('p', { class: 'muted', text: 'Incluye sus fotos y audios (máximo ' + (server().kind === 'ntfy' ? '1,4 MB por envío; con ntfy.sh las demás tablets deben conectarse en las 3 horas siguientes para recibirlo' : '2,5 MB por envío') + '). Quien lo recibe decide si lo añade.' }))));
  }

  function codeCard(link) {
    if (link.me?.ro || link.me?.until) return h('section', { class: 'card stack', 'aria-label': 'Código del vínculo' }, h('h2', { text: '🔑 Acceso limitado' }),
      h('p', { class: 'muted', text: 'Esta tablet entró con un QR ' + (link.me.ro ? 'de solo ver' : 'temporal') + ': no puede enseñar el QR ni compartir el código. Para unir otra tablet, pídelo a la familia o al profesorado.' }),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn danger', text: 'Desvincular esta tablet', onclick: async () => {
        if (!(await confirmDialog('Desvincular', 'Esta tablet dejará de recibir cosas de ' + p.name + '. Lo ya recibido se queda.', 'Desvincular', true))) return;
        await leaveLink(store.meta.active); toast('Desvinculada.'); draw(); } })));
    const shown = h('code', { class: 'link-code', text: '•••••-•••••-•••••-•••••-•••••' });
    return h('section', { class: 'card stack', 'aria-label': 'Código del vínculo' }, h('h2', { text: '🔑 Código del vínculo' }),
      h('p', { class: 'muted', text: 'Para unir otra tablet (otro profesor, la otra casa…). Quien lo tenga puede leer todo lo del vínculo.' }), shown,
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn primary', text: '📱 Mostrar QR', onclick: async () => { if (!(await requireAdult())) return; offerQR(); } }),
        h('button', { type: 'button', class: 'btn', text: '👁️ Ver', onclick: async () => { if (!(await requireAdult())) return; shown.textContent = link.code; } }),
        h('button', { type: 'button', class: 'btn primary', text: '📤 Enviar el código', onclick: async () => {
          if (!(await requireAdult())) return;
          const pack = packServer(server());   // con servidor propio, el código lleva también sus datos
          const text = 'Código del vínculo de PICTOMARU para ' + p.name + ': ' + (pack ? linkPayload({ code: link.code, server: pack }) : link.code) + '\nEn PICTOMARU: perfil de ' + p.name + ' → 🔗 Casa y cole → Vincular → «Únete con un código». Puedes pegar este mensaje entero.';
          try { if (!(await shareText(text))) { await navigator.clipboard?.writeText(text); toast('Código copiado.'); } } catch (e) { if (e?.name !== 'AbortError') toast('No se pudo compartir.', 'error'); }
        } }),
        h('button', { type: 'button', class: 'btn danger', text: 'Desvincular esta tablet', onclick: async () => {
          if (!(await confirmDialog('Desvincular', 'Esta tablet dejará de recibir y enviar cosas de ' + p.name + '. Lo ya recibido se queda. Las demás tablets siguen vinculadas.', 'Desvincular', true))) return;
          await leaveLink(store.meta.active); toast('Desvinculada.'); draw(); } })));
  }
  // QR con el código y la ficha básica del alumno: uno para la tablet del alumno, otro para la familia y otro para el profesorado.
  async function offerQR() {
    const { showLinkQR } = await import('../core/qrscan.js');
    const prof = store.profile;
    const me = store.data.link.me || {};
    if (me.ro || me.until) return toast('Esta tablet tiene un acceso limitado: pide el QR a la familia o al profesorado.', 'warn');
    await showLinkQR({ code: store.data.link.code, name: prof.name, avatar: prof.avatar, ageGroup: prof.ageGroup, by: deviceId(), server: qrServer() }, prof.name);
  }
  // La clave antigua que no se pueda acortar no cabe en el QR: entonces hay que usar «Enviar el código».
  const qrServer = () => { const s = packServer(server()); if (s.length <= 96) return s; toast('La clave de este servidor no cabe en el QR. Usa «Enviar el código» para unir las demás tablets.', 'warn'); return ''; };
  // Escanear el QR de otra tablet: se une la ficha del mismo alumno, en el espacio que indique el QR.
  async function joinByQR(nameInput) {
    const { joinFromQR } = await import('../core/qrscan.js');
    if (await joinFromQR({ defaultName: nameInput?.value.trim() })) draw();
  }
  const requireAdult = async () => auth.role !== 'usuario' || (await import('../main.js')).requestRole('view-panel');

  // Servidor: ntfy.sh (por defecto, sin cuenta) o un proyecto propio de Supabase (dirección y clave pública).
  function serverCard() {
    const m = store.meta.sync || {};
    const url = h('input', { class: 'text', value: m.url || '', placeholder: 'https://xxxxxxxx.supabase.co', 'aria-label': 'Dirección del servidor' }); url.value = m.url || '';
    const key = h('input', { class: 'text', value: m.key || '', placeholder: 'sb_publishable_… o anon', 'aria-label': 'Clave pública del servidor' }); key.value = m.key || '';
    const body = h('div', { class: 'stack' },
      h('p', { text: 'Ahora se usa: ' + serverLabel(server()) + '.' }),
      h('p', { class: 'muted', text: 'ntfy.sh (sin cuenta) dejó de admitir envíos desde apps web el 16 de diciembre de 2026. Usa un proyecto gratuito de Supabase (instrucciones en la guía de uso), que además guarda los mensajes más tiempo. Lo que estaba pendiente de enviar saldrá al cambiar de servidor. Solo hay que escribirlo en una tablet: el QR y el código del vínculo se lo pasan a las demás (las que ya estaban unidas deben escanearlo otra vez; no pierden nada). Deja los campos vacíos para volver a ntfy.sh.' }),
      field('Dirección del proyecto de Supabase', url), field('Clave pública (publishable o anon)', key, 'Nunca pongas la clave secreta (sb_secret_… o service_role).'),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', text: 'Guardar servidor', onclick: async () => {
        if (!(await requireAdult())) return;
        const u = url.value.trim().replace(/\/+$/, ''), k = key.value.trim();
        if (u && !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(u)) return toast('La dirección debe ser como https://xxxx.supabase.co', 'error');
        if (u && !okKey(k)) return toast(/^sb_secret_/.test(k) || /service_role/.test(atobSafe(k.split('.')[1] || '')) ? 'Esa es la clave secreta. Usa la clave pública (publishable o anon).' : 'Falta la clave pública del proyecto, o no está completa.', 'error');
        if (u) { const problem = await testServer({ url: u, key: k }); if (problem) return toast(problem, 'error'); }
        await setServer(u, k); syncAll().catch(() => {});
        toast(u ? 'Servidor comprobado y guardado.' + (store.data.link ? ' Ahora enseña el QR a las demás tablets: les pasa también el servidor.' : '') : 'Se usará ntfy.sh.'); draw();
      } })));
    return h('details', { class: 'card' }, h('summary', { text: '🖧 Servidor del vínculo' }), body);
  }
  draw();
  return off;
}
function atobSafe(s) { try { return atob(s.replace(/-/g, '+').replace(/_/g, '/')); } catch { return ''; } }
