// Pasar a otra tablet sin internet: un archivo con materiales (rutinas, historias, agenda, categorías y sus fotos
// y audios) o con alumnos completos (solo familia, como copia de seguridad, recomendada con contraseña).
import { h, pageHeader, toast, modal, field } from '../core/ui.js';
import { store } from '../core/store.js';
import { auth } from '../core/auth.js';
import { saveFile, isNative } from '../core/native.js';
import { encryptText, decryptText, isEncrypted, checkPassword } from '../core/crypto.js';

const KINDS = [['routine', '🪜 Rutinas', d => d.routines, x => x.emoji + ' ' + x.name], ['story', '📖 Historias sociales', d => d.stories, x => x.emoji + ' ' + x.title], ['tale', '📚 Cuentos', d => d.tales, x => x.emoji + ' ' + x.title],
  ['agenda', '📅 Actividades de la agenda', d => d.agenda, x => x.emoji + ' ' + x.title + (x.time ? ' · ' + x.time : '')], ['category', '🗂️ Categorías del tablero', d => d.board.filter(c => !c.core), x => x.emoji + ' ' + x.name + ' (' + x.items.length + ' pictogramas)']];
const stamp = () => new Date().toISOString().slice(0, 10);
const safe = s => s.replace(/[^\w-]+/g, '_');

