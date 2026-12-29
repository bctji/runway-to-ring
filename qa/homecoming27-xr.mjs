// node qa/homecoming27-xr.mjs <output> <bundled HTML> en [--smoke|--flight] [--sonic]
// Real browser rendering on the shared simulated XR compositor. The driver
// owns only the two tracked inputs, the viewer pose and frame timestamps.
// No console commands, game state writes, scripted flight or saved positions.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {rig as runtime} from './xr-runtime.mjs';
import {browser,page,frames,press,aim,stick,errors,dest,source,lang} from './lunar-rig22.mjs';
import {inspectStereo25} from './service25-rig.mjs';
import {tileHome24} from '../web/src/district24-controls.js';
import {STOPS26} from '../web/src/line26-plan.js';
import {path26} from '../web/src/path26.js';
import {USE} from '../web/src/walk-core.js';
import {C_OPEN} from '../web/src/sound-ring.js';

const sonic=process.argv.includes('--sonic');
const smoke=process.argv.includes('--smoke'),flight=process.argv.includes('--flight');
const url=/^https?:/.test(source)?source:pathToFileURL(resolve(source)).href;
const report={lang,smoke,flight,sonic,simulatedXR:true,errors,shots:{},checks:{},walks:[],ok:false};
const save=()=>writeFileSync(resolve(dest,'homecoming27-xr.json'),JSON.stringify(report,null,2));
const near=(a,b,tol=.00001)=>assert.ok(Math.abs(a-b)<=tol,a+' vs '+b+' ± '+tol);
const wait=(fn,timeout=180000)=>page.waitForFunction(fn,null,{polling:'raf',timeout});
const read=()=>page.evaluate(()=>rig.read27());
const {gateway:G,riviera:V}=STOPS26;

