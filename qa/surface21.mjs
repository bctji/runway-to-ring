// Repeatable Quest input check through the bundled app including both real GL views.
// Drive only sampled controller buttons, poses and axes. The application owns all positions and resources.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import {rig} from './xr-runtime.mjs';
import {PANEL,tile} from '../web/src/xr-seat.js';
import {lunarTile19} from '../web/src/xr-lunar19.js';
import {tile21} from '../web/src/moon-ui21-xr.js';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const dest=resolve(process.argv[2]||'proof/surface21'),source=process.argv[3]||'build-web/index.html',lang=process.argv[4]||'en';
const from=/^https:/.test(source)?source:pathToFileURL(resolve(source)).href;
mkdirSync(dest,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs()});
const page=await browser.newPage({viewport:{width:1440,height:840}});
page.setDefaultTimeout(95000);
const errors=[],trace={};
page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack?.slice(0,570))});
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,430))});
const view=()=>page.evaluate(()=>{
 const {ctx,core}=orbitSketch,v=ctx.moon21,s=v?.s,x=ctx.xr;
 return {live:v?.active,pause:v?.paused,xr:x.active,menu:x.menu,moon:x.moonPage,seat:x.liveView,view:x.viewFov,ready:orbitSketch.state.whole,
  pose:s&&[s.x,s.y,s.z,s.yaw],time:s?.elapsed,note:s?.note,state:s?.mode,task:v?.ui?.field?.title,save:v?.saved,locked:v?.ui?.pad?.lock,
  build:s?.builds.map(o=>o.id),rocks:s?.samples,prop:s?.prop,oxygen:s?.oxygen,drive:s?.rover?.speed,replay:v?.replayTime,
  guard:core.guard?.on,station:core.s.t,shipFuel:core.s.prop,bank:core.depot17.stock,mission:ctx.moon19.m.result?.phase,landingFuel:ctx.moon19.m.result?.prop,
  tri:ctx.renderer.info.render.triangles,calls:ctx.renderer.info.render.calls,site:s?.site};
});
const frames=n=>page.evaluate(n=>new Promise((ok,fail)=>{
 const target=rig.n+n,until=performance.now()+95000;
 function poll(){if(rig.s.ended||performance.now()>until)fail(Error('XR progress '+JSON.stringify({target,n:rig.n,ended:rig.s.ended,now:performance.now(),until})));else if(rig.n>=target)ok();else requestAnimationFrame(poll)}poll()
}),n);
const shot=async name=>{
 await frames(3);
 await page.evaluate(()=>{rig.grab=true;rig.img=null});
 await page.waitForFunction(()=>rig.img);
 const {img,stats}=await page.evaluate(()=>({img:rig.img,stats:rig.stats}));
 assert.equal(stats.gl,0);assert(stats.diff>7000);
 writeFileSync(resolve(dest,name+'.png'),Buffer.from(img.split(',')[1],'base64'));
 const s=await view();trace[name]={...s,stats};writeFileSync(resolve(dest,'states.json'),JSON.stringify(trace,null,2));
 console.log(name,s.time,s.pose,s.state,s.note,s.build,s.save,s.tri);assert.deepEqual(errors,[]);return s
};
const press=async(k=4,side='R')=>{
 for(const v of [true,false]){await page.evaluate(([k,v,side])=>rig[side].gamepad.buttons[k].pressed=v,[k,v,side]);await frames(2)}
};
const aim=async b=>{
 const x=PANEL.x+((b.x+b.w/2)/PANEL.pixelsX-.5)*PANEL.width,y=PANEL.y+(.5-(b.y+b.h/2)/PANEL.pixelsY)*PANEL.height;
 await page.evaluate(([x,y])=>{rig.R.targetRaySpace={position:{x,y,z:-.3},orientation:{x:0,y:0,z:0,w:1}}},[x,y]);await frames(2);await press(0)
};
const moon=async id=>{
 if(!(await view()).menu)await press(5);
 if(!(await view()).moon)await aim(tile(33));
 const i=await page.evaluate(id=>orbitSketch.ctx.moon19.panel().keys.findIndex(k=>k.id===id&&k.enabled),id);
 assert(i>=0,'Missing '+id);await aim(lunarTile19(i))
};
const stick=async(x,y,n,side='L',brake=0)=>page.evaluate(([x,y,n,side,brake])=>new Promise(ok=>{
 let i=0;rig.before=()=>{
  rig[side].gamepad.axes=[0,0,i<n?x:0,i<n?y:0];rig.R.gamepad.buttons[1].pressed=!!brake&&i>=n&&i<n+brake;
  if(++i>n+brake+2){rig.before=null;ok()}
 }
}),[x,y,n,side,brake]);
const until=fn=>page.waitForFunction(fn,null,{timeout:145000});
try{
 await page.addInitScript(rig);
 const gap=Number(process.env.RING_THROTTLE||0);
 if(gap)await page.addInitScript(n=>{
   const raf=requestAnimationFrame.bind(window);
   window.requestAnimationFrame=fn=>raf(()=>setTimeout(()=>fn(performance.now()),n))
 },gap);
 await page.goto(from+'?vr&q=low&lang='+lang);
 await until(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held);
 await page.evaluate(()=>{rig.deny=false;rig.stepMS=60});
 await page.click('#enter-vr');
 await until(()=>rig.n>4&&orbitSketch.ctx.xr.drawn&&orbitSketch.ctx.xr.menu);
 const mission=process.argv.includes('--mission');
 await moon('land');
 if(process.argv.includes('--far'))await moon('site');
 if(mission){
  await moon('fuel');
  await until(()=>!orbitSketch.ctx.moon19.m.fueling&&orbitSketch.core.s.prop>29999);
  await moon('depart');
  // The departure hold changes owner on the physics tick. The controller
  // panel is rebuilt at the *next* input sample. Wait for its neutral pair.
  await until(()=>{const {moon19,xr}=orbitSketch.ctx;return moon19.m.owns&&xr.moonOwned&&xr.menu&&xr.moonPage&&xr.left?.ray&&xr.right?.ray});
  await frames(3);await press(5);assert(!(await view()).menu,'B must close the launch window panel');
  for(let i=0;i<20&&(await view()).mission!=='surface';i++)await press(4);
  assert.equal((await shot('touchdown')).mission,'surface')
 }
 const id=mission?'eva21':'practice21';
 await moon(id);
 await until(()=>orbitSketch.state.whole&&!orbitSketch.state.held&&orbitSketch.ctx.moon21.ui?.field);
 await frames(9);if((await view()).pause)await press(5);
 const entry=await shot('ladder');
 assert(entry.live&&entry.xr&&!entry.pause&&entry.save);
 await page.evaluate(()=>rig.stepMS=50);
 if(process.argv.includes('--quickboard')){
   await press(5);await aim(tile21('board'));const back=await shot('early-board');assert(!back.live&&back.xr);
   console.log('PASS immediate boarding');await browser.close();process.exit(0)
 }
 await press(5);assert((await shot('panel')).pause);
 await aim(tile21('replay'));assert((await view()).replay<0);
 await page.evaluate(()=>{rig.pitch=1.02;rig.heading=-1.30});await frames(25);await shot('descent');
 await page.evaluate(()=>{rig.pitch=rig.heading=0});
 await press(5);await aim(tile21('replay'));assert.equal((await view()).replay,null);
 // Interrupt before moving, restore with a deflected stick and require a deliberate release.
 await page.evaluate(()=>{rig.loss=rig.L.gripSpace});await frames(5);
 const off=await view();assert(off.pause);
 await page.evaluate(()=>{rig.loss=null;rig.L.gamepad.axes=[0,0,0,-1]});await frames(6);
 await press(5);assert.equal((await view()).time,off.time);
 await page.evaluate(()=>{rig.L.gamepad.axes=[0,0,0,0]});await frames(3);await press(5);
 assert(!(await view()).pause);
 await press(0,'L');await frames(12);const jump=await shot('jump');assert(jump.pose[1]>.2);await frames(44);
 for(let i=0;i<5;i++)await stick(-1,0,2,'R');
 await stick(0,-1,66);await frames(13);
 await shot('cache');
 for(const note of ['cache','deploy','drive']){
  await press(4);const r=await shot(note+'-result');assert.equal(r.note,note);assert(r.save)
 }
 await stick(0,-1,136,'L',84);
 const stop=await shot('rover');assert.equal(stop.drive,0);
 for(const note of ['park','sample','science','solar','beacon','habitat']){
  await press(4);const r=await view();assert.equal(r.note,note);assert(r.save)
 }
 await page.evaluate(()=>{rig.heading=-.7;rig.pitch=-.23});const outpost=await shot('outpost');
 assert.equal(outpost.build.length,4);assert.equal(outpost.rocks,1);
 // The floor here is lower than the nominal apron on both sites.
 // Walk to the installed shell under actual stick control and return.
 assert(outpost.pose[1]<-.09);
 await page.evaluate(()=>{rig.heading=-Math.PI*.75;rig.pitch=-.08});
 await stick(Math.SQRT1_2,Math.SQRT1_2,26);await frames(14);
 const door=await shot('toward-hatch');
 assert.equal(door.state,'walk');assert(door.save);
 assert(Math.hypot(door.pose[0]-outpost.pose[0],door.pose[2]-outpost.pose[2])>2.3);
 await stick(-Math.SQRT1_2,-Math.SQRT1_2,26);await frames(14);
 const boot=await shot('back-to-rover');
 assert(Math.hypot(boot.pose[0]-outpost.pose[0],boot.pose[2]-outpost.pose[2])<.1);
 await page.evaluate(()=>{rig.heading=rig.pitch=0});await press(3);assert.equal((await view()).state,'jet');
 await page.evaluate(()=>rig.L.gamepad.buttons[0].pressed=true);await frames(50);
 await page.evaluate(()=>{rig.L.gamepad.buttons[0].pressed=false;rig.pitch=-.63});
 const flying=await shot('pack');assert(flying.prop<1);
 await page.evaluate(()=>rig.pitch=0);await press(5);await aim(tile21('recover'));
 const back=await shot('return');assert.equal(back.state,'walk');assert(back.oxygen<entry.oxygen);
 await press(4);const aboard=await shot('aboard');assert(!aboard.live&&aboard.xr);
 assert.equal(aboard.bank,entry.bank);assert.equal(aboard.shipFuel,entry.shipFuel);
 if(mission){
  assert.equal(aboard.mission,'surface');assert.equal(aboard.landingFuel,entry.landingFuel);
  if(aboard.menu)await press(5);
  for(let i=0;i<19&&(await view()).mission!=='entry';i++)await press(4);
  assert.equal((await shot('entry')).mission,'entry');await moon('entry');await moon('fast');
  await until(()=>orbitSketch.core.ret?.stopped||orbitSketch.core.s.crashed);
  const home=await shot('home');assert(home.shipFuel>0);assert.equal(home.guard,entry.guard);assert(await page.evaluate(()=>!!orbitSketch.core.ret?.stopped&&!orbitSketch.core.s.crashed))
 }else{
  await moon('practice21');await frames(10);
  const again=await shot('revisit');assert.deepEqual(again.build,outpost.build);assert.equal(again.rocks,outpost.rocks)
 }
 console.log('PASS controller-only '+(mission?'Gateway, surface, 17C':'surface and revisit'))
} catch(e){console.log('FAILED',e.stack?.slice(0,600),errors,await view().catch(()=>null));process.exitCode=1}
finally{await browser.close()}
