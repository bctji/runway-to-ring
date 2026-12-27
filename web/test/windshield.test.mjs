// Web 07 cockpit readouts, projection, modes and instrument layout. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { AUTO, Core, START, SAS } from '../src/core.js';
import { bodyAxes, dot, three, length, sub } from '../src/frames.js';
import { DECK_OUT } from '../src/deck-hud.js';
import { RING_AIR_OUT, WORLD } from '../src/ring-air.js';
import { SCENE } from '../src/scenes-cards.js';
import { WIND, chaseSight, motion, sight, guidance, viewMode } from '../src/windshield-math.js';
import { drawWindshield, layout, needle, powerY, stickXY, yawX, vsiRange } from '../src/windshield-draw.js';
import { cameraFor, readPaint, recorder } from './windshield-route.mjs';
import { why } from './three-here.mjs';

const near = (a,b,tol=1e-7) => assert(Math.abs(a-b)<tol, a+' vs '+b);
const rad = Math.PI/180;
const neutral = Object.freeze({ pitch:0,roll:0,yaw:0,throttle:.7,tx:0,ty:0,tz:0 });
function example() {
  const p = 15*rad;
  return {
    START, P:[0,0,200],
    axes:{ fwd:[0,Math.cos(p),Math.sin(p)],right:[1,0,0],down:[0,Math.sin(p),-Math.cos(p)] },
    s:{ t:37, auto:AUTO.off, tas:94, alt:200, hdg:0, vs:-94*Math.sin(3*rad), alpha:18, beta:0,
      throttle:.41, fdOn:1, fdValid:1, fdPitch:16, fdBank:12, fdHdg:359, fdThrottle:.48 },
    VIEWS:['chase','cockpit','from the Ring'],state:{warp:1,running:1,view:1},core:{},
    input:{hands:neutral}, direct07:{active:true,cue:{ t:37, aim:{...neutral,pitch:.25,roll:-.1,yaw:.12,throttle:.6},
      pitchDeg:15, headingDeg:0, bankDeg:0 }},
  };
}

test('A +15° nose and −3° flight path remain distinct. Crosswind and sideslip move travel laterally.',()=>{
  const ctx=example(),m=motion(ctx);
  assert.equal(m.frame,'EARTH'); near(m.pitch,15); near(m.path,-3);
  near(m.speed,94); near(dot(m.up,m.velocity),m.vertical);
  ctx.s.beta=5;
  near(motion(ctx).velocity[0],94*Math.sin(5*rad));
  ctx.core.windshieldWind={on:1,east:8,north:0,up:0};
  near(motion(ctx).velocity[0],94*Math.sin(5*rad)+8);
  ctx.s.tas=0; ctx.s.beta=ctx.s.alpha=0;
  ctx.core.windshieldWind=null;
  assert.equal(motion(ctx).velocity,null);
});

test('Inside the cylinder the ladder uses the moving floor even above its air layer',()=>{
  const ctx=example();
  Object.assign(ctx.s,{ringAxE:0,ringAxN:1,ringAxU:0,ringE:0,ringN:0,ringU:3700,ringRange:3500});
  ctx.core.ringAir={open:1,inside:0};
  ctx.core.deck={along:-90,across:3,vertical:-5,height:1500,heading:180};
  const m=motion(ctx);
  assert.equal(m.frame,'RING');
  near(m.speed,Math.hypot(90,3,5));near(m.vertical,-5);near(m.height,1500);
  ctx.s.ringN=630;ctx.s.qbar=0;ctx.s.alt=500000;
  assert.equal(motion(ctx).frame,'ORBIT');
});

test('Sight agrees with Three.js for translated seats, head rotation, bank, lens shift and zoom', {skip:why},async()=>{
  const {PerspectiveCamera,Vector3} = await import('three');
  const ctx=example(), m=motion(ctx),w=1280,h=720;
  const reference=guidance(ctx,true).ref;
  for(const fov of [37,60,88]){
    const camera=new PerspectiveCamera(fov,w/h,.2,1e5);
    camera.setViewOffset(w,h,21,-29,w,h);
    camera.position.set(5000,240,-15300);
    camera.lookAt(camera.position.clone().add(new Vector3(.04,.12,-1)));
    camera.rotateZ(-.18);
    camera.updateMatrixWorld();
    const lens=sight(camera,w,h);
    const ndc=v=>new Vector3(...three(v)).multiplyScalar(1e4).add(camera.position).project(camera);
    for(const dir of [ctx.axes.fwd,m.velocity,reference.fwd]){
      const q=lens.project(dir,ctx.axes.right), a=ndc(dir);
      near(q.x,(1+a.x)*w/2); near(q.y,(1-a.y)*h/2);
      const b=ndc([dir[0]+.001,dir[1],dir[2]]);
      near(q.angle,Math.atan2((a.y-b.y)*h,(b.x-a.x)*w));
    }
    const horizon=lens.ladder(m.up).find(z=>z.degrees===0);
    assert(horizon && horizon.y>lens.project(ctx.axes.fwd).y);
    assert(lens.project(m.velocity).y>horizon.y);
    assert.equal(lens.project([1,0,0]),null);
    assert.equal(lens.project([0,-1,0]),null);
    camera.rotateY(Math.PI);camera.updateMatrixWorld();
    assert.equal(sight(camera,w,h).project(ctx.axes.fwd),null);
  }
});