function observe(){
  const r=window.rig,{ctx:c,core}=orbitSketch;
  const module=core.m,ledger=core.depot17,generation=ledger.generation;
  const job=c.ferry27.d,plane=c.craft.group,visit=c.home24.area;
  r.read27=()=>{
    const {ctx,core,state}=orbitSketch,f=ctx.ferry27,d=f.d,x=ctx.xr,h=ctx.home24;
    const b=f.beacon,a=h.area,v=ctx.walk.v,o=v.core?.o,j=ctx.journey26,l=j.line,m=l.trip;
    const views=x.pose?.views,[u,w]=views?.map(e=>e.transform.position)||[];
    const {s,deck}=core,ft=x.foot,cue=ft?.snapshot?.route26,g=h.ui?.glass;
    const monitor=b?.sound,track=b?.track,camera=ctx.craft.group;
    const same=c===ctx&&core===c.core&&core.m===module&&ledger===core.depot17&&
      ledger.generation===generation&&job===d&&plane===camera;
    return {
      n:r.n,lang:document.documentElement.lang,xr:x.active,ready:state.whole&&!state.held,drawn:x.drawn,
      eyes:views?.map(e=>e.eye),ipd:u&&w&&Math.hypot(u.x-w.x,u.y-w.y,u.z-w.z),
      head:[r.heading,r.pitch||0,r.lean],hands:[!!x.left?.ray,!!x.right?.ray],
      hw:x.readCount,lock:h.ui?.controls.lock,require:h.ui?.controls.require,
      menu:x.menu,pause:h.paused,hidden:h.hidden,bar:g?.bar?.mesh.visible,panel:g?.panel?.mesh.visible,
      id:d.id,same,visitor:a===visit,route:d.route,active:f.active,waiting:f.ready,phase:d.phase,
      issue:d.issue||f.reason,failed:d.failed,feed:f.feed,rate:f.rate,authority:d.authority,gate:f.gate,
      settled:f.settled,boarded:f.boarded,main:f.mainAct,plan:d.plan,tower:d.tower.status(),
      log:d.events.map(({kind,tick,reason})=>({kind,tick,reason})),
      station:s.t,tick:d.tick,hardware:core.systems?.tick,fuel:s.prop,brake:ctx.input.hands.brake,
      power:s.throttle,auto:s.auto,guard:core.guard?.on,deck:deck.onDeck,pad:deck.pad,td:deck.tdVerdict,
      ground:s.onGround,hit:!!(ctx.cityGuard?.hit||s.crashed),hash:core.hash(),
      group:camera.uuid,shown:camera.visible,ship:camera.position.toArray(),
      track,nearest:b?.nearest,pose:b?.pose&&{at:b.pose.at,t:b.pose.t,mach:b.pose.mach,air:b.pose.inAir},
      audio:{engine:ctx.sound?.state,voices:monitor?.voices,delay:monitor?.delay,
        routed:monitor?.routed,shocks:b?.shocks?.length,failed:b?.audio?.failed},
      home:h.active,location:a.s.location,feet:{...a.p},ear:h.active&&h.observer().ear,
      swim:a.swimming,level:a.s.hotel.level,lift:a.inLift,hotel:a.s.hotel.target,
      actions:h.active&&h.paused?h.ui.fields().buttons.map(q=>q.disabled?null:q.id):[],
      foot:ft?.mode,on:v.on,view:v.look?.heading,edge:j.lastEdge,blocked:j.blocked,
      trip:l.destination,elapsed:l.elapsed,rideTick:m?.tick,car:m?.car,warp:v.warp,
      cabin:l.pose&&{s:l.pose.s,c:l.pose.c,h:l.pose.h,stage:l.pose.stage,door:l.pose.open},
      point:o&&{s:o.s,c:o.c,h:o.h,t:o.t,use:o.use,walked:o.walked,speed:o.speed,ground:o.ground},
      craft:o?.craft,craftS:o?.craftS,craftC:o?.craftC,craftTurn:o?.craftTurn,page:j.page,
      platform:cue?.platform,choices:cue?.choices,inspect:!!cue?.inspect,rail:!!v.stage?.hold27,
      other:!!(v.eva?.active||v.rescue14||v.arrival?.clock?.playing||h.pass?.playing||
        ctx.walk.ringLine?.active||ctx.service25?.active||x.review?.active||ctx.moon21?.active),
      calls:ctx.renderer.info.render.calls,triangles:ctx.renderer.info.render.triangles
    };
  };

  // Read back the preceding stereo frame before the game sees the next
  // pose. During the pass follow the public bearing with the simulated
  // head only. The swimmer's heading and both camera mounts stay untouched.
  r.capture27=({at,look})=>new Promise((ok,fail)=>{
    if(r.before)return fail(Error('Previous XR input still active'));
    r.img=null;r.grab=false;
    const timer=setTimeout(()=>{r.before=null;r.grab=false;fail(Error('No stereo frame'))},160000);
    const turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
    const move=x=>Math.max(-.18,Math.min(.18,x));
    r.before=()=>{
      if(r.img){
        clearTimeout(timer);r.before=null;
        return ok({s:r.read27(),img:r.img,stats:r.stats});
      }
      const {state,ctx}=orbitSketch;
      if(!state.whole||state.held||!ctx.xr.drawn)return;
      const f=ctx.ferry27,q=f.beacon?.track;
      if(look&&q?.visible){
        const heading=ctx.home24.area.p.yaw-q.bearing*Math.PI/180;
        r.heading+=move(turn(heading-r.heading));
        r.pitch+=move(q.elevation*Math.PI/180-r.pitch);
      }
      if(!at||f.time>=at-.1||f.d.failed||ctx.home24.paused)r.grab=true;
    };
  });

  // Pursue the surveyed path using the same stick, squeeze and live pose
  // as a walking player. The intermediate roof and platform contacts,
  // lift transfer and cabin offset are decided only by the application.
  r.walk27=({local,points,cross})=>new Promise((ok,fail)=>{
    if(r.before)return fail(Error('Previous XR input still active'));
    let i=0,n=0,best=Infinity,stalled=0,last=performance.now();
    const timer=setInterval(()=>{
      if(r.s.ended||performance.now()-last>60000)done('XR stopped');
    },2000);
    function done(error){
      clearInterval(timer);r.before=null;
      r.L.gamepad.axes=[0,0,0,0];r.L.gamepad.buttons[1].pressed=false;
      if(error)fail(Error(error+' at waypoint '+i+' '+JSON.stringify(points[i])));
      else ok({local,cross,n,completed:i,frame:r.n});
    }
    r.before=()=>{
      last=performance.now();
      const {state,ctx}=orbitSketch,h=ctx.home24,v=ctx.walk.v;
      if(!state.whole||state.held||!ctx.xr.drawn)return;
      if(h.active!==local)return done(cross?'':'Unexpected room transfer');
      if(local?h.paused:!v.on||ctx.xr.foot?.mode!=='walk')return done('Locomotion not available');
      if(++n>1800)return done('Walking time exceeded');
      const p=local?h.area.p:v.core.o;
      while(i<points.length){
        const [x,y]=points[i],dx=x-(local?p.x:p.s),dy=y-(local?p.z:p.c);
        const d=Math.hypot(dx,dy);
        if(d<(i+1<points.length?.37:.115)){i++;stalled=0;best=Infinity;continue;}
        if(d<best-.018){best=d;stalled=0;}else if(++stalled>60)return done('Walking blocked');
        const a=local?Math.atan2(dx,-dy)-p.yaw:Math.atan2(dy,dx)-v.look.heading;
        const force=Math.max(.3,Math.min(1,d*1.5));
        r.L.gamepad.axes=[0,0,Math.sin(a)*force,-Math.cos(a)*force];
        r.L.gamepad.buttons[1].pressed=d>4.5;
        return;
      }
      done(cross?'No exit at the doorway':'');
    };
  });
}

