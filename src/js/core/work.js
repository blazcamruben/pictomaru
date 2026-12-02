// Ayudas para el trabajo compartido casa-cole: de dónde es cada registro y envío a las tablets vinculadas.
import { store } from './store.js';
import { auth, ROLES } from './auth.js';

export const placeOf = (role = auth.role) => role === 'familia' ? 'casa' : role === 'profesional' ? 'terapia' : 'cole';
export const PLACE_LABEL = { casa: '🏡 Casa', cole: '🏫 Cole', terapia: '🩺 Terapia' };
export const whoAmI = () => String(store.meta?.sync?.names?.[auth.role === 'familia' ? 'familia' : auth.role === 'usuario' ? 'alumno' : 'profesor'] || store.meta?.sync?.name || ROLES[auth.role]?.label || '').slice(0, 40);

// Envía un cambio a las tablets vinculadas (si el perfil tiene vínculo). Nunca rompe el guardado local:
// si no se puede enviar, avisa y lo deja como está.
export async function share(type, data) {
  if (!store.data?.link) return false;
  try { const { emit } = await import('./sync.js'); return await emit(store.meta.active, type, { ...data, role: auth.role }); }
  catch (e) { (await import('./ui.js')).toast(e.message || 'No se pudo enviar a las tablets vinculadas.', 'warn'); return false; }
}
