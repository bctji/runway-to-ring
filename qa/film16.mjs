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
  await p.addInitScript({content:'('+rig.toString().replace('const h=data.heading','data.motion?.();const h=data.heading').replace('data.n++;','data.still?.();data.n++;')+')()'});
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
  const auto=async()=>{await pause();await click('assist');await step(2);assert((await report('auto')).e.assist);};
  await auto();
  await p.evaluate(()=>{const e=orbitSketch.ctx.walk.v.eva;for(let i=0;i<1600&&e.assist;i++)e.step()});
  await step(4);await shot('terrace');
  await auto();
  await p.exposeFunction('sendFrame', (n,str)=>writeFileSync(resolve(out,String(n).padStart(4,'0')+'.jpg'),Buffer.from(str.split(',')[1],'base64')));
  const clip=await p.evaluate(()=>new Promise((ok,fail)=>{
    const c=document.createElement('canvas'),w=c.width=c.height=640,d=c.getContext('2d'),image=d.createImageData(w,w);
    const layer=rig.s.layer,gl=layer.gl,rgba=new Uint8Array(w*w*4),pending=[];
    const smooth=(x,a,b)=>{const f=Math.min(1,Math.max(0,(x-a)/(b-a)));return f*f*(3-2*f)};
    let i=0;const log=[];
    rig.motion=()=>{
     const e=orbitSketch.ctx.walk.v.eva;
     if(i>20&&i<475)for(let j=0;j<7&&e.assist;j++)e.step();
     const a=smooth(i,0,40)-smooth(i,55,98),b=smooth(i,113,158)-smooth(i,205,261),end=smooth(i,278,354);
     rig.heading=.08*a-.69*b+.08*end;
     rig.pitch=-.62*a+.12*b-.48*end;
    };
    rig.still=()=>{
     const old=gl.getParameter(gl.FRAMEBUFFER_BINDING);
     gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer);
     gl.readPixels(0,0,w,w,gl.RGBA,gl.UNSIGNED_BYTE,rgba);gl.bindFramebuffer(gl.FRAMEBUFFER,old);
     for(let y=0;y<w;y++)image.data.set(rgba.subarray((w-y-1)*w*4,(w-y)*w*4),y*w*4);
     d.putImageData(image,0,0);pending.push(window.sendFrame(i,c.toDataURL('image/jpeg',.946)));
     const e=orbitSketch.ctx.walk.v.eva;
     log.push([i,orbitSketch.core.s.t,e.pack.o.h,e.pack.o.c,e.pack.o.fuel,e.pack.o.pressure,e.assist,e.pack.o.failed,gl.getError()]);
     if(++i===505){rig.motion=rig.still=null;Promise.all(pending).then(()=>ok(log),fail);}
    };
  }));
  writeFileSync(resolve(out,'track.json'),JSON.stringify(clip));console.log(clip.filter((q,i)=>i%70===0));
  assert(clip.every(q=>!q[7]&&q[8]===0));assert(clip.some(q=>q[5]===0));
  const result=await report('touch');assert(result.e.canStow&&result.s>18000);
  await pause();await click('stow');await step(4);await shot('arrival');
  console.log('PASS',clip.length,'stereo-rendered EVA frames, landed, walking');
}finally{clearTimeout(deadline);await b.close();}
