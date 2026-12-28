// Exercise a single immersive session, no in-flight DOM commands. The
// scripted walker uses the two gamepads and navigation labels exclusively.
// The one time-saving batch during flight runs the actual 50 Hz approach.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import {sockets16} from '../web/src/eva-world16.js';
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

const path=process.argv[3]||'build-web/index.html',live=path.startsWith('https://bctji.github.io/runway-to-ring/');
const out=resolve('proof',process.argv[2]||'vr-eva16');
mkdirSync(out,{recursive:true});
const address=live?path:pathToFileURL(resolve(path)).href;
const b=await chromium.launch({headless:true,channel:process.env.CHANNEL||'chrome',args:graphicsArgs(true)});
const deadline=process.env.RING_QA_WINDOW_MS?setTimeout(()=>b.close(),Number(process.env.RING_QA_WINDOW_MS)):null;
try{
  const p=await b.newPage({viewport:{width:960,height:600}}),errors=[];
  p.setDefaultTimeout(87000);
  p.on('console',m=>{
    if(live&&m.location().url==='https://bctji.github.io/favicon.ico')return;
    if(m.type()==='error'||/GL_INVALID|shader error/i.test(m.text())){errors.push(m.text());console.log('ERR',m.text().slice(0,500));}
  });
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message,e.stack?.slice(0,450));});
  await p.addInitScript(rig);
  const res=await p.goto(address+(live?'?vr':'?vr&q=low'));
  if(live){assert.equal(res.status(),200);assert((await res.body()).equals(readFileSync('play/runway-to-ring.html')));}
  await p.waitForFunction(()=>window.orbitSketch?.state.whole&&document.querySelector('#enter-vr:not(:disabled)'));
  await p.evaluate(()=>{rig.deny=false;rig.stepMS=80;});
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
  await p.waitForFunction(()=>!orbitSketch.state.held && orbitSketch.ctx.traffic15.ringView.models.size===2);
  await click('step-out');await step(4);
  await p.waitForFunction(()=>orbitSketch.ctx.xr.foot?.snapshot?.mode==='walk');
  const report=async label=>{
    const r=await p.evaluate(()=>{const {ctx:c}=orbitSketch,v=c.walk.v,pack=v.eva,o=pack.pack.o;
      return {t:c.core.s.t,mode:c.xr.foot.mode,e:pack.info(),s:o.s,c:o.c,fwd:o.fwd,up:o.up,hit:o.hit,clamp:o.limited,
        gl:rig.s.layer.gl.getError(),armed:pack.active,ref:rig.s===rig.startSession};});
    console.log(label,JSON.stringify(r));assert(r.ref&&r.gl===0);return r;
  };
  const pause=async()=>{await press('R',5);await step(2);};
  await pause();await shot('01-menu');await click('pack');await shot('02-equip');
  await click('arm');await step(3);assert((await report('armed')).armed);await shot('03-ready');
  await p.evaluate(()=>rig.pitch=-1.43);await step(3);await shot('03-suit');await p.evaluate(()=>rig.pitch=0);await step(3);
  if(process.argv.includes('--resume')){
    await p.evaluate(()=>{rig.L.gamepad.buttons[0].value=.86;rig.L.gamepad.buttons[0].pressed=true;});
    await step(34);
    await p.evaluate(()=>{rig.L.gamepad.buttons[0].value=0;rig.L.gamepad.buttons[0].pressed=false;});
    await step(5);
    const high=await report('flying');assert(high.e.height>6);
    await p.evaluate(()=>rig.s.end());
    await p.waitForSelector('dialog[open] button');
    const readFlat=()=>p.evaluate(()=>{const {ctx}=orbitSketch;return {t:ctx.core.s.t,o:ctx.walk.v.eva.info()};});
    const a=await readFlat();assert(a.o.active);
    await p.keyboard.press('Escape');
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert(await p.locator('dialog[open]').isVisible());
    assert.deepEqual(await readFlat(),a);
    await p.getByRole('button',{name:'Continue on screen'}).click();
    await p.waitForFunction(t=>orbitSketch.core.s.t>t,a.t);
    const after=await readFlat();
    assert(after.o.active&&after.o.height>5&&after.o.fuel<=a.o.fuel);
    // Force a hard landing using real unprotected manual controls.
    await p.click('#eva16 [data-id="guard"]');await p.click('#eva16 [data-id="law"]');
    await p.keyboard.down('Shift');
    await p.waitForFunction(()=>orbitSketch.ctx.walk.v.eva.pack.o.failed,null,{timeout:13000});
    await p.keyboard.up('Shift');
    await p.getByRole('button',{name:'Retry at ladder'}).click();
    await p.waitForFunction(()=>orbitSketch.ctx.walk.v.eva.canArm);
    await p.keyboard.press('p');
    const fresh=await readFlat();assert(fresh.o.active&&fresh.o.fuel===18&&fresh.o.grounded);
    console.log('PASS exit during ascent, cancel stays paused, explicit handoff, contact failure, retry and rearm');
  }else if(process.argv.includes('--grab')){
    await pause();await click('grab');await click('roll');await shot('04-layout');await click('resume');
    await step(4);
    await p.evaluate(()=>{rig.L.gamepad.buttons[1].pressed=true;});await step(4);
    await p.evaluate(()=>{rig.L.gripSpace.position.y+=.16;});await step(25);
    await p.evaluate(()=>{rig.L.gamepad.buttons[1].pressed=false;});await step(4);
    const high=await report('grab');assert(high.e.height>5);
    await p.evaluate(()=>{rig.R.gamepad.buttons[1].pressed=true;});await step(5);
    await p.evaluate(()=>{rig.R.gamepad.axes[2]=.64;});await step(9);
    await p.evaluate(()=>{rig.R.gamepad.axes[2]=0;rig.R.gamepad.buttons[1].pressed=false;});
    await shot('05-bank');await step(19);
    await p.evaluate(()=>{rig.L.gamepad.buttons[1].pressed=true;});await step(4);
    await p.evaluate(()=>{rig.L.gripSpace.position.y-=.17;});
    await p.waitForFunction(()=>orbitSketch.ctx.walk.v.eva.pack.o.grounded||orbitSketch.ctx.walk.v.eva.pack.o.failed);
    await p.evaluate(()=>{rig.L.gamepad.buttons[1].pressed=false;});await step(5);
    const a=await report('touchdown');assert(a.e.canStow);
    await pause();await click('stow');await step(4);
    assert(!(await report('walk')).armed);
    console.log('PASS grab anywhere and alternate stick roll, ascent, descent and walking');
  }else if(process.argv.includes('--line')){
    const rays=await p.evaluate(sockets=>{
      const e=orbitSketch.ctx.walk.v.eva,o=e.pack.o,source=rig.R.targetRaySpace;
      const dot=(a,b)=>a.reduce((t,k,i)=>t+k*b[i],0);
      const d=sub=>[dot(o.right,sub),dot(o.up,sub),-dot(o.fwd,sub)];
      const list=sockets.map(q=>{let a=d(q.p.map((x,i)=>x-o.eye[i]));a[2]+=.30;
        const l=Math.hypot(...a),w=Math.sqrt((1-a[2]/l)/2);
        return {l,z:a[2],name:q.name,orientation:{x:a[1]/l/(2*w),y:-a[0]/l/(2*w),z:0,w}};
      }).filter(r=>r.l<34.5).sort((a,b)=>a.z-b.z);
      return list;
    },sockets16);
    let aim=null;
    for(const q of rays){
      await p.evaluate(orientation=>rig.R.targetRaySpace.orientation=orientation,q.orientation);
      await step(3);
      if(await p.evaluate(()=>orbitSketch.ctx.walk.v.eva.info().aim.includes('Latch'))){aim=q;break;}
    }
    assert(aim,JSON.stringify(rays));console.log('socket',aim);
    await press('R',0);await step(9);
    const latched=await report('latched');assert(latched.e.line>0);await shot('04-hook');
    await p.evaluate(()=>rig.R.gamepad.buttons[0].pressed=true);await step(14);
    await p.evaluate(()=>rig.R.gamepad.buttons[0].pressed=false);await step(2);
    const reel=await report('reel');assert(reel.e.line>0&&reel.e.line<latched.e.line);
    await p.evaluate(()=>rig.L.gamepad.buttons[4].pressed=true);await step(8);
    await p.evaluate(()=>rig.L.gamepad.buttons[4].pressed=false);await step(2);
    const pay=await report('pay');assert(pay.e.line>reel.e.line);
    await press('R',4);await step(2);
    assert.equal((await report('cut')).e.line,0);
    console.log('PASS tracked pointer, launch, harness spring, payout and manual release.');
  }else if(process.argv.includes('--manual')){
    await p.evaluate(()=>{rig.L.gamepad.buttons[0].value=.79;rig.L.gamepad.buttons[0].pressed=true});
    await step(27);await p.evaluate(()=>{rig.L.gamepad.buttons[0].value=0;rig.L.gamepad.buttons[0].pressed=false});
    await step(8);const raised=await report('raised');assert.ok(raised.e.height>3);await shot('04-climb');
    await p.evaluate(()=>rig.loss=rig.L.gripSpace);
    await step(4);const paused=await report('tracking');assert.equal(paused.mode,'pause');
    await p.evaluate(()=>{rig.loss=null;rig.L.gamepad.axes[3]=-.75;});await step(3);await press('R',5);
    const held=await report('held');assert.equal(held.t,paused.t);
    await p.evaluate(()=>rig.L.gamepad.axes.fill(0));await step(3);
    await click('resume');await step(2);
    await p.evaluate(()=>{rig.L.gamepad.buttons[1].value=1;rig.L.gamepad.buttons[1].pressed=true});
    await p.waitForFunction(()=>orbitSketch.ctx.walk.v.eva.pack.o.grounded||orbitSketch.ctx.walk.v.eva.pack.o.failed);
    await p.evaluate(()=>{rig.L.gamepad.buttons[1].value=0;rig.L.gamepad.buttons[1].pressed=false});
    await step(4);const down=await report('down');assert(down.e.canStow);
    await pause();await click('stow');await step(2);assert(!(await report('walking')).armed);
    await shot('05-stowed');await press('R',4);await step(4);assert(!(await read()).walk);
    console.log('PASS controller takeoff, tracking loss, landing, walk and boarding');
  }else{
    const economy=process.argv.includes('--economy');
    const auto=async(choice=false)=>{await pause();
      if(choice&&economy)for(let i=0;i<4;i++)await click('next');
      await shot('04-route');await click('assist');await step(3);
      const r=await report('auto');assert(r.e.assist);};
    const coast=async(sec)=>{
      // Step held controls through the same public physics/traffic path, no
      // time, pose, or state edits. Render the surrounding frames normally.
      await p.evaluate(n=>{const v=orbitSketch.ctx.walk.v;for(let i=0;i<n&&v.eva.assist;i++)v.eva.step();},Math.round(sec*50));
      await step(3);
    };
    await auto();await coast(10);await shot('05-hop');await coast(17);const a=await report('terrace');assert(a.e.grounded&&!a.e.failed);
    await auto(true);await coast(13);await shot('06-air');await coast(20);const vac=await report('vacuum');assert(vac.e.pressure===0);
    await shot('07-vacuum');await coast(15);await shot('08-middle');await coast(19);
    await shot('09-receiver');await coast(18);await shot('10-descent');await coast(10);await shot('11-flare');await coast(12);
    if(economy)await coast(21);
    const r=await report('land');assert(r.e.canStow&&!r.e.failed);assert(Math.abs(r.c-130)<.5);
    if(economy){
       assert.equal(r.e.route,'Across · Economy');
       await auto();for(let i=0;i<6;i++)await coast(21);
       const back=await report('return to home');
       assert(back.e.canStow&&Math.abs(back.s-2500)<.5&&back.e.fuel<2);
       await pause();await click('assist');await step(3);
       assert(!(await report('insufficient')).e.assist);
       await shot('12-reserve');
       await click('stow');await step(4);
       assert(!(await report('home walk')).armed);
       console.log('PASS economy both ways, refusal of unaffordable hop, continued on foot');
    }else{
    await pause();await shot('12-stow');await click('stow');await step(4);const walk=await report('distant walk');assert(!walk.armed);
    await p.evaluate(()=>rig.L.gamepad.axes[3]=-.65);await step(12);await p.evaluate(()=>rig.L.gamepad.axes.fill(0));await step(3);
    const home=await shot('13-far');assert(home.walk&&home.stable);assert(Math.hypot(home.s-r.s,home.c-r.c)>.1);
    console.log('PASS one stereo session, controllers, assisted terrace, vacuum crossing, boots and walk.');
    }
  }
  assert.deepEqual(errors,[]);
}finally{clearTimeout(deadline);await b.close();}
