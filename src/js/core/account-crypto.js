// Cifrado de las cuentas vinculadas. La clave del cuaderno (DEK) no sale de la tablet en claro.
// El envoltorio es ECDH P-256 + HKDF + AES-GCM (pm-ecies-v1). La recuperación usa PBKDF2 y solo
// se guarda el resultado cifrado.
import { base32Encode } from './account-link.js';

const enc = new TextEncoder();
const b64u = bytes => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64u = s => {
  const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4));
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad);
  return Uint8Array.from(bin, c => c.charCodeAt(0));
};

export function newDek() { return crypto.getRandomValues(new Uint8Array(32)); }
export const dekToText = b64u;
export const dekFromText = fromB64u;

export async function generateIdentity() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const priv = await crypto.subtle.exportKey('jwk', pair.privateKey);
  return { publicKey: 'p256.' + b64u(raw), privateKey: JSON.stringify({ crv: priv.crv, x: priv.x, y: priv.y, d: priv.d }) };
}

async function publicFromText(text) {
  if (!String(text).startsWith('p256.')) throw new Error('clave');
  return crypto.subtle.importKey('raw', fromB64u(text.slice(5)), { name: 'ECDH', namedCurve: 'P-256' }, true, []);
}
async function privateFromText(text) {
  const j = JSON.parse(text);
  return crypto.subtle.importKey('jwk', { kty: 'EC', crv: j.crv, x: j.x, y: j.y, d: j.d }, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
}
async function aesFromShared(shared) {
  const base = await crypto.subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: enc.encode('pm-ecies-v1') },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function wrapDek(dek, recipientPublic) {
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await publicFromText(recipientPublic) }, eph.privateKey, 256));
  const key = await aesFromShared(shared);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, dek));
  const ephRaw = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const out = new Uint8Array(1 + ephRaw.length + iv.length + ct.length);
  out[0] = 0x01; out.set(ephRaw, 1); out.set(iv, 1 + ephRaw.length); out.set(ct, 1 + ephRaw.length + iv.length);
  return b64u(out);
}

export async function unwrapDek(wrapped, privateKey) {
  const raw = fromB64u(wrapped);
  if (raw[0] !== 0x01 || raw.length < 1 + 65 + 12 + 16) throw new Error('envoltorio');
  const eph = await crypto.subtle.importKey('raw', raw.subarray(1, 66), { name: 'ECDH', namedCurve: 'P-256' }, true, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: eph }, await privateFromText(privateKey), 256));
  const key = await aesFromShared(shared);
  const iv = raw.subarray(66, 78);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, raw.subarray(78));
  return new Uint8Array(plain);
}

async function recoveryKey(code, salt) {
  const base = await crypto.subtle.importKey('raw', code, 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 210000 },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

// 20 bytes, se enseña una vez. El servidor solo recibe wrapRecovery, nunca este código.
export function newRecoveryCode() {
  const raw = crypto.getRandomValues(new Uint8Array(20));
  const text = base32Encode(raw);
  return { raw, text: text.match(/.{4}/g).join('-') };
}
export function parseRecoveryCode(text) {
  const compact = String(text || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (compact.length !== 32) return null;
  let bits = 0, value = 0n, out = [];
  for (const ch of compact) {
    const idx = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'.indexOf(ch);
    if (idx < 0) return null;
    value = (value << 5n) | BigInt(idx); bits += 5;
    if (bits >= 8) { bits -= 8; out.push(Number((value >> BigInt(bits)) & 255n)); value = bits ? value & ((1n << BigInt(bits)) - 1n) : 0n; }
  }
  return Uint8Array.from(out);
}

export async function wrapRecovery(dek, code) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await recoveryKey(code, salt);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, dek));
  const out = new Uint8Array(1 + salt.length + iv.length + ct.length);
  out[0] = 0x02; out.set(salt, 1); out.set(iv, 17); out.set(ct, 29);
  return b64u(out);
}
export async function unwrapRecovery(wrapped, code) {
  const raw = fromB64u(wrapped);
  if (raw[0] !== 0x02) throw new Error('recuperación');
  const key = await recoveryKey(code, raw.subarray(1, 17));
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.subarray(17, 29) }, key, raw.subarray(29));
  return new Uint8Array(plain);
}

export async function sealJson(dek, obj) {
  const key = await crypto.subtle.importKey('raw', dek, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj))));
  const out = new Uint8Array(1 + iv.length + ct.length);
  out[0] = 0x01; out.set(iv, 1); out.set(ct, 13);
  return b64u(out);
}
export async function openJson(dek, payload) {
  const raw = fromB64u(payload);
  if (raw[0] !== 0x01) throw new Error('formato');
  const key = await crypto.subtle.importKey('raw', dek, 'AES-GCM', false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.subarray(1, 13) }, key, raw.subarray(13));
  return JSON.parse(new TextDecoder().decode(plain));
}
