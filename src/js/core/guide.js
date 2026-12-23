// Ayuda para adultos: buscador «¿Qué quieres hacer?» y visita guiada la primera vez que se entra como familia o profesional.
import { h } from './ui.js';

// [título, ruta, palabras clave]
export const ACTIONS = [
  ['💬 Comunicar con pictogramas', 'communicate', 'hablar frase tablero decir voz'],
  ['✏️ Editar el tablero (añadir pictogramas, fotos, categorías)', 'communicate', 'añadir pictograma foto editar categoria cambiar grabar mensaje'],
  ['📚 Tableros temáticos (dentista, piscina…)', 'communicate', 'tematico dentista peluqueria piscina cumpleaños supermercado autobus playa'],
  ['🎓 Vocabulario por cursos y núcleo universal', 'communicate', 'curso infantil primaria ciclo lengua matematicas grado nucleo universal ingles'],
  ['📥 Importar o exportar tableros (OBF/OBZ)', 'communicate', 'obf obz importar exportar otra app formato abierto'],
  ['📤 Compartir un tablero como imagen', 'communicate', 'compartir imagen whatsapp foto tablero'],
  ['📅 Agenda y avisos de transición', 'agenda', 'agenda horario dia semana mes aviso recordatorio actividad'],
  ['🪜 Rutinas paso a paso (con vídeo)', 'routines', 'rutina pasos video modelado'],
  ['🎉 Cuenta atrás de un evento', 'countdown', 'cuenta atras cumpleaños excursion dias faltan'],
  ['📝 Listas para tachar', 'lists/', 'lista compra tareas tachar'],
  ['📚 Cuentos con pictogramas', 'tales', 'cuento leer lectura libro'],
  ['🧘 Rincón de calma', 'calm', 'calma respirar relajar nervios sonidos'],
  ['🧩 Juegos', 'games', 'juego memoria parejas clasificar lectura'],
  ['😊 Emociones y termómetro', 'emotions', 'emocion sentimiento termometro diario'],
  ['🤕 ¿Dónde me duele? y registro de dolor', 'pain', 'dolor duele cuerpo medico daño herida registro'],
  ['🖼️ Repasar pictogramas de las historias', 'stories/check', 'repasar pictogramas historias dibujos'],
  ['🏷️ Etiquetas NFC (pegatinas)', 'tags', 'nfc etiqueta pegatina acercar tablet rutina puerta'],
  ['📒 Cuaderno casa-cole', 'diary', 'cuaderno hoy he nota colegio casa mensaje'],
  ['🆘 Pedir ayuda y ficha de emergencia', 'help', 'ayuda emergencia ficha telefono'],
  ['📈 Seguimiento: objetivos e informes', 'panel', 'seguimiento objetivo informe pdf csv observacion evaluar'],
  ['🧭 Registro ABC de conducta', 'panel', 'abc conducta antecedente consecuencia crisis'],
  ['🌙 Hábitos: sueño, comidas y baño', 'panel', 'habito sueño dormir comida baño esfinteres pañal'],
  ['🗺️ Mapa de uso del vocabulario', 'panel', 'mapa uso vocabulario palabras usadas'],
  ['🏫 Panel de clase y aulas', 'class', 'aula clase alumnos crear aula lista rejilla trimestral repartir'],
  ['🗳️ Asamblea, votación, turnos y ruido', 'class', 'asamblea votar votacion turnos ruido normas proyector pizarra'],
  ['📊 Gráficas del aula', 'stats/todos', 'grafica estadistica asistencia'],
  ['🖨️ Imprimir tableros y cartel QR', 'print', 'imprimir pdf plastificar cartel qr papel'],
  ['🧩 Texto a pictogramas', 'textpicto', 'texto traducir escribir convertir modelar'],
  ['🪪 Pasaporte de comunicación', 'passport', 'pasaporte presentacion medico profesor nuevo'],
  ['🔗 Vínculo casa-cole: mensajes, cuaderno y agenda compartidos', 'link', 'vinculo vincular sincronizar casa cole mensaje familia profesor compartir'],
  ['📦 Pasar a otra tablet', 'transfer', 'pasar enviar recibir bluetooth otra tablet materiales alumnos'],
  ['👥 Perfiles', 'profiles', 'perfil persona crear usuario'],
  ['♿ Accesibilidad y tablero según el apoyo', 'settings/accesibilidad', 'accesibilidad tamaño contraste barrido pulsador apoyo vision'],
  ['🔊 Voz, idioma y nivel de lenguaje', 'settings/voz', 'voz google idioma catalan gallego euskera ingles nivel lenguaje velocidad hora'],
  ['🔐 Roles y PIN', 'settings/roles', 'pin contraseña rol familia profesor profesional'],
  ['💾 Copias de seguridad', 'settings/copias', 'copia seguridad restaurar backup guardar'],
  ['🧩 Secciones, modo bloqueado y accesos directos', 'settings/secciones', 'ocultar secciones bloqueado acceso directo escritorio'],
  ['ℹ️ Versión, actualizar y dar tu opinión', 'settings/acerca', 'version actualizar opinion sugerencia mejorar licencia'],
  ['🧭 Repetir la visita guiada', '#tour', 'visita guiada ayuda tutorial']
];
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export function searchActions(q) {
  const words = norm(q).split(/\s+/).filter(w => w.length > 1);
  if (!words.length) return [];
  return ACTIONS.map(a => { const hay = norm(a[0] + ' ' + a[2]); return [a, words.filter(w => hay.includes(w)).length]; })
    .filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([a]) => a);
}

