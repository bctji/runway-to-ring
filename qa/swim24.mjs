// A single controller walk from the rooftop to the deep end, looking
// up at the flyby, then back to the terrace. Two independent WebGL eyes.
import {page,enter,errors,frames,press,aim,stick,until,browser,dest} from './lunar-rig22.mjs';
import {tile} from '../web/src/xr-seat.js';
import {tileHome24} from '../web/src/district24-controls.js';
import {pool24} from '../web/src/riviera24-plan.js';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const track={};
const inspect=()=>page.evaluate(()=>{
 const c=orbitSketch.ctx,h=c.home24,a=h?.area,q=h?.pass;
 return {t:c.core.s.t,fuel:c.core.s.prop,throttle:c.core.s.throttle,
   onDeck:c.core.deck.onDeck,hold:c.xr.holdReason?.(),menu:c.xr.menu,enabled:h?.visitable,h:h.active,
   paused:h.paused,where:a?.s.location,mode:a?.focus,lock:h.ui?.controls.lock,time:a?.s.time,point:a?.p,eye:a?.view,
   wet:a?.swimming,water:0,pitch:rig.pitch||0,heading:rig.heading,headset:c.xr.active,
   pass:q?.at,playing:q?.playing,pose:q?.pose?.at,mach:q?.pose?.mach,events:q?.shocks,
   sound:c.sound?.on,phase:c.sound?.engine?.ac?.state,failed:h.audio?.failed,boomFailure:q?.audio?.failed,
   calls:c.renderer.info.render.calls,tri:c.renderer.info.render.triangles,save:h.lastSaved}
});
async function capture(name,exact=-1){
 await page.evaluate(t=>{
  rig.img=null;rig.grab=false;rig.meta=null;
  rig.before=()=>{
   const h=orbitSketch.ctx.home24;
   if(t>=0&&h.pass.at<t)return;
   rig.grab=true;rig.before=null;
   rig.meta={time:h.area.s.time,p:{...h.area.p},eye:h.area.view,m:h.area.swimming,at:h.pass.at}
  }
 },exact);
 await until(()=>rig.img);
 const {img,stats,meta}=await page.evaluate(()=>({img:rig.img,stats:rig.stats,meta:rig.meta}));
 const v={...await inspect(),stats,meta,water:pool24.water};track[name]=v;
 console.log(name,v.where,v.point.x,v.point.z,v.wet,v.eye.y,v.pitch,v.pass,v.events?.length,v.sound,v.phase);
 writeFileSync(resolve(dest,name+'.png'),Buffer.from(img.split(',')[1],'base64'));
 writeFileSync(resolve(dest,'observed.json'),JSON.stringify(track,null,2));
 assert(v.headset&&v.h&&v.save);assert.equal(stats.gl,0);assert(stats.diff>6000);assert.deepEqual(errors,[]);
 return v
}
async function action(id){
 const i=await page.evaluate(s=>orbitSketch.ctx.home24.details().buttons.findIndex(a=>a.id===s&&!a.disabled),id);
 assert(i>=0,'No '+id);await aim(tileHome24(i));await frames(4)
}
const look=async(h,p)=>{await page.evaluate(([h,p])=>{rig.heading=h;rig.pitch=p},[h,p]);await frames(3)};
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
try{
 await enter();await frames(4);
 await aim(tile(34));await frames(12);
 // Wait for the application's first accepted district tick. The XR pump
 // also runs during cold compilation, before the district can accept B.
 await until(()=>orbitSketch.state.whole&&!orbitSketch.state.held&&orbitSketch.ctx.home24?.active&&
    orbitSketch.ctx.home24.area.s.time>.1&&!orbitSketch.ctx.home24.ui.controls.require);
 const g=await inspect();assert(g.h&&g.headset,'Enter house from the seated menu');
 if(g.paused)await press(5);
 await press(5);await frames(2);assert((await inspect()).paused);await action('go-roof');
 await until(()=>orbitSketch.ctx.home24.area.s.location==='riviera');
 await frames(6);
 const deck=await capture('Deck');assert.equal(deck.wet,0);assert(deck.eye.y>73);
 await stick(0,-1,59);
 const water=await capture('Wading');assert(water.wet>.1);
 await stick(0,-1,38);const deep=await capture('Swimming');
 assert(deep.wet>.99);assert(deep.eye.y-pool24.water>.17&&deep.eye.y-pool24.water<.31);
 await stick(.92,0,30);const side=await capture('Across');
 assert(gap(side.point,deep.point)>1);assert(side.wet>.96);
 await press(5);await action('observerTab');
 if(!(await inspect()).sound)await action('audio');
 await capture('Observe');await action('show');
 await look(-.22,.30);await capture('Approach',9.42);
 await look(-1.45,.63);await capture('Sky');
 await until(()=>orbitSketch.ctx.home24.pass.at>12.1);
 const overhead=await capture('Overhead');assert(gap(side.point,overhead.point)<1e-6);
 assert(overhead.pitch>.61);assert.equal(overhead.events.length,2);assert.equal(overhead.events[0].kind,'nose');
 assert.equal(overhead.events[1].kind,'tail');assert(Math.abs(overhead.events[1].arrival-overhead.events[0].arrival-.38)<.001);
 assert(overhead.sound&&overhead.events.every(p=>p.routed)&&!overhead.failed&&!overhead.boomFailure);
 await look(0,1.21);await capture('Up');await look(0,0);
 await stick(0,1,113);
 const finish=await capture('Return');assert(finish.eye.y>73&&finish.wet===0);
 assert.equal(finish.fuel,g.fuel);assert.equal(finish.throttle,g.throttle);
 assert.deepEqual(errors,[]);console.log('PASS wet crossing, independent head pitch, double wave, exit')
}catch(e){
 console.log('FAILED',e.stack?.slice(0,600),errors,await inspect().catch(()=>null));process.exitCode=1
}finally{await browser.close()}