async function shot(name,at=0,look=false){
  const {s,img,stats}=await page.evaluate(q=>rig.capture27(q),{at,look});
  const pixels=await page.evaluate(inspectStereo25);
  writeFileSync(resolve(dest,name+'.png'),Buffer.from(img.split(',')[1],'base64'));
  report.shots[name]={...s,stats,pixels};save();
  console.log(name,'XR',s.n,'T',s.tick,'s',s.station,s.phase,s.issue||'',s.trip||'',s.audio.delay??'');
  assert.deepEqual(errors,[]);
  assert.equal(stats.gl,0);assert.ok(stats.lo>0&&stats.hi>0&&stats.diff>6000);
  assert.equal(pixels.width,1280);assert.equal(pixels.height,640);
  assert.ok(pixels.colours.every(n=>n>16)&&pixels.delta>60,'independent left and right views');
  assert.deepEqual(s.eyes,['left','right']);near(s.ipd,.064);
  assert.ok(s.xr&&s.drawn&&s.ready&&s.same&&!s.hit&&!s.failed&&!s.other);
  assert.equal(s.guard,1);assert.equal(s.lang,lang);
  near(s.hardware,s.station*50);
  if(s.authority){near(s.tick,s.hardware);near(s.tower.tick,s.tick);}
  const first=report.shots.Pool;
  if(first){assert.equal(s.id,first.id);assert.equal(s.group,first.group);}
  return s;
}
async function head(yaw=0,pitch=0,lean=0){
  await page.evaluate(([a,b,x])=>{rig.heading=a;rig.pitch=b;rig.lean=x;},[yaw,pitch,lean]);
  await frames(3);
}
function sameVisitor(a,b){
  for(const k of ['x','y','z','yaw','pitch'])near(a.feet[k],b.feet[k]);
  assert.ok(b.home&&b.visitor&&b.swim>.75&&b.location==='riviera');
}
async function tracking(){
  await page.evaluate(()=>{rig.loss=rig.L.gripSpace;});await frames(4);
  const lock=await shot('TrackingLoss');
  assert.ok(lock.pause&&lock.lock==='focus'&&lock.panel&&lock.authority);
  assert.equal(lock.audio.routed,false);
  await page.evaluate(()=>{rig.loss=null;rig.L.gamepad.axes=[0,0,0,-1];});
  await frames(3);await press(5);
  const denied=await read();
  assert.ok(denied.pause&&denied.hands.every(Boolean));
  assert.equal(denied.hash,lock.hash);assert.equal(denied.tick,lock.tick);
  assert.equal(denied.fuel,lock.fuel);sameVisitor(lock,denied);
  await page.evaluate(()=>{rig.L.gamepad.axes=[0,0,0,0];});
  await frames(3);await press(5);await frames(4);
  const back=await read();
  assert.ok(!back.pause&&back.tick>lock.tick&&back.authority);
  sameVisitor(lock,back);
  report.checks.tracking={at:lock.tick,denied:denied.tick,resumed:back.tick};
}

