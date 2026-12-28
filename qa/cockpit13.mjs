// Real stereo draw and controller edges in an isolated Chrome profile.
// Only the WebXR device is simulated. No write to position or flight state.
import {chromium} from 'playwright';
import {rig} from './xr-runtime.mjs';
import {graphicsArgs} from './graphics.mjs';
import {VR_MENU,tile,PANEL} from '../web/src/xr-seat.js';
import {SWITCHES13,BANKS13} from '../web/src/xr-switches13-layout.js';
import {LOOP13} from '../web/src/xr-touch13.js';
import {Quaternion,Vector3,Euler} from 'three';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const where=process.argv[3]||'build-web/index.html',live=where.startsWith('https://bctji.github.io/runway-to-ring/'),dir=resolve('proof',process.argv[2]||'cockpit13');
mkdirSync(dir,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs(true)});
try{
 const p=await b.newPage({viewport:{width:1280,height:780}}),errors=[];
 p.setDefaultTimeout(90000);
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
    return {t:c.s.t,same:x.active&&rig.s===rig.started&&!rig.s.ended,menu:x.menu,mode:x.liveView,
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
   console.log(name,s.t,s.guard,s.hand,s.hover,s.pull,s.phase,s.alt,s.vapor);return s;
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
 const touch=async(side,id)=>{
    const q=new Quaternion().setFromEuler(new Euler(-.38,side==='R'?-.65:.65,0,'YXZ'));
    const tip=new Vector3(side==='R'?-.020:.020,.035,-.105).applyQuaternion(q);
    const offset=new Vector3(...SWITCHES13[id]).sub(tip).addScaledVector(new Vector3(...BANKS13[side==='R'?1:0].out),.009);
    const s=await hand(side,offset.toArray(),q.toArray());
    assert.equal(s.hover[side==='R'?'right':'left'],id,id);return s;
 };
 const park=async()=>{await hand('L',[-.24,-.29,-.21]);await hand('R',[.24,-.29,-.21]);};
 await shot('01-menu');
 await click('systems12');await click(26);
 await park();
 await tap('R',5);await wait(4);
 assert(!(await read()).menu);
 await shot('02-front');
 await look(0,-.81);await shot('03-lap');
 await look(-.80,-.55);await shot('04-panel');
 await touch('R','guard');const start=await shot('05-hover');
 await set('R',0,true);const changed=await shot('06-guard');
 assert.notEqual(start.guard,changed.guard);
 assert.equal((await wait(7)).guard,changed.guard);
 await set('R',0,false);assert.equal((await tap('R',0)).guard,start.guard);
 await set('R',1,true);await wait(4);await tap('R',0);
 assert.equal((await read()).guard,start.guard);
 await set('R',1,false);
 await touch('R','fd');
 const initialFD=(await read()).labels.fd.active;
 assert.equal((await tap('R',0)).labels.fd.active,!initialFD);
 assert.equal((await tap('R',0)).labels.fd.active,initialFD);
 await touch('R','tie');
 // Pin the input edges to device frames. A delayed round-trip to the
 // automation client can otherwise convert a short tap into a long hold.
 const pinch=async n=>{
   await p.evaluate(n=>new Promise(resolve=>{
     const button=rig.R.gamepad.buttons[0];
     let tick=0;
     rig.before=()=>{
       button.pressed=tick<n;
       if(++tick===n+2){rig.before=null;resolve();}
     };
   }),n);
   return (await wait(2)).labels.tie.value;
 };
 assert.equal(await pinch(2),'OPEN');
 assert.equal(await pinch(12),'OPEN');
 assert.equal(await pinch(2),'AUTO');
 await park();await look(.83,-.55);await shot('07-left');
 await touch('L','gear');await tap('L',0);assert.equal((await read()).gear,1);
 await touch('L','cutL');assert.equal((await tap('L',0)).systems,0);
 await touch('L','coverL');await tap('L',0);await wait(6);
 const lid=await shot('08-open');assert(lid.cover.L);
 await touch('L','cutL');await tap('L',0);await wait(6);
 const cut=await shot('09-cut');assert(cut.systems&16384);
 await touch('L','coverL');await tap('L',0);await wait(6);await touch('L','cutL');await tap('L',0);
 assert.equal((await read()).systems,0);
 await park();await look(0,-.28);
 await hand('L',[-.15,-.175,-.46],new Quaternion().setFromEuler(new Euler(.33,-.44,-.16,'YXZ')).toArray());
 await shot('10-watch');await park();
 await look(0,-.99);
 await set('R',1,true);await hand('R',LOOP13);await wait(5);await hand('R',[0,-.24,-.265]);
 assert(!(await read()).ejected);await set('R',1,false);
 await hand('R',LOOP13);await wait(5);
 assert((await shot('11-ready')).armed);
 await set('R',1,true);await hand('R',[0,-.354,-.265]);await shot('12-tension');
 await set('R',1,false);assert(!(await read()).ejected);
 await hand('R',LOOP13);await wait(5);await set('R',1,true);
 await hand('R',[0,-.336,-.265]);await hand('R',[0,-.272,-.265]);
 await set('R',1,false);const away=await shot('13-separation');assert(away.ejected);
 await park();await look(-.55,-.82);await shot('14-rising');
 await p.waitForFunction(()=>rig.s.ended||orbitSketch.ctx.xr.escape.current?.age>3.5);
 await look(-.25,-.85);const peak=await shot('14-high');assert(peak.alt>85);
 await look(0,1.22);
 await p.waitForFunction(()=>rig.s.ended||orbitSketch.ctx.xr.escape.terminal||orbitSketch.ctx.xr.escape.current?.canopy>.88);
 const open=await shot('15-canopy');assert(open.phase===4&&open.canopy>.85);
 await look(0,-.30);await shot('16-cell');
 const paused=await tap('R',5);assert(paused.menu);
 await wait(3);assert.equal((await read()).hash,paused.hash);
 await tap('R',5);
 await p.waitForFunction(()=>orbitSketch.ctx.xr.escape.terminal||rig.s.ended,null,{timeout:180000});
 const result=await shot('17-landing');assert.equal(result.phase,5);assert(result.clear);
 await p.waitForFunction(()=>orbitSketch.ctx.xr.menu);
 await shot('18-finish');
 for(const event of ['Separation','Boost complete','Top of climb','Pilot outcome'])
   assert.equal(result.history.filter(e=>e.type===event).length,1,event);
 await click('scene-aerobatics');
 await p.waitForFunction(()=>orbitSketch.state.whole&&!orbitSketch.state.held);
 await park();await look(0,0);await tap('R',5);
 await set('L',1,true);await set('R',1,true);
 await hand('L',[-.24,-.29,-.40]);
 const fly=await shot('19-grips');assert.equal(fly.hand.left,'lever');assert.equal(fly.hand.right,'stick');assert(!fly.ejected);
 await look(0,-.68);await shot('20-held');
 const back=await read();
 await look(-1.38,.1);const moving=await read();
 assert.equal(moving.roll,back.roll);assert.equal(moving.throttle,back.throttle);
 await look(0,0);
 await set('L',1,false);await set('R',1,false);
 if(!process.argv.includes('--short')){
    await tap('R',5);await click('scene-aerobatics');
    await p.waitForFunction(()=>orbitSketch.state.whole&&!orbitSketch.state.held);
    await tap('R',5);
    await touch('R','hands');
    if((await read()).labels.hands.value!=='FREE')await tap('R',0);
    await park();await look(-2.67,-.10,.1,.02);
    await set('R',1,true);
    await hand('R',[.24,-.29,-.21],new Quaternion().setFromAxisAngle(new Vector3(0,0,1),-.53).toArray());
    await wait(7);
    await hand('R',[.24,-.29,-.21],new Quaternion().setFromAxisAngle(new Vector3(1,0,0),.54).toArray());
    await wait(27);const wing=await shot('21-wing');assert(wing.vapor>0.10&&wing.loads>.3);
    await wait(9);await shot('22-trail');
    await look(2.67,-.10,-.1,.02);await shot('23-port');
    await look(-2.50,-.07,.23,.065);await shot('24-shoulder');
    await look(2.50,-.07,-.23,.065);await shot('25-shoulder');
    await look(-2.25,-.21,.25,.07);await shot('26-wake');
    await set('R',1,false);
 }
 assert.deepEqual(errors,[]);
 console.log('PASS seated hardware, dual grip, protection, wrist, physical release, canopy, landing, new flight');
}finally{await b.close()}
