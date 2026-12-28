// Exercise the secondary control surface with an isolated browser profile.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {graphicsArgs} from './graphics.mjs';
import {resolve} from 'node:path';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const root=resolve('proof',process.argv[2]||'flat16');
mkdirSync(root,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs(true)});
const watch=setTimeout(()=>b.close(),113000);
try{
 const p=await b.newPage({viewport:{width:1500,height:890}});
 p.setDefaultTimeout(70000);
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log('error',e.stack?.slice(0,700));});
 p.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID')){
   console.log(m.text().slice(0,500));errors.push(m.text().slice(0,100));}});
 const shot=async name=>{
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   await p.screenshot({path:resolve(root,name+'.png')});
   const s=await p.evaluate(()=>orbitSketch.ctx.walk.v.eva?.info());
   console.log(name,JSON.stringify(s));return s;
 };
 await p.goto(pathToFileURL(resolve(process.argv[3]||'build-web/index.html')).href+'?walk=craft&world=open&q=low');
 await p.waitForFunction(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held&&orbitSketch.ctx.walk.v.eva?.canArm);
 await p.click('#eva16 .entry');assert((await shot('ready')).active);
 await p.click('#eva16 [data-id="assist"]');
 await p.waitForFunction(()=>orbitSketch.ctx.walk.v.eva?.assist);
 const fly=async n=>p.evaluate(n=>{const e=orbitSketch.ctx.walk.v.eva;
   for(let k=0;k<n&&e.assist;k++)e.step();},n);
 await fly(600);await shot('hop');await fly(800);
 const landed=await shot('launch');assert(landed.canStow&&landed.route.includes('Scenic'));
 await p.click('#eva16 [data-id="assist"]');
 await p.waitForFunction(()=>orbitSketch.ctx.walk.v.eva?.assist);
 for(const key of ['rise','space','approach','match']){
   await fly(1150);await shot(key);
 }
 await fly(700);const far=await shot('arrival');assert(far.canStow&&far.route.includes('Canal'));
 await p.click('#eva16 [data-id="assist"]');
 await p.waitForFunction(()=>orbitSketch.ctx.walk.v.eva?.assist);
 await fly(620);await shot('canal');await fly(850);
 const bank=await shot('bank');assert(bank.canStow&&bank.route.includes('Far terrace'));
 const [download]=await Promise.all([p.waitForEvent('download'),p.click('#eva16 [data-id="log"]')]);
 assert.equal(download.suggestedFilename(),'EVA-flight-16.jsonl');
 await p.keyboard.press('p');
 await p.waitForFunction(()=>!orbitSketch.ctx.walk.v.eva.active);
 assert.deepEqual(errors,[]);
 console.log('PASS desktop launch, route, opposite bank, landing, export and stow');
}finally{clearTimeout(watch);await b.close();}
