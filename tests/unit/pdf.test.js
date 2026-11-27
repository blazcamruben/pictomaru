import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makePdf } from '../../src/js/core/pdf.js';

const latin1 = u8 => Buffer.from(u8).toString('latin1');

test('pdf: estructura válida (cabecera, xref con offsets correctos, trailer, EOF)', () => {
  const s = latin1(makePdf([{ text: 'Informe de la clase', style: 'h1' }, { text: 'Lucía: 12 frases · niño ñandú', style: 'p' }], { title: 'Prueba', footer: 'PICTOMARU' }));
  assert.ok(s.startsWith('%PDF-1.4'));
  assert.ok(s.trimEnd().endsWith('%%EOF'));
  const xref = Number(s.match(/startxref\s+(\d+)/)[1]);
  assert.equal(s.slice(xref, xref + 4), 'xref');
  const offs = [...s.slice(xref).matchAll(/^(\d{10}) 00000 n/gm)].map(m => Number(m[1]));
  offs.forEach((o, i) => assert.match(s.slice(o, o + 12), new RegExp('^' + (i + 1) + ' 0 obj')));
  for (const m of s.matchAll(/\/Length (\d+) >>\nstream\n/g)) assert.equal(s.slice(m.index + m[0].length + Number(m[1]), m.index + m[0].length + Number(m[1]) + 10), '\nendstream');
  assert.ok(s.includes('Luc\\355a'), 'acentos en WinAnsi (octal)');
});
test('pdf: texto largo genera varias páginas y paréntesis escapados', () => {
  const blocks = Array.from({ length: 200 }, (_, i) => ({ text: 'Línea (' + i + ') ' + 'palabra '.repeat(20), style: 'p' }));
  const s = latin1(makePdf(blocks, { title: 'Largo' }));
  const pages = Number(s.match(/\/Count (\d+)/)[1]);
  assert.ok(pages > 3, 'páginas: ' + pages);
  assert.ok(s.includes('\\(0\\)'));
  assert.ok(s.includes('P\\341gina ' + pages + ' de ' + pages));
});
