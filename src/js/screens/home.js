import { h, todayKey } from '../core/ui.js';
import { store } from '../core/store.js';
import { auth } from '../core/auth.js';
import { pictoImage } from '../core/picto.js';
import { todayItems } from './agenda.js';
import { t, uiLang } from '../core/i18n.js';
import { upcoming, phrase } from './countdown.js';
import { searchBox } from '../core/guide.js';

const tile = (href, icon, title, sub, color, extra = '') =>
  h('a', { class: 'tile ' + extra, href: '#/' + href, lang: uiLang(), style: { '--c': color } },
    h('span', { class: 'ti', 'aria-hidden': 'true', text: icon }), h('span', {}, h('strong', { text: t(title) }), h('br'), h('small', { text: t(sub) })));

export function render(root) {
  const p = store.profile, s = store.settings;
  const hour = new Date().getHours();
  const greet = t(hour < 13 ? 'Buenos días' : hour < 20 ? 'Buenas tardes' : 'Buenas noches');
  root.append(h('div', { class: 'hello' }, h('span', { class: 'avatar big', 'aria-hidden': 'true', text: p.avatar }),
    h('div', {}, h('h1', { class: 'page-title', tabindex: '-1', text: greet + ', ' + p.name }), h('p', { class: 'muted', text: new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }) }))));

  // Próxima actividad de la agenda.
  const items = todayItems();
  const done = new Set(store.data.agendaDone[todayKey()] || []);
  const now = new Date().toTimeString().slice(0, 5);
  const next = items.find(i => !done.has(i.id) && (!i.time || i.time >= now)) || items.find(i => !done.has(i.id));
  if (next) root.append(h('a', { class: 'card next-up', href: '#/agenda', style: { textDecoration: 'none', color: 'inherit' } },
    h('span', { style: { width: '72px', height: '72px', display: 'block' } }, pictoImage(next)),
    h('div', {}, h('small', { class: 'muted', text: t('Ahora o a continuación') }), h('div', {}, h('strong', { style: { fontSize: '1.3rem' }, text: next.title })), h('span', { class: 'agenda-time', text: next.time || t('Sin hora') }))));

  // Próximo evento de la cuenta atrás (hasta 2 semanas antes).
  const ev = upcoming()[0];
  if (ev && !(auth.role === 'usuario' && store.settings.hiddenModules.includes('countdown')) && Date.parse(ev.date) - Date.now() < 15 * 864e5)
    root.append(h('a', { class: 'card next-up', href: '#/countdown', style: { textDecoration: 'none', color: 'inherit' } },
      h('span', { style: { width: '56px', height: '56px', display: 'block' } }, pictoImage(ev)), h('strong', { style: { fontSize: '1.15rem' }, text: phrase(ev) })));

  // Recordatorio de copia de seguridad para la familia.
  const lastExport = store.meta.lastExport ? Date.parse(store.meta.lastExport) : 0;
  // Copia semanal: se recuerda cada 7 días (los datos solo están en esta tablet).
  if (auth.can('backup') && Date.now() - lastExport > 7 * 864e5) root.append(h('div', { class: 'lock-banner' },
    h('span', { text: lastExport ? '💾 Hace más de una semana de la última copia de seguridad.' : '💾 Todavía no has hecho ninguna copia de seguridad.' }),
    h('a', { class: 'btn small', href: '#/settings/copias', text: 'Hacer copia ahora' })));
  // Aviso de versión nueva (lo atiende un adulto).
  const up = store.meta.updateAvailable;
  if (up && auth.role !== 'usuario') root.append(h('div', { class: 'lock-banner' }, h('span', { text: '⬆️ Hay una versión nueva de PICTOMARU (' + up.version + ').' }),
    h('a', { class: 'btn small', href: '#/settings', text: 'Ver' })));
  const hidden = auth.role === 'usuario' ? new Set(store.settings.hiddenModules) : new Set();
  const show = t => (hidden.has(t.getAttribute('href').slice(2)) ? null : t);
  root.append(h('div', { class: 'tiles' }, [
    tile('communicate', '💬', 'Comunicar', 'Pictogramas y voz', 'var(--brand)', 'hero'),
    tile('help', '🆘', 'Pedir ayuda', 'Mensajes urgentes', 'var(--red)'),
    tile('agenda', '📅', 'Agenda', 'Mi día y mi semana', 'var(--blue)'),
    tile('routines', '🪜', 'Rutinas', 'Paso a paso', 'var(--green)'),
    tile('emotions', '😊', 'Emociones', 'Cómo me siento', 'var(--orange)'),
    tile('games', '🧩', 'Juegos', 'Memoria, parejas, orden', 'var(--purple)'),
    tile('timer', '⏳', 'Temporizador', 'Tiempo visual', 'var(--blue)'),
    tile('countdown', '🎉', 'Cuenta atrás', 'Cuántos días faltan', 'var(--red)'),
    tile('calm', '🧘', 'Calma', 'Respirar, contar, sonidos', 'var(--blue)'),
    tile('tales', '📚', 'Cuentos', 'Leer con pictogramas', 'var(--purple)'),
    tile('lists', '📝', 'Listas', 'La compra, tareas…', 'var(--green)'),
    tile('stories', '📖', 'Historias sociales', 'Saber qué va a pasar', 'var(--green)'),
    tile('practice', '🛒', 'Practicar', 'Situaciones reales', 'var(--orange)'),
    tile('choices', '↔️', 'Elegir', 'Entre dos o más opciones', 'var(--purple)'),
    tile('motivation', '🏅', 'Motivación', 'Primero/después y fichas', 'var(--yellow)'),
    tile('diary', '📒', 'Hoy he…', 'Mi cuaderno para casa y el cole', 'var(--green)')
  ].map(show)));
  root.append(h('h2', { class: 'section-title', text: t('Familia y profesionales') }),
    auth.role !== 'usuario' ? searchBox() : '',
    h('div', { class: 'tiles' },
      tile('panel', '📈', 'Seguimiento', 'Objetivos, registros e informes', 'var(--brand)'),
      tile('class', '🏫', 'Panel de clase', 'Crea aulas y sigue a tus alumnos', 'var(--green)'),
      tile('link', '🔗', 'Casa y cole' + (store.data.link?.unread ? ' (' + store.data.link.unread + ')' : ''), store.data.tasks.filter(t => !t.done).length ? '🏠 ' + store.data.tasks.filter(t => !t.done).length + ' tareas para casa pendientes' : 'Mensajes, tareas, parte del día y objetivos', 'var(--blue)'),
      tile('transfer', '📦', 'Pasar a otra tablet', 'Materiales y alumnos sin internet', 'var(--purple)'),
      tile('print', '🖨️', 'Imprimir tableros', 'PDF con pictogramas para plastificar', 'var(--orange)'),
      tile('textpicto', '🧩', 'Texto a pictogramas', 'Escribe y enséñaselo con pictogramas', 'var(--blue)'),
      tile('passport', '🪪', 'Pasaporte de comunicación', 'Una página para quien le conoce', 'var(--purple)'),
      tile('profiles', '👥', 'Perfiles', store.meta.profiles.length + ' en este dispositivo', 'var(--blue)'),
      tile('settings', '⚙️', 'Ajustes', 'Accesibilidad, voz, PIN y copias', 'var(--muted)')),
    !auth.anyPin() ? h('p', { class: 'muted', style: { marginTop: '12px' }, text: 'Consejo: configura un PIN en Ajustes para que la configuración y el seguimiento queden protegidos.' }) : '');
  void s;
}
