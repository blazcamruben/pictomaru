// Cifrado opcional de copias de seguridad con contraseña (WebCrypto).
// AES-GCM 256 bits; clave derivada con PBKDF2-SHA256 (250 000 iteraciones) y sal aleatoria.
// Sin la contraseña no es posible recuperar la copia: PICTOMARU no la guarda en ningún sitio.
const ITER = 250000;
const enc = new TextEncoder(), dec = new TextDecoder();

function toB64(u8) {
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
function fromB64(b64) {
  const bin = atob(b64), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return u8;
}
async function key(password, salt, iterations, usage) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, { name: 'AES-GCM', length: 256 }, false, [usage]);
}
export function checkPassword(pw) {
  if (typeof pw !== 'string' || pw.length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
  return null;
}
export async function encryptText(text, password) {
  const err = checkPassword(password); if (err) throw new Error(err);
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const k = await key(password, salt, ITER, 'encrypt');
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, enc.encode(text)));
  return JSON.stringify({ format: 'pictomaru-backup-cifrada', version: 1, kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: ITER, salt: toB64(salt) },
    cipher: { name: 'AES-GCM', iv: toB64(iv) }, createdAt: new Date().toISOString(), data: toB64(ct) });
}
export function isEncrypted(obj) { return obj && typeof obj === 'object' && obj.format === 'pictomaru-backup-cifrada'; }
export async function decryptText(obj, password) {
  if (!isEncrypted(obj) || obj.version !== 1 || obj.cipher?.name !== 'AES-GCM' || obj.kdf?.name !== 'PBKDF2') throw new Error('Formato de copia cifrada no compatible.');
  const iterations = Number(obj.kdf.iterations);
  if (!Number.isInteger(iterations) || iterations < 100000 || iterations > 2000000) throw new Error('Parámetros de cifrado no válidos.');
  try {
    const k = await key(password, fromB64(obj.kdf.salt), iterations, 'decrypt');
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(obj.cipher.iv) }, k, fromB64(obj.data));
    return dec.decode(pt);
  } catch { throw new Error('Contraseña incorrecta o archivo dañado.'); }
}
