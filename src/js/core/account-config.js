// Dirección del proyecto de cuentas. Vacía a propósito: cada familia la escribe en su tablet.
// Nunca se guarda aquí una clave, y la de servicio (service_role) se rechaza.
export const ACCOUNT_URL = '';
export const ACCOUNT_ANON_KEY = '';
export const AUTH_REDIRECT = 'es.pictomaru.app://auth/callback';

const HOST = /^https:\/\/[a-z0-9-]+\.supabase\.co$/;

function jwtPayload(key) {
  const part = String(key || '').split('.')[1];
  if (!part) return null;
  try {
    const s = part.replace(/-/g, '+').replace(/_/g, '/');
    const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4));
    return JSON.parse(atob(s + pad));
  } catch { return null; }
}

export function looksLikeServiceRole(key) {
  const raw = String(key || '');
  if (/sb_secret_/i.test(raw)) return true;
  return jwtPayload(raw)?.role === 'service_role';
}

// null si falta la dirección, la clave anónima, o si alguien pegó la clave de servicio.
export function accountServer(meta) {
  const saved = meta?.account || {};
  const url = String(saved.url || ACCOUNT_URL || '').replace(/\/+$/, '');
  const key = String(saved.key || ACCOUNT_ANON_KEY || '').trim();
  if (!HOST.test(url) || key.length < 20 || looksLikeServiceRole(key)) return null;
  return { url, key };
}