async function launch(){
  await page.addInitScript(runtime);
  const ms=Number(process.env.RING_THROTTLE||0);
  if(ms)await page.addInitScript(ms=>{
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>raf(()=>setTimeout(()=>fn(performance.now()),ms));
  },ms);
  await page.goto(url+'?homecoming'+(sonic?'=sonic':'')+'&vr&q=low&res=fixed&lang='+encodeURIComponent(lang));
  await wait(()=>window.orbitSketch?.ctx.ferry27?.ready&&orbitSketch.state.whole&&
    orbitSketch.ctx.home24.active&&orbitSketch.ctx.home24.area.s.time>.15&&
    orbitSketch.ctx.xr?.button&&!orbitSketch.ctx.xr.button.disabled);
  await page.evaluate(()=>{rig.deny=false;rig.stepMS=100;rig.pitch=0;});
  await page.locator('.d24-live [data-home24="enter"]:visible').click();
  await wait(()=>rig.n>10&&orbitSketch.ctx.xr.drawn&&orbitSketch.ctx.home24.active&&
    !orbitSketch.ring.stale&&orbitSketch.state.whole&&!orbitSketch.state.held);
  await page.evaluate(observe);await frames(6);
  if((await read()).pause)await press(5);
  await frames(4);
  const pool=await shot('Pool');
  assert.equal(pool.route,sonic?'sonic':'scenic');assert.equal(pool.main,'call27');
  assert.ok(pool.waiting&&!pool.feed&&!pool.deck&&pool.ground&&!pool.pause&&pool.swim>.75);
  assert.equal(pool.station,0);assert.equal(pool.fuel,30000);
  await head(.21,.18,.145);
  const turned=await shot('HeadMotion');sameVisitor(pool,turned);
  near(Math.hypot(turned.ear.x-pool.ear.x,turned.ear.z-pool.ear.z),.145,.005);
  await head();await press(5,'L');await frames(3);
  const centre=await read();near(centre.ear.x,pool.ear.x);near(centre.ear.z,pool.ear.z);
  await press(4,'L');assert.equal((await read()).hidden,true);
  await press(4,'L');assert.equal((await read()).hidden,false);
  await press(4);await frames(3);
  const call=await shot('Dispatch');
  assert.ok(call.authority&&call.ground&&call.gate&&!call.feed&&!call.deck);
  assert.equal(call.log.filter(e=>e.kind==='atc-depart').length,1);
  await press(3);
  await wait(()=>orbitSketch.ctx.ferry27.feed&&orbitSketch.ctx.xr.drawn,30000);
  await frames(5);
  const remote=await shot('Live17C');
  assert.ok(remote.feed&&remote.authority&&remote.shown);sameVisitor(pool,remote);
  await press(4);
  await wait(()=>orbitSketch.ctx.ferry27.rate>1||orbitSketch.ctx.ferry27.d.failed,30000);
  await wait(()=>orbitSketch.core.s.t>=51||orbitSketch.ctx.ferry27.d.failed);
  const climb=await shot('Climb');
  assert.ok(climb.feed&&!climb.ground&&climb.fuel<pool.fuel&&climb.tower.runwayClear);
  await press(3);
  await wait(()=>!orbitSketch.ctx.ferry27.feed&&orbitSketch.ctx.xr.drawn,30000);
  await frames(4);
  const back=await shot('ReturnedToWater');
  sameVisitor(pool,back);assert.ok(back.authority&&back.rate>1&&!back.feed);
  for(const k of ['x','y','z'])near(back.ear[k],pool.ear[k],.01);
  report.checks.remote={dispatch:call.tick,remote:remote.tick,back:back.tick};
}

