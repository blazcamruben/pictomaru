import { h, pageHeader, toast, confirmDialog, modal, field, select } from '../core/ui.js';
import { store } from '../core/store.js';
import { auth } from '../core/auth.js';
import { AGE_PRESETS, AVATARS } from '../data/defaults.js';
import { requestRole } from '../main.js';

export function render(root) {
  const manage = auth.can('manage-profiles');
  root.append(pageHeader('Perfiles', 'Cada persona tiene su tablero, agenda, juegos, emociones y seguimiento por separado',
    h('button', { type: 'button', class: 'btn primary', text: '➕ Nuevo perfil', onclick: async () => { if (await requestRole('manage-profiles')) editProfile(); } })));
  const list = h('div', { class: 'profile-pick' });
  for (const p of store.meta.profiles) {
    const current = p.id === store.meta.active;
    list.append(h('div', { class: 'profile-card' + (current ? ' current' : '') },
      h('span', { class: 'avatar big', 'aria-hidden': 'true', text: p.avatar }), h('strong', { text: p.name }), h('span', { class: 'muted', text: AGE_PRESETS[p.ageGroup]?.label || '' }),
      current ? h('span', { class: 'badge ok', text: 'En uso' }) : h('button', { type: 'button', class: 'btn small primary', text: 'Usar', onclick: async () => { await store.switchProfile(p.id); toast('Perfil: ' + p.name); } }),
      manage ? h('div', { class: 'row', style: { justifyContent: 'center' } },
        h('button', { type: 'button', class: 'btn small', text: 'Editar', 'aria-label': 'Editar ' + p.name, onclick: () => editProfile(p) }),
        store.meta.profiles.length > 1 ? h('button', { type: 'button', class: 'btn small danger', text: 'Eliminar', 'aria-label': 'Eliminar ' + p.name, onclick: () => remove(p) }) : null) : null));
  }
  root.append(list, !manage ? h('p', { class: 'muted', text: 'Para crear, editar o eliminar perfiles entra en modo familia (🔒 arriba).' }) : null,
    h('div', { class: 'card' }, h('h2', { text: 'Protección de los datos' }),
      h('ul', {}, h('li', { text: 'Los datos de cada perfil se guardan por separado en este dispositivo.' }),
        h('li', { text: 'Antes de eliminar un perfil o importar una copia, la app guarda automáticamente una copia interna que se puede restaurar desde Ajustes → Copias.' }),
        h('li', { text: 'Para no perder nada si se pierde o se borra el dispositivo, exporta una copia de seguridad periódicamente.' }))));
}

async function editProfile(p) {
  const st = p ? { ...p } : { name: '', avatar: '🙂', ageGroup: 'adulto' };
  const name = h('input', { maxlength: 40, required: true, value: st.name, name: 'n', autocomplete: 'off' });
  const age = select(Object.entries(AGE_PRESETS).map(([k, v]) => [k, v.label]), st.ageGroup);
  const av = h('div', { class: 'emoji-pick', role: 'group', 'aria-label': 'Avatar' }, AVATARS.map(a => h('button', { type: 'button', text: a, 'aria-pressed': String(st.avatar === a), 'aria-label': 'Avatar ' + a,
    onclick: e => { st.avatar = a; av.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } })));
  const copy = h('input', { type: 'checkbox' });
  const body = h('div', { class: 'stack' }, field('Nombre', name), h('div', { class: 'field' }, h('span', { class: 'field-label', text: 'Avatar' }), av),
    field('Grupo de edad', age, p ? 'Cambiarlo no modifica los ajustes ya hechos.' : 'Ajusta el tamaño de los botones, del texto y la velocidad de la voz iniciales.'),
    p ? null : h('label', { class: 'switch' }, copy, h('span', { class: 'switch-ui', 'aria-hidden': 'true' }), h('span', { text: 'Copiar tablero, rutinas e historias del perfil actual' })));
  const r = await modal(p ? 'Editar perfil' : 'Nuevo perfil', body, [{ label: 'Cancelar', value: null }, { label: 'Guardar', submit: true, kind: 'primary', collect: () => 'ok' }]);
  if (!r || !name.value.trim()) return;
  try {
    if (p) await store.updateProfileMeta(p.id, { name: name.value.trim(), avatar: st.avatar, ageGroup: age.value });
    else {
      const m = await store.createProfile({ name: name.value.trim(), avatar: st.avatar, ageGroup: age.value, copyFrom: copy.checked ? store.meta.active : null });
      if (await confirmDialog('Perfil creado', '¿Empezar a usar el perfil «' + m.name + '» ahora?', 'Usar ahora')) await store.switchProfile(m.id); else store.emit();
    }
  } catch (e) { toast(e.message, 'error'); }
}
async function remove(p) {
  const typed = h('input', { autocomplete: 'off', name: 'c' });
  const ok = await modal('Eliminar perfil', h('div', { class: 'stack' },
    h('p', { text: 'Se borrarán el tablero, la agenda, el diario, los objetivos, las fotos y todo lo guardado de «' + p.name + '».' }),
    h('p', { class: 'muted', text: 'Antes se guarda una copia interna automática que podrás restaurar desde Ajustes → Copias.' }),
    field('Escribe el nombre del perfil para confirmar', typed)),
    [{ label: 'Cancelar', value: null }, { label: 'Eliminar definitivamente', submit: true, kind: 'danger', collect: () => 'ok' }]);
  if (!ok) return;
  if (typed.value.trim() !== p.name) return toast('El nombre no coincide. No se ha eliminado nada.', 'warn');
  try { await store.deleteProfile(p.id); toast('Perfil eliminado.'); } catch (e) { toast(e.message, 'error'); }
}
