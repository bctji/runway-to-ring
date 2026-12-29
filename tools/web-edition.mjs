// Edition 19. Pack the rebuilt flight core and retain the original page as a reference.
// Node (ESM). From the repository root run node tools/web-edition.mjs [output-directory].
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const out=resolve(process.argv[2] || join(root,'build-web'));
// A neighborhood and a pool are viewpoints on the flight station. Refuse
// the retired scenery generator even if it was copied into another module.
const source=file=>readFileSync(join(root,'web/src',file),'utf8');
const home=source('district24-view.js'),view=source('district24-horizon.js');
if(existsSync(join(root,'web/src/site24-mesh.js'))||!home.includes('sites24.borrow(')||
   !home.includes('new DistrictRing24(ctx)')||!view.includes('ring.update(')||
   !view.includes('ring.open.camera=camera')||!source('ring-open.js').includes('new SiteViews24(')||
   /\bHorizon24\b|24061999|Ring · long view/.test(home+'\n'+view))
  throw Error('The house and terrace must borrow the flight Ring. See docs/build-24.md.');
for(const sub of ['web/src','web/generated']){
  const dir=join(root,sub);
  for(const file of readdirSync(dir,{recursive:true})){
    if(!/\.(?:m?js|ts|css|html|glsl)$/i.test(file))continue;
    const body=readFileSync(join(dir,file),'utf8');
    if(/(?:^|[\\/._-])(?:PROTOTYPE|STANDIN|PLACEHOLDER|MOCKUP)(?:[\\/._-]|$)/i.test(file)||
       /PROTOTYPE_ONLY|PROTOTYPE\s*[·/-]\s*NOT FOR RELEASE|\bHorizon24\b|Ring · long view|24061999/i.test(body))
      throw Error('Prototype material cannot be packed in '+sub+'/'+file);
  }
}
const ref=join(root,'play','handover-6.html');
const bytes=readFileSync(ref);
const hash=b=>createHash('sha256').update(b).digest('hex');
if(hash(bytes)!=='ad9951197922fda025939a6873492bdf3e9d95bcecc72725c3f0c76768ba9d87') throw Error('Expected the exact original v6 HTML in play/');
const scripts=src=>Array.from(src.matchAll(/<script>\n([\s\S]*?)\n<\/script>/g), m=>m[1]);
const dir=join(root,'build-web-core');
mkdirSync(dir,{recursive:true});
const names=['orbit_core.js','orbit_core_plain.js'].map(s=>join(root,'web','generated',s));
const complete=src=>['_oc_walk_accept27','_oc_service17','_oc_lunar19_begin','_oc_lunar19_return','_oc_lunar19_forfeit'].every(symbol=>src.includes(symbol));
for (const name of names)if(!complete(readFileSync(name,'utf8')))throw Error('Rebuild both Edition 27 flight factories first.');
execFileSync(process.execPath,[join(root,'web/tools/build.mjs'),'--out',out,'--core',names[0],'--core-js',names[1]],{cwd:root,stdio:'inherit'});
const published=readFileSync(join(out,'index.html'));
const built=scripts(published.toString('utf8'));
const canonical=published.toString('utf8').replace(/\\(?:xb7|u00b7)/gi,'·');
if(/Ring · long view|PROTOTYPE_ONLY|PROTOTYPE\s*[·/-]\s*NOT FOR RELEASE|24061999/i.test(canonical)||
   !canonical.includes('District · flight Ring')||!canonical.includes('ring.visits'))
  throw Error('Inspect the shared flight, house and rooftop geometry before release.');
const modules=built.filter(s=>s.length>300000&&s.startsWith('var createOrbitCore')&&complete(s));
if(modules.length!==2||!modules[1].includes('createOrbitCoreJs'))throw Error('Missing generated flight module');
for (let i=0;i<2;i++){
  const f=i?'orbit_core_plain.js':'orbit_core.js';
  writeFileSync(join(dir,f),modules[i]);
  console.log('In-page simulation',f,Buffer.byteLength(modules[i]),hash(modules[i]));
}
console.log('Standalone SHA-256', hash(published));
