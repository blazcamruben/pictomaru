// Protección de los datos en el dispositivo con contraseña (opcional).
// Clave AES-256-GCM derivada con PBKDF2-SHA256 (310 000 iteraciones). Sin la contraseña, los datos no se pueden recuperar.
import { db, vaultKey, decryptValue, encryptValue } from './db.js';
const ITER = 310000, CHECK = 'pictomaru-ok';
const b64 = u8 => btoa(String.fromCharCode(...u8)), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function derive(password, salt, iterations = ITER) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
let fails = 0, until = 0;
export const vault = {
  enabled: meta => !!meta?.vault?.salt,
  validate(pw) { return typeof pw === 'string' && pw.length >= 8 ? null : 'La contraseña debe tener al menos 8 caracteres.'; },
  async unlock(meta, password) {
    if (Date.now() < until) return { ok: false, error: 'Demasiados intentos. Espera ' + Math.ceil((until - Date.now()) / 1000) + ' s.' };
    const key = await derive(password, unb64(meta.vault.salt), meta.vault.iter);
    try { if ((await decryptValue(meta.vault.check, key)) !== CHECK) throw 0; }
    catch { fails++; if (fails >= 5) until = Date.now() + 30000 * (fails - 4); return { ok: false, error: 'Contraseña incorrecta.' }; }
    fails = 0; vaultKey.set(key); return { ok: true };
  },
  // Cifra todo lo guardado (perfiles, nombres, fotos, audios, copias internas). store.flush() debe ejecutarse antes.
  // Lo primero que se guarda es la sal y la prueba de la contraseña, con el estado «enabling»: si la app se cierra a
  // mitad, al abrir se pide la contraseña y se termina el trabajo. Mientras tanto se leen bien datos cifrados y sin cifrar.
  async enable(store, password) {
    const err = this.validate(password); if (err) throw new Error(err);
    if (busy || store.meta.vault) throw new Error('La protección ya está activada o en marcha.');
    busy = true;
    try {
      const salt = crypto.getRandomValues(new Uint8Array(16)), key = await derive(password, salt);
      store.meta.vault = { salt: b64(salt), iter: ITER, check: await encryptValue(CHECK, key), since: new Date().toISOString(), state: 'enabling' };
      vaultKey.set(key);
      try { await store.saveMeta(); }
      catch (e) { delete store.meta.vault; vaultKey.set(null); throw e; }
      try { await encryptAll(key); }
      catch (e) { await undo(store).catch(() => {}); throw e; }   // sin espacio, por ejemplo: se deja todo como estaba
      delete store.meta.vault.state; await store.saveMeta();
    } finally { busy = false; }
  },
  async disable(store) {
    if (busy) throw new Error('Espera a que termine el cambio de protección en marcha.');
    busy = true;
    try { await undo(store); } finally { busy = false; }
  },
  // Termina un cifrado o descifrado que se quedó a medias. Se llama al abrir, después de desbloquear.
  async resume(store) {
    const state = store.meta.vault?.state;
    if (!state || busy) return false;
    busy = true;
    try {
      if (state === 'disabling') await undo(store);
      else { await encryptAll(vaultKey.get()); delete store.meta.vault.state; await store.saveMeta(); }
      return true;
    } finally { busy = false; }
  }
};
let busy = false;
async function encryptAll(key) {
  for (const k of await db.keys()) if (k !== 'meta') await db.convert(k, async raw => raw?.__enc === 1 ? undefined : encryptValue(raw, key));
}
async function undo(store) {
  store.meta.vault.state = 'disabling'; await store.saveMeta();
  vaultKey.plain(true);
  for (const k of await db.keys()) if (k !== 'meta') await db.convert(k, async raw => raw?.__enc === 1 ? decryptValue(raw) : undefined);
  const vaultMeta = store.meta.vault; delete store.meta.vault;
  try { await store.saveMeta(); } catch (e) { store.meta.vault = vaultMeta; throw e; }
  vaultKey.set(null);
}
