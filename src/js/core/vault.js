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
  // Cifra todo lo guardado (perfiles, fotos, audios, copias internas). store.flush() debe ejecutarse antes.
  async enable(store, password) {
    const err = this.validate(password); if (err) throw new Error(err);
    const salt = crypto.getRandomValues(new Uint8Array(16)), key = await derive(password, salt);
    for (const k of await db.keys()) {
      if (k === 'meta') continue;
      const raw = await db.getRaw(k);
      if (raw && raw.__enc === 1) continue;
      await db.setRaw(k, await encryptValue(raw, key));
    }
    vaultKey.set(key);
    store.meta.vault = { salt: b64(salt), iter: ITER, check: await encryptValue(CHECK, key), since: new Date().toISOString() };
    await store.saveMeta();
  },
  async disable(store) {
    for (const k of await db.keys()) {
      if (k === 'meta') continue;
      const raw = await db.getRaw(k);
      if (raw && raw.__enc === 1) await db.setRaw(k, await decryptValue(raw));
    }
    delete store.meta.vault; vaultKey.set(null); await store.saveMeta();
  }
};
