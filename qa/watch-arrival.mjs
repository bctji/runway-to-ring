// Real flight -> park -> walk -> observe -> return to the same aircraft.
// The browser test batches fixed steps, while the game owns all poses.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {ENTRY,LIFT,OVERLOOK,world} from '../web/src/visit-plan.js';
import {graphicsArgs} from './graphics.mjs';
const dest=resolve('proof',process.argv[2]||'on-foot');mkdirSync(dest,{recursive:true});
const hosted=process.argv[3]?.startsWith('https://bctji.github.io/runway-to-ring/');
const url=hosted?process.argv[3]:pathToFileURL(resolve('build-web/index.html')).href;
const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true,args:graphicsArgs()});
try{
 const p=await b.newPage({viewport:{width:1440,height:810}}),errors=[];
 p.setDefaultTimeout(88000);
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message,e.stack?.slice(0,400));});
 p.on('console',m=>{if(m.type()==='error'&&!m.location().url.includes('favicon.ico')){errors.push(m.text());console.log('ERROR',m.text().slice(0,300));}});
 const response=await p.goto(url+'?scene=approach&q=low&res=fixed');
 if(hosted)assert((await response.body()).equals(readFileSync('play/runway-to-ring.html')));
 const wait=async f=>p.waitForFunction(f,null,{polling:110});
 const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
 const shot=async name=>{await settle();await p.screenshot({path:resolve(dest,name+'.png')});console.log('frame',name);assert.deepEqual(errors,[]);};
 const key=k=>p.keyboard.press(k);
 const info=()=>p.evaluate(()=>{
   const {ctx,core:c,craft}=orbitSketch,v=ctx.walk.v,w=v.arrival,o=v.core?.o,q=w?.clock;
   return {auto:c.s.auto,under:c.deck.height,t:c.s.t,prop:c.s.prop,onDeck:c.deck.onDeck,td:c.deck.tdT,
    count:ctx.blackbox.tape.count,track:ctx.blackbox.arrival?.duration,walking:v.on,where:o?.where,steps:o?.walked,
    s:o?.s,c:o?.c,ship:o?.craftS,ladder:v.stage?.ladder?.visible,playing:q?.playing,paused:q?.paused,
    now:q?.time,duration:q?.duration,touch:q?.touchdown,mode:q?.mode,dist:w?.range,notice:w?.notice,valid:w?.ready,
    angle:w?.bearing,visible:w?.visible,selected:q?.track?.id,rendered:craft.group.position.toArray(),pose:w?.pose?.at,
    detail:w?.audio?.failed,voices:w?.audio?.frame?.voices?.length,sound:ctx.sound?.state,guard:c.guard.saves};
 });
 const walk=async (k,seconds)=>{
   await p.keyboard.down(k);
   await p.evaluate(seconds=>{const w=orbitSketch.ctx.walk;
      const warp=w.v.warp;w.v.warp=10;
      try{for(let j=0;j<seconds;j++)w.frame(.1);}
      finally{w.v.warp=warp;}
   },seconds);
   await p.keyboard.up(k);await settle();
 };
 await wait(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held&&orbitSketch.core.s.auto===7);
 await key('y');await settle();
 await p.evaluate(()=>{
   const {ctx,core:c,state}=orbitSketch;
   state.warp=0;
   for(let k=0;k<4500&&!(c.deck.onDeck&&c.s.throttle===0&&ctx.blackbox.tape.parked);k++)
     ctx.cityGuard.step(c,ctx.input.hands,1);
   for(let k=0;k<200&&c.s.auto;k++)ctx.cityGuard.step(c,ctx.input.hands,1);
   state.warp=1;
 });
 await settle();
 const parked=await info();console.log('park',parked);
 assert(parked.onDeck&&parked.track>55);
 await p.evaluate(()=>orbitSketch.ctx.blackbox.requests);
 await key('Enter');await settle();
 console.log('egress',await info());
 await wait(()=>orbitSketch.ctx.walk.v.on);
 await wait(()=>orbitSketch.ctx.walk.v.arrival?.visible);
 await p.locator('#arrival-open').click();
 await shot('01-ladder');
 const close=await info();assert(!close.valid&&close.ladder);
 await walk('w',15);
 const ready=await info();console.log('ready',ready);
 assert(ready.valid);
 await shot('02-ready');
 await p.locator('[data-seconds="30"]').click();
 await wait(()=>orbitSketch.ctx.walk.v.arrival?.pose);
 const active=await info();console.log('playing',active);
 assert(active.playing&&active.onDeck&&!active.ladder&&active.now>0);
 assert(Math.hypot(...active.rendered.map((x,i)=>x-active.pose[i]))<.02);
 await walk('d',1);
 await key('k');await settle();
 const paused=await info();assert(paused.paused&&paused.steps>active.steps);
 await walk('a',1);
 const moved=await info();assert(moved.t>paused.t&&moved.steps>paused.steps);
 assert.deepEqual(moved.pose,paused.pose);
 await key('l');await key('i');await shot('03-look');
 const aim=await info();assert(Math.abs(aim.angle)<4,JSON.stringify(aim));
 await key('i');await p.locator('#arrival-pass').click();await settle();
 const pass=await info();assert(pass.mode==='pass'&&pass.playing);
 await key('l');await shot('04-pass');
 await p.evaluate(()=>{const w=orbitSketch.ctx.walk.v.arrival;w.action('seek',w.clock.touchdown-4);});
 await key('l');await key('i');await shot('05-near');
 const near=await info();assert(near.paused);
 await key('k');await settle();await shot('06-descent');
 const down=await info();console.log('near',down);
 assert(!down.detail && down.now>near.now && down.count===close.count && down.guard===parked.guard);
 await key('u');await settle();
 const restored=await info();console.log('return',restored);
 assert(restored.ladder&&!restored.playing&&restored.onDeck&&restored.prop===parked.prop);
 assert(Math.hypot(...restored.rendered.map((x,i)=>x-ready.rendered[i]))<.05);
 await shot('07-return');
 // Reach the existing 18 m lookout using the authentic step controller
 // and glass lift. There is no warp or coordinate write to the walker.
 const lookout=await p.evaluate(({ENTRY,LIFT,OVERLOOK,OUT})=>{
   const {ctx,core}=orbitSketch,{v,visit}=ctx.walk,w=v.core,o=w.o;
   const tick=(input={},n=5)=>{
     const cmd={heading:v.look.heading,pitch:0,fwd:0,right:0,jump:false,use:false,run:false,...input};
     v.land.round(o.s,o.c);visit.controls(w,v.land,cmd);w.controls(cmd);
     visit.step(w,v.land,n);core.step(n);
   };
   const toward=p=>{
     const d=()=>Math.hypot(o.s-p.s,o.c-p.c);
     for(let n=0;n<600&&d()>.27;n++)tick({fwd:1,heading:Math.atan2(p.c-o.c,p.s-o.s),run:d()>4.5});
     tick({},40);
     if(d()>.48)throw Error('walker stopped '+JSON.stringify([o.s,o.c,p,d()]));
   };
   toward(ENTRY);toward(LIFT);tick({use:true});
   if(!visit.trip?.aboard)throw Error('missed lift');
   for(let i=0;i<130&&visit.trip;i++)tick();
   toward(OUT);toward(OVERLOOK);
   return {s:o.s,c:o.c,h:o.h};
 },{ENTRY,LIFT,OVERLOOK,OUT:world(3,-4.5)});
 assert(lookout.h>17.99);
 console.log('Lookout',lookout);
 await settle();await key('i');await p.locator('#arrival-full').click();await settle();
 const full=await info();assert(full.playing&&full.mode==='full'&&full.now<4);
 await p.evaluate(()=>{const a=orbitSketch.ctx.walk.v.arrival;a.action('seek',a.clock.touchdown-10);});
 await key('l');await key('i');await shot('08-lookout');
 const overhead=await info();assert(overhead.paused&&overhead.pose&&Math.abs(overhead.angle)<4);
 await key('k');await settle();
 await shot('09-lookout-moving');
 await p.evaluate(()=>{const a=orbitSketch.ctx.walk.v.arrival;a.action('seek',a.clock.duration-.28);a.action('play');});
 await wait(()=>!orbitSketch.ctx.walk.v.arrival.clock.playing);
 const ended=await info();assert(ended.ladder&&!ended.playing&&ended.prop===parked.prop);
 await shot('10-parked-again');
 await key('k');await settle();assert((await info()).playing);
 await key('Backspace');await settle();assert(!(await info()).playing);
 await key('Enter');await settle();
 console.log('board',await info());
 await wait(()=>!orbitSketch.ctx.walk.v.on);
 assert(!await p.locator('#arrival-panel').count());
 assert.deepEqual(errors,[]);
 writeFileSync(resolve(dest,'trace.json'),JSON.stringify({parked,ready,active,paused,moved,pass,down,restored},null,2));
 console.log('PASS parked flight, on-foot playback, walking during pause, independent listener, restoration and boarding');
}finally{await b.close();}
