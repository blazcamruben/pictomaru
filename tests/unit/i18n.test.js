import { test } from 'node:test';
import assert from 'node:assert/strict';
import { t, setLang, uiLang, _table } from '../../src/js/core/i18n.js';

test('i18n: cada texto tiene sus cuatro traducciones', () => {
  for (const [es, v] of Object.entries(_table)) { assert.equal(v.length, 4, es); v.forEach(x => assert.ok(x && x.trim(), es)); }
});
test('i18n: idioma elegido, castellano por defecto y texto sin traducir', () => {
  assert.equal(t('Comunicar', 'en'), 'Talk');
  assert.equal(t('Comunicar', 'eu'), 'Komunikatu');
  assert.equal(t('Comunicar', 'es'), 'Comunicar');
  assert.equal(t('Texto que no existe', 'ca'), 'Texto que no existe');
  setLang('gl'); assert.equal(uiLang(), 'gl'); assert.equal(t('Juegos'), 'Xogos');
  setLang('xx'); assert.equal(uiLang(), 'es'); assert.equal(t('Juegos'), 'Juegos');
});
