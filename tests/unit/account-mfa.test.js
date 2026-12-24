import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  jwtAal, sessionFromToken, mfaEnroll, mfaChallenge, mfaVerify, mfaUnenroll, mfaListFactors,
  needsSecondFactor, cleanTotpCode, verifiedTotp
} from '../../src/js/core/account-api.js';

const tok = (aal) => 'h.' + Buffer.from(JSON.stringify({ sub: '11111111-1111-4111-8111-111111111111', aal })).toString('base64url') + '.s';

test('el segundo factor es opcional: sin factores no se pide código', () => {
  assert.equal(jwtAal(tok('aal1')), 'aal1');
  assert.equal(jwtAal(tok('aal2')), 'aal2');
  assert.equal(needsSecondFactor({ accessToken: tok('aal1') }, []), false);
  assert.equal(needsSecondFactor({ accessToken: tok('aal1') }, [{ factor_type: 'totp', status: 'unverified' }]), false);
  assert.equal(needsSecondFactor({ accessToken: tok('aal1') }, [{ factor_type: 'totp', status: 'verified' }]), true);
  assert.equal(needsSecondFactor({ accessToken: tok('aal2') }, [{ factor_type: 'totp', status: 'verified' }]), false);
  assert.equal(cleanTotpCode('12 34 56'), '123456');
  assert.equal(cleanTotpCode('12345'), '');
  assert.equal(verifiedTotp([{ factor_type: 'totp', status: 'verified' }, { factor_type: 'phone', status: 'verified' }]).length, 1);
  assert.equal(sessionFromToken({ access_token: tok('aal2'), expires_in: 10 }).aal, 'aal2');
});

test('el cliente llama a enrolar, retar, verificar, listar y quitar el segundo factor', async () => {
  const seen = [];
  const fetchImpl = async (url, init) => {
    seen.push({ url: String(url), method: init.method, headers: init.headers, body: init.body || '' });
    if (String(url).endsWith('/auth/v1/user')) return { ok: true, text: async () => JSON.stringify({ factors: [{ id: 'f1', factor_type: 'totp', status: 'verified' }] }) };
    if (String(url).endsWith('/factors') && init.method === 'POST') {
      return { ok: true, text: async () => JSON.stringify({ id: 'f1', type: 'totp', totp: { secret: 'ABCD', uri: 'otpauth://totp/PICTOMARU:a?secret=ABCD' } }) };
    }
    if (String(url).includes('/challenge')) return { ok: true, text: async () => JSON.stringify({ id: 'c1' }) };
    if (String(url).includes('/verify')) return { ok: true, text: async () => JSON.stringify({ access_token: tok('aal2'), refresh_token: 'r', expires_in: 20 }) };
    if (init.method === 'DELETE') return { ok: true, text: async () => JSON.stringify({ id: 'f1' }) };
    return { ok: false, text: async () => JSON.stringify({ error: 'no' }) };
  };
  const session = { accessToken: tok('aal1') };
  const base = { url: 'https://ejemplo.supabase.co', key: 'anon-key-larga-de-prueba', session, fetchImpl };
  const listed = await mfaListFactors(base);
  assert.equal(listed.totp.length, 1);
  const enrolled = await mfaEnroll(base);
  assert.equal(enrolled.totp.secret, 'ABCD');
  const challenged = await mfaChallenge({ ...base, factorId: 'f1' });
  assert.equal(challenged.id, 'c1');
  const verified = await mfaVerify({ ...base, factorId: 'f1', challengeId: 'c1', code: '123456' });
  assert.equal(sessionFromToken(verified).aal, 'aal2');
  const gone = await mfaUnenroll({ ...base, factorId: 'f1' });
  assert.equal(gone.ok, true);
  assert.ok(seen.every(s => s.headers.Authorization === 'Bearer ' + session.accessToken));
  assert.ok(seen.some(s => s.url.endsWith('/auth/v1/factors') && s.body.includes('totp')));
  assert.ok(seen.some(s => s.method === 'DELETE' && s.url.includes('/factors/f1')));
});