async function landing(){
  const pool=report.shots.Pool,p=pool.plan;
  await wait(()=>orbitSketch.ctx.ferry27.d.failed||
    orbitSketch.ctx.ferry27.rate===1&&orbitSketch.core.s.t>=orbitSketch.ctx.ferry27.spec.look,540000);
  const ready=await shot('LookUp');
  assert.ok(ready.authority&&ready.rate===1&&ready.tower.protected&&!ready.feed&&ready.bar);
  assert.equal(ready.tower.arrival,'cleared');
  sameVisitor(pool,ready);
  await tracking();
  await press(4,'L');
  const inbound=await shot('Inbound',p.pass-6,true);
  assert.ok(inbound.hidden&&!inbound.bar&&inbound.track.visible&&inbound.shown);
  const pass=await shot('OverPool',p.pass,true);
  assert.ok(pass.authority&&pass.shown&&pass.track.visible&&pass.pose.air&&!pass.feed);
  sameVisitor(pool,pass);
  assert.ok((sonic?pass.track.range>270&&pass.track.range<320:pass.track.range<150)&&Math.abs(pass.track.turn)<22&&Math.abs(pass.track.tilt)<15);
  near(pass.pose.t,pass.station);near(pass.track.t,pass.station);
  near(Math.hypot(...pass.ship),pass.track.range,.15);
  if(sonic){
    assert.ok(pass.pose.mach>1&&pass.pose.mach<1.2);
    const heard=await shot('SoundAtPool',p.pass+1.25,true);
    assert.ok(heard.audio.routed&&heard.audio.shocks===2&&!heard.audio.failed);
    await head();await press(4,'L');
    await wait(()=>orbitSketch.core.s.t>orbitSketch.ctx.ferry27.spec.end+.5);
    await press(4);
    await wait(()=>orbitSketch.ctx.ferry27.returns?.listening&&orbitSketch.ctx.ferry27.rate===1);
    const front=await shot('Return1',p.pass+83.6),last=await shot('Return2',p.pass+92.6);
    assert.equal(front.audio.shocks,4);assert.equal(last.audio.shocks,6);
    sameVisitor(pool,last);assert.ok(last.rate===1&&last.authority&&!last.feed);
    const receipts=await page.evaluate(()=>orbitSketch.ctx.ferry27.beacon.shocks.map(({arrival,kind,routed})=>({arrival,kind,routed})));
    assert.equal(receipts.length,6);
    for(let i=0;i<6;i+=2){
      const nose=receipts[i],tail=receipts[i+1];
      assert.ok(nose.routed&&tail.routed&&nose.kind==='nose'&&tail.kind==='tail');
      near(tail.arrival-nose.arrival,.38,.0001)
    }
    report.checks.sound={at:heard.station,routed:heard.audio.routed,shocks:last.audio.shocks,receipts};
    await wait(()=>!orbitSketch.ctx.ferry27.returns);
  }else{
    assert.ok(pass.power>0&&pass.pose.mach>0&&pass.pose.mach<1);
    const heard=await shot('SoundAtPool',p.pass+.5,true);
    assert.ok(heard.audio.routed&&heard.audio.voices?.length&&heard.audio.shocks===0);
    const voice=heard.audio.voices.find(v=>v.drive>0&&v.delay>.3&&v.delay<1);
    assert.ok(voice,'the emitted jet signal reached the district mix');
    near(voice.emission+voice.delay,heard.station,.0001);
    near(voice.distance,C_OPEN*voice.delay,.0001);
    assert.ok(voice.emission<heard.station&&heard.nearest.range<150);
    report.checks.sound={at:heard.station,voice,routed:heard.audio.routed,shocks:heard.audio.shocks};
    await head();await press(4,'L');
    await wait(()=>orbitSketch.core.s.t>orbitSketch.ctx.ferry27.spec.end+.5);
  }
  await press(3);await frames(4);assert.ok((await read()).feed);
  await press(4);
  await wait(()=>orbitSketch.core.s.t>=orbitSketch.ctx.ferry27.spec.touch-12||orbitSketch.ctx.ferry27.d.failed);
  const approach=await shot('Final');
  assert.ok(approach.feed&&approach.rate===1&&approach.gate&&!approach.deck);
  await wait(()=>orbitSketch.ctx.ferry27.d.parked||orbitSketch.ctx.ferry27.d.failed);
  const stopped=await shot('Parked');
  assert.ok(stopped.settled&&stopped.deck&&stopped.td===1&&stopped.pad===1&&!stopped.gate);
  assert.ok(stopped.fuel>0&&stopped.fuel<pass.fuel&&stopped.power===0&&!stopped.auto);
  assert.equal(stopped.tower.stable,150);assert.equal(stopped.tower.arrival,'parked');
  const ticks=['contact','loaded','shutdown','parked'].map(k=>{
    const list=stopped.log.filter(e=>e.kind===k);
    assert.equal(list.length,1,k);return list[0].tick;
  });
  assert.ok(ticks[0]<ticks[1]&&ticks[1]<ticks[2]&&ticks[2]+149===ticks[3]);
  report.checks.support=ticks;
  await press(3);await frames(6);
  const back=await shot('PoolAfterArrival');
  sameVisitor(pool,back);assert.ok(!back.feed&&back.settled);
}

