// Edition 19. Pack the rebuilt flight core and retain the original page as a reference.
// Node (ESM). From the repository root run node tools/web-edition.mjs [output-directory].
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const out=resolve(process.argv[2] || join(root,'build-web'));
const ref=join(root,'play','handover-6.html');
const bytes=readFileSync(ref);
const hash=b=>createHash('sha256').update(b).digest('hex');
if(hash(bytes)!=='ad9951197922fda025939a6873492bdf3e9d95bcecc72725c3f0c76768ba9d87') throw Error('Expected the exact original v6 HTML in play/');
const scripts=src=>Array.from(src.matchAll(/<script>\n([\s\S]*?)\n<\/script>/g), m=>m[1]);
const dir=join(root,'build-web-core');
mkdirSync(dir,{recursive:true});
const names=['orbit_core.js','orbit_core_plain.js'].map(s=>join(root,'web','generated',s));
const complete=src=>['_oc_service17','_oc_lunar19_begin','_oc_lunar19_return','_oc_lunar19_forfeit'].every(symbol=>src.includes(symbol));
for (const name of names)if(!complete(readFileSync(name,'utf8')))throw Error('Rebuild both Edition 19 flight factories first.');
execFileSync(process.execPath,[join(root,'web/tools/build.mjs'),'--out',out,'--core',names[0],'--core-js',names[1]],{cwd:root,stdio:'inherit'});
const published=readFileSync(join(out,'index.html'));
const built=scripts(published.toString('utf8'));
const modules=built.filter(s=>s.length>300000&&s.startsWith('var createOrbitCore')&&complete(s));
if(modules.length!==2||!modules[1].includes('createOrbitCoreJs'))throw Error('Missing generated flight module');
for (let i=0;i<2;i++){
  const f=i?'orbit_core_plain.js':'orbit_core.js';
  writeFileSync(join(dir,f),modules[i]);
  console.log('In-page simulation',f,Buffer.byteLength(modules[i]),hash(modules[i]));
}
console.log('Standalone SHA-256', hash(published));
