import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zipStore, unzip, crc32, categoryToObf, categoriesToObz, readBoards } from '../../src/js/core/obf.js';
import { deflateRawSync } from 'node:zlib';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const cat = { id: 'comida', name: 'Comida', items: [{ id: 'a', label: 'Agua', text: 'Quiero agua', pos: 'sustantivo', emoji: '💧' }, { id: 'b', label: 'Pan', emoji: '🥖' }, { id: 'c', label: 'Oculto', hidden: true }] };

test('obf: CRC32 conocido', () => assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926));
test('obf: zip sin comprimir ida y vuelta', async () => {
  const z = zipStore([{ name: 'a.txt', bytes: new TextEncoder().encode('hola') }, { name: 'b/c.txt', bytes: new Uint8Array([1, 2, 3]) }]);
  const m = await unzip(z);
  assert.equal(new TextDecoder().decode(m.get('a.txt')), 'hola'); assert.deepEqual([...m.get('b/c.txt')], [1, 2, 3]);
});
test('obf: lee entradas comprimidas con deflate (como hacen otras apps)', async () => {
  // ZIP de una entrada con método 8 construido a mano.
  const data = new TextEncoder().encode('{"format":"open-board-0.1","name":"X","buttons":[{"id":1,"label":"hola"}]}'.repeat(3));
  const comp = deflateRawSync(data), name = new TextEncoder().encode('t.obf');
  const z = zipStore([{ name: 't.obf', bytes: comp }]);
  const v = new DataView(z.buffer); v.setUint16(8, 8, true); v.setUint32(22, data.length, true);   // cabecera local
  const cd = 30 + name.length + comp.length; v.setUint16(cd + 10, 8, true); v.setUint32(cd + 24, data.length, true);   // directorio central
  const m = await unzip(z);
  assert.equal(new TextDecoder().decode(m.get('t.obf')), new TextDecoder().decode(data));
});
test('obf: exportar e importar un tablero (.obf) conserva textos, imágenes, colores y orden', async () => {
  const obf = categoryToObf(cat, new Map([['a', { data: PNG, arasaac: true }]]), 4);
  assert.equal(obf.format, 'open-board-0.1'); assert.equal(obf.buttons.length, 2); assert.deepEqual(obf.grid.order, [['1', '2', null, null]]);
  assert.equal(obf.images[0].license.author_name, 'Sergio Palao');
  const { boards, skipped } = await readBoards(new TextEncoder().encode(JSON.stringify(obf)), 'x.obf');
  assert.equal(skipped, 0); assert.equal(boards[0].name, 'Comida');
  assert.deepEqual(boards[0].items.map(i => [i.label, i.text, !!i.img, i.pos, i.emoji]), [['Agua', 'Quiero agua', true, 'sustantivo', ''], ['Pan', '', false, '', '🥖']]);
});
test('obf: .obz con varios tableros y una imagen en archivo aparte', async () => {
  const z = categoriesToObz([categoryToObf(cat), categoryToObf({ id: 'x', name: 'Otro', items: [{ id: 'z', label: 'Sí' }] })]);
  const r = await readBoards(z, 'x.obz');
  assert.deepEqual(r.boards.map(b => b.name), ['Comida', 'Otro']);
  // Tablero de otra app: imagen por ruta dentro del ZIP y orden de cuadrícula distinto al de la lista.
  const png = Uint8Array.from(atob(PNG.split(',')[1]), c => c.charCodeAt(0));
  const ext = { format: 'open-board-0.1', id: 'e', name: 'Externo', buttons: [{ id: 'b1', label: 'uno', image_id: 'i1' }, { id: 'b2', label: 'dos', image_id: 'i2' }], grid: { rows: 1, columns: 2, order: [['b2', 'b1']] },
    images: [{ id: 'i1', path: 'images/1.png', content_type: 'image/png' }, { id: 'i2', url: 'https://ejemplo.org/x.svg', content_type: 'image/svg+xml' }] };
  const z2 = zipStore([{ name: 'manifest.json', bytes: new TextEncoder().encode(JSON.stringify({ root: 'boards/e.obf', paths: { boards: { e: 'boards/e.obf' } } })) },
    { name: 'boards/e.obf', bytes: new TextEncoder().encode(JSON.stringify(ext)) }, { name: 'images/1.png', bytes: png }]);
  const r2 = await readBoards(z2, 'e.obz');
  assert.deepEqual(r2.boards[0].items.map(i => [i.label, i.img.slice(0, 22)]), [['dos', ''], ['uno', 'data:image/png;base64,']]);
  assert.equal(r2.skipped, 1);
});
test('obf: archivos no válidos', async () => {
  await assert.rejects(readBoards(new TextEncoder().encode('no es json'), 'a.obf'));
  await assert.rejects(readBoards(new TextEncoder().encode('{"buttons":"x"}'), 'a.obf'));
});
