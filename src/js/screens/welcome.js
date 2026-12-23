// Asistente de primer uso: perfil principal, voz, PIN de familia y módulos. Todo se puede cambiar después.
import { h, field, select, toast } from '../core/ui.js';
import { store, applyAgeContent } from '../core/store.js';
import { auth } from '../core/auth.js';
import { speech } from '../core/speech.js';
import { AGE_PRESETS, AVATARS } from '../data/defaults.js';
import { applySettings, go } from '../main.js';

export function render(root) {
  let step = 0;
  const st = { name: store.profile.name === 'Principal' ? '' : store.profile.name, avatar: store.profile.avatar, ageGroup: store.profile.ageGroup };
  const box = h('div', { class: 'card stack', style: { maxWidth: '720px', margin: '0 auto' } });
  root.append(box);
  const finish = async () => {
    store.meta.onboarded = true; delete store.meta.firstRun; await store.saveMeta();
    toast('Todo listo. Puedes cambiar cualquier ajuste más adelante.');
    go('spaces');   // ya configurada: cada uno entra en su espacio
  };
  const nav = (canNext = true, nextLabel = 'Siguiente ▶', onNext) => h('div', { class: 'row', style: { justifyContent: 'space-between', marginTop: '10px' } },
    step > 0 ? h('button', { type: 'button', class: 'btn', text: '◀ Atrás', onclick: () => { step--; draw(); } }) : h('span'),
    h('button', { type: 'button', class: 'btn primary big', text: nextLabel, disabled: !canNext, onclick: async () => { if (onNext && (await onNext()) === false) return; step++; draw(); } }));
  function header(title, sub) {
    return [h('div', { class: 'row', style: { justifyContent: 'space-between' } }, h('p', { class: 'muted', style: { margin: 0 }, text: 'Paso ' + (step + 1) + ' de 4' }),
      h('button', { type: 'button', class: 'btn small ghost', text: 'Saltar asistente', onclick: finish })), h('h1', { class: 'page-title', tabindex: '-1', text: title }), sub ? h('p', { text: sub }) : null];
  }
  function draw() {
    box.replaceChildren();
    if (step === 0) {
      const name = h('input', { maxlength: 40, value: st.name, autocomplete: 'off', placeholder: 'Ej.: Lucía', oninput: e => (st.name = e.target.value) });
      const age = select(Object.entries(AGE_PRESETS).map(([k, v]) => [k, v.label]), st.ageGroup, { onchange: e => (st.ageGroup = e.target.value) });
      const av = h('div', { class: 'emoji-pick', role: 'group', 'aria-label': 'Avatar' }, AVATARS.map(a => h('button', { type: 'button', text: a, 'aria-label': 'Avatar ' + a, 'aria-pressed': String(st.avatar === a),
        onclick: e => { st.avatar = a; av.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } })));
      box.append(...header('Bienvenido a PICTOMARU', 'Vamos a preparar la app en un minuto. ¿Quién la va a usar?'),
        field('Nombre de la persona usuaria', name), h('div', { class: 'field' }, h('span', { class: 'field-label', text: 'Avatar' }), av),
        field('Edad', age, 'Ajusta el tamaño de botones y texto y la velocidad de la voz.'),
        nav(true, 'Siguiente ▶', async () => {
          await store.updateProfileMeta(store.meta.active, { name: st.name.trim() || 'Principal', avatar: st.avatar, ageGroup: st.ageGroup }, { silent: true });
          const p = AGE_PRESETS[st.ageGroup];
          Object.assign(store.settings, { columns: p.columns, textScale: p.textScale, rate: p.rate, contrast: !!p.contrast });
          applyAgeContent(store.data, st.ageGroup);
          store.save(); applySettings();
        }));
    } else if (step === 1) {
      const rate = h('input', { type: 'range', min: 0.5, max: 1.6, step: 0.05, value: store.settings.rate, 'aria-label': 'Velocidad de la voz', onchange: e => { store.settings.rate = Number(e.target.value); store.save(); } });
      box.append(...header('Probar la voz', 'Pulsa el botón. Si no oyes nada, sube el volumen o instala una voz en español en los ajustes del dispositivo.'),
        h('button', { type: 'button', class: 'btn big', text: '🔊 Probar voz', onclick: () => speech.speak('Hola, me llamo ' + store.profile.name + '. Esta es mi voz.', store.settings) }),
        field('Velocidad', rate), nav());
    } else if (step === 2) {
      const a = h('input', { type: 'password', inputmode: 'numeric', maxlength: 8, class: 'pin-input', 'aria-label': 'PIN de familia', autocomplete: 'new-password' });
      const b = h('input', { type: 'password', inputmode: 'numeric', maxlength: 8, class: 'pin-input', 'aria-label': 'Repite el PIN', autocomplete: 'new-password' });
      box.append(...header('PIN de familia (recomendado)', 'Protege la configuración, los perfiles, las copias y el seguimiento para que no se cambien por error. Entre 4 y 8 números.'),
        auth.hasPin('familia') ? h('p', { class: 'badge ok', text: 'Ya hay un PIN de familia configurado' }) : h('div', { class: 'grid-2' }, field('PIN', a), field('Repite el PIN', b)),
        h('p', { class: 'muted', text: 'Puedes dejarlo en blanco y crearlo después en Ajustes → Roles y PIN.' }),
        nav(true, 'Siguiente ▶', async () => {
          if (auth.hasPin('familia') || (!a.value && !b.value)) return true;
          if (a.value !== b.value) { toast('Los PIN no coinciden.', 'warn'); return false; }
          try { await auth.setPin('familia', a.value); toast('PIN guardado.'); } catch (e) { toast(e.message, 'warn'); return false; }
        }));
    } else {
      const s = store.settings;
      const mods = [['communicate', '💬 Comunicar'], ['help', '🆘 Pedir ayuda'], ['agenda', '📅 Agenda'], ['routines', '🪜 Rutinas'], ['emotions', '😊 Emociones'], ['games', '🧩 Juegos'],
        ['timer', '⏳ Temporizador'], ['stories', '📖 Historias'], ['practice', '🛒 Practicar'], ['choices', '↔️ Elegir'], ['motivation', '🏅 Motivación'], ['pain', '🤕 ¿Dónde me duele?']];
      box.append(...header('¿Qué secciones verá?', 'Desmarca las que no necesite para que el inicio sea más sencillo. Familia y profesionales siguen viendo todo.'),
        h('div', { class: 'grid-2' }, mods.map(([id, label]) => {
          const c = h('input', { type: 'checkbox', onchange: e => { s.hiddenModules = e.target.checked ? s.hiddenModules.filter(m => m !== id) : [...s.hiddenModules, id]; store.save(); } });
          c.checked = !s.hiddenModules.includes(id);
          return h('label', { class: 'switch' }, c, h('span', { class: 'switch-ui', 'aria-hidden': 'true' }), h('span', { text: label }));
        })),
        field('Al abrir la app ir a', select([['home', 'Inicio'], ['communicate', 'Comunicar directamente']], s.home, { onchange: e => { s.home = e.target.value; store.save(); } })),
        nav(true, '✓ Empezar', async () => { await finish(); return false; }));
    }
    requestAnimationFrame(() => box.querySelector('.page-title')?.focus());
  }
  draw();
}