async function face(target){
  await head();
  const s=await read(),a=s.home?s.feet.yaw:s.view;
  const steps=Math.round(Math.atan2(Math.sin(target-a),Math.cos(target-a))*6/Math.PI);
  for(let i=0;i<Math.abs(steps);i++)await stick(Math.sign(steps),0,1,'R');
}
async function follow(local,path,cross=false){
  const points=local?path:path.map(p=>[p.s,p.c]);
  const result=await page.evaluate(q=>rig.walk27(q),{local,points,cross});
  report.walks.push(result);save();
  await frames(cross?9:5);
  if(!local&&!cross)await wait(()=>orbitSketch.ctx.walk.v.core.o.speed<.0001);
  const b=await read();
  assert.equal(b.home,cross?!local:local);
  assert.ok(b.settled&&!b.hit&&b.same);
  if(cross)assert.equal(b.edge.way,'out');
}
async function meet(){
  const stopped=report.shots.Parked;
  await face(Math.PI);
  await follow(true,[[-1.4,-5.48],[-1.4,9.42]]);
  await press(5);await frames(4);
  const menu=await shot('LiftMenu');
  const i=menu.actions.indexOf('lobby');
  assert.ok(menu.pause&&i>=0);
  await aim(tileHome24(i));
  await wait(()=>orbitSketch.ctx.home24.area.inLift);
  const lift=await shot('Lift');
  assert.ok(lift.lift&&lift.hotel==='lobby');
  await wait(()=>orbitSketch.ctx.home24.area.s.hotel.level==='lobby');
  await face(0);
  await follow(true,[[-1.4,-21.5]],true);
  const out=await shot('RivieraExit');
  assert.ok(out.on&&out.foot==='walk'&&out.edge.id==='riviera'&&out.craft&&!out.rail);
  await follow(false,path26('riviera').slice(1));
  await face(Math.PI/2);await follow(false,[V.threshold,V]);
  const door=await shot('RivieraPlatform');
  assert.ok(door.platform&&door.choices[0]==='gateway');
  await press(4);
  await wait(()=>orbitSketch.ctx.journey26.line.destination==='gateway');
  const start=await read();
  for(const speed of [4,12]){
    await press(4,'L');await frames(3);assert.equal((await read()).warp,speed);
  }
  await wait(()=>orbitSketch.ctx.journey26.line.pose?.stage==='rail');
  const car=await shot('RingLine');
  assert.ok(car.trip==='gateway'&&car.cabin.stage==='rail'&&car.car===start.car);
  near(car.cabin.c,411);near(car.cabin.h,61.3);near(car.cabin.door,0);
  await wait(()=>!orbitSketch.ctx.journey26.busy);
  await frames(6);
  await face(-Math.PI/2);
  const arrival=await shot('GatewayPlatform');
  assert.ok(arrival.platform&&!arrival.trip&&arrival.warp===1&&!arrival.rail);
  near(arrival.point.s-G.s,start.point.s-V.s);
  near(arrival.point.c-G.c,start.point.c-V.c);
  near(arrival.station-start.station,arrival.point.t-start.point.t);
  const route=path26(G.id,arrival).slice().reverse();
  assert.ok(route.length>10&&arrival.craft);
  await follow(false,route.slice(0,5));await shot('Apron');
  await follow(false,route.slice(5,-3));await face(.53+arrival.craftTurn);
  assert.ok((await shot('Wing')).inspect);
  await press(3);await frames(2);
  assert.equal((await shot('Inspection')).page,1);
  await follow(false,route.slice(-3));await face(.95+arrival.craftTurn);
  const ladder=await shot('Ladder');
  assert.equal(ladder.point.use,USE.board);
  near(ladder.fuel,stopped.fuel);
  await press(4);await wait(()=>!orbitSketch.ctx.walk.v.on);await frames(5);
  const seat=await shot('Aboard');
  assert.ok(seat.boarded&&!seat.active&&!seat.on&&!seat.home&&seat.deck&&seat.pad===1);
  near(seat.fuel,stopped.fuel);
  report.checks.boarded=true;
}

try{
  await launch();
  if(smoke)await tracking();
  else{
    await landing();
    if(!flight)await meet();
  }
  assert.deepEqual(errors,[]);
  report.ok=true;report.frames=(await read()).n;
  console.log('PASS Web 27 XR',smoke?'dispatch and recovery':flight?'parked':'aboard',report.frames);
}catch(error){
  report.failure=String(error.stack||error).slice(0,1800);
  report.last=await read().catch(()=>null);
  console.error(report.failure,JSON.stringify(report.last)?.slice(0,2300));
  if(report.last?.xr)await shot('Issue').catch(()=>{});
  process.exitCode=1;
}finally{save();await browser.close();}
