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

export function jwtSub(token) {
  try {
    const part = String(token || '').split('.')[1];
    if (!part) return '';
    const s = part.replace(/-/g, '+').replace(/_/g, '/');
    const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4));
    const json = JSON.parse(atob(s + pad));
    return typeof json.sub === 'string' ? json.sub : '';
  } catch { return ''; }
}

export function sessionFromToken(data) {
  if (!data?.access_token) return null;
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || '',
    expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000
  };
}
