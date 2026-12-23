import { h, pageHeader, toast } from '../core/ui.js';
import { store } from '../core/store.js';
import { speech } from '../core/speech.js';
import { shareText } from '../core/native.js';
import { HELP_MESSAGES } from '../data/defaults.js';

// Pantalla de petición de ayuda. Muestra y dice el mensaje en grande para enseñarlo a otra persona.
// No envía alertas automáticas ni sustituye al 112.
export function render(root) {
  const s = store.settings;
  let current = HELP_MESSAGES[0].text;
  const msg = h('p', { class: 'help-message', 'aria-live': 'assertive', text: current });
  const sayIt = () => speech.speak(current, { ...s, rate: Math.min(s.rate, 0.95) });
  root.append(pageHeader('Pedir ayuda', 'Toca un mensaje: se dirá en voz alta y se mostrará en grande'),
    msg,
    h('div', { class: 'row', style: { justifyContent: 'center', margin: '14px 0' } },
      h('button', { type: 'button', class: 'btn big primary', text: '🔊 Repetir', onclick: sayIt }),
      h('button', { type: 'button', class: 'btn big', text: '📤 Enviar a alguien', onclick: async () => {
        try { if (!(await shareText(current))) toast('Compartir no está disponible: enseña la pantalla.'); } catch (e) { if (e?.name !== 'AbortError') toast('No se pudo compartir.'); } } })),
    h('div', { class: 'board', style: { '--cols': Math.min(4, Math.max(2, s.columns)) } }, HELP_MESSAGES.map(m => h('button', { type: 'button', class: 'picto', 'aria-label': m.label + ': ' + m.text, onclick: () => {
      current = m.text; msg.textContent = m.text; sayIt(); store.log('ayuda', m.label);
    } }, h('span', { class: 'pimg' }, h('span', { class: 'pemoji', text: m.emoji })), h('span', { class: 'plabel', text: m.label })))),
    s.hiddenModules.includes('pain') ? '' : h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '14px' } }, h('a', { class: 'btn big', href: '#/pain', text: '🤕 Señalar dónde me duele' })),
    cardView(store.data.card),
    h('p', { class: 'muted', style: { marginTop: '16px' }, text: 'Importante: esta pantalla no avisa automáticamente a nadie. En una emergencia llama al 112.' }));
  setTimeout(sayIt, 300);
}

function cardView(c) {
  if (!c.show || !(c.name || c.contactName || c.phone || c.notes)) return '';
  const tel = p => h('a', { class: 'btn big primary', href: 'tel:' + p.replace(/[^0-9+]/g, ''), text: '📞 Llamar ' + p });
  return h('section', { class: 'card stack', style: { marginTop: '16px' }, 'aria-label': 'Ficha de ayuda' },
    h('h2', { text: '🪪 Para quien me ayude' }),
    c.name ? h('p', { style: { fontSize: '1.3rem', margin: 0 } }, 'Me llamo ', h('strong', { text: c.name })) : null,
    c.contactName ? h('p', { style: { margin: 0 } }, 'Persona de contacto: ', h('strong', { text: c.contactName })) : null,
    h('div', { class: 'row' }, c.phone ? tel(c.phone) : null, c.phone2 ? tel(c.phone2) : null),
    c.notes ? h('p', { style: { whiteSpace: 'pre-wrap', margin: 0 }, text: c.notes }) : null);
}
