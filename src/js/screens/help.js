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
    h('p', { class: 'muted', style: { marginTop: '16px' }, text: 'Importante: esta pantalla no avisa automáticamente a nadie. En una emergencia llama al 112.' }));
  setTimeout(sayIt, 300);
}
