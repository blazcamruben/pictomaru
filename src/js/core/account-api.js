// Cliente de las funciones pm_*. La clave anónima solo identifica el proyecto; la sesión va en Authorization.
export function createAccountClient({ url, key, fetchImpl = fetch, session }) {
  const root = String(url || '').replace(/\/+$/, '');
  async function rpc(name, args = {}) {
    const headers = { apikey: key, 'Content-Type': 'application/json' };
    const token = session?.accessToken;
    if (token) headers.Authorization = 'Bearer ' + token;
    const r = await fetchImpl(root + '/rest/v1/rpc/' + name, { method: 'POST', headers, body: JSON.stringify(args) });
    const text = await r.text();
    let body = null;
    try { body = text ? JSON.parse(text) : null; } catch { body = null; }
    if (!r.ok) {
      const msg = body?.message || body?.error || body?.msg || ('No se pudo completar (' + r.status + ')');
      return { ok: false, code: 'http', error: String(msg).slice(0, 240) };
    }
    return body && typeof body === 'object' ? body : { ok: false, code: 'empty', error: 'Respuesta vacía' };
  }
  return { rpc };
}

async function authPost(fetchImpl, url, path, key, body) {
  const r = await fetchImpl(String(url).replace(/\/+$/, '') + path, {
    method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  const text = await r.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { error: text.slice(0, 180) }; }
  if (!r.ok) return { ok: false, error: data.error_description || data.msg || data.error || 'No se pudo entrar' };
  return { ok: true, ...data };
}

export function signUp(opts) {
  return authPost(opts.fetchImpl || fetch, opts.url, '/auth/v1/signup', opts.key, { email: opts.email, password: opts.password });
}
export function signInPassword(opts) {
  return authPost(opts.fetchImpl || fetch, opts.url, '/auth/v1/token?grant_type=password', opts.key, { email: opts.email, password: opts.password });
}
export function exchangePkce(opts) {
  return authPost(opts.fetchImpl || fetch, opts.url, '/auth/v1/token?grant_type=pkce', opts.key, { auth_code: opts.code, code_verifier: opts.verifier });
}

export function jwtPayload(token) {
  try {
    const part = String(token || '').split('.')[1];
    if (!part) return null;
    const s = part.replace(/-/g, '+').replace(/_/g, '/');
    const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4));
    return JSON.parse(atob(s + pad));
  } catch { return null; }
}

export function jwtSub(token) {
  const json = jwtPayload(token);
  return typeof json?.sub === 'string' ? json.sub : '';
}

export function jwtAal(token) {
  const aal = jwtPayload(token)?.aal;
  return aal === 'aal2' ? 'aal2' : 'aal1';
}

export function sessionFromToken(data) {
  if (!data?.access_token) return null;
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || '',
    expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000,
    aal: jwtAal(data.access_token)
  };
}

async function authRequest({ fetchImpl = fetch, url, key, session, method, path, body }) {
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (session?.accessToken) headers.Authorization = 'Bearer ' + session.accessToken;
  const r = await fetchImpl(String(url).replace(/\/+$/, '') + path, {
    method, headers, body: body == null ? undefined : JSON.stringify(body)
  });
  const text = await r.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { error: text.slice(0, 180) }; }
  if (!r.ok) return { ok: false, error: data.error_description || data.msg || data.error || data.message || 'No se pudo completar el segundo factor' };
  return { ok: true, ...data };
}

export function mfaListFactors(opts) {
  return authRequest({ ...opts, method: 'GET', path: '/auth/v1/user' }).then(data => {
    if (!data.ok) return data;
    const factors = Array.isArray(data.factors) ? data.factors : [];
    return { ok: true, factors, totp: factors.filter(f => f && (f.factor_type === 'totp' || f.factorType === 'totp')) };
  });
}

export function mfaEnroll(opts) {
  return authRequest({
    ...opts, method: 'POST', path: '/auth/v1/factors',
    body: { factor_type: 'totp', friendly_name: opts.friendlyName || 'PICTOMARU' }
  });
}

export function mfaChallenge(opts) {
  return authRequest({ ...opts, method: 'POST', path: '/auth/v1/factors/' + encodeURIComponent(opts.factorId) + '/challenge', body: {} });
}

export function mfaVerify(opts) {
  return authRequest({
    ...opts, method: 'POST', path: '/auth/v1/factors/' + encodeURIComponent(opts.factorId) + '/verify',
    body: { challenge_id: opts.challengeId, code: String(opts.code || '').replace(/\s+/g, '') }
  });
}

export function mfaUnenroll(opts) {
  return authRequest({ ...opts, method: 'DELETE', path: '/auth/v1/factors/' + encodeURIComponent(opts.factorId) });
}

export function verifiedTotp(factors) {
  return (factors || []).filter(f => f && (f.factor_type === 'totp' || f.factorType === 'totp') && (f.status === 'verified' || f.status === 'Verified'));
}

export function needsSecondFactor(session, factors) {
  return verifiedTotp(factors).length > 0 && jwtAal(session?.accessToken) !== 'aal2';
}

export function cleanTotpCode(code) {
  const t = String(code || '').replace(/\D/g, '');
  return t.length === 6 ? t : '';
}
