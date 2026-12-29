// Physical XR route in the bundled game. The test owns the simulated
// controllers, compositor and head pose only. It never invokes a game action,
// sets warp, calls a simulation step, restores a save or writes a position.
// node qa/journey26-xr.mjs <output> <built HTML> en [--smoke|--short] [--normal]
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {browser,page,enter,frames,press,aim,stick,errors,dest,lang} from './lunar-rig22.mjs';
import {inspectStereo25} from './service25-rig.mjs';
import {tile,VR_MENU} from '../web/src/xr-seat.js';
import {tileHome24} from '../web/src/district24-controls.js';
import {STOPS26} from '../web/src/line26-plan.js';
import {path26} from '../web/src/path26.js';
import {USE} from '../web/src/walk-core.js';

const smoke=process.argv.includes('--smoke'),short=process.argv.includes('--short');
const normal=process.argv.includes('--normal');
const trace={lang,smoke,short,normal,errors,shots:{},events:[],checks:{},ok:false};
const save=()=>writeFileSync(resolve(dest,'journey26-xr.json'),JSON.stringify(trace,null,2));
const png=(name,img)=>writeFileSync(resolve(dest,name+'.png'),Buffer.from(img.split(',')[1],'base64'));
const near=(a,b,tol=.00001)=>assert.ok(Math.abs(a-b)<tol,a+' versus '+b);
const {homestead:H,gateway:G,riviera:V}=STOPS26;

