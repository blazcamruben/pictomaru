import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const root=process.cwd();
const dir=await mkdtemp(join(tmpdir(),'pictomaru-release-'));
try{
 execFileSync(process.execPath,[resolve(root,'scripts/build-content-release.mjs'),'examples/board.json',dir],{cwd:root});
 const board=await readFile(join(dir,'board.json'));
 const manifest=JSON.parse(await readFile(join(dir,'manifest.json'),'utf8'));
 assert.equal(manifest.sha256,createHash('sha256').update(board).digest('hex'));
 assert.equal(manifest.version,JSON.parse(board).version);
 assert.equal(manifest.packUrl,'./board.json');
 console.log('Prueba de publicación de contenido: OK');
}finally{await rm(dir,{recursive:true,force:true})}
