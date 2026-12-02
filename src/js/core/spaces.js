// Tres espacios independientes en la misma app: el del alumno (sin PIN), el de la familia y el del profesorado
// (cada uno con su PIN). Cada espacio tiene su propio inicio y su propio nombre en el vínculo casa-cole.
import { store } from './store.js';
import { auth } from './auth.js';

export const SPACES = {
  alumno: { icon: '🧒', label: 'Alumno', roles: ['usuario'] },
  familia: { icon: '🏡', label: 'Familia', roles: ['familia'] },
  profesor: { icon: '🧑‍🏫', label: 'Profesorado', roles: ['profesor', 'profesional'] }
};
export const spaceOf = (role = auth.role) => role === 'familia' ? 'familia' : role === 'profesor' || role === 'profesional' ? 'profesor' : 'alumno';
// Qué se abre al arrancar la app: preguntar quién la usa, o directamente el espacio del alumno (tablet solo para él).
export const startSpace = () => (store.meta?.startSpace === 'alumno' ? 'alumno' : 'ask');
export async function setStartSpace(v) { store.meta.startSpace = v === 'alumno' ? 'alumno' : 'ask'; await store.saveMeta(); }
