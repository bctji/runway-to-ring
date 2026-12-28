// Real stereo draw and controller edges in an isolated Chrome profile.
// Only the WebXR device is simulated. No write to position or flight state.
import {chromium} from 'playwright';
import {rig} from './xr-runtime.mjs';
import {graphicsArgs} from './graphics.mjs';
import {VR_MENU,tile,PANEL} from '../web/src/xr-seat.js';
import {walkPanel11,walkTargets11} from '../web/src/xr-walk-panel11.js';
import {LOOP13} from '../web/src/xr-touch13.js';

import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const where=process.argv[3]||'build-web/index.html',live=where.startsWith('https://bctji.github.io/runway-to-ring/'),dir=resolve('proof',process.argv[2]||'field14');
mkdirSync(dir,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs(true)});
try{
 const p=await b.newPage({viewport:{width:1280,height:780}}),errors=[];
 p.setDefaultTimeout(160000);
 p.on('pageerror',e=>{errors.push(e.message);console.log('page error',e.stack?.slice(0,500));});
 p.on('console',m=>{if((m.type()==='error'||m.text().includes('GL_INVALID'))&&!m.location().url.endsWith('favicon.ico')){
  errors.push(m.text().slice(0,900));console.log(errors.at(-1));}});
 await p.addInitScript(rig);
 const response=await p.goto(live?where+'?vr':pathToFileURL(resolve(where)).href+'?vr&q=low');
 if(live)assert((await response.body()).equals(readFileSync('play/runway-to-ring.html')));
 await p.waitForFunction(()=>window.orbitSketch?.state.whole&&document.querySelector('#enter-vr:not(:disabled)'));
 await p.evaluate(()=>{rig.deny=false;rig.stepMS=40;rig.acks=[];
   for(const h of [rig.L,rig.R])h.gamepad.hapticActuators=[{pulse:(v,ms)=>rig.acks.push([h.handedness,v,ms])}];});
 await p.click('#enter-vr');
 await p.waitForFunction(()=>rig.n>3&&orbitSketch.ctx.xr.drawn&&orbitSketch.state.whole);
 await p.evaluate(()=>{rig.started=rig.s;});
 const read=async()=>p.evaluate(()=>{
    const {ctx:cx,core:c}=orbitSketch,x=cx.xr,t=x.touch.frame,e=x.escape.current;
    return {t:c.s.t,warning:x.warning14,exit:x.escape.recovery14?.available,reason:x.escape.recovery14?.reason,note:x.escape.notice14,foot:x.foot&&{
        status:x.foot.mode,mode:x.foot.basis,earth:!!x.foot.v.earth14,cap:x.foot.v.rescue14?.s,
        action:x.foot.snapshot?.action,world:x.foot.v.core.o,hop:x.foot.snapshot?.hop,
        model:x.foot.snapshot
      },same:x.active&&rig.s===rig.started&&!rig.s.ended,menu:x.menu,mode:x.liveView,
       owner:c.s.auto,guard:c.guard.on,gear:c.s.gear,throttle:cx.input.hands.throttle,roll:cx.input.hands.roll,
       systems:c.systems?.fault,cover:x.touch.covers,labels:t.labels,hand:t.captured,hover:t.hover,
       armed:t.armed,pull:t.pull,ejected:!!e,phase:e?.phase,alt:e?.height,canopy:e?.canopy,age:e?.age,clear:e?.clear,air:e?.density,
       status:e?.status,history:x.escape.history,visible:x.panel?.pilot13?.root.visible,
       q:c.s.qbar,loads:cx.fx?.load13?.strength,vapor:cx.fx?.load13?.cloud,haptics:rig.acks.length,
       hash:c.hash(),count:cx.blackbox.tape.count,events:cx.blackbox.tape.events.map(ev=>ev.type).slice(-18),
       mass:c.s.mass,rocket:c.s.prop,holding:!!cx.state.held,ready:cx.state.whole,error:x.error};
 });
 const wait=async(n=2)=>{
   await p.evaluate(n=>new Promise(ok=>{
      const target=rig.n+n;
      function check(){if(rig.n>=target||rig.s.ended)ok();else requestAnimationFrame(check);}
      requestAnimationFrame(check);
   }),n);
   const a=await read();assert(a.same&&!a.error,JSON.stringify(a));assert.deepEqual(errors,[]);return a;
 };
 const shot=async name=>{
   await p.evaluate(()=>{rig.img=null;rig.grab=true;});
   await p.waitForFunction(()=>!!rig.img||rig.s.ended);
   const s=await read();assert(s.same,JSON.stringify(s));
   const {img,stats}=await p.evaluate(()=>({img:rig.img,stats:rig.stats}));
   assert(stats.gl===0&&stats.diff>6500&&Math.min(stats.lo,stats.hi)>35000,JSON.stringify(stats));
   writeFileSync(resolve(dir,name+'.png'),Buffer.from(img.split(',')[1],'base64'));
   writeFileSync(resolve(dir,name+'.json'),JSON.stringify(s,null,2));
   console.log(name,s.t,s.phase,s.alt,s.warning?.label,s.exit,s.reason,s.note,s.foot?.status,s.foot?.hop?.label,s.foot?.world?.s,s.foot?.world?.c);return s;
 };
 const look=async(yaw,pitch,lean=0,rise=0)=>{await p.evaluate(v=>Object.assign(rig,v),{heading:yaw,pitch,lean,rise});return wait(3);};
 const hand=async(side,xyz,q=[0,0,0,1])=>{
   await p.evaluate(({side,xyz,q})=>{
     const [x,y,z]=xyz;rig[side].gripSpace.position={x,y,z};
     const [i,j,k,w]=q;rig[side].gripSpace.orientation={x:i,y:j,z:k,w};
   },{side,xyz,q});return wait(2);
 };
 const set=async(side,key,pressed)=>{await p.evaluate(([side,key,z])=>rig[side].gamepad.buttons[key].pressed=z,[side,key,pressed]);return wait(2);};
 const tap=async(side,key)=>{await set(side,key,true);return set(side,key,false);};
 const click=async id=>{
   const idx=typeof id==='number'?id:VR_MENU.findIndex(t=>t[0]===id);
   const r=tile(idx),x=PANEL.x+((r.x+r.w*.5)/PANEL.pixelsX-.5)*PANEL.width,
    y=PANEL.y+(.5-(r.y+r.h*.5)/PANEL.pixelsY)*PANEL.height;
   await p.evaluate(({x,y})=>{rig.R.targetRaySpace={position:{x,y,z:-.30},orientation:{x:0,y:0,z:0,w:1}};},{x,y});
   await wait();return tap('R',0);
 };

 const footTap=async id=>{
   const {foot}=await read(),v=foot.model;
   const u=walkPanel11(v),r=walkTargets11(v).find(x=>x.id===id);
   assert(r?.enabled,id+' unavailable');
   const x=u.x+((r.x+r.w/2)/u.pixelsX-.5)*u.width,y=u.y+(.5-(r.y+r.h/2)/u.pixelsY)*u.height;
   await p.evaluate(({x,y})=>{rig.R.targetRaySpace={position:{x,y,z:-.30},orientation:{x:0,y:0,z:0,w:1}};},{x,y});
   await wait();return tap('R',0);
 };
 const aim=async(left)=>{
   const yaw=left?1.36:0;
   await p.evaluate(y=>{rig.L.targetRaySpace={position:{x:-.22,y:-.34,z:-.30},
     orientation:{x:0,y:Math.sin(y/2),z:0,w:Math.cos(y/2)}};},yaw);
   await wait();await set('L',0,true);return wait(7);
 };
 const earth=process.argv.includes('--earth'),danger=process.argv.includes('--danger');
 await click(danger?'sonic':earth?'scene-runway':'scene-deck');
 await p.waitForFunction(()=>orbitSketch.state.whole&&!orbitSketch.state.held);
 await tap('R',5);
 await p.evaluate(()=>{rig.stepMS=100;});
 if(danger){
   await hand('L',[-.24,-.26,-.26]);await set('L',1,true);
   await hand('L',[-.24,-.26,-.48]);await set('L',1,false);
   await p.waitForFunction(()=>orbitSketch.core.s.mach>=1.03||rig.s.ended);
 }else if(!earth)await p.waitForFunction(()=>orbitSketch.core.s.t>1132.5);
 await p.evaluate(()=>{rig.stepMS=40;});
 await look(0,-1.07);await hand('R',LOOP13);await wait(6);
 const ready=await shot('01-grip');
 assert(ready.armed&&ready.warning?.level,JSON.stringify(ready));
 if(danger)assert.equal(ready.warning.level,'danger');
 // Schedule the pull in device time, independent of the control link.
 await p.evaluate(()=>new Promise(resolve=>{
   let i=0;
   rig.before=()=>{
      const y=-.405+Math.min(.16,.035*i);
      rig.R.gripSpace.position={x:0,y,z:-.265};
      rig.R.gamepad.buttons[1].pressed=i<6;
      if(++i===8){rig.before=null;resolve();}
   };
 }));
 const q=await shot('02-released');assert(q.ejected,JSON.stringify(q));
 await hand('R',[.26,-.24,-.30]);await look(0,-.45);
 await p.evaluate(()=>{rig.stepMS=100;});
 await p.waitForFunction(()=>orbitSketch.ctx.xr.escape.terminal||rig.s.ended);
 const landing=await shot('03-contact');
 if(danger){
   assert.equal(landing.phase,6);
   assert.equal(landing.guard,1);
   assert(landing.history.some(e=>e.type==='Manual override'));
   assert(landing.history.some(e=>e.type==='Escape forecast'&&e.detail.includes(ready.warning.label)));
   await look(0,0);await p.waitForFunction(()=>orbitSketch.ctx.xr.menu||rig.s.ended);
   await click('step-out');
   const stay=await shot('04-refusal');
   assert(stay.ejected&&stay.menu&&!stay.foot&&!stay.exit);
   console.log('PASS manual override with guard armed, recorded warning, physical loss and no walk');
 }else{
 assert.equal(landing.phase,5);
 await look(0,0);await p.waitForFunction(()=>orbitSketch.ctx.xr.menu||rig.s.ended);
 const finish=await shot('04-outcome');assert(finish.exit,JSON.stringify(finish));
 const state=[finish.hash,finish.t,finish.count,finish.rocket];
 await click('step-out');
 await wait(8);
 const first=await shot('05-walk');
 assert(first.foot&&!first.menu,JSON.stringify(first));
 assert.equal(first.foot.earth,earth);
 const dist=(a,b)=>Math.hypot(a.s-b.s,a.c-b.c);
 await look(0,-.49);await shot('06-hardware');
 await look(0,0);await tap('R',5);await wait(3);
 await shot('07-settings');await footTap('basis');
 const moved=await shot('08-body');
 assert.equal(moved.foot.mode,'body');
 await footTap('teleport');assert.equal((await read()).foot.model.teleport,false);
 await footTap('teleport');await footTap('resume');await wait(4);await look(0,-.47);
 // The emergency shell occupies the direct path. A lateral path is free.
 await aim(false);const blocked=await shot('09-blocked');
 assert(blocked.foot.hop&&!blocked.foot.hop.ready);
 await set('L',0,false);await wait();
 const before=(await read()).foot.world;assert(dist(first.foot.world,before)<.05);
 await look(1.18,-.49);await aim(true);
 const aimed=await shot('10-arc');assert(aimed.foot.hop?.ready,JSON.stringify(aimed.foot));
 await tap('R',4);await set('L',0,false);await wait(4);
 assert(dist(before,(await read()).foot.world)<.05);
 await aim(true);
 await set('L',0,false);await wait(4);
 const arrived=await shot('11-hop');
 const travel=dist(before,arrived.foot.world);
 assert(travel>1&&travel<=4.01,'hop '+travel);
 await p.evaluate(()=>{rig.L.gamepad.axes[3]=-.7;});await wait(8);
 await p.evaluate(()=>{rig.L.gamepad.axes[3]=0;});await wait(9);
 const walked=await shot('12-stride');assert(dist(walked.foot.world,arrived.foot.world)>.15);
 await aim(true);
 await p.evaluate(()=>{rig.loss=rig.L.gripSpace;});await wait(4);
 await p.evaluate(()=>{rig.loss=null;rig.L.gamepad.buttons[0].pressed=false;});await wait(5);
 const paused=await shot('13-tracking');
 assert(paused.menu&&!paused.foot.hop);
 await footTap('resume');await look(0,0);await tap('R',5);await wait(3);
 await footTap('finish');await wait(3);
 const ended=await shot('14-return');assert(!ended.foot&&ended.menu&&ended.ejected);
 assert.deepEqual([ended.hash,ended.t,ended.count,ended.rocket],state);
 await click('reset');await wait(3);
 const retry=await shot('15-retry');assert(!retry.foot&&retry.menu&&!retry.ejected);
 assert.deepEqual(errors,[]);
 console.log('PASS',earth?'Earth':'Ring','E-01 walk, occupied and clear arc, cancel, movement, lost tracking, return and fresh retry',travel);
 }
}finally{await b.close()}
