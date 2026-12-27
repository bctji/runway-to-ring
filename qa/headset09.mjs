import { graphicsArgs } from './graphics.mjs';
// Edition 09 / real Chrome / WebGL2 / two views on an external framebuffer. Only the physical
// WebXR runtime and poses are simulated. No edits to the game or its WASM.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {VR_MENU,PANEL,tile} from '../web/src/xr-seat.js';
import {rig} from './xr-runtime.mjs';
import {reviewPanel,reviewTargets} from '../web/src/xr-review-ui09.js';
const out=resolve(import.meta.dirname,'../proof',process.argv[2]||'review09');
mkdirSync(out,{recursive:true});
const liveSite=process.argv[3]==='https://bctji.github.io/runway-to-ring/';
const url=liveSite?process.argv[3]:pathToFileURL(resolve(process.argv[3]||'build-web/index.html')).href;
const browser=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs(true)});
try{
 const p=await browser.newPage({viewport:{width:860,height:520}});
 const errors=[];
 p.setDefaultTimeout(140000);
 p.on('pageerror',e=>{console.log(String(e));errors.push(String(e));});
 p.on('console',m=>{if(liveSite && m.location().url==='https://bctji.github.io/favicon.ico' && m.text().includes('404'))return;
   if(m.type()==='error'||/GL_INVALID|shader error/i.test(m.text())){console.log(m.text().slice(0,420));errors.push(m.text());}});
 await p.addInitScript(rig);
 const response=await p.goto(url+(liveSite?'?vr':'?q=low&vr'));
 if(liveSite){
   const {readFileSync}=await import('node:fs');
   assert.equal(response.status(),200);
   assert((await response.body()).equals(readFileSync(resolve(import.meta.dirname,'../play/runway-to-ring.html'))));
   console.log('Public HTTPS build matched',p.url());
 }
 const wait=(f,a)=>p.waitForFunction(f,a,{polling:105,timeout:140000});
 await wait(()=>window.orbitSketch?.state.whole&&document.querySelector('#enter-vr'));
 const btn=p.locator('#enter-vr');
 await btn.click();
 await wait(()=>document.querySelector('#enter-vr').textContent.includes('Retry'));
 assert(await p.evaluate(()=>!!orbitSketch.ctx.front.first&&!orbitSketch.ctx.xr.active));
 console.log('Denied request leaves title playable.');
 await p.evaluate(()=>rig.deny=false);
 await btn.click();
 const step=async(f=()=>{},num=1)=>{
   await p.evaluate(f);
   const n=await p.evaluate(()=>rig.n);
   await wait(count=>rig.n>=count||!orbitSketch.ctx.xr.active,n+num);
   const rec=await p.evaluate(()=>{const {ctx,core}=orbitSketch,x=ctx.xr;
     return {active:x.active,menu:x.menu,onDeck:core.deck?.onDeck,mode:x.panel?.mode,t:core.s.t,why:x.note,stage:x.review.mode};
   });
   assert(rec.active,JSON.stringify(rec));
   return rec;
 };
 const shot=async label=>{
   await p.evaluate(()=>{rig.img=null;rig.grab=true});
   await wait(()=>!!rig.img);
   const {stats,img}=await p.evaluate(()=>({img:rig.img,stats:rig.stats}));
   writeFileSync(out+'/'+label+'.png',Buffer.from(img.split(',')[1],'base64'));
   console.log(label,stats);
   assert(stats.lo>100000&&stats.hi>100000&&stats.diff>10000&&stats.gl===0);
 };
 await wait(()=>rig.n>1&&orbitSketch.state.whole&&!orbitSketch.state.held);
 const pad=await step();
 console.log('Pad',pad);assert(pad.menu&&pad.onDeck===1);
 await shot('panel');
 const point=async id=>{
   const i=VR_MENU.findIndex(v=>v[0]===id);assert(i>=0);
   const t=tile(i),x=PANEL.x+((t.x+t.w/2)/PANEL.pixelsX-.5)*PANEL.width,y=PANEL.y+(.5-(t.y+t.h/2)/PANEL.pixelsY)*PANEL.height;
   await p.evaluate(({x,y})=>{Object.assign(rig.R.targetRaySpace.position,{x,y,z:-.3})},{x,y});
   await step(()=>rig.R.gamepad.buttons[0].pressed=false);
   assert.equal(await p.evaluate(()=>orbitSketch.ctx.xr.right.hit?.index),i);
   await step(()=>rig.R.gamepad.buttons[0].pressed=true);
   const r=await step(()=>rig.R.gamepad.buttons[0].pressed=false);
   console.log(id,r.stage,r.menu,r.mode,r.t,r.why);
   return r;
 };
 const B=async()=>{await step(()=>rig.R.gamepad.buttons[5].pressed=true);return step(()=>rig.R.gamepad.buttons[5].pressed=false)};
 const A=async()=>{await step(()=>rig.R.gamepad.buttons[4].pressed=true);return step(()=>rig.R.gamepad.buttons[4].pressed=false)};
 const loaded=()=>wait(()=>orbitSketch.state.whole&&!orbitSketch.state.held);
 const review=()=>p.evaluate(()=>orbitSketch.ctx.xr.review.view());
 const frozen=()=>p.evaluate(()=>{
   const {core,ctx,state}=orbitSketch,b=ctx.blackbox;
   return [core.hash(),core.s.t,core.s.prop,core.s.crashed,ctx.cityGuard.hit?.id,b.tape.flight,b.tape.count,b.tape.last,b.list().map(h=>h.id),state.warp,ctx.cinema.playing===null];
 });
 const press=async(hand,key)=>{
   for(const pressed of [true,false]){
     await p.evaluate(({hand,key,pressed})=>rig[hand].gamepad.buttons[key].pressed=pressed,{hand,key,pressed});await step();
   }
 };
 const tap=async(id,frac=.5,hand='R')=>{
   const v=await review(), panel=reviewPanel(v);
   const t=reviewTargets(v).find(o=>o.id===id&&o.enabled);
   assert(t,JSON.stringify([id,v]));
   const x=panel.x+((t.x+t.w*frac)/panel.pixelsX-.5)*panel.width;
   const y=panel.y+(.5-(t.y+t.h/2)/panel.pixelsY)*panel.height;
   await p.evaluate(({x,y,hand})=>Object.assign(rig[hand].targetRaySpace.position,{x,y,z:-.35}),{x,y,hand});
   await step();
   assert.equal(await p.evaluate(h=>orbitSketch.ctx.xr[h==='R'?'right':'left']?.hit?.id,hand),id);
   await press(hand,0);
 };
 await point('black-box');
 assert.equal((await review()).items.length,0);
 await shot('empty');await B();
 // Start in the headset and accelerate only the physical run to impact.
 // No review methods, saved clips or snapshots are supplied by the test.
 await point('scene-aerobatics');await loaded();await B();
 const crash=await p.evaluate(()=>{
   const {ctx,core:c,command}=orbitSketch;
   command('scene-glide');
   if(!c.guard.on)command('guard');
   if(c.tv.hands===1)command('hands');
   const h=ctx.input.hands;
   Object.assign(h,{pitch:-1,throttle:1,gear:false,brake:0,roll:0,yaw:0});
   c.controls(h);
   for(let k=0;k<1500&&!ctx.cityGuard.hit&&!c.s.crashed;k++)ctx.cityGuard.step(c,h,5);
   return {t:c.s.t,id:ctx.cityGuard.hit?.id,crash:c.s.crashed,fuel:c.s.prop,count:ctx.blackbox.tape.count};
 });
 console.log('Dry run',crash);assert((crash.id||crash.crash)&&crash.fuel===0&&crash.count>1500);
 await step(()=>{},3);
 await wait(()=>orbitSketch.ctx.xr.menu&&orbitSketch.ctx.blackbox.tape.sealed);
 await p.evaluate(()=>orbitSketch.ctx.blackbox.requests);
 const impact=await frozen();console.log('Sealed',impact);
 await shot('crash');await point('black-box');
 assert.equal((await review()).items[0].cause,'Impact');
 await shot('recordings');await tap('clip-0',.5,'L');
 await wait(()=>orbitSketch.ctx.xr.panel.mode==='film');
 const v=await review();console.log('Review',v);
 assert(v.paused&&v.at===0&&v.duration>29.94&&v.duration<30.01);
 assert(await p.evaluate(()=>orbitSketch.ctx.xr.review.player.core!==orbitSketch.core && orbitSketch.ctx.xr.review.player.film.marks.length===751));
 await shot('chase');
 await A();await step(()=>{},3);await A();assert((await review()).at>0&&(await review()).paused);
 await tap('seek',.6);
 assert(Math.abs((await review()).at-18)<.06);
 await press('L',4);assert.equal((await review()).angle,'Wing');
 await shot('wing');
 await tap('angle');assert.equal((await review()).angle,'High');
 await tap('slower');assert.equal((await review()).rate,.5);
 await tap('faster');assert.equal((await review()).rate,1);
 await tap('controls');assert.equal((await review()).controls,false);
 await step(()=>{rig.heading=.2;rig.lean=.04;rig.L.gamepad.axes[2]=1;},3);
 assert((await review()).at>18.1);
 await step(()=>{rig.heading=rig.lean=0;rig.L.gamepad.axes[2]=0;});
 await shot('high');await press('R',3);
 await tap('play');assert.equal((await review()).paused,false);
 await step(()=>rig.loss=rig.L.gripSpace);assert((await review()).paused);
 await step(()=>rig.loss=null);await A();
 await step(()=>rig.clock+=620);assert((await review()).paused);
 await step();await A();await press('L',5);assert((await review()).paused);
 await tap('seek',1.002);assert.equal((await review()).at,v.duration);
 await shot('last');await tap('restart');assert.equal((await review()).at,0);
 await tap('clips');assert.equal((await review()).mode,'list');
 await tap('seat');assert.equal((await review()).mode,'off');
 assert.deepEqual(await frozen(),impact);
 assert((await B()).menu,'A crashed flight must stay paused');
 await point('scene-approach');await loaded();
 const before=await frozen();
 await point('black-box');
 const index=(await review()).items.findIndex(h=>h.cause==='Impact'&&!h.live);
 assert(index>=0);
 await tap('clip-'+index);await wait(()=>orbitSketch.ctx.xr.panel.mode==='film');await A();await B();
 assert.deepEqual(await frozen(),before);
 console.log('Same paused flight after retrieved impact',before);
 assert(!(await B()).menu);
 await step(()=>{},6);assert((await B()).menu);
 const mid=await frozen();
 await point('black-box');assert.equal((await review()).items[0].cause,'Current');
 await tap('clip-0');await A();await B();assert.deepEqual(await frozen(),mid);
 assert(!(await B()).menu);await step(()=>{},3);assert((await B()).menu);
 assert((await frozen())[1]>mid[1]);
 if(process.argv.includes('--live-camera')){
   const {liveView10}=await import('./live-view10.mjs');
   await liveView10({p,step,loaded,point,press,tap,wait,B,shot,frozen});
 }
 const t=tile(VR_MENU.findIndex(x=>x[0]==='leave'));
 await p.evaluate(x=>Object.assign(rig.R.targetRaySpace.position,x),{x:PANEL.x+((t.x+t.w/2)/PANEL.pixelsX-.5)*PANEL.width,y:PANEL.y+(.5-(t.y+t.h/2)/PANEL.pixelsY)*PANEL.height,z:-.32});
 await step();
 await p.evaluate(()=>rig.R.gamepad.buttons[0].pressed=true);
 await p.waitForSelector('dialog[open]');
 await p.locator('dialog[open] button').last().click();
 await wait(()=>!orbitSketch.ctx.xr.active&&orbitSketch.ctx.front.first&&orbitSketch.state.whole);
 assert.deepEqual(errors,[]);
 console.log('PASS headset black box · stereo, controller transport, impact, storage and live flight isolation');
}finally{await browser.close()}