function instrument(){
  const r=rig;
  r.stepMS=100;
  r.pin26=()=>{
    const {ctx,core}=orbitSketch,world=ctx.ring.open,stock=core.depot17;
    const plane=ctx.craft.group,m=core.m,service=world.line26;
    r.same26=()=>ctx.core===core&&m===core.m&&ctx.ring.open===world&&
      stock===core.depot17&&ctx.craft.group===plane&&world.line26===service;
  };
  r.read26=()=>{
    const {ctx,core,state}=orbitSketch,{journey26:j,xr:x,walk,home24:h}=ctx;
    const v=walk.v,o=v.core?.o,l=j.line,p=l.pose,m=l.trip,ft=x.foot;
    const a=h.area,s=ft?.snapshot,route=s?.route26,land=ctx.ring.open;
    const views=x.pose?.views,eyes=views?.map(e=>e.transform.position),[u,w]=eyes??[];
    const service=land?.line26;
    const station=service?.stations.find(q=>q.stop.id===j.route);
    const activeCar=m&&service?.cars[m.car]?.group;
    const strip=ft?.ui?.strip;
    const body=ctx.input.hands;
    return {n:r.n,xr:x.active,drawn:x.drawn,ready:state.whole&&!state.held,
      eyes:views?.map(e=>e.eye),ipd:u&&w&&Math.hypot(u.x-w.x,u.y-w.y,u.z-w.z),
      head:r.heading,pitch:r.pitch||0,menu:x.menu,tracking:[!!x.left?.ray,!!x.right?.ray],reads:x.readCount,
      same:r.same26?.(),station:core.s.t,onDeck:core.deck?.onDeck,pad:core.deck?.pad,guard:core.guard?.on,
      fuel:core.s.prop,throttle:core.s.throttle,auto:core.s.auto,hit:!!(core.s.crashed||ctx.cityGuard?.hit),
      flight:[body.pitch,body.roll,body.yaw,body.throttle,body.tx,body.ty,body.tz],
      home:h.active,allowed:h.visitable,pause:h.paused,location:h.active&&a.s.location,
      feet:h.active&&{...a.p},level:h.active&&a.s.hotel.level,swim:h.active&&a.swimming,lift:h.active&&a.inLift,
      option:h.active&&a.actions()[0],actions:h.active&&h.ui.fields().buttons.map(b=>b.disabled?null:b.id),
      lock:h.active?h.ui.controls.lock:s?.lock,foot:ft?.mode,on:v.on,blocked:j.blocked,
      crew:o?.craft,craft:o?.craft,checkPage:j.page,craftS:o?.craftS,craftC:o?.craftC,craftTurn:o?.craftTurn,
      point:o&&{s:o.s,c:o.c,h:o.h,speed:o.speed,t:o.t,ground:o.ground,wet:o.wading,use:o.use,walked:o.walked},
      view:v.look?.heading,visitor:land?.sites24?.visitor,borrowed:service?.visitor?.stop?.id,
      project:j.route,edge:j.lastEdge,trip:l.destination,elapsed:l.elapsed,tick:m?.tick,dock:m?.dockTick,
      stationID:station?.group.uuid,car:activeCar?.uuid,carFrame:activeCar?.matrixWorld.elements.slice(),
      camera:v.on&&!h.active&&v.cam.position.toArray(),pose:p&&{...p},warp:v.warp,
      route,strip:strip?.mesh.visible,aim:s?.aiming,watch:s?.watch,jump:s?.teleport,canPack:!!s?.eva?.available,
      other:!!(v.eva?.active||v.rescue14||walk.ringLine.active||v.arrival?.clock?.playing||
        ctx.service25?.active||x.review?.active||ctx.pilot22?.active||ctx.moon21?.active),
      calls:ctx.renderer.info.render.calls,triangles:ctx.renderer.info.render.triangles};
  };
  // The two 640 px views come from one render. Associate the pixels with
  // the frame just finished before the following frame's input is sampled.
  r.capture26=()=>new Promise((ok,fail)=>{
    if(r.before)return fail(Error('Pending input sequence'));
    r.img=null;r.grab=false;
    const timer=setTimeout(()=>{r.before=null;r.grab=false;fail(Error('No stereo readback'))},90000);
    r.before=()=>{
      if(!r.img){
        if(orbitSketch.state.whole&&!orbitSketch.state.held)r.grab=true;
        return;
      }
      clearTimeout(timer);r.before=null;
      const state=r.read26(),strip=orbitSketch.ctx.xr.foot?.ui?.strip;
      ok({state,img:r.img,stats:r.stats,bar:state.route?.platform&&strip?.g.canvas.toDataURL()});
    };
  });
  // Pursue the published waypoints with the left stick. Turns in the game
  // still use the sampled right stick. Never consume a waypoint on a shader
  // hold or carry a squeeze into a different input owner.
  r.follow26=({local,points,cross})=>new Promise((ok,fail)=>{
    if(r.before)return fail(Error('Pending input sequence'));
    let i=0,n=0,stalled=0,best=Infinity,last=performance.now();
    const timer=setInterval(()=>{
      if(r.s.ended||performance.now()-last>65000)finish('XR stalled');
    },2000);
    function finish(msg){
      clearInterval(timer);r.before=null;
      r.L.gamepad.axes=[0,0,0,0];r.L.gamepad.buttons[1].pressed=false;
      if(msg)fail(Error(msg+' near waypoint '+i+' '+JSON.stringify(points[i])+' at frame '+r.n));
      else ok({n,point:i,edge:orbitSketch.ctx.journey26.lastEdge});
    }
    r.before=()=>{
      last=performance.now();
      const {ctx,state}=orbitSketch,h=ctx.home24,v=ctx.walk.v;
      if(!state.whole||state.held||!ctx.xr.drawn)return;
      if(h.active!==local)return finish(cross?'':'Unexpected change of scene');
      if(!local&&(!v.on||ctx.xr.foot?.mode!=='walk')||local&&h.paused)return finish('Walking input unavailable');
      if(++n>1700)return finish('Journey exceeded its frame bound');
      const pos=local?h.area.p:v.core.o,x=local?pos.x:pos.s,y=local?pos.z:pos.c;
      while(i<points.length){
        const [a,b]=points[i],dx=a-x,dy=b-y,d=Math.hypot(dx,dy);
        if(d<(i+1<points.length?.37:.115)){i++;stalled=0;best=Infinity;continue}
        if(d<best-.018){best=d;stalled=0}else if(++stalled>50)return finish('No progress');
        const heading=local?Math.atan2(dx,-dy)-pos.yaw:Math.atan2(dy,dx)-v.look.heading;
        const force=Math.max(.30,Math.min(1,d*1.5));
        r.L.gamepad.axes=[0,0,Math.sin(heading)*force,-Math.cos(heading)*force];
        r.L.gamepad.buttons[1].pressed=d>4.5;
        return;
      }
      finish(cross?'No transfer at the doorway':'');
    };
  });
}