export function render(root) {
  const d = store.data, checks = {};
  const box = (label, val, group) => { const i = h('input', { type: 'checkbox', value: val }); (checks[group] ||= []).push(i); return h('label', { class: 'switch' }, i, h('span', { class: 'switch-ui', 'aria-hidden': 'true' }), h('span', { text: label })); };
  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, id: 'tr-file', 'aria-hidden': 'true', tabindex: '-1', onchange: onFile });
  const sendMaterials = async () => {
    const sel = {}; let n = 0;
    for (const [k] of KINDS) { sel[k] = (checks[k] || []).filter(i => i.checked).map(i => i.value); n += sel[k].length; }
    if (!n) return toast('Marca al menos un material.', 'warn');
    try {
      const pkg = await store.exportMaterials(sel);
      await saveFile('pictomaru-materiales-' + safe(store.profile.name) + '-' + stamp() + '.json', JSON.stringify(pkg), 'application/json');
      toast(n === 1 ? '1 material preparado.' : n + ' materiales preparados.');
    } catch (e) { if (!/cancel/i.test(e?.message || '')) toast('No se pudo crear el archivo: ' + e.message, 'error'); }
  };
  const sendStudents = async () => {
    const ids = (checks.profile || []).filter(i => i.checked).map(i => i.value);
    if (!ids.length) return toast('Marca al menos un alumno.', 'warn');
    const a = h('input', { type: 'password', autocomplete: 'new-password', name: 'a' }), b = h('input', { type: 'password', autocomplete: 'new-password', name: 'b' });
    const ok = await modal('Contraseña del archivo', h('div', { class: 'stack' }, h('p', { text: 'El archivo lleva datos personales de los alumnos. Se cifra con esta contraseña (mínimo 8 caracteres); dila en persona a quien lo vaya a abrir.' }),
      field('Contraseña', a), field('Repite la contraseña', b)), [{ label: 'Cancelar', value: null }, { label: 'Cifrar y guardar', submit: true, kind: 'primary', collect: () => 'ok' }]);
    if (!ok) return;
    if (a.value !== b.value) return toast('Las contraseñas no coinciden.', 'warn');
    const err = checkPassword(a.value); if (err) return toast(err, 'warn');
    try {
      const text = await encryptText(JSON.stringify(await store.exportBackup(ids)), a.value);
      await saveFile('pictomaru-alumnos-' + stamp() + '.cifrada.json', text, 'application/json');
      toast(ids.length === 1 ? 'Archivo con 1 alumno preparado.' : 'Archivo con ' + ids.length + ' alumnos preparado.');
    } catch (e) { if (!/cancel/i.test(e?.message || '')) toast('No se pudo crear el archivo: ' + e.message, 'error'); }
  };
  async function onFile() {
    const f = file.files[0]; file.value = '';
    if (!f) return;
    if (f.size > 85e6) return toast('El archivo es demasiado grande.', 'error');
    let text = await f.text(), obj = null;
    try { obj = JSON.parse(text); } catch { return toast('El archivo no es válido.', 'error'); }
    if (isEncrypted(obj)) {
      const pw = h('input', { type: 'password', autocomplete: 'off', name: 'pw' });
      if (!(await modal('Archivo cifrado', field('Contraseña', pw), [{ label: 'Cancelar', value: null }, { label: 'Abrir', submit: true, kind: 'primary', collect: () => 'ok' }]))) return;
      try { text = await decryptText(obj, pw.value); obj = JSON.parse(text); } catch (e) { return toast(e.message || 'Contraseña incorrecta.', 'error'); }
    }
    if (obj?.format === 'pictomaru-materiales') {
      const parsed = store.parseMaterials(obj);
      if (!parsed.ok) return toast(parsed.error, 'error');
      const list = parsed.items.map(i => KINDS.find(k => k[0] === i.kind)[3](i.data));
      const go = await modal('Recibir materiales', h('div', { class: 'stack' }, h('p', { text: 'Se añadirán al perfil en uso (' + store.profile.name + '):' }), h('ul', {}, list.map(t => h('li', { text: t }))),
        parsed.rejected ? h('p', { class: 'error', text: parsed.rejected + ' fotos o audios no válidos se han descartado.' }) : null,
        h('p', { class: 'muted', text: 'Si alguno ya se recibió antes, se actualiza en lugar de duplicarse. Después puedes repartirlos al aula desde el Panel de clase.' })),
        [{ label: 'Cancelar', value: null }, { label: 'Añadir', submit: true, kind: 'primary', collect: () => 'ok' }]);
      if (!go) return;
      const r = await store.importMaterials(parsed);
      return toast('Materiales: ' + r.added + ' nuevos, ' + r.updated + ' actualizados' + (r.full ? ', ' + r.full + ' sin espacio' : '') + '.');
    }
    const parsed = store.parseBackup(text);
    if (!parsed.ok) return toast('No es un archivo de PICTOMARU.', 'error');
    if (!auth.can('backup')) return toast('Este archivo contiene alumnos: solo el rol familia puede añadirlos.', 'warn');
    const names = parsed.data.profiles.map(p => p.meta.name).join(', ');
    if (!(await modal('Recibir alumnos', h('p', { text: 'Se añadirán como perfiles nuevos: ' + names + '. No se borra nada de esta tablet.' }), [{ label: 'Cancelar', value: null }, { label: 'Añadir', submit: true, kind: 'primary', collect: () => 'ok' }]))) return;
    try { const added = await store.importBackup(parsed, 'add'); toast('Añadidos ' + added.length + (added.length === 1 ? ' alumno.' : ' alumnos.')); } catch (e) { toast('Error al añadir: ' + e.message, 'error'); }
  }
  root.append(pageHeader('📦 Pasar a otra tablet', 'Sin internet: se crea un archivo que puedes enviar por cable, Bluetooth, correo o una memoria'),
    h('div', { class: 'card stack' }, h('h2', { text: '📥 Recibir' }), h('p', { class: 'muted', text: 'Abre un archivo de materiales o de alumnos creado en otra tablet con PICTOMARU.' }),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn primary', text: '📂 Elegir archivo', onclick: () => file.click() }), file)),
    h('div', { class: 'card stack' }, h('h2', { text: '📤 Enviar materiales' }),
      h('p', { class: 'muted', text: 'Desde el perfil en uso (' + store.profile.name + '). Se incluyen sus fotos y audios. No incluye datos de seguimiento.' }),
      ...KINDS.map(([k, label, get, lab]) => { const list = get(d); return list.length ? h('details', { class: 'stack' }, h('summary', { style: { fontWeight: 700, minHeight: '44px', cursor: 'pointer' }, text: label + ' (' + list.length + ')' }),
        h('fieldset', { class: 'stack' }, h('legend', { class: 'visually-hidden', text: label }), ...list.map(x => box(lab(x), x.id, k)))) : null; }),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn primary', text: '📦 Crear archivo de materiales', onclick: sendMaterials }))),
    auth.can('backup') ? h('div', { class: 'card stack' }, h('h2', { text: '👥 Enviar alumnos' }),
      h('p', { class: 'muted', text: 'Perfiles completos con su tablero, agenda, fotos y seguimiento. El archivo va cifrado con contraseña.' }),
      h('fieldset', { class: 'stack' }, h('legend', { class: 'visually-hidden', text: 'Alumnos' }), ...store.meta.profiles.map(p => box(p.avatar + ' ' + p.name, p.id, 'profile'))),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', text: '🔐 Crear archivo de alumnos', onclick: sendStudents }))) : null,
    isNative() ? h('p', { class: 'muted', text: 'En Android se abrirá «Compartir»: elige Bluetooth, Quick Share, Drive o correo.' }) : null);
}
