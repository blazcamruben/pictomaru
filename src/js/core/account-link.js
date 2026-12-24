// QR e invitación de las cuentas vinculadas (v2). No usa el prefijo PICTOMARU: ni el código PM-….
export const ACCOUNT_QR_PREFIX = 'PICTOMARU2:';
export const PURPOSES = ['familia', 'profesor', 'profesional', 'dispositivo_alumno'];
const ALPH = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export function base32Encode(raw) {
  let bits = 0, value = 0n, out = '';
  for (const b of raw) {
    value = (value << 8n) | BigInt(b);
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += ALPH[Number((value >> BigInt(bits)) & 31n)];
      value = bits > 0 ? value & ((1n << BigInt(bits)) - 1n) : 0n;
    }
  }
  if (bits > 0) out += ALPH[Number((value << BigInt(5 - bits)) & 31n)];
  return out;
}

// Código dictado: mayúsculas, sin espacios ni guiones. I/L se leen como 1 y O como 0.
// Un código PM-… no es un código de cuenta y se descarta.
export function normalizeTyped(s) {
  const raw = String(s || '').trim();
  if (/pm-/i.test(raw) || /service_role|sb_secret_/i.test(raw)) return '';
  const t = raw.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (t.length !== 52 || [...t].some(c => !ALPH.includes(c))) return '';
  return t;
}

export function formatTyped(compact) {
  const t = normalizeTyped(compact);
  return t ? t.match(/.{4}/g).join('-') : '';
}

// El QR lleva el token de un solo uso, el código público de la ficha y la caducidad. Nunca el nombre.
export function buildAccountQr({ token, publicCode, purpose, expiresAt }) {
  if (!PURPOSES.includes(purpose)) throw new Error('finalidad');
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new Error('token');
  if (!/^[0-9a-f]{32}$/.test(publicCode)) throw new Error('ficha');
  const e = Math.floor(new Date(expiresAt).getTime() / 1000);
  if (!Number.isFinite(e)) throw new Error('caducidad');
  return ACCOUNT_QR_PREFIX + JSON.stringify({ v: 2, t: token, s: publicCode, r: purpose, e });
}

export function parseAccountQr(text) {
  const t = String(text || '').trim();
  if (!t.startsWith(ACCOUNT_QR_PREFIX)) return null;
  try {
    const o = JSON.parse(t.slice(ACCOUNT_QR_PREFIX.length));
    if (o?.v !== 2 || !PURPOSES.includes(o.r)) return null;
    if (typeof o.t !== 'string' || typeof o.s !== 'string' || /service_role|sb_secret_|pm-/i.test(o.t)) return null;
    return { token: o.t, publicCode: String(o.s).toLowerCase(), purpose: o.r, expiresAt: Number(o.e) || 0 };
  } catch { return null; }
}

export const isAccountQr = text => !!parseAccountQr(text);