const read=()=>page.evaluate(()=>rig.read26());
const wait=(fn,arg=null)=>page.waitForFunction(fn,arg,{polling:'raf',timeout:220000});
const head=async(heading=0,pitch=0)=>{
  await page.evaluate(([h,p])=>{rig.heading=h;rig.pitch=p},[heading,pitch]);await frames(3);
};
async function shot(name){
  const {state:s,img,stats,bar}=await page.evaluate(()=>rig.capture26());
  const pixels=await page.evaluate(inspectStereo25);
  png(name,img);if(bar)png(name+'-strip',bar);
  trace.shots[name]={...s,stats,pixels};save();
  console.log(name,s.n,s.location||s.trip||s.foot||'seat',s.pose?.stage,s.station,s.route?.choices||'');
  assert.deepEqual(errors,[]);
  assert.equal(stats.gl,0);assert.ok(stats.diff>7000&&stats.lo>0&&stats.hi>0);
  assert.equal(pixels.width,1280);assert.equal(pixels.height,640);
  assert.ok(pixels.colours.every(k=>k>20)&&pixels.delta>100,'both eyes contain changing stereo content');
  assert.ok(s.xr&&s.drawn&&s.ready&&!s.hit);
  assert.deepEqual(s.eyes,['left','right']);near(s.ipd,.064);
  const start=trace.shots.Pad2;
  if(start){
    assert.ok(s.same&&s.onDeck&&!s.other);
    near(s.fuel,start.fuel);near(s.throttle,start.throttle);assert.equal(s.guard,start.guard);
    assert.equal(s.pad,start.pad);assert.equal(s.auto,start.auto);
  }
  return s;
}
async function face(target){
  await head();
  const s=await read(),a=s.home?s.feet.yaw:s.view;
  const n=Math.round(Math.atan2(Math.sin(target-a),Math.cos(target-a))*6/Math.PI);
  for(let i=0;i<Math.abs(n);i++)await stick(Math.sign(n),0,1,'R');
}
async function follow(local,points,cross=false){
  const q=await page.evaluate(args=>rig.follow26(args),{local,cross,points});
  trace.events.push({local,cross,points:points.length,...q});save();
  await frames(cross?8:5);
  if(!local&&!cross)await wait(()=>orbitSketch.ctx.walk.v.core.o.speed<.0001);
  const s=await read();
  assert.equal(s.home,cross?!local:local);assert.ok(s.on||local);
  if(cross)assert.equal(s.edge.way,local?'out':'in');
  return s;
}
const local=(path,cross)=>follow(true,path,cross);
const walk=(path,cross)=>follow(false,path.map(p=>[p.s,p.c]),cross);

async function start(){
  await enter();
  await page.evaluate(instrument);
  await frames(3);
  if(!(await read()).allowed){
    await aim(tile(VR_MENU.findIndex(q=>q[0]==='scene-deck')));
    await wait(()=>orbitSketch.state.whole&&!orbitSketch.state.held&&orbitSketch.ctx.xr.drawn);
  }
  if((await read()).menu)await press(5);
  await frames(5);
  if(!(await read()).menu)await press(5);
  await wait(()=>orbitSketch.ctx.home24.visitable&&orbitSketch.ctx.xr.menu);
  await page.evaluate(()=>rig.pin26());
  await shot('Pad2');
  await aim(tile(VR_MENU.findIndex(q=>q[0]==='home24')));
  await wait(()=>orbitSketch.ctx.home24.active&&orbitSketch.ctx.home24.ui);
  await frames(8);
  if((await read()).pause)await press(5);
  const court=await shot('Street');
  assert.equal(court.location,'homestead');assert.equal(court.visitor,H.id);
  await local([[1.6,-10.5]]);
  await face(-Math.PI/2);
  await local([[-55.5,-10.5]],true);
  const edge=await shot('CourtExit');
  assert.equal(edge.edge.id,H.id);assert.equal(edge.foot,'walk');
  const path=path26(H.id);
  await walk(path.slice(1,-2));
  await face(-Math.PI/2);
  await head((await read()).view+Math.PI/2,.03);
  await shot('HomesteadPlatform');await head();
  await walk([H.board,H.threshold,H]);
}
async function choices(b,id){
  const before=await read();
  // Retain the body heading and use a small head turn to centre the cabin
  // signs independently of the 30 degree stick increments.
  const heading=id.endsWith('Exit')?b.face*Math.PI/2:-b.face*Math.PI/2;
  await head(Math.atan2(Math.sin(before.view-heading),Math.cos(before.view-heading)));
  const s=await shot(id);
  await head();
  assert.ok(s.route?.platform&&s.strip&&s.point.ground&&!s.point.wet&&!s.trip);
  assert.equal(s.route.choices.length,2);
  assert.ok(!s.route.choices.includes(b.id));
  assert.ok(Math.hypot(s.point.s-b.s,s.point.c-b.c)<.6);
  return s;
}

