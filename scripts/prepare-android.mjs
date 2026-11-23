// Copia la app web (src/) a www/ (carpeta que empaqueta Capacitor) y genera la lista offline del service worker.
import { cp, rm, readdir, readFile, writeFile, stat } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
const root = process.cwd(), src = join(root, 'src'), out = join(root, 'www');
await rm(out, { recursive: true, force: true });
await cp(src, out, { recursive: true });
async function walk(dir) {
  const list = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) list.push(...await walk(p)); else list.push(p);
  }
  return list;
}
const files = (await walk(out)).map(f => './' + relative(out, f).split(sep).join('/')).filter(f => f !== './sw.js').sort();
const swPath = join(out, 'sw.js');
await writeFile(swPath, (await readFile(swPath, 'utf8')).replace('/*PRECACHE*/', files.map(f => JSON.stringify(f)).join(',')));
let bytes = 0; for (const f of files) bytes += (await stat(join(out, f))).size;
console.log(`www/ preparado: ${files.length} archivos, ${(bytes / 1024).toFixed(0)} KB`);
