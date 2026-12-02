// Roles y PIN. El PIN impide que la persona usuaria entre por error en la configuración o en el panel
// de seguimiento. Se guarda como derivación PBKDF2-SHA256 con sal (nunca en claro). NO cifra los datos:
// alguien con acceso técnico al dispositivo podría leerlos.
import { store } from './store.js';

export const ROLES = {
  usuario: { label: 'Usuario', icon: '🙂' },
  familia: { label: 'Familia', icon: '🏡' },
  profesional: { label: 'Profesional', icon: '🩺' },
  profesor: { label: 'Profesor', icon: '🧑‍🏫' }
};
// Matriz de permisos real: cada acción protegida comprueba can().
const PERMS = {
  usuario: [],
  familia: ['edit-content', 'manage-profiles', 'backup', 'settings', 'view-panel', 'add-observation', 'export-report', 'view-class', 'manage-classes'],
  profesional: ['edit-content', 'view-panel', 'add-observation', 'manage-goals', 'evaluate-goals', 'export-report', 'settings', 'view-class', 'manage-classes'],
  // Profesor/a: trabaja con varios alumnos (panel de clase), registra objetivos y observaciones y exporta informes.
  // No puede borrar perfiles, hacer copias ni restablecer la app (eso queda para la familia o quien administra la tablet).
  profesor: ['edit-content', 'view-panel', 'add-observation', 'manage-goals', 'evaluate-goals', 'export-report', 'view-class', 'manage-classes', 'create-profiles']
};
const IDLE_MS = 10 * 60 * 1000;
let session = { role: 'usuario', since: 0, last: 0 };
let fails = 0, lockedUntil = 0;

export const auth = {
  get role() { this._checkIdle(); return session.role; },
  can(perm) {
    const r = this.role;
    // Si no hay PIN profesional configurado, la familia gestiona también los objetivos.
    if (r === 'familia' && (perm === 'manage-goals' || perm === 'evaluate-goals') && !this.hasPin('profesional') && !this.hasPin('profesor')) return true;
    if (perm === 'create-profiles' && PERMS[r]?.includes('manage-profiles')) return true;
    return PERMS[r]?.includes(perm) || false;
  },
  hasPin(role) { return !!store.meta?.pins?.[role]?.hash; },
  anyPin() { return this.hasPin('familia') || this.hasPin('profesional') || this.hasPin('profesor'); },
  touch() { if (session.role !== 'usuario') session.last = Date.now(); },
  _checkIdle() { if (session.role !== 'usuario' && Date.now() - session.last > IDLE_MS) this.lock(); },
  lock() { session = { role: 'usuario', since: 0, last: 0 }; document.dispatchEvent(new Event('pictomaru:role')); },
  lockedFor() { return Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000)); },
  async setPin(role, pin) {
    if (!/^\d{4,8}$/.test(pin)) throw new Error('El PIN debe tener entre 4 y 8 números.');
    const salt = crypto.getRandomValues(new Uint8Array(16));
    store.meta.pins[role] = { salt: b64(salt), hash: await derive(pin, salt), iter: 150000 };
    await store.saveMeta();
  },
  async removePin(role) { delete store.meta.pins[role]; await store.saveMeta(); },
  async unlock(role, pin) {
    if (this.lockedFor()) return { ok: false, error: 'Demasiados intentos. Espera ' + this.lockedFor() + ' segundos.' };
    const rec = store.meta.pins?.[role];
    if (!rec) return { ok: false, error: 'No hay PIN configurado para este rol.' };
    const ok = (await derive(pin, unb64(rec.salt), rec.iter)) === rec.hash;
    if (!ok) {
      fails++;
      if (fails >= 5) { lockedUntil = Date.now() + 60000 * Math.min(10, fails - 4); }
      return { ok: false, error: 'PIN incorrecto.' };
    }
    fails = 0;
    session = { role, since: Date.now(), last: Date.now() };
    document.dispatchEvent(new Event('pictomaru:role'));
    return { ok: true };
  },
  // Primer uso sin ningún PIN: se entra como familia para poder configurarlo.
  enterWithoutPin(role = 'familia') {
    if (this.anyPin() || !PERMS[role] || role === 'usuario') return false;
    session = { role, since: Date.now(), last: Date.now() };
    document.dispatchEvent(new Event('pictomaru:role'));
    return true;
  }
};
async function derive(pin, salt, iterations = 150000) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return b64(new Uint8Array(bits));
}
const b64 = u8 => btoa(String.fromCharCode(...u8));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
['pointerdown', 'keydown'].forEach(t => document.addEventListener(t, () => auth.touch(), { passive: true }));
