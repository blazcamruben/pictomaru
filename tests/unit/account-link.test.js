import { test } from 'node:test';
import assert from 'node:assert/strict';
import { base32Encode, normalizeTyped, formatTyped, buildAccountQr, parseAccountQr } from '../../src/js/core/account-link.js';
import { qrMatrix } from '../../src/js/core/qr.js';
import { parsePayload } from '../../src/js/core/qrscan.js';

test('base32 de 32 bytes coincide con el servidor', () => {
  const zeros = new Uint8Array(32);
  assert.equal(base32Encode(zeros), '0'.repeat(52));
  const seq = Uint8Array.from({ length: 32 }, (_, i) => i);
  assert.equal(base32Encode(seq), '000G40R40M30E209185GR38E1W8124GK2GAHC5RR34D1P70X3RFG');
});

test('el código dictado ignora espacios, mayúsculas e I/L/O, y rechaza PM-', () => {
  const compact = base32Encode(Uint8Array.from({ length: 32 }, (_, i) => i));
  const messy = compact.toLowerCase().replace(/0/g, 'O').replace(/(.{4})/g, '$1 ').trim();
  assert.equal(normalizeTyped(messy), compact);
  assert.equal(formatTyped(messy).length, 64);
  assert.equal(normalizeTyped('PM-ABCDE-FGHJK-LMNPQ-RSTVW-XYZ23'), '');
  assert.equal(normalizeTyped('sb_secret_no'), '');
});

test('el QR v2 cabe en la versión 10 y no es un QR v1 ni lleva el nombre', () => {
  const token = 'A'.repeat(43);
  const payload = buildAccountQr({ token, publicCode: 'ab'.repeat(16), purpose: 'dispositivo_alumno', expiresAt: '2030-01-01T00:00:00Z' });
  assert.equal(parsePayload(payload), null);
  const parsed = parseAccountQr(payload);
  assert.equal(parsed.purpose, 'dispositivo_alumno');
  assert.equal(parsed.token, token);
  assert.ok(!payload.toLowerCase().includes('luca'));
  assert.ok(qrMatrix(payload).length <= 57);
});
