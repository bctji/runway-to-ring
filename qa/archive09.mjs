// Save an actual Web 08 approach in an isolated Chrome profile. Serve
// the current edition from the same origin, play the old clip inside a simulated
// headset, then read the original from 08 to check bidirectional safety.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import {rig} from './xr-runtime.mjs';
import {VR_MENU,PANEL,tile} from '../web/src/xr-seat.js';
import {reviewTargets,reviewPanel} from '../web/src/xr-review-ui09.js';
import {createServer} from 'node:http';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const root=resolve(import.meta.dirname,'..'),dir=resolve(root,'proof',process.argv[3]||'archive09');
mkdirSync(dir,{recursive:true});
const old=process.argv[2]?readFileSync(process.argv[2]):execFileSync('git',['show','web-08:play/runway-to-ring.html'],{cwd:root,maxBuffer:32e6,windowsHide:true});
const next=readFileSync(resolve(root,process.argv[4]||'build-web/index.html'));
const hash=b=>createHash('sha256').update(b).digest('hex');
assert.equal(hash(old),'b7cd753e17fb2b3cbafbd2eb1a95e7cfcb27d0f460d9987bb0bca8b650e8f164');
console.log('Old and new',hash(old),hash(next));
const server=createServer((req,res)=>{
 const path=req.url.split('?')[0];
 if(!['/game/web-08/','/game/'].includes(path)){res.writeHead(204);res.end();return;}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
 res.end(path==='/game/'?next:old);
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base='http://127.0.0.1:'+server.address().port+'/game/';
let b;
try{
 b=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs()});
 const page=await b.newPage({viewport:{width:1024,height:640}}),errors=[];
 page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,200));}});
 page.setDefaultTimeout(180000);
 const wait=f=>page.waitForFunction(f,undefined,{polling:110});
 const load=async path=>{
   await page.goto(base+path);
   await wait(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held);
   await page.evaluate(()=>orbitSketch.ctx.blackbox.ready);
 };
 const check=()=>page.evaluate(async()=>{
   const a=orbitSketch.ctx.blackbox;
   const list=a.list(),row=list.find(h=>h.cause==='Bookmark');
   const clip=await a.get(row.id);
   const digest=async arr=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',arr))).join('.');
   return {id:row.id,length:list.length,ticks:clip.last-clip.first+1,
     poses:await digest(clip.movie.data),samples:await digest(clip.samples),events:JSON.stringify(clip.events)};
 });
 await load('web-08/?q=low&scene=approach');
 await page.evaluate(()=>{
   const {core,ctx,state}=orbitSketch;
   state.warp=0;
   for(let i=0;i<100;i++)ctx.cityGuard.step(core,ctx.input.hands,5);
 });
 await page.keyboard.press('Shift+m');
 await wait(()=>orbitSketch.ctx.blackbox.list().some(h=>h.cause==='Bookmark'&&h.storage==='Local'));
 const original=await check();assert(original.ticks>=500);
 console.log('08 saved',original.ticks,'ticks');
 await page.addInitScript(rig);
 await load('?q=low&vr');
 assert.deepEqual(await check(),original);
 await page.evaluate(()=>rig.deny=false);
 await page.locator('#enter-vr').click();
 await wait(()=>rig.n>2&&orbitSketch.ctx.xr.menu&&orbitSketch.ctx.xr.drawn);
 const step=async()=>{
   const n=await page.evaluate(()=>rig.n);
   await page.waitForFunction(n=>rig.n>n||!orbitSketch.ctx.xr.active,n,{polling:65});
   assert(await page.evaluate(()=>orbitSketch.ctx.xr.active));
 };
 const tap=async(p,r)=>{
   const x=p.x+((r.x+r.w*.5)/p.pixelsX-.5)*p.width,y=p.y+(.5-(r.y+r.h*.5)/p.pixelsY)*p.height;
   await page.evaluate(pos=>Object.assign(rig.R.targetRaySpace.position,pos),{x,y,z:-.3});
   await step();
   await page.evaluate(()=>rig.R.gamepad.buttons[0].pressed=true);await step();
   await page.evaluate(()=>rig.R.gamepad.buttons[0].pressed=false);await step();
 };
 const frozen=()=>page.evaluate(()=>[orbitSketch.core.s.t,orbitSketch.core.hash(),orbitSketch.ctx.blackbox.tape.count]);
 const before=await frozen();
 await tap(PANEL,tile(VR_MENU.findIndex(([name])=>name==='black-box')));
 await wait(()=>orbitSketch.ctx.xr.review.view().items.length>0);
 const list=await page.evaluate(()=>orbitSketch.ctx.xr.review.view());
 assert.equal(list.items[0].id,original.id);
 await tap(reviewPanel(list),reviewTargets(list).find(t=>t.id==='clip-0'));
 await wait(()=>orbitSketch.ctx.xr.panel.mode==='film');
 await page.evaluate(()=>rig.R.gamepad.buttons[4].pressed=true);await step();
 await page.evaluate(()=>rig.R.gamepad.buttons[4].pressed=false);
 await wait(()=>orbitSketch.ctx.xr.review.view().at>.15);
 await page.evaluate(()=>rig.grab=true);await wait(()=>!!rig.img);
 const img=await page.evaluate(()=>rig.img.split(',')[1]);
 writeFileSync(resolve(dir,'ring-replay.png'),Buffer.from(img,'base64'));
 assert(await page.evaluate(()=>rig.stats.gl===0&&rig.stats.diff>10000));
 if(process.argv.includes('--exhaust')){
   const {exhaust10}=await import('./exhaust10.mjs');
   await exhaust10(page,dir,process.argv.includes('--before'));
 }
 await page.evaluate(()=>rig.R.gamepad.buttons[5].pressed=true);await step();
 assert.deepEqual(await frozen(),before);
 assert.deepEqual(await check(),original);
 await page.evaluate(()=>rig.s.end());
 await load('web-08/?q=low');
 assert.deepEqual(await check(),original);
 assert.deepEqual(errors,[]);
 console.log('PASS 08 to current stereo playback and back to 08. Pose data, event list and every telemetry sample unchanged.');
}finally{await b?.close();server.close();}
