// Build both standalone flight factories from the supplied C++ core. No project installs.
// Set EMXX to em++.exe (or em++ on Unix) from Emscripten 6.0.12, or pass that path.
import {readdirSync,readFileSync,mkdirSync,existsSync,writeFileSync} from 'node:fs';
import {join,resolve,basename} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const root=resolve(import.meta.dirname,'..'),src=join(root,'core');
const cc=process.argv[2]||process.env.EMXX||'em++';
const env={...process.env,EMCC_CORES:'2',BINARYEN_CORES:'2'};
const tmp=join(root,'build-web-core','objects');
const out=join(root,'web','generated');mkdirSync(tmp,{recursive:true});mkdirSync(out,{recursive:true});
const js=process.env.ROLL_FAST==='1';
const hash=b=>createHash('sha256').update(b).digest('hex');
const call=(args,log=false)=>execFileSync(cc,args,{cwd:root,env,windowsHide:true,encoding:'utf8',stdio:log?'pipe':'inherit'});
const version=call(['--version'],true).split('\n')[0].trim();console.log(version);
if(!version.includes('6.0.12'))throw Error('Expected project-pinned Emscripten 6.0.12');
// The source list is also consumed by CMake. Include all nested headers in the
// cache key so a calibration-only change cannot leave stale translation units.
const sources=readFileSync(join(src,'systems12','sources.txt'),'utf8').trim().split(/\s+/);
const input=[...readdirSync(src),...sources].sort();
const headers=readdirSync(src,{recursive:true}).map(p=>p.replaceAll('\\','/'))
  .filter(p=>/\.(h|hpp|inc|inl)$/.test(p)).sort();
const options=['-std=c++17','-O3','-DNDEBUG','-ffp-contract=off'];
const opts=hash(JSON.stringify([version,options,sources,...headers.map(n=>[n,hash(readFileSync(join(src,n)))])]));
const objects=[];
for(const f of input.filter(n=>n.endsWith('.cpp')&&n!=='city_airspace.cpp')){
 const obj=join(tmp,f+'.o'),key=hash(opts+f+hash(readFileSync(join(src,f))));
 mkdirSync(join(obj,'..'),{recursive:true});
 if(!existsSync(obj)||!existsSync(obj+'.key')||readFileSync(obj+'.key','utf8')!==key){
  console.log('compile',f);
  call([...options,'-c','core/'+f,'-o',obj]);writeFileSync(obj+'.key',key);
 }
 objects.push(obj);
}
const exports=['_malloc','_free'];
for(const f of readdirSync(join(src,'exports')).sort().filter(f=>f.endsWith('.txt'))){
 for(const x of readFileSync(join(src,'exports',f),'utf8').split(/\r?\n/))if(/^oc_\w+$/.test(x.trim()))exports.push('_'+x.trim());
}
const args=['-O3','-DNDEBUG','--no-entry','-sSTACK_SIZE=2097152','-sINITIAL_MEMORY=67108864','-sSTACK_OVERFLOW_CHECK=1',
 '-sMODULARIZE=1','-sENVIRONMENT=web,node','-sSINGLE_FILE=1','-sFILESYSTEM=0','-sEXPORTED_RUNTIME_METHODS=HEAPF64',
 '-sEXPORTED_FUNCTIONS='+exports.join(',')];
for(const plain of js?[false]:[false,true]){
 const name=plain?'orbit_core_plain.js':'orbit_core.js',file=join(out,name);
 call([...objects,...args,'-sEXPORT_NAME='+(plain?'createOrbitCoreJs':'createOrbitCore'),...(plain?['-sWASM=0']:[]),'-o',file]);
 console.log('linked',basename(file),hash(readFileSync(file)));
}