test('No stale, invalid or competing guidance. Pilot input stays independent of the command.',()=>{
  const ctx=example(),route=ctx.direct07;
  const g=guidance(ctx,true);
  assert.equal(g.source,'route'); assert(g.stick && g.ref); near(g.aim.throttle,.6);
  assert.equal(ctx.input.hands.throttle,.7); assert.equal(ctx.s.throttle,.41);
  near(length(sub(g.ref.fwd,ctx.axes.fwd)),0);
  route.cue.velocityMode=true;
  assert.equal(guidance(ctx,true).ref,null);
  const old=route.cue;
  for(const patch of [{t:36.9},{t:38},{t:NaN},{valid:false},{stale:true},{aim:{pitch:NaN}}]){
    route.cue={...old,...patch}; assert.equal(guidance(ctx,true),null);
  }
  route.cue=null; assert.equal(guidance(ctx,true),null);
  route.cue=old; ctx.state.running=0;
  assert.equal(guidance(ctx,true),null);route.ready=true;
  assert.equal(guidance(ctx,true).source,'route');
  route.active=false;ctx.state.running=1;
  assert.equal(guidance(ctx,true).source,'fd');
  assert.equal(guidance(ctx,true).aim.yaw,undefined);
  assert.equal(guidance(ctx,false),null);
  ctx.fdAssist={aim:neutral};
  assert.equal(guidance(ctx,true).stick,true);
  ctx.padGuide={active:true,out:old}; ctx.s.sas=SAS.deck;
  assert.equal(guidance(ctx,false).source,'pad');
  ctx.s.sas=SAS.hold; assert.equal(guidance(ctx,true),null);
  ctx.s.sas=SAS.deck; ctx.core.deck={onDeck:1};
  assert.equal(guidance(ctx,true),null);
});

test('Optional cockpit and manual chase. No live windshield during guard, crew, XR or replay.',()=>{
  const ctx=example();
  assert.equal(viewMode(ctx,true),'cockpit');
  assert.equal(viewMode(ctx,false),null);
  ctx.state.view=0; assert.equal(viewMode(ctx,true),'chase');
  ctx.direct07.active=false; assert.equal(viewMode(ctx,true),'chase');
  ctx.state.view=2; assert.equal(viewMode(ctx,true),null);
  for(const patch of [
    {cityGuard:{hit:true}},{cityGuard:{active:true}},{core:{guard:{flying:1}}},
    {xr:{active:true}},{walk:{v:{on:true}}},{cinema:{playing:true}},
    {replay:{playing:true}},{autoland:{film:{on:true}}},{cruise:{active:true}},
    {front:{first:true}},{state:{view:1,skipping:true}},{s:{auto:AUTO.crew}},
    {s:{auto:AUTO.off,crashed:1}},{input:{pads:{quiet:true}}},
  ]) assert.equal(viewMode({...example(),...patch},true),null);
});

