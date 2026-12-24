// Widget de Android: se le pasa la agenda de los próximos 7 días del perfil activo (hora, emoji y título).
// Se actualiza al abrir la app, al salir de ella y al cambiar la agenda.
import { store } from './store.js';
import { isNative, hasPlugin, plugin } from './native.js';
import { todayKey } from './ui.js';

export const available = () => isNative() && hasPlugin('PictoWidget');
export async function update() {
  if (!available()) return null;
  const { itemsForDate } = await import('../screens/agenda.js');
  const days = {};
  for (let i = 0; i < 7; i++) {
    const d = new Date(); d.setDate(d.getDate() + i);
    days[todayKey(d)] = itemsForDate(d).slice(0, 30).map(a => ({ time: a.time || '', emoji: a.emoji || '', title: String(a.title || '').slice(0, 60) }));
  }
  return plugin('PictoWidget').update({ name: store.profile?.name || '', days });
}
let started = false;
export function init() {
  if (started || !available()) return; started = true;
  update().catch(() => {});
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') update().catch(() => {}); });
}
