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
export const dest=resolve(process.argv[2]||'proof/moon-command'),source=process.argv[3]||'build-web/index.html',lang=process.argv[4]||'en';
const from=/^https:/.test(source)?source:pathToFileURL(resolve(source)).href;
mkdirSync(dest,{recursive:true});
export const browser=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs()});
export const page=await browser.newPage({viewport:{width:960,height:576}});
page.setDefaultTimeout(105000);
export const errors=[],trace={};
page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack?.slice(0,570))});
page.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('/favicon.ico'))errors.push(m.text().slice(0,430))});
const view=()=>page.evaluate(()=>{
 const {ctx,core}=orbitSketch,v=ctx.moon21,s=v?.s,x=ctx.xr,a=ctx.pilot22,b=a.s,m=ctx.moon19.m;
 const base=v.station,h=base?.h;
 const home=h?{clock:h.elapsed,room:h.where,deck:base.panel,pending:base.pending,at:base.at,
   ok:h.safe,pressure:h.pressureKPa,watts:h.loadW,oxygen:h.oxygenKPa,total:h.ledger.usedO2Kg,gas:h.tank.o2,cell:h.batteryWh,
   pose:v.world.feet,stage:h.cargo.stage,fall:h.cargo.vy,serial:h.cargo.id,contact:h.cargo.x,claims:h.stock.claimed,
   flights:h.stock.boosters,cycle:h.cycle,annex:h.expanded,work:h.work,units:h.modules,parts:h.kits,alert:h.note,
   target:base.extras(false).target23}:null;
 return {home,pilot:a?.active,readyFlight:a?.armed,kind:a?.kind,blocked:a?.ui?.pad?.lock,regime:b?.mode,
  pilotT:b?.elapsed,pilotProp:b?.prop,select:b?.pilot,arm:b?.guard,authority:b?.taken,pilotMenu:a?.paused,pilotCamera:a?.camera,
  pilotPose:b&&[b.x,b.y,b.z,b.pitch,b.roll,b.yaw],pilotTarget:b?.target,guardLog:a.alerts?.map(e=>e.t),
  film:v?.film?.length,roll:b?.roll,gear:b?.gearDown,sink:b?.contact?.sink,reason:b?.reason,
  ticket:m.log?.filter(e=>e.manual22).map(e=>[e.event,e.spent,e.projected,e.evidence?.peak]),
  onDeck:ctx.core.deck?.onDeck, lab:ctx.moon19.lab22?.page,chart:ctx.moon19.labChart,
  live:v?.active,pause:v?.paused,xr:x.active,menu:x.menu,moon:x.moonPage,seat:x.liveView,view:x.viewFov,ready:orbitSketch.state.whole,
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
 console.log(name,s.mission,s.regime,s.pilotT,s.arm,s.authority,s.pilotProp,s.state,s.note,s.tri);assert.deepEqual(errors,[]);return s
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
 assert(i>=0&&i<15,'Missing '+id);await aim(lunarTile19(i))
};
const stick=async(x,y,n,side='L',brake=0)=>page.evaluate(([x,y,n,side,brake])=>new Promise(ok=>{
 let i=0;rig.before=()=>{
  rig[side].gamepad.axes=[0,0,i<n?x:0,i<n?y:0];rig.R.gamepad.buttons[1].pressed=!!brake&&i>=n&&i<n+brake;
  if(++i>n+brake+2){rig.before=null;ok()}
 }
}),[x,y,n,side,brake]);
const until=fn=>page.waitForFunction(fn,null,{timeout:145000});
export {view,frames,shot,press,aim,moon,stick,until,tile21};
export async function enter(extra=''){
 await page.addInitScript(rig);
 const ms=Number(process.env.RING_THROTTLE||0);
 if(ms)await page.addInitScript(n=>{
   const raf=requestAnimationFrame.bind(window);
   window.requestAnimationFrame=fn=>raf(()=>setTimeout(()=>fn(performance.now()),n))
 },ms);
 await page.goto(from+'?vr&q=low&lang='+lang+extra);
 await until(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held);
 await page.evaluate(()=>{rig.deny=false;rig.stepMS=80});
 await page.click('#enter-vr');
 await until(()=>rig.n>4&&orbitSketch.ctx.xr.drawn&&orbitSketch.ctx.xr.menu)
}