test('All six controls and the separate lift lever and engine are painted in both views',()=>{
  const ctx=example(),raw=ctx.direct07.cue, g=recorder();
  const hand={...neutral,pitch:.0025,roll:-.0125,yaw:.0075,throttle:.477,tx:-.45,ty:.62,tz:-.12};
  const aim={pitch:.0185,roll:-.023,yaw:-.016,throttle:.513,tx:1,ty:-1,tz:1};
  Object.assign(raw,{stage:'sweep',aim,velocityMode:true,band:{pitch:.014,roll:.022,throttle:.018,yaw:.04}});
  Object.assign(ctx.direct07,{hand,j:{phase:'sweep'},demo:true});
  ctx.cam=[0,-70,214];
  for(const chase of [true,false]) for(const [w,h] of [[1440,900],[1024,600],[800,540],[390,844]]){
    const box=layout(w,h,{chase,top:82,bottom:52});
    ctx.camera=cameraFor(ctx.axes,box);
    const sample=guidance(ctx,false);
    assert.equal(sample.ref,null);
    const signs=drawWindshield(g,box,ctx,motion(ctx),sample,10);
    assert.equal(signs.command,null);
    const {actual,request,engine}=readPaint(g,box);
    near(engine,ctx.s.throttle);
    for(const key of Object.keys(aim)){
      near(actual[key],hand[key],.00051);
      near(request[key],aim[key],.00051);
    }
    assert(g.words.some(w=>w.text==='● DEMO'));
    assert(g.words.some(w=>w.text==='DOWN 100%'&&w.color==='#84d8ff'));
    assert(g.words.some(w=>w.text==='UP 12%'&&w.color==='#fcfeff'));
    // Tape and hand values use panel coordinates. The horizon alone rotates
    // into its local coordinates, which this text-only recorder does not map.
    assert(g.words.filter(w=>w.text.endsWith('%')).every(w=>w.y<box.floor&&w.x>=0&&w.x<=box.edge));
  }
});

test('Only a fresh final stop can retain its idle and brake cue through wheel contact',()=>{
  const ctx=example(),route=ctx.direct07,g=recorder(),box=layout(1280,720);
  ctx.camera=cameraFor(ctx.axes,box);
  ctx.core.deck={onDeck:1};
  route.j={phase:'final'};
  Object.assign(route.cue,{stage:'final',velocityMode:true});
  assert.equal(guidance(ctx,true),null);
  route.cue.aim={...neutral,throttle:0,brake:1};
  const stop=guidance(ctx,true);
  assert(stop.stop && !stop.stick && !stop.ref);
  drawWindshield(g,box,ctx,motion(ctx),stop,10);
  assert(g.words.some(w=>w.text==='B · HOLD BRAKES'));
  assert(g.words.some(w=>w.text==='FD  0%'));
  assert(!g.words.some(w=>w.text==='STICK'));
  route.j.fail='off pad';assert.equal(guidance(ctx,true),null);
  route.j={phase:'sweep'};assert.equal(guidance(ctx,true),null);
  route.j={phase:'final',finished:true};assert.equal(guidance(ctx,true),null);
});

test('With the command rail open, the +15° / −3° final still clears the stick instrument',()=>{
  const ctx=example(),g=recorder();
  const angle=15*rad-Math.atan(.12);
  const cameraAxes={right:[1,0,0],fwd:[0,Math.cos(angle),Math.sin(angle)],down:[0,Math.sin(angle),-Math.cos(angle)]};
  for(const [width,height] of [[1440,900],[1280,720],[800,540]]){
    const box=layout(width,height,{top:78,bottom:52});
    ctx.camera=cameraFor(cameraAxes,box);
    const marks=drawWindshield(g,box,ctx,motion(ctx),guidance(ctx,false),10);
    assert(marks.travel.y>marks.nose.y);
    assert(marks.travel.y+10<=box.stickY-box.radius-6);
    assert(g.words.filter(w=>w.text.endsWith('%')).every(w=>w.y*box.unit<height-52));
  }
});

test('Chase projects only in a forward view clear of the hull and never follows the mouse drag', {skip:why}, async()=>{
  const {PerspectiveCamera,Vector3} = await import('three');
  const ctx=example();
  ctx.axes={ fwd:[0,1,0],right:[1,0,0],down:[0,0,-1] };
  ctx.cam=[0,-70,214];ctx.input.look={az:0};
  const lens=()=>{
    const camera=new PerspectiveCamera(60,16/9,.2,10000);
    camera.lookAt(new Vector3(...three(sub(ctx.P,ctx.cam))));
    camera.updateMatrixWorld();
    return sight(camera,1280,720);
  };
  let view=lens();
  const nose=view.project(ctx.axes.fwd);
  assert(chaseSight(ctx,view)(nose,19));
  assert(!chaseSight(ctx,view)({x:640,y:360},19));
  ctx.input.look.dragging=true;
  assert(!chaseSight(ctx,view)(nose,19));
  ctx.input.look={az:Math.PI/2};
  assert(!chaseSight(ctx,view)(nose,19));
  ctx.input.look={az:0};ctx.cam=[0,-70,200];view=lens();
  assert(!chaseSight(ctx,view)(view.project(ctx.axes.fwd),19));
});