async function cancelPreview(){
  // The A edge belongs to canceling an active aim, even inside the car.
  const before=await read();
  await page.evaluate(()=>{rig.L.gamepad.buttons[0].pressed=true});await frames(4);
  assert.ok((await read()).aim);
  await press(4);
  await page.evaluate(()=>{rig.L.gamepad.buttons[0].pressed=false});await frames(4);
  const after=await read();
  assert.ok(!after.trip&&!after.aim&&after.route?.platform);
  near(after.point.s,before.point.s,.025);near(after.point.c,before.point.c,.025);
  trace.checks.previewCancellation=true;
}

async function tracking(){
  await page.evaluate(()=>{rig.loss=rig.L.gripSpace});await frames(4);
  const hold=await shot('TrackingLoss');
  assert.ok(hold.menu&&hold.foot==='pause'&&hold.trip&&!hold.tracking[0]);
  await page.evaluate(()=>{rig.loss=null;rig.L.gamepad.axes=[0,0,0,-1]});await frames(5);
  await press(5);
  const denied=await read();
  assert.ok(denied.menu&&denied.foot==='pause'&&denied.tracking[0]);
  near(denied.station,hold.station);assert.equal(denied.tick,hold.tick);
  await page.evaluate(()=>{rig.L.gamepad.axes=[0,0,0,0]});await frames(3);await press(5);
  const resumed=await read();
  assert.ok(!resumed.menu&&resumed.tick>hold.tick&&resumed.trip===hold.trip);
  trace.checks.tracking={at:hold.tick,resumed:resumed.tick};
}

async function rate(label,speed){
  const before=await read();
  assert.equal(before.warp,speed,'X should select '+speed+'×');
  assert.ok(before.trip&&before.foot==='walk'&&!before.watch&&!before.other);
  await frames(4);
  const after=await read(),n=after.n-before.n;
  assert.ok(n>=4);assert.equal(after.warp,speed);
  const ticks=after.tick-before.tick;
  assert.equal(ticks,n*5*speed,'100 ms XR frames on the accepted ride clock');
  near(after.point.t-before.point.t,ticks*.02);
  near(after.station-before.station,ticks*.02);
  (trace.checks.rates??=[]).push({leg:label,speed,frames:n,ticks});
}

async function ride(from,to,index,label,first=false){
  const before=await read();assert.equal(before.route.choices[index],to.id);
  const button=index?0:4;
  await press(button);
  await wait(id=>orbitSketch.ctx.journey26.line.destination===id,to.id);
  const boarding=await read();
  assert.equal(boarding.warp,1);
  assert.ok(!boarding.other&&!boarding.jump&&!boarding.watch&&!boarding.allowed);
  await rate(label,1);
  if(first){
    await face(Math.PI/2);
    await wait(()=>orbitSketch.ctx.journey26.line.pose?.h>31);
    await head(-.22,-.35);const up=await shot('Ascent');await head();
    assert.equal(up.pose.open,0);assert.ok(up.pose.h>30&&up.pose.h<61.3);
    await tracking();
    await page.evaluate(()=>{rig.L.gamepad.buttons[0].pressed=true;rig.L.gamepad.axes=[0,0,0,-1]});
    await press(4);await press(0);
    await page.evaluate(()=>{rig.L.gamepad.buttons[0].pressed=false;rig.L.gamepad.axes=[0,0,0,0]});
    await frames(3);
    const lock=await read();
    assert.ok(!lock.aim&&!lock.other&&lock.trip===to.id);
    near(lock.point.walked,boarding.point.walked);
    trace.checks.rideLock=true;
    if(smoke)return;
  }
  await face(-Math.PI/2);
  if(!normal){
    for(const speed of [4,12]){
      await press(4,'L');await rate(label,speed);
    }
  }
  await wait(()=>orbitSketch.ctx.journey26.line.pose?.stage==='rail');
  await head(.17,-.14);
  const window=await shot(label+'Window');
  assert.equal(window.trip,to.id);assert.equal(window.pose.stage,'rail');near(window.pose.c,411);
  assert.equal(window.car,boarding.car);near(window.pose.h,61.3);
  await head();
  // Hold both destination commands across arrival. Neither is a second
  // fresh choice. The first released sample must leave the cabin still.
  await wait(()=>orbitSketch.ctx.journey26.line.pose?.stage==='lower');
  await page.evaluate(()=>{rig.R.gamepad.buttons[0].pressed=true;rig.R.gamepad.buttons[4].pressed=true});
  await wait(()=>!orbitSketch.ctx.journey26.busy);await frames(6);
  const end=await read();assert.equal(end.trip,null);assert.equal(end.warp,1);
  await page.evaluate(()=>{rig.R.gamepad.buttons[0].pressed=false;rig.R.gamepad.buttons[4].pressed=false});
  await frames(3);
  await face(to.face*Math.PI/2);
  const exit=await choices(to,label+'Exit');
  near(exit.point.s-to.s,boarding.point.s-from.s);near(exit.point.c-to.c,boarding.point.c-from.c);
  near(exit.station-boarding.station,exit.point.t-boarding.point.t);
  trace.events.push({from:from.id,to:to.id,input:index?'right trigger':'A',release:true,
    start:boarding.n,finish:exit.n,car:window.car});
}

