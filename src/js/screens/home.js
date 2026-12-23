import { h, todayKey } from '../core/ui.js';
import { store } from '../core/store.js';
import { auth } from '../core/auth.js';
import { pictoImage } from '../core/picto.js';
import { todayItems } from './agenda.js';
import { t, uiLang } from '../core/i18n.js';
import { upcoming, phrase } from './countdown.js';
import { searchBox } from '../core/guide.js';
import { MOODS } from '../core/validate.js';
const reportShort = r => [r.mood >= 0 ? MOODS[r.mood] : '', r.food >= 0 ? 'Comida: ' + ['nada', 'poco', 'casi todo', 'todo'][r.food] : '', r.bring ? '🎒 Traer: ' + r.bring : ''].filter(Boolean).join(' · ') || 'Ver el parte';

const tile = (href, icon, title, sub, color, extra = '') =>
  h('a', { class: 'tile ' + extra, href: '#/' + href, lang: uiLang(), style: { '--c': color } },
    h('span', { class: 'ti', 'aria-hidden': 'true', text: icon }), h('span', {}, h('strong', { text: t(title) }), h('br'), h('small', { text: t(sub) })));
// En los espacios de adultos los textos siguen en castellano (el idioma elegido es el del alumno).
const tileEs = (href, icon, title, sub, color, extra = '') =>
  h('a', { class: 'tile ' + extra, href: '#/' + href, lang: 'es', style: { '--c': color } },
    h('span', { class: 'ti', 'aria-hidden': 'true', text: icon }), h('span', {}, h('strong', { text: title }), h('br'), h('small', { text: sub })));

export function render(root) {
  const p = store.profile, s = store.settings;
  if (auth.role === 'familia') return familyHome(root, p);
  if (auth.role === 'profesor' || auth.role === 'profesional') return teacherHome(root, p);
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

  // Espacio del alumno: solo lo suyo. Para ir a los espacios de los adultos, el botón de arriba (con PIN).
  const hidden = new Set(store.settings.hiddenModules);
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
    tile('diary', '📒', 'Hoy he…', 'Mi cuaderno para casa y el cole', 'var(--green)'),
    tile('pain', '🤕', '¿Dónde me duele?', 'Señalarlo en el cuerpo', 'var(--red)')
  ].map(show)));
  const pend = store.data.tasks.filter(t => !t.done && t.what);
  if (pend.length) root.append(h('h2', { class: 'section-title', text: t('Mis tareas') }), h('div', { class: 'tiles' },
    pend.slice(0, 4).map(x => tile(x.what === 'communicate' ? 'communicate' : x.what.startsWith('game:') ? 'games/' + x.what.slice(5) : x.what.startsWith('routine:') ? 'routines/play/' + x.what.slice(8) : x.what.startsWith('story:') ? 'stories/read/' + x.what.slice(6) : ({ tale: 'tales', practice: 'practice', calm: 'calm', lists: 'lists/' })[x.what], x.emoji, x.title, x.due ? 'Para el ' + new Date(x.due + 'T12:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' }) : 'Tarea para casa', 'var(--orange)'))));
  void s;
}

// Cabecera común de los espacios de adultos: con quién se trabaja y botón para darle la tablet al alumno.
function adultHead(root, p, title, sub) {
  root.append(h('div', { class: 'space-head' },
    h('div', {}, h('h1', { class: 'page-title', tabindex: '-1', text: sub }), h('p', { class: 'space-student', text: 'Con ' + p.avatar + ' ' + p.name })),
    h('button', { type: 'button', class: 'btn primary big', text: '🧒 Pasar al espacio de ' + p.name, onclick: () => import('./spaces.js').then(m => m.enter('alumno')) })),
    searchBox());
  void title;
}
function banners(root) {
  const lastExport = store.meta.lastExport ? Date.parse(store.meta.lastExport) : 0;
  if (auth.can('backup') && Date.now() - lastExport > 7 * 864e5) root.append(h('div', { class: 'lock-banner' },
    h('span', { text: lastExport ? '💾 Hace más de una semana de la última copia de seguridad.' : '💾 Todavía no has hecho ninguna copia de seguridad.' }),
    h('a', { class: 'btn small', href: '#/settings/copias', text: 'Hacer copia ahora' })));
  const up = store.meta.updateAvailable;
  if (up) root.append(h('div', { class: 'lock-banner' }, h('span', { text: '⬆️ Hay una versión nueva de PICTOMARU (' + up.version + ').' }), h('a', { class: 'btn small', href: '#/settings', text: 'Ver' })));
}
// Lo siguiente de su agenda (también útil para los adultos)
function nextUp(root) {
  const items = todayItems(), done = new Set(store.data.agendaDone[todayKey()] || []), now = new Date().toTimeString().slice(0, 5);
  const next = items.find(i => !done.has(i.id) && (!i.time || i.time >= now)) || items.find(i => !done.has(i.id));
  if (next) root.append(h('a', { class: 'card next-up', href: '#/agenda', style: { textDecoration: 'none', color: 'inherit' } },
    h('span', { style: { width: '56px', height: '56px', display: 'block' } }, pictoImage(next)),
    h('div', {}, h('small', { class: 'muted', text: 'En su agenda, a continuación' }), h('div', {}, h('strong', { text: next.title + (next.time ? ' · ' + next.time : '') })))));
  const ev = upcoming()[0];
  if (ev && Date.parse(ev.date) - Date.now() < 15 * 864e5) root.append(h('a', { class: 'card next-up', href: '#/countdown', style: { textDecoration: 'none', color: 'inherit' } },
    h('span', { style: { width: '56px', height: '56px', display: 'block' } }, pictoImage(ev)), h('strong', { style: { fontSize: '1.15rem' }, text: phrase(ev) })));
}
const linkSub = () => {
  const d = store.data, n = d.link?.unread || 0, tasks = d.tasks.filter(t => !t.done).length;
  return [n ? '💬 ' + n + ' mensajes sin leer' : '', tasks ? '🏠 ' + tasks + ' tareas pendientes' : ''].filter(Boolean).join(' · ') || (d.link ? 'Mensajes, tareas, parte del día y objetivos' : 'Une tu tablet con la del cole');
};

