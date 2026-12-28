// Rebuild the supplementary freestanding WebAssembly geometry kernel. No package install.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
const base=resolve(import.meta.dirname,'..'), out=join(base,'build-web-core'),source=join(base,'core','city_airspace.cpp');
const ndk=join(process.env.LOCALAPPDATA||'','Android','Sdk','ndk','27.2.12479018','toolchains','llvm','prebuilt','windows-x86_64','bin','clang++.exe');
const cc=process.argv[2]||(existsSync(ndk)?ndk:'clang++');
mkdirSync(out,{recursive:true});
const dst=join(out,'city-airspace.wasm');
execFileSync(cc,['--target=wasm32-unknown-unknown','-nostdlib','-ffreestanding','-fno-exceptions','-fno-rtti','-std=c++17','-O3','-Wl,--no-entry','-Wl,--export-dynamic','-Wl,--allow-undefined','-Wl,--strip-all','-o',dst,source],{stdio:'inherit'});
const bytes=readFileSync(dst),module=new WebAssembly.Module(bytes);
for(const f of WebAssembly.Module.imports(module))if(!['sin','cos','tan','atan2','exp','triangles'].includes(f.name)) throw Error('Unexpected runtime import '+f.name);
for(const name of ['output','detail','contact','addForm','ray','cellCast','nearSite','predict','steer','clearTraffic','insertTraffic','trackCast','evasive','rollPath','scanRoll'])if(!WebAssembly.Module.exports(module).some(f=>f.name===name))throw Error('Missing export '+name);
const hash=createHash('sha256').update(bytes).digest('hex');
writeFileSync(join(base,'web','src','airspace-module.js'),'// Compiled from core/city_airspace.cpp + city_steer.h + traffic.h. SHA-256 '+hash+'\nexport const AIRSPACE_B64 = '+JSON.stringify(bytes.toString('base64'))+';\n');
console.log(cc,bytes.length+' B',hash);

const converter=process.argv[3]||join(base,'tools-local','node_modules','binaryen','bin','wasm2js');
const js=join(out,'city-airspace.js');
execFileSync(process.execPath,[converter,dst,'-O3','--emscripten','-o',js],{stdio:'inherit'});
const body=readFileSync(js,'utf8');
if(!body.startsWith('function instantiate('))throw Error('Unexpected wasm2js output');
writeFileSync(join(base,'web','src','airspace-plain.js'),'// Binaryen 134.0.0 generated fallback for city_airspace.cpp '+hash+'\nexport '+body);