test('Guided starts are temporary, repeated starts preserve a toggle and explicit opt-out wins', {skip:why},async()=>{
  const {windshield} = await import('../src/windshield-view.js');
  for (const base of [true,false]) for (const auto of [true,false]) {
    const w={...windshield,guideDefault:auto,guiding:false,hide(){},btn:null};
    w.set(base);w.guided(true);
    assert.equal(w.on,auto);
    w.set(!auto);w.guided(true);assert.equal(w.on,!auto);
    w.guided(false);w.guided(false);assert.equal(w.on,base);
  }
});

test('Power high at top, yaw shorter than power, VS tip left of pivot and signed about zero',()=>{
  for(const [width,height] of [[1920,1080],[1440,900],[1280,720],[1100,700],[800,540],[790,450],[390,844],[853,393]]){
    for (const touch of [true,false]){
      const box=layout(width,height,{touch});
      assert(powerY(box,1)<powerY(box,.7) && powerY(box,.7)<powerY(box,0));
      assert(box.powerX<box.speedX && box.vsX>box.altitudeX);
      const yaw=yawX(box,1)-yawX(box,-1);
      assert(yaw<box.heightTape && yaw<=box.w*.36);
      near(yawX(box,0),box.w/2);
      const [x,y]=stickXY(box,{pitch:.25,roll:-.1});
      assert(y<box.stickY && x<box.stickX);
      for(const rate of [-700,-5.1,-.1,0,.1,5.1,700]){
        const r=vsiRange(rate,false),{pivot,tip}=needle(box,rate,r);
        assert(pivot[0]>tip[0]); assert.equal(tip[0],box.vsX);
        assert.equal(Math.sign(pivot[1]-tip[1]),Math.sign(rate));
        assert(tip[1]>=box.start-.001&&tip[1]<=box.end+.001);
        assert((box.w-pivot[0])*box.unit>=(width>=1100?98:width>=790?76:0));
      }
    }
  }
  assert.equal(vsiRange(10.01,false),20);
  assert.equal(vsiRange(9.98,false,20),20);
  assert.equal(vsiRange(7.99,false,20),10);
  assert.equal(vsiRange(-.4,true),1);
});

const wasm=resolve(process.env.ORBIT_CORE || resolve(import.meta.dirname,'../../build-web-core/orbit_core.js'));
for (const [name,file] of [['WASM',wasm],['fallback',resolve(dirname(wasm),'orbit_core_plain.js')]]) {
  test(name+' real readouts over 17C, on orbit near the Ring, in the band and parked', {skip:!existsSync(file)},async()=>{
    const core=new Core(await createRequire(import.meta.url)(file)());
    core.reset();
    core.addBlock('deck','_oc_deck_out','_oc_deck_out_len',DECK_OUT);
    core.addBlock('ringAir','_oc_ring_air_out','_oc_ring_air_out_len',RING_AIR_OUT);
    core.addBlock('windshieldWind','_oc_wind_out','_oc_wind_out_len',WIND);
    function sample() {
      const s=core.read(),hash=core.hash();
      const m=motion({core,s,START,P:[s.siteE,s.siteN,s.siteU],axes:bodyAxes([s.qw,s.qx,s.qy,s.qz])});
      if (m.velocity) near(dot(m.velocity,m.up),m.vertical,1e-5);
      assert.equal(core.hash(),hash);
      return m;
    }
    const place=key=>{
      core.reset();core.m._oc_world(WORLD.open);
      assert.equal(core.m._oc_scene(SCENE[key]),1,key);
      core.auto(AUTO.off);
      return sample();
    };
    assert.equal(sample().velocity,null);
    const level=place('final');near(level.vertical,0,1e-5);
    const down=place('glide');assert.equal(down.frame,'EARTH');assert(down.vertical<0);
    near(down.speed,core.s.tas);
    core.m._oc_wind(17,1);
    const windy=sample(); assert(core.windshieldWind.on);
    assert(Math.abs(core.s.tas-down.speed)>.1);
    near(length(sub(windy.velocity,down.velocity)),0,.0001);
    for(const key of ['edge','orbit']){
      const high=place(key); assert.equal(high.frame,'ORBIT'); near(high.speed,core.s.vorb,.001);
    }
    assert(core.s.ringRange<50000);
    const deck=place('floor'); assert.equal(deck.frame,'RING');
    near(deck.speed,Math.hypot(core.deck.along,core.deck.across,core.deck.vertical));
    near(deck.height,core.deck.height);
    core.m._oc_ring_wind(17,2);
    near(length(sub(sample().velocity,deck.velocity)),0,.0001);
    const stopped=place('deck'); assert.equal(stopped.frame,'RING');assert.equal(stopped.velocity,null);
  });
}
