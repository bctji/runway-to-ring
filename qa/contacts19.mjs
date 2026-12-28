// Capture actual pre- and post-load frames, no synthetic effects.
// A fixed number of accepted 20 ms steps between display frames avoids
// sampling a different instant for the flight receipt and its picture.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const out=resolve('proof',process.argv[2]||'contacts19');mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,channel:'chrome',args:graphicsArgs(true)}),shots=[];
const timer=setTimeout(()=>browser.close(),103000);
try{
 const p=await browser.newPage({viewport:{width:1600,height:950}}),errors=[];
 p.on('pageerror',e=>{console.error(e.stack?.slice(0,400));errors.push(e.message);});
 p.on('console',m=>{if(m.type()==='error'&&errors.length<10)errors.push(m.text().slice(0,230));});
 const wait=()=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
 const info=()=>p.evaluate(()=>{
   const {core:c,ctx:x}=orbitSketch,d=c.depot17,g=c.ground17;
   return {t:c.s.t,contact:d.touch,after:d.touch&&c.s.t-d.touch.t,load:g.wheels.map(w=>w.load),spin:g.wheels.map(w=>w.rim),
      suction:g.suction,fountain:g.fountain,wing:g.lift,drag:g.savedDrag,work:g.work,brake:g.brakeHeat,wash:g.wash,
      jets:g.jets.map(j=>j.wash),marks:x.fx.parts.rubber17.earth.count,particles:x.fx.parts.rubber17.n,
      stopped:!!(c.deck.onDeck||c.ret.stopped),hit:!!(x.cityGuard.hit||c.s.crashed),peaks:d.peaks};
 });
 const shot=async(id,az,el,dist)=>{
   await p.evaluate(([az,el,dist])=>{const z=orbitSketch.ctx;z.state.view=0;Object.assign(z.input.look,{az,el,dist});},[az,el,dist]);
   await wait();const a=await info();assert(!a.hit);
   await p.screenshot({path:resolve(out,id+'.png')});
   assert.equal((await info()).t,a.t);console.log(id,JSON.stringify(a));shots.push({id,...a});assert.deepEqual(errors,[]);return a;
 };
 const fly=async n=>p.evaluate(n=>{const {core,ctx}=orbitSketch;ctx.cityGuard.step(core,ctx.input.hands,n);},n);
 const frame=async(n=1)=>{await fly(n);await wait();};
 for(const deck of [false,true]){
   const url=pathToFileURL(resolve(process.argv[3]||'build-web/index.html')).href;
   await p.goto(url+'?port='+(deck?'arrival':'earth')+'&q=low&res=fixed');
   await p.waitForFunction(auto=>window.orbitSketch?.core.s.auto===auto&&orbitSketch.state.whole&&!orbitSketch.state.held,deck?7:3);
   await p.evaluate(()=>{const x=orbitSketch.ctx;x.port17.toggle(false);x.command('clear');Object.assign(x.state,{warp:0,debt:0});});
   const t=(await info()).t;
   await fly(Math.max(0,Math.floor(((deck?1288.2:9435.2)-t)*50)));await wait();
   if(deck){
     while((await info()).t<1292.8)await frame(5);
     await shot('wash',1.02,.095,47);
     await shot('over',.6,.53,60);
   }else await shot('flare',-1.09,.075,47);
   for(let i=0;i<165;i++){
     if((await info()).contact)break;
     await frame(deck?2:1);
   }
   const a=await info();assert(a.contact);
   if(deck){
     await shot('on-pad',-1.14,.04,46);await shot('pad-low',2.02,.03,51);
     for(let i=0;i<8;i++)await frame(3);
     await shot('cloud',-.96,.15,50);
     assert(a.contact.fountain>1000&&a.contact.suction>a.contact.fountain);
   }else{
     for(let i=0;i<8;i++)await frame();
     const b=await shot('spin',-1.22,.06,45);
     await shot('puff',-.72,.1,42);await shot('wheels',-.6,.15,33);
     for(let i=0;i<8;i++)await frame();
     await shot('rubber',-.32,.32,58);await shot('stripe',-.83,.41,55);
     for(let i=0;i<6;i++)await frame();
     await shot('wake',-.18,.22,73);
     assert(b.work>0&&b.marks>0&&b.particles>0);
   }
 }
 writeFileSync(resolve(out,'contact.json'),JSON.stringify(shots,null,2));console.log('PASS contact photos',shots.length);
}finally{clearTimeout(timer);await browser.close();}
