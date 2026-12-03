// Entrada con Google: el navegador del sistema vuelve con es.pictomaru.app://auth/callback?code=
// El verificador PKCE se queda en esta tablet hasta el canje y no se manda al servidor de pictogramas.
import { AUTH_REDIRECT } from './account-config.js';
import { exchangePkce, sessionFromToken } from './account-api.js';

const VERIFIER = 'pm-account-pkce';
const b64u = bytes => {
  let s = '';
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export async function createPkce() {
  const verifier = b64u(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return { verifier, challenge: b64u(new Uint8Array(digest)) };
}

export function googleAuthorizeUrl({ url, challenge, redirect = AUTH_REDIRECT }) {
  const q = new URLSearchParams({
    provider: 'google', redirect_to: redirect, code_challenge: challenge, code_challenge_method: 'S256'
  });
  return String(url).replace(/\/+$/, '') + '/auth/v1/authorize?' + q;
}

export function parseAuthCallback(raw) {
  const s = String(raw || '');
  if (!s.startsWith('es.pictomaru.app://auth/callback')) return null;
  const p = new URLSearchParams(s.split('?')[1] || '');
  return { code: p.get('code') || '', error: p.get('error_description') || p.get('error') || '' };
}

const mem = () => { try { return globalThis.sessionStorage; } catch { return null; } };

export async function beginGoogle({ url }) {
  const pkce = await createPkce();
  mem()?.setItem(VERIFIER, pkce.verifier);
  return googleAuthorizeUrl({ url, challenge: pkce.challenge });
}

export async function completeCallback(rawUrl, { url, key, fetchImpl, sessionStore }) {
  const parsed = parseAuthCallback(rawUrl);
  if (!parsed) return { ok: false, error: 'Ese enlace no es de la cuenta.' };
  if (parsed.error) return { ok: false, error: parsed.error };
  if (!parsed.code) return { ok: false, error: 'El enlace no trae el código de acceso.' };
  const verifier = mem()?.getItem(VERIFIER) || '';
  mem()?.removeItem(VERIFIER);
  if (!verifier) return { ok: false, error: 'Vuelve a pulsar Google en esta misma tablet.' };
  const data = await exchangePkce({ url, key, code: parsed.code, verifier, fetchImpl });
  const session = sessionFromToken(data);
  if (!session) return { ok: false, error: data.error || 'No se pudo entrar.' };
  await sessionStore?.set?.(session);
  return { ok: true };
}

// En el navegador de desarrollo no hay enlace profundo: no hace nada.
export function installAuthCallback() {
  const cap = globalThis.window?.Capacitor;
  if (!cap?.isNativePlatform?.()) return;
  const app = cap.Plugins?.App;
  if (!app?.addListener) return;
  app.addListener('appUrlOpen', async ({ url } = {}) => {
    if (!url || !url.startsWith('es.pictomaru.app://auth/callback')) return;
    const { store } = await import('./store.js');
    const { accountServer } = await import('./account-config.js');
    const srv = accountServer(store.meta);
    if (!srv) return;
    const { db } = await import('./db.js');
    await completeCallback(url, { ...srv, sessionStore: { set: v => db.set('accountSession', v) } });
    location.hash = '#/account';
  });
}