// Espacio de la familia
function familyHome(root, p) {
  adultHead(root, p, 'Familia', 'Espacio de la familia');
  banners(root);
  const today = store.data.reports.find(r => r.date === todayKey());
  if (today) root.append(h('a', { class: 'card next-up', href: '#/link', style: { textDecoration: 'none', color: 'inherit' } }, h('span', { class: 'ti', 'aria-hidden': 'true', text: '📋' }),
    h('div', {}, h('small', { class: 'muted', text: 'Parte del día de hoy · ' + (today.who || 'el cole') }), h('div', {}, h('strong', { text: reportShort(today) })))));
  nextUp(root);
  root.append(h('div', { class: 'tiles' },
    tileEs('link', '🔗', 'Casa y cole' + (store.data.link?.unread ? ' (' + store.data.link.unread + ')' : ''), linkSub(), 'var(--blue)', 'hero'),
    tileEs('diary', '📒', 'Cuaderno', 'Lo que ha hecho hoy', 'var(--green)'),
    tileEs('agenda', '📅', 'Agenda', 'Prepara su día y su semana', 'var(--blue)'),
    tileEs('routines', '🪜', 'Rutinas', 'Crea y edita sus rutinas', 'var(--green)'),
    tileEs('stories', '📖', 'Historias sociales', 'Anticipa lo que va a pasar', 'var(--green)'),
    tileEs('communicate', '💬', 'Comunicar', 'Prepara y ordena su tablero', 'var(--brand)'),
    tileEs('panel', '📈', 'Seguimiento', 'Objetivos y registros en casa', 'var(--brand)'),
    tileEs('countdown', '🎉', 'Cuenta atrás', 'Cumpleaños, vacaciones…', 'var(--red)'),
    tileEs('lists', '📝', 'Listas', 'La compra con pictogramas', 'var(--green)'),
    tileEs('passport', '🪪', 'Pasaporte de comunicación', 'Una página para quien le conoce', 'var(--purple)'),
    tileEs('textpicto', '🧩', 'Texto a pictogramas', 'Escribe y enséñaselo con pictogramas', 'var(--blue)'),
    tileEs('print', '🖨️', 'Imprimir tableros', 'PDF para plastificar', 'var(--orange)'),
    tileEs('transfer', '📦', 'Pasar a otra tablet', 'Sin internet', 'var(--purple)'),
    tileEs('profiles', '👥', 'Perfiles', store.meta.profiles.length + ' en este dispositivo', 'var(--blue)'),
    tileEs('settings', '⚙️', 'Ajustes', 'Accesibilidad, voz, PIN y copias', 'var(--muted)')));
}

// Espacio del profesorado (y profesionales)
function teacherHome(root, p) {
  adultHead(root, p, 'Profesorado', auth.role === 'profesional' ? 'Espacio profesional' : 'Espacio del profesorado');
  banners(root); nextUp(root);
  root.append(h('div', { class: 'tiles' },
    tileEs('class', '🏫', 'Panel de clase', 'Tus aulas y alumnos', 'var(--green)', 'hero'),
    tileEs('assistant', '🤖', 'Asistente IA', 'Historias, rutinas, lectura fácil y objetivos', 'var(--purple)'),
    tileEs('link', '🔗', 'Casa y cole' + (store.data.link?.unread ? ' (' + store.data.link.unread + ')' : ''), linkSub(), 'var(--blue)'),
    tileEs('panel', '📈', 'Seguimiento', 'Objetivos, registros e informes', 'var(--brand)'),
    tileEs('diary', '📒', 'Cuaderno', 'Nota del día para casa', 'var(--green)'),
    tileEs('agenda', '📅', 'Agenda', 'Horario y actividades', 'var(--blue)'),
    tileEs('communicate', '💬', 'Comunicar', 'Tablero y vocabulario', 'var(--brand)'),
    tileEs('routines', '🪜', 'Rutinas', 'Secuencias paso a paso', 'var(--green)'),
    tileEs('stories', '📖', 'Historias sociales', 'Anticipación', 'var(--green)'),
    tileEs('games', '🧩', 'Juegos', 'Actividades para practicar', 'var(--purple)'),
    tileEs('tales', '📚', 'Cuentos', 'Lectura con pictogramas', 'var(--purple)'),
    tileEs('print', '🖨️', 'Imprimir tableros', 'PDF para el aula', 'var(--orange)'),
    tileEs('textpicto', '🧩', 'Texto a pictogramas', 'Adapta textos y avisos', 'var(--blue)'),
    tileEs('passport', '🪪', 'Pasaporte de comunicación', 'Para especialistas y sustitutos', 'var(--purple)'),
    tileEs('transfer', '📦', 'Pasar a otra tablet', 'Materiales y alumnos sin internet', 'var(--purple)'),
    tileEs('profiles', '👥', 'Alumnos', store.meta.profiles.length + ' en este dispositivo', 'var(--blue)'),
    tileEs('settings', '⚙️', 'Ajustes', 'Accesibilidad y voz', 'var(--muted)')));
}
