import { h, pageHeader, toast, field, select, confirmDialog } from '../core/ui.js';
import { store } from '../core/store.js';
import { isNative, plugin, hasPlugin } from '../core/native.js';
import { buildTag, TAG_SCREENS } from '../core/nfctags.js';

// Escribir etiquetas NFC (pegatinas) que abren una rutina, una historia o una pantalla, o dicen una frase.
export function render(root) {
  const d = store.data, P = isNative() && hasPlugin('NfcTags') ? plugin('NfcTags') : null; let gone = false, busy = false;
  const status = h('p', { class: 'lock-banner', role: 'status', text: 'Comprobando el NFC…' }), form = h('div', { class: 'card stack', hidden: true });
  root.append(pageHeader('Etiquetas NFC', 'Pegatinas que abren una rutina o dicen una frase al acercar la tablet'), status, form,
    h('div', { class: 'card stack' }, h('h2', { text: 'Cómo se usan' }), h('ul', {}, [
      'Pega una en la puerta del baño, el perchero o la mochila. Con la tablet encendida y desbloqueada, acércala a la pegatina: PICTOMARU se abre en lo que hayas elegido.',
      'Sirven las etiquetas NTAG213 o NTAG215. No uses tarjetas del banco, del transporte ni llaves.', 'El metal impide leerlas, salvo que sean etiquetas especiales para metal.',
      'La etiqueta solo guarda qué abrir o la frase, sin cifrar: no pongas el nombre completo, la dirección ni el teléfono.',
      'La rutina o la historia tiene que estar en el perfil abierto. Las etiquetas nunca abren los espacios de adultos.'].map(t => h('li', { text: t })))));
  async function check() {
    let s = null; try { s = P && await P.status(); } catch { /* sin NFC */ }
    if (gone) return;
    form.hidden = !s?.enabled; status.hidden = !!s?.enabled;
    status.textContent = !P ? 'Las etiquetas solo funcionan en la app de Android.' : !s?.available ? 'Esta tablet no tiene NFC, así que no puede usar etiquetas.' : 'El NFC está apagado. Enciéndelo en los ajustes de Android (Conexiones → NFC) y vuelve aquí.';
  }
  const kind = select([['routine', '🪜 Abrir una rutina'], ['story', '📖 Abrir una historia'], ['open', '📱 Abrir una pantalla'], ['say', '🔊 Decir una frase']], 'routine'), whatBox = h('div');
  let value = () => '';
  const drawWhat = () => {
    const k = kind.value;
    if (k === 'say') { const i = h('input', { class: 'text', maxlength: 80, placeholder: 'Ej.: Quiero ir al baño' }); value = () => buildTag({ kind: k, text: i.value }); return whatBox.replaceChildren(field('Frase', i)); }
    const list = k === 'open' ? TAG_SCREENS.map(([id, l]) => ({ id, l })) : k === 'routine' ? d.routines.map(r => ({ id: r.id, name: r.name, l: r.emoji + ' ' + r.name })) : d.stories.map(s => ({ id: s.id, name: s.title, l: s.emoji + ' ' + s.title }));
    const sel = select(list.map(x => [x.id, x.l]), list[0]?.id || ''); value = () => { const x = list.find(y => y.id === sel.value); return x ? buildTag({ kind: k, id: x.id, name: x.name }) : ''; };
    whatBox.replaceChildren(list.length ? field(k === 'open' ? 'Pantalla' : k === 'routine' ? 'Rutina' : 'Historia', sel) : h('p', { class: 'muted', text: 'Este perfil no tiene ninguna.' }));
  };
  kind.addEventListener('change', drawWhat); drawWhat();
  const info = h('p', { class: 'help-message', 'aria-live': 'assertive', hidden: true });
  const say = t => { info.hidden = !t; info.textContent = t; };
  const btn = h('button', { type: 'button', class: 'btn primary big', text: '🏷️ Escribir la etiqueta', onclick: async () => {
    if (busy) return void P.cancel().catch(() => {});
    const uri = value(); if (!uri) return toast(kind.value === 'say' ? 'Escribe la frase.' : 'Elige qué se abre.', 'warn');
    await write(uri, false); } });
  async function write(uri, overwrite) {
    busy = true; btn.textContent = '⏹️ Cancelar'; say('Pega la etiqueta a la parte de atrás de la tablet y no la muevas…'); let again = false;
    try { await P.write({ uri, overwrite }); say('✅ Etiqueta escrita. Sepárala y vuelve a acercarla para probarla.'); }
    catch (e) { say(e?.code === 'cancelado' ? '' : '⚠️ ' + (e?.message || 'No se pudo escribir.')); again = e?.code === 'ocupada'; }
    finally { busy = false; btn.textContent = '🏷️ Escribir la etiqueta'; }
    if (again && !gone && await confirmDialog('La etiqueta ya tiene otro contenido', 'No lo ha escrito PICTOMARU. Si sigues, se borra y no se puede recuperar.', 'Borrar y escribir', true)) await write(uri, true);
  }
  form.append(h('h2', { text: 'Preparar una etiqueta' }), field('Al acercarla', kind), whatBox, h('div', { class: 'row' }, btn), info);
  const onVisible = () => { if (!document.hidden) check(); }; document.addEventListener('visibilitychange', onVisible); check();
  return () => { gone = true; document.removeEventListener('visibilitychange', onVisible); if (busy) P.cancel().catch(() => {}); };
}