async function hotel(){
  const path=path26(V.id).slice().reverse();
  await walk([...path,{s:path.at(-1).s-.9,c:path.at(-1).c}],true);
  await face(Math.PI);
  await local([[-1.4,-4.6]]);
  const lobby=await shot('Lobby');
  assert.equal(lobby.location,V.id);assert.equal(lobby.level,'lobby');assert.equal(lobby.borrowed,V.id);
  if(!short){
    await local([[-1.4,9.42]]);
    assert.equal((await read()).option,'roof');
    await press(4);await wait(()=>orbitSketch.ctx.home24.area.s.hotel.level==='roof');
    await face(0);await local([[-1.4,-5.48]]);
    const pool=await shot('Pool');assert.ok(pool.swim>.7);
    await local([[-1.4,9.42]]);
    await press(5);await frames(4);
    const floor=await read(),i=floor.actions.indexOf('lobby');
    assert.ok(floor.pause&&i>=0);
    await aim(tileHome24(i));
    await wait(()=>orbitSketch.ctx.home24.area.s.hotel.level==='lobby');
  }
  await face(0);
  await local([[-1.4,-21.5]],true);
  const out=await shot('HotelExit');
  assert.equal(out.edge.id,V.id);assert.equal(out.foot,'walk');
  await walk(path26(V.id).slice(1));
  await face(Math.PI/2);
  await walk([V.threshold,V]);
  await choices(V,'RivieraChoices');
}

async function board(){
  const s=await read(),route=path26(G.id,s).slice().reverse();
  assert.ok(route.length>10&&s.craft,'Expected the occupied flight path through to the aircraft');
  await walk(route.slice(0,5));await face(-Math.PI/2);await shot('PadApproach');
  // The last four points approach the wing and then turn toward the ladder.
  await walk(route.slice(5,-3));await face(.53+s.craftTurn);
  const wing=await shot('UnderWing');assert.ok(wing.route?.inspect);
  near(Math.hypot(wing.point.s-route.at(-4).s,wing.point.c-route.at(-4).c),0,.75);
  for(let i=1;i<=5;i++){
    await press(3);await frames(1);
    const at=await read();
    assert.equal(at.checkPage,i%5);
    assert.equal(at.foot,'walk');assert(!at.trip&&at.route.inspect);
    if(i===2)await shot('Tiles');
  }
  await walk(route.slice(-3));await face(.95+s.craftTurn);
  const ladder=await shot('Ladder');assert.equal(ladder.point.use,USE.board);
  await press(4);await wait(()=>!orbitSketch.ctx.walk.v.on);await frames(4);
  const seat=await shot('Returned');
  assert.ok(seat.onDeck&&!seat.home&&!seat.on&&seat.same);
  trace.checks.boarded=true;
}
try{
  await start();
  await choices(H,'HomesteadChoices');
  await cancelPreview();
  await ride(H,G,1,'Gateway',true);
  if(!smoke){
    await walk([G.threshold,G.board,G.approach]);
    await shot('GatewayApron');
    await face(Math.PI/2);await walk([G.board,G.threshold,G]);
    await choices(G,'GatewayChoices');
    await ride(G,V,1,'Riviera');
    await hotel();
    await ride(V,G,0,'Return');
    await board();
  }
  assert.deepEqual(errors,[]);
  trace.ok=true;trace.frames=(await read()).n;
  console.log('PASS Web 26 XR',smoke?'boarding and tracking':short?'three stations and lobby':'three stations, pool and aircraft',trace.frames);
}catch(error){
  trace.issue=String(error.stack||error).slice(0,1600);
  trace.last=await read().catch(()=>null);
  console.error(trace.issue,JSON.stringify(trace.last)?.slice(0,2600));
  if(trace.last?.xr)await shot('Issue').catch(()=>{});
  process.exitCode=1;
}finally{save();await browser.close()}
