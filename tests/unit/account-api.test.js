import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAccountClient, signInPassword, exchangePkce, sessionFromToken, jwtSub, jwtAal } from '../../src/js/core/account-api.js';
import { accountServer, looksLikeServiceRole } from '../../src/js/core/account-config.js';
import { createPkce, googleAuthorizeUrl, parseAuthCallback } from '../../src/js/core/account-auth.js';

const anon = 'eyJhbGciOiJIUzI1NiJ9.' + Buffer.from(JSON.stringify({ role: 'anon' })).toString('base64url') + '.x';
const secret = 'eyJhbGciOiJIUzI1NiJ9.' + Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64url') + '.x';

test('la dirección vacía no activa la cuenta y la clave de servicio se rechaza', () => {
  assert.equal(accountServer({}), null);
  assert.equal(accountServer({ account: { url: 'https://ejemplo.supabase.co', key: 'corta' } }), null);
  assert.equal(looksLikeServiceRole(secret), true);
  assert.equal(looksLikeServiceRole('sb_secret_abc'), true);
  assert.equal(accountServer({ account: { url: 'https://ejemplo.supabase.co', key: secret } }), null);
  const ok = accountServer({ account: { url: 'https://ejemplo.supabase.co/', key: anon } });
  assert.equal(ok.url, 'https://ejemplo.supabase.co');
});

test('el cliente llama a la función y no manda la clave de sesión al sitio equivocado', async () => {
  const seen = [];
  const fetchImpl = async (url, init) => {
    seen.push({ url, init });
    if (String(url).includes('/rpc/')) return { ok: true, text: async () => JSON.stringify({ ok: true, student_id: 's' }) };
    return { ok: true, text: async () => JSON.stringify({ access_token: 'a.b.c', refresh_token: 'r', expires_in: 10 }) };
  };
  const client = createAccountClient({ url: 'https://ejemplo.supabase.co', key: anon, fetchImpl, session: { accessToken: 'sesion' } });
  const r = await client.rpc('pm_create_student', { _display_name: 'Luca' });
  assert.equal(r.ok, true);
  assert.equal(seen[0].init.headers.Authorization, 'Bearer sesion');
  assert.equal(seen[0].init.headers.apikey, anon);
  assert.ok(!seen[0].init.body.includes('service_role'));
  const inn = await signInPassword({ url: 'https://ejemplo.supabase.co', key: anon, email: 'a@b.c', password: 'secreta', fetchImpl });
  assert.equal(sessionFromToken(inn).refreshToken, 'r');
  const pkce = await exchangePkce({ url: 'https://ejemplo.supabase.co', key: anon, code: 'codigo', verifier: 'ver', fetchImpl });
  assert.equal(pkce.access_token, 'a.b.c');
  assert.ok(seen.some(s => s.url.includes('grant_type=pkce') && s.init.body.includes('code_verifier')));
});

test('Google vuelve al enlace de la app y el reto PKCE no es el verificador', async () => {
  const pkce = await createPkce();
  assert.notEqual(pkce.challenge, pkce.verifier);
  const url = googleAuthorizeUrl({ url: 'https://ejemplo.supabase.co', challenge: pkce.challenge });
  assert.match(url, /^https:\/\/ejemplo\.supabase\.co\/auth\/v1\/authorize\?/);
  assert.ok(url.includes('redirect_to=es.pictomaru.app'));
  assert.deepEqual(parseAuthCallback('es.pictomaru.app://auth/callback?code=abc'), { code: 'abc', error: '' });
  assert.equal(parseAuthCallback('https://ejemplo.test/callback?code=abc'), null);
  const token = 'h.' + Buffer.from(JSON.stringify({ sub: '11111111-1111-4111-8111-111111111111' })).toString('base64url') + '.s';
  assert.equal(jwtSub(token), '11111111-1111-4111-8111-111111111111');
  assert.equal(jwtAal(token), 'aal1');
});
