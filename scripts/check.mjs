// Comprobaciones estáticas: sintaxis de todos los módulos, imports existentes, recursos referenciados
// y ausencia de patrones inseguros (innerHTML con datos, eval).
import { readFile, readdir, access } from 'node:fs/promises';
import { join, dirname, resolve, relative } from 'node:path';
import { execFileSync } from 'node:child_process';
const root = process.cwd(), src = join(root, 'src');
let errors = 0; const err = (...a) => { errors++; console.error('ERROR:', ...a); };
async function walk(dir) { const out = []; for (const e of await readdir(dir, { withFileTypes: true })) { const p = join(dir, e.name); if (e.isDirectory()) out.push(...await walk(p)); else out.push(p); } return out; }
const files = await walk(src);
const js = files.filter(f => f.endsWith('.js'));
for (const f of js) {
  try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); } catch (e) { err('sintaxis', relative(root, f), e.stderr?.toString().split('\n').slice(0, 4).join(' ')); }
  const code = await readFile(f, 'utf8');
  for (const m of code.matchAll(/(?:import\s[^'"]*?from\s*|import\()\s*['"](\.[^'"]+)['"]/g)) {
    const target = resolve(dirname(f), m[1]);
    await access(target).catch(() => err('import inexistente', relative(root, f), '→', m[1]));
  }
  if (/\.innerHTML\s*=|insertAdjacentHTML|\beval\(|new Function\(/.test(code)) err('patrón inseguro en', relative(root, f));
}
const html = await readFile(join(src, 'index.html'), 'utf8');
for (const m of html.matchAll(/(?:src|href)="([^"#:]+)"/g)) await access(join(src, m[1])).catch(() => err('index.html referencia inexistente', m[1]));
const manifest = JSON.parse(await readFile(join(src, 'manifest.webmanifest'), 'utf8'));
for (const i of manifest.icons) await access(join(src, i.src)).catch(() => err('icono del manifiesto inexistente', i.src));
for (const d of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) for (const n of ['ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png'])
  await access(join(root, 'resources/android/res/mipmap-' + d, n)).catch(() => err('icono Android inexistente', d, n));
console.log(`Comprobados ${js.length} módulos JS y ${files.length} archivos. Errores: ${errors}`);
if (errors) process.exitCode = 1;