export function searchBox() {
  const out = h('ul', { class: 'action-results', 'aria-live': 'polite' });
  const input = h('input', { type: 'search', class: 'text', placeholder: '¿Qué quieres hacer? Ej.: imprimir, votar, copia…', 'aria-label': '¿Qué quieres hacer?', maxlength: 60,
    oninput: () => out.replaceChildren(...searchActions(input.value).map(([t, r]) => h('li', {}, r === '#tour'
      ? h('button', { type: 'button', class: 'btn small', text: t, onclick: () => startTour(true) })
      : h('a', { class: 'btn small', href: '#/' + r, text: t })))) });
  return h('div', { class: 'card stack action-search' }, input, out);
}

// Visita guiada: un paso cada vez, resaltando la parte de la pantalla de la que se habla. No tapa la pantalla.
const STEPS = [
  ['#role-btn', 'Modo familia o profesional', 'Aquí entras y sales. Con un PIN (Ajustes → Roles y PIN) la persona usuaria no puede cambiar la configuración. La sesión se cierra sola tras 10 minutos sin uso.'],
  ['.action-search', 'Buscador', 'Escribe lo que quieres hacer («imprimir», «votar», «copia»…) y te lleva a esa pantalla.'],
  ['a.tile[href="#/communicate"]', 'Comunicar', 'El tablero de pictogramas. Con «Editar tablero» añades fotos y grabaciones, tableros temáticos, vocabulario por cursos o importas tableros de otras apps.'],
  ['a.tile[href="#/panel"]', 'Seguimiento', 'Objetivos, observaciones, registro ABC, hábitos, mapa de uso del vocabulario e informes en PDF.'],
  ['a.tile[href="#/class"]', 'Panel de clase', 'Para el profesorado: aulas, lista, asamblea con modo proyector, votaciones, evaluación y gráficas.'],
  ['a.tile[href="#/settings"]', 'Ajustes', 'Accesibilidad y tablero según el apoyo, voz e idioma, PIN y copias de seguridad (la app avisa cada semana).'],
  ['#profile-chip', 'Perfiles', 'Cada persona tiene su propio tablero, agenda y seguimiento. Tócalo para cambiar de perfil.']
];
const KEY = 'pictomaru-tour-v1';
export const tourDone = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return true; } };
const markDone = () => { try { localStorage.setItem(KEY, '1'); } catch { /* sin almacenamiento */ } };

export function startTour(force = false) {
  if (!force && tourDone()) return;
  if (location.hash !== '#/home' && location.hash !== '' && location.hash !== '#/') { location.hash = '#/home'; setTimeout(() => startTour(true), 400); return; }
  document.querySelector('.tour')?.remove();
  const steps = STEPS.filter(([sel]) => document.querySelector(sel));
  if (!steps.length) return;
  let i = 0;
  const title = h('h2', { id: 'tour-title' }), text = h('p', { id: 'tour-text' }), count = h('span', { class: 'muted' });
  const prev = h('button', { type: 'button', class: 'btn', text: '◀ Anterior', onclick: () => show(i - 1) });
  const next = h('button', { type: 'button', class: 'btn primary', onclick: () => (i === steps.length - 1 ? end() : show(i + 1)) });
  const box = h('div', { class: 'tour', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'tour-title', 'aria-describedby': 'tour-text' },
    count, title, text, h('div', { class: 'row' }, prev, next, h('button', { type: 'button', class: 'btn ghost', text: 'Saltar', onclick: end })));
  const clear = () => document.querySelectorAll('.tour-target').forEach(e => e.classList.remove('tour-target'));
  function show(n) {
    i = Math.max(0, Math.min(steps.length - 1, n)); clear();
    const [sel, t, d] = steps[i], el = document.querySelector(sel);
    el?.classList.add('tour-target'); el?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    title.textContent = t; text.textContent = d; count.textContent = 'Paso ' + (i + 1) + ' de ' + steps.length;
    prev.disabled = i === 0; next.textContent = i === steps.length - 1 ? '✓ Terminar' : 'Siguiente ▶';
    next.focus();
  }
  function end() { clear(); box.remove(); markDone(); document.removeEventListener('keydown', onKey); }
  const onKey = e => { if (e.key === 'Escape') end(); };
  document.addEventListener('keydown', onKey);
  document.body.append(box); show(0);
}
