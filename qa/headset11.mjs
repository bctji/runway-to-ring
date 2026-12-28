// Exercise a single immersive session, no in-flight DOM commands. The
// scripted walker uses the two gamepads and navigation labels exclusively.
// The one time-saving batch during flight runs the actual 50 Hz approach.
import {chromium} from 'playwright';
import {lunarTile19} from '../web/src/xr-lunar19.js';
import {graphicsArgs} from './graphics.mjs';
import {rig} from './xr-runtime.mjs';
import {equipmentTiles12} from '../web/src/xr-systems12.js';
import {VR_MENU,tile,PANEL} from '../web/src/xr-seat.js';
import {liftFace11} from '../web/src/xr-lift11.js';
import {viewAxes} from '../web/src/walk-math.js';
import {sub,dot} from '../web/src/frames.js';
import {walkPanel11,walkTargets11,wristPose11} from '../web/src/xr-walk-panel11.js';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const expedition=process.argv.includes('--expedition');
const path=process.argv[3]||'build-web/index.html',live=path.startsWith('https://bctji.github.io/runway-to-ring/');
const out=resolve('proof',process.argv[2]||'vr-walk');
mkdirSync(out,{recursive:true});
const address=live?path:pathToFileURL(resolve(path)).href;
const b=await chromium.launch({headless:true,channel:process.env.CHANNEL||'chrome',args:graphicsArgs(true)});
const deadline=process.env.RING_QA_WINDOW_MS?setTimeout(()=>b.close(),Number(process.env.RING_QA_WINDOW_MS)):null;
try{
  const p=await b.newPage({viewport:{width:960,height:600}}),errors=[];
  p.setDefaultTimeout(220000);
  p.on('console',m=>{
    if(live&&m.location().url==='https://bctji.github.io/favicon.ico')return;
    if(m.type()==='error'||/GL_INVALID|shader error/i.test(m.text())){errors.push(m.text());console.log('ERR',m.text().slice(0,500));}
  });
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message,e.stack?.slice(0,450));});
  await p.addInitScript(rig);
  const lang=process.env.RING_QA_LANG;
  const res=await p.goto(address+(live?'?vr':'?vr&q=low')+(lang?'&lang='+encodeURIComponent(lang):''));
  if(lang){await p.waitForFunction(l=>document.documentElement.lang===l,lang);console.log('Web 20 locale',lang);}
  if(live){assert.equal(res.status(),200);assert((await res.body()).equals(readFileSync('play/runway-to-ring.html')));}
  await p.waitForFunction(()=>window.orbitSketch?.state.whole&&document.querySelector('#enter-vr:not(:disabled)'));
  await p.evaluate(()=>{rig.deny=false;rig.stepMS=100;});
  await p.locator('#enter-vr').click();
  await p.waitForFunction(()=>rig.n>2&&orbitSketch.ctx.xr.active&&orbitSketch.ctx.xr.drawn);
  await p.evaluate(()=>{rig.startSession=rig.s;});
  const read=()=>p.evaluate(()=>{
    const {ctx,core}=orbitSketch,x=ctx.xr,v=ctx.walk.v,o=v.core?.o,foot=x.foot,a=v.arrival;
    return {active:x.active,stable:rig.startSession===rig.s&&!rig.s.ended,walk:v.on,menu:x.menu,t:core.s.t,deck:core.deck?.onDeck,auto:core.s.auto,throttle:core.s.throttle,
      fuel:core.s.prop,phase:foot?.mode||'flight',label:foot?.snapshot?.guide?.label,use:foot?.snapshot?.action,heading:v.look.heading,
      h:o?.h,s:o?.s,c:o?.c,at:a?.clock.time,seconds:a?.clock.duration,touch:a?.clock.touchdown,playing:a?.clock.playing,
      paused:a?.clock.paused,heard:a?.audio.frame?.voices.length,audioError:a?.audio.failed,visit:ctx.walk.visit.observed,
      count:ctx.blackbox.tape.count,hash:core.hash(),why:foot?.snapshot?.note||x.note};
  });
  const check=async()=>{const v=await read();assert.deepEqual(errors,[]);assert(v.active&&v.stable,JSON.stringify(v));return v;};
  const step=async(n=2)=>{await p.evaluate(n=>new Promise(resolve=>{
    const stop=rig.n+n;
    const loop=()=>{if(rig.n>=stop||rig.s.ended)resolve();else requestAnimationFrame(loop);};
    requestAnimationFrame(loop);
  }),n);return check();};
  const shot=async name=>{
    await p.evaluate(()=>{rig.grab=true;rig.img=null;});
    await p.waitForFunction(()=>!!rig.img||rig.s.ended);
    const v=await check(),{img,stats}=await p.evaluate(()=>({img:rig.img,stats:rig.stats}));
    writeFileSync(resolve(out,name+'.png'),Buffer.from(img.split(',')[1],'base64'));
    console.log('frame',name,v.phase,v.t,v.label,stats);
    assert(stats.lo>50000&&stats.hi>50000&&stats.diff>7500&&stats.gl===0);
    return v;
  };
  const press=async(hand,k)=>{
    await p.evaluate(([h,k])=>new Promise(resolve=>{
      const o=rig[h].gamepad.buttons[k];o.pressed=true;
      requestAnimationFrame(()=>requestAnimationFrame(()=>{o.pressed=false;requestAnimationFrame(()=>resolve());}));
    }),[hand,k]);
    return step(1);
  };
  const click=async(id,frac=.5,side='R')=>{
    const model=await p.evaluate(()=>orbitSketch.ctx.xr.foot?.snapshot||null);
    const panel=model?walkPanel11(model):PANEL;
    let ix=VR_MENU.findIndex(row=>row[0]===id);
    if(id.startsWith('sys:')){
      const env=await p.evaluate(()=>{const {ctx}=orbitSketch;return {s:ctx.s,core:{systems:ctx.core.systems},cityGuard:{hit:ctx.cityGuard.hit},direct07:{active:ctx.direct07.active}};});
      ix=equipmentTiles12(env).findIndex(row=>row.id===id)+3;
      assert(ix>=3&&ix<27);
    }
    const r=model?walkTargets11(model).find(t=>t.id===id&&t.enabled):ix>=0?tile(ix):null;
    assert(r,'Unreachable '+id+' '+JSON.stringify(model));
    const x=panel.x+((r.x+r.w*frac)/panel.pixelsX-.5)*panel.width;
    const y=panel.y+(.5-(r.y+r.h*.5)/panel.pixelsY)*panel.height;
    await p.evaluate(({x,y,side})=>{
      const a=orbitSketch.ctx.xr.origin,c=1-2*a.s*a.s,s=2*a.s*a.c,z=-.29;
      Object.assign(rig[side].targetRaySpace,{position:{x:a.x+c*x-s*z,y:a.y+y,z:a.z+c*z+s*x},orientation:{x:0,y:-a.s,z:0,w:a.c}});
    },{x,y,side});
    await step();
    const hit=await p.evaluate(m=>orbitSketch.ctx.xr[m].hit,side==='R'?'right':'left');
    assert.equal(model?hit?.id:hit?.index,model?id:ix,id);
    const v=await press(side,0);
    console.log('press',id,v.phase,v.why);return v;
  };
  const navigate=async goal=>{
    const result=await p.evaluate(goal=>new Promise(resolve=>{
      const {ctx}=orbitSketch,labels=[],start=rig.n,L=rig.L.gamepad;
      let done=0;
      const loop=()=>{
        const v=ctx.walk.v,g=ctx.xr.foot?.snapshot?.guide;
        if(g&&labels.at(-1)!==g.label)labels.push(g.label);
        if(!g||rig.n-start>700||rig.s.ended||ctx.xr.menu||done){
          L.axes.fill(0);L.buttons[1].pressed=false;
          if(done>0&&done++<8){requestAnimationFrame(loop);return;}
          resolve({ok:done>0,goal,labels,n:rig.n-start,guide:g});return;
        }
        const arrived=goal==='window'?g.label==='Pad 2 below':
          goal==='ladder'?g.label==='Ship ladder'&&g.action==='Board ship':
          goal==='return'?g.label==='Return lift':g.action===goal&&g.range<.25;
        if(arrived){done=1;L.axes.fill(0);L.buttons[1].pressed=false;requestAnimationFrame(loop);return;}
        const a=goal==='return'?Math.PI/2-v.look.heading:g.bearing*Math.PI/180;
        const q=goal==='return'?.85:Math.min(1,Math.max(.30,g.range*.95));
        L.axes[2]=Math.sin(a)*q;L.axes[3]=-Math.cos(a)*q;L.buttons[1].pressed=goal!=='return'&&g.range>5;
        requestAnimationFrame(loop);
      };
      loop();
    }),goal);
    console.log('walk',JSON.stringify(result));
    const v=await check();assert(result.ok,JSON.stringify(v));return v;
  };
  const useWrist=async()=>{
    await p.evaluate(()=>Object.assign(rig.L.gripSpace.position,{x:-.16,y:-.168,z:-.55}));
    await step();
    const left=await p.evaluate(()=>{const {pos,quat}=orbitSketch.ctx.xr.left;return {pos,quat};});
    const {pos}=wristPose11(left);
    await p.evaluate(pos=>{
      const eye={x:.24,y:-.15,z:-.245},d=[pos[0]-eye.x,pos[1]-eye.y,pos[2]-eye.z],n=Math.hypot(...d);
      const w=Math.sqrt((1-d[2]/n)/2);
      Object.assign(rig.R.targetRaySpace,{position:eye,orientation:{x:d[1]/(2*w*n),y:-d[0]/(2*w*n),z:0,w}});
    },pos);
    await step();
    assert.equal(await p.evaluate(()=>orbitSketch.ctx.xr.right.hit?.id),'watch');
    await shot('wrist');
    const m=await press('R',0);assert.equal(m.phase,'watch');
    await p.evaluate(()=>Object.assign(rig.L.gripSpace.position,{x:-.27,y:-.28,z:-.35}));
    return m;
  };
  const turn=async sign=>{
    await p.evaluate(x=>rig.R.gamepad.axes[2]=x,sign);await step();
    await p.evaluate(()=>rig.R.gamepad.axes[2]=0);await step();
  };
  const reach=async()=>{
    // Approach the rear controls with the stick, then move the simulated
    // hand until its visible fingertip contacts the real cabin button.
    for(let i=0;i<3;i++)await turn(-1);
    await p.evaluate(()=>new Promise((resolve,reject)=>{
      let ticks=0;
      const aim=()=>{
        const v=orbitSketch.ctx.walk.v,o=v.core.o,a=rig.L.gamepad.axes;
        const dx=5000*Math.PI/6-78+2.58-o.s,dy=59.5+.62-o.c;
        if(Math.hypot(dx,dy)<.09){a.fill(0);resolve();return;}
        if(++ticks>60){a.fill(0);reject(Error('Could not reach control'));return;}
        const angle=Math.atan2(dy,dx)-v.look.heading;
        a[2]=.51*Math.sin(angle);a[3]=-.51*Math.cos(angle);requestAnimationFrame(aim);
      };
      aim();
    }));
    await step(6);
    const {o,heading}=await p.evaluate(()=>{const v=orbitSketch.ctx.walk.v;return {o:v.core.o,heading:v.look.heading};});
    const a=viewAxes(o.upTheta,heading,0);
    const delta=sub(liftFace11(o.h),[o.eyeX,o.eyeY,o.eyeZ]);
    const position={x:dot(delta,a.right)+.020,y:dot(delta,a.up)-.035,z:-dot(delta,a.fwd)+.105};
    assert(Math.hypot(position.x,position.y,position.z)<.96,JSON.stringify(position));
    await p.evaluate(p=>Object.assign(rig.R.gripSpace.position,p),{...position,z:position.z+.2});
    await step();await shot('lift-button');
    await p.evaluate(p=>Object.assign(rig.R.gripSpace.position,p),position);
    const v=await step();
    await p.evaluate(()=>Object.assign(rig.R.gripSpace.position,{x:.27,y:-.28,z:-.35}));
    return v;
  };
  const ride=async up=>{
    const before=await check();assert.equal(before.use,up?'Ride up':'Ride down');
    const v=up?await reach():await press('R',0);
    assert(await p.evaluate(()=>!!orbitSketch.ctx.walk.visit.trip?.aboard),JSON.stringify(v));
    await p.waitForFunction(()=>!orbitSketch.ctx.walk.visit.trip||rig.s.ended);
    const at=await step(4);console.log('lift arrived',at.h,at.label);
    assert(Math.abs(at.h-(up?18:.085))<.02);
  };
  await shot('01-flight-menu');
  let initial;
  if(process.argv.includes('--systems')){
    await click('systems12');
    assert(await p.evaluate(()=>orbitSketch.ctx.xr.systemsPage));
    await shot('sys-flights');
    initial=await click('sys:new-transfer');
    assert(await p.evaluate(()=>!!orbitSketch.core.systems&&orbitSketch.ctx.xr.menu));
    await click('systems12');
    await shot('sys-power');
    await click('sys:heater');
    assert(await p.evaluate(()=>!orbitSketch.core.systems.heater));
    await click('sys:heater',.5,'L');
    assert(await p.evaluate(()=>orbitSketch.core.systems.heater));
    await click('systems12');
  }else initial=await click('scene-approach');
  assert(initial.menu&&initial.auto===7);
  await p.waitForFunction(()=>orbitSketch.state.whole&&!orbitSketch.state.held);
  assert(!(await press('R',5)).menu);
  await p.evaluate(()=>{
    const {ctx,core}=orbitSketch;
    for(let i=0;i<3800&&(!core.deck.onDeck||core.s.throttle>0||core.s.auto||!ctx.blackbox.tape.parked);i++){
      ctx.cityGuard.step(core,ctx.input.hands,1);
    }
  });
  const parked=await step(4);console.log('parked',JSON.stringify(parked));
  assert(parked.menu&&parked.deck&&parked.throttle===0&&parked.auto===0);
  await shot('02-exit-aircraft');
  if(expedition){
    // Time the accepted freight call while on foot. Do not replace flight state.
    await p.evaluate(()=>{
       const f=orbitSketch.ctx.port17.freight,call=f.step;
       window.timing19={};
       f.step=function(c){
         const group=this.actors.length===0?'idle':this.actors.every(q=>q.visible&&!q.contact)?'air':this.actors.every(q=>q.contact)?'surface':'other';
         const a=timing19[group]??={steps:0,totalMs:0,peakMs:0};
         const begin=performance.now();
         call.call(this,c);
         const ms=performance.now()-begin;
         a.steps++;a.totalMs+=ms;a.peakMs=Math.max(a.peakMs,ms);
       }
    });
  }
  const left=await click('step-out');assert(left.walk&&!left.menu);
  await p.waitForFunction(()=>orbitSketch.state.whole&&orbitSketch.ctx.xr.foot?.snapshot?.arrival?.duration>0||rig.s.ended);
  await shot('03-ladder');
  const armed=await press('R',5);assert.equal(armed.phase,'pause');
  const hold=await step(3);assert.equal(hold.t,armed.t);
  await shot('04-options');await click('turn');await click('turn');const resume=await click('resume');assert.equal(resume.phase,'walk');
  // Do not resume with a carried-over joystick request after losing a hand.
  await p.evaluate(()=>rig.loss=rig.L.gripSpace);const off=await step();
  assert(off.menu);await p.evaluate(()=>{rig.loss=null;rig.L.gamepad.axes[3]=-1;});
  await step(3);assert((await press('R',5)).menu);
  assert.equal((await read()).t,off.t);
  assert((await press('L',4)).menu);assert.equal((await read()).t,off.t);
  await p.evaluate(()=>rig.L.gamepad.axes.fill(0));await step();
  assert(!(await press('R',5)).menu);
  await navigate('Ride up');await shot('05-lift');await ride(true);
  let view=await navigate('window');assert(view.visit&&view.h>17.98);
  // Turn the walker toward Pad 2 with the same right stick used in flight.
  for(let n=0;n<6;++n){
    const a=await p.evaluate(()=>{
      const v=orbitSketch.ctx.walk.v,o=v.core.o,ang=Math.atan2(o.craftC-o.c,o.craftS-o.s)-v.look.heading;
      return Math.atan2(Math.sin(ang),Math.cos(ang));
    });
    if(Math.abs(a)<.26)break;
    await p.evaluate(x=>rig.R.gamepad.axes[2]=x,Math.sign(a));await step();await p.evaluate(()=>rig.R.gamepad.axes[2]=0);await step();
  }
  await shot('06-lookout');
  let called,delivered;
  if(expedition){
    const supply=async()=>p.evaluate(()=>{
      const c=orbitSketch.core,f=c.depot17.freight;
      return {actor:f.actors.map(q=>({name:q.callsign,phase:q.phase,height:q.h,air:q.airDensity,
       gap:q.clearance,delivered:q.delivered,prop:q.prop,sink:q.contact?.sink})),stock:c.depot17.stock,cargo:c.depot17.cargo,
        now:c.s.t,epoch:f.epoch,ship:c.s.prop,timing:timing19};
    });
    await press('R',5);await step();
    await shot('freight-menu');await click('delivery');await step(3);
    await click('delivery');await step(3);
    called=await supply();console.log('called',JSON.stringify(called));assert.equal(called.actor.length,2);
    await click('resume');
    await p.evaluate(()=>{
       const {ctx}=orbitSketch,v=ctx.walk.v,q=ctx.port17.freight.actor('tanker'),o=v.core.o;
       const a=Math.atan2(q.c-o.c,q.s-o.s)-v.look.heading;
       rig.heading=-Math.atan2(Math.sin(a),Math.cos(a));rig.pitch=.17;
    });
    const when=async a=>p.waitForFunction(t=>{
       const f=orbitSketch.core.depot17.freight;return f.actors[0].clock-t.s>=t.delta||rig.s.ended;
    },{s:called.now,delta:a});
    for(const [at,file] of [[9,'incoming'],[16,'airborne'],[20,'final'],[24,'feet'],[32,'service']]){
      await when(at);const v=await shot('t1-'+file);assert(v.walk&&v.visit);
      console.log(file,JSON.stringify(await supply()));
    }
    await p.evaluate(()=>{rig.heading=0;rig.pitch=0;});
    await step();const delivery=await supply();
    assert.equal(parked.fuel,delivery.ship);assert(delivery.stock>called.stock&&delivery.cargo>0);
    await p.waitForFunction(()=>orbitSketch.core.depot17.received>=15999.9&&orbitSketch.core.depot17.cargo>=5999.9||rig.s.ended);
    delivered=await supply();console.log('delivered',JSON.stringify(delivered));assert(delivered.cargo>=5999);
    writeFileSync(resolve(out,'observed.json'),JSON.stringify({called,delivery,delivered},null,2));
    console.log('PASS immersive two delivered loads at Gateway');
  }
  const sheet=await useWrist();assert.equal(sheet.phase,'watch');
  await shot('07-watch');
  const starting=await click('lead-30');assert(starting.playing&&starting.walk&&!starting.menu);
  const count=starting.count;
  const paused=await press('R',3);assert(paused.paused);
  await p.evaluate(()=>rig.L.gamepad.axes[2]=-.49);
  await step(4);await p.evaluate(()=>rig.L.gamepad.axes.fill(0));
  const moving=await step(4);assert.equal(paused.at,moving.at);assert(moving.t>paused.t);
  assert(Math.hypot(moving.s-paused.s,moving.c-paused.c)>.02);
  await press('L',4);
  const frac=(moving.touch-11)/moving.seconds;
  const seek=await click('seek',frac,'L');
  assert(Math.abs(seek.at-moving.touch+11)<.12);
  await click('play');
  const replay=await shot('08-window-flight');assert(replay.playing&&!replay.paused&&!replay.audioError);
  assert.equal(replay.count,count);assert.equal(replay.fuel,parked.fuel);
  await p.evaluate(()=>{rig.heading=.16;rig.lean=.045;});await step();
  await shot('09-left');await p.evaluate(()=>{rig.heading=0;rig.lean=0;});await step();
  await p.waitForFunction(()=>!orbitSketch.ctx.walk.v.arrival.clock.playing||rig.s.ended);
  const restored=await shot('10-parked');
  assert.equal(parked.fuel,restored.fuel);assert.equal(restored.count,count);
  assert(await p.evaluate(()=>orbitSketch.ctx.walk.v.stage.ladder.visible));
  await navigate('return');await navigate('Ride down');await ride(false);
  const home=await navigate('ladder');assert.equal(home.use,'Board ship');
  await press('R',4);const seat=await shot('11-reboard');
  assert(!seat.walk&&seat.menu&&seat.deck&&seat.fuel===parked.fuel);
  if(process.argv.includes('--systems')){
    const receipt=await p.evaluate(()=>orbitSketch.core.systems);
    assert(receipt&&receipt.legs.every(g=>g.locked)&&receipt.tie);
    assert(receipt.source[1]<1&&Math.abs(receipt.tick*.02-seat.t)<1e-6);
    console.log('PASS equipped VR arrival and active parked supply',receipt.tick,receipt.source[1]);
  }
  const proof={parked,left,view,starting,paused,moving,seek,replay,restored,seat};
  writeFileSync(resolve(out,'walk.json'),JSON.stringify(proof,null,2));
  if(expedition){
    console.log('PASS one session, landed, walked, rode, two real deliveries and replay, reboarded');
    const moon=async id=>{
      if(!(await read()).menu)await press('R',5);
      if(!await p.evaluate(()=>orbitSketch.ctx.xr.moonPage))await click('moon19');
      const i=await p.evaluate(id=>orbitSketch.ctx.moon19.panel().keys.findIndex(k=>k.enabled&&k.id===id),id);
      assert(i>=0,'Lunar tile unavailable: '+id);
      const a=lunarTile19(i),x=PANEL.x+((a.x+a.w/2)/PANEL.pixelsX-.5)*PANEL.width,y=PANEL.y+(.5-(a.y+a.h/2)/PANEL.pixelsY)*PANEL.height;
      await p.evaluate(({x,y})=>{rig.R.targetRaySpace={position:{x,y,z:-.3},orientation:{x:0,y:0,z:0,w:1}};},{x,y});await step(3);
      await press('R',0);
    };
    await moon('land');await shot('full-plan');await moon('fuel');
    await p.waitForFunction(()=>orbitSketch.core.s.prop===30000||rig.s.ended);
    const ready=await shot('loaded');assert.equal(ready.fuel,30000);
    console.log('PASS real reboard and refill from the observed supply');
    await moon('depart');
    await p.waitForFunction(()=>orbitSketch.ctx.moon19.m.owns||rig.s.ended);await step(4);
    await shot('window');await press('R',5);
    const stage=()=>p.evaluate(()=>{const m=orbitSketch.ctx.moon19.m;return {phase:m.result.phase,t:m.result.t,fuel:m.result.prop,done:m.result.done};});
    for(let j=0;j<23;j++){
      await press('R',4);const r=await stage();
      if(r.phase==='surface')await shot('lunar');
      if(r.done)break;
    }
    assert.equal((await stage()).phase,'entry');
    await moon('entry');await step(4);await moon('fast');
    await p.waitForFunction(()=>orbitSketch.core.ret.stopped||rig.s.ended,null,{timeout:90000});
    const home19=await shot('runway');assert(home19.fuel>0&&home19.fuel<2000);
    await moon('map');await shot('final-log');
    const data=await p.evaluate(()=>{const {core:c,ctx:x}=orbitSketch,m=x.moon19.m;
      return {singleSession:rig.startSession===rig.s,landing:c.ret,log:m.log,events:m.result.events,used:c.depot17.pumped};
    });
    writeFileSync(resolve(out,'full.json'),JSON.stringify({called,delivered,seat,home19,data},null,2));
    console.log('PASS one immersive trip all the way through the Moon and back to 17C',home19.fuel);
  }else{
  // Post-run fallback. Ending a session on foot must preserve the walk.
  assert((await click('step-out')).walk);
  await p.evaluate(()=>rig.s.end());
  await p.waitForSelector('dialog[open]');
  await p.locator('dialog[open] button').first().click();
  await p.waitForFunction(()=>orbitSketch.ctx.walk.v.on&&!orbitSketch.ctx.xr.active);
  await p.keyboard.press('Enter');
  await p.waitForFunction(()=>!orbitSketch.ctx.walk.v.on);
  assert.deepEqual(errors,[]);
  console.log('PASS one session, landed, walked, rode, observed, reboarded');
  }
}finally{clearTimeout(deadline);await b.close();}
