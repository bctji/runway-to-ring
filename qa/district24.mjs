// Two physical GL views on the simulated XR compositor. Only the rig's
// clock, tracked controllers and head move here. No simulator commands.
// node qa/district24.mjs <output> <built html> en [--archive]
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {tile,VR_MENU} from '../web/src/xr-seat.js';
import {tileHome24} from '../web/src/district24-controls.js';
import {frame24} from '../web/src/district24-horizon.js';
import {GAP} from '../web/src/boom-math.js';
import {browser,enter,errors,page,press,aim,stick,frames,dest,lang} from './lunar-rig22.mjs';

const archive=process.argv.includes('--archive');
const trace={lang,archive,shots:{},controls:[],errors};
const save=()=>writeFileSync(resolve(dest,'district24.json'),JSON.stringify(trace,null,2));
const near=(v,w,tol=1e-5)=>assert.ok(Math.abs(v-w)<tol,`${v} vs ${w} ±${tol}`);
const read=()=>page.evaluate(()=>rig.read24());
const head=async(heading=0,pitch=0)=>{
  await page.evaluate(([heading,pitch])=>{rig.heading=heading;rig.pitch=pitch},[heading,pitch]);
  await frames(2);
};
// Everything below is sampled from the browser. Snapshots and pixels are
// paired before another simulation frame can move the aircraft or listener.
async function prepare(){
  await enter();
  await page.evaluate(()=>{
    rig.stepMS=100;
    rig.read24=()=>{
      const {core:c,ctx,craft,renderer}=orbitSketch,x=ctx.xr,h=ctx.home24,a=h.area,s=a?.s;
      const u=h.ui,g=u?.glass,q=h.pass,b=h.audio,m=s?.model,p=q?.pose;
      const deck=c.deck,hand=ctx.input.hands,box=ctx.blackbox?.arrival,monitor=q?.audio;
      const glove=k=>{
        const item=g?.hands[k];
        return item&&{shown:item.group.visible,at:item.group.position.toArray(),
          fingers:item.fingers.geometry.attributes.position.count,curl:item.fingers.morphTargetInfluences[0],
          tracked:!!x[k]?.ray,beam:item.beam.visible};
      };
      const file=a?.disk&&JSON.parse(a.disk);
      const ring=ctx.ring,open=ring.open;
      return {stationView:{wheel:ring.group.uuid,land:open?.group.uuid,city:open?.city?.group.uuid,
          parent:ring.group.parent?.name,visit:open?.sites24?.visitor,visible:ring.group.visible,
          atlas:open?.city?.sections?.filter(s=>s.close.visible||s.away.visible).length},
        n:rig.n,clock:rig.clock,utc:new Date().toISOString(),xr:x.active,drawn:x.drawn,
        whole:orbitSketch.state.whole,held:orbitSketch.state.held?.words,
        menu:x.menu,eyes:x.pose?.views.map(v=>v.eye),yaw:rig.heading,pitch:rig.pitch,
        parked:!!deck.onDeck,auto:c.s.auto,crash:!!c.s.crashed,station:c.s.t,fuel:c.s.prop,
        brake:hand.brake,controls:[hand.pitch,hand.roll,hand.yaw,hand.throttle,hand.tx,hand.ty,hand.tz],
        guard:c.guard?.on,tank:c.depot17?.stock,home:h.active,allowed:h.visitable,paused:h.paused,
        last:h.lastAdvance,lock:u?.controls.lock,neutral:u?.controls.require,tab:h.tab,note:h.note,
        sheet:g?.frame.visible,bar:g?.bar.mesh.visible,left:glove('left'),right:glove('right'),
        buttons:u?.fields().buttons.map(k=>k.disabled?null:k.id),action:a?.actions()[0],
        location:s?.location,time:s?.time,p:s?.p,eye:a?.view,focus:a?.focus,
        swim:a?.swimming,sheltered:a?.sheltered,lift:a?.inLift,hotel:s?.hotel,
        front:s?.house.doors.front,door:s?.house.travel.front,pc:s?.desktop,
        saved:h.lastSaved,disk:file&&{time:file.time,location:file.location,feet:file.p,
          charge:file.model.charge,landings:file.model.landings,front:file.house.doors.front,pc:file.desktop.app},
        rc:m&&{time:m.time,mode:m.mode,phase:m.phase,leg:m.leg,auto:m.auto,x:m.x,y:m.y,z:m.z,
          agl:m.agl,speed:m.speed,ground:m.groundSpeed,throttle:m.throttle,rpm:m.rpm,watts:m.watts,
          charge:m.charge,event:m.event,touch:m.touch,launches:m.launches,landings:m.landings,hits:m.hits},
        archive:box&&{id:box.id,duration:box.duration,touch:box.touch},
        pass:q&&{mode:q.mode,id:q.id,count:q.items.length,at:q.at,eta:q.eta,playing:q.playing,paused:q.paused,
          duration:q.duration,source:q.sourceTime,staged:q.staged,shocks:q.shocks,error:q.error,
          pose:p?.at,velocity:p?.velocity,mach:p?.mach,range:q.range,voices:q.sound.voices,
          rendered:craft.group.visible,ship:craft.group.position.toArray(),pending:q.sound.pending,
          original:box&&p&&q.id===box.id?box.read(q.sourceTime)?.at:null},
        audio:{on:ctx.sound.on,state:ctx.sound.state,now:ctx.sound.context?.currentTime,
          scene:b?.routed,shared:b?.arrival?.engine===ctx.sound.engine&&!!b?.arrival,
          ear:b?.arrival?.ear.gain.value,pass:monitor?.routed,nodes:monitor?.bank?.sources.size||0,
          mix:Object.keys(b?.frame.voices||{}),fault:b?.failed||monitor?.failed||''},
        tri:renderer.info.render.triangles,calls:renderer.info.render.calls};
    };
  });
}

// Schedule on XR frames, not wall time or network ticks. Let a slow GPU
// make progress. Only a stalled session or a bounded missed event fails.
async function shot(name,event='',limit=40){
  const {img,stats,state}=await page.evaluate(({name,event,limit})=>new Promise((ok,fail)=>{
    const first=performance.now();
    let last=first,count=0,armed=false;
    const timeout=setInterval(()=>{
      if(rig.s.ended||performance.now()-last>105000||performance.now()-first>600000)done('stalled XR session');
    },2000);
    function done(error){
      clearInterval(timeout);rig.before=null;
      if(error){rig.grab=false;fail(Error(name+' · '+error+' at XR frame '+rig.n));return}
      ok({img:rig.img,stats:rig.stats,state:structuredClone(rig.read24())});
    }
    rig.img=null;
    rig.before=()=>{
      last=performance.now();
      if(rig.img)return done();
      // The compositor cannot acquire pixels during a shader/world hold.
      // Those callbacks spend no flight or event budget.
      if(!orbitSketch.state.whole||orbitSketch.state.held)return;
      if(++count>limit)return done('missed '+(event||'stereo readback'));
      if(armed)return;
      const {ctx,core}=orbitSketch,h=ctx.home24,a=h.area,m=a?.s.model,q=h.pass;
      const ready={
        park:core.deck.onDeck&&!core.s.auto&&ctx.xr.menu&&ctx.blackbox?.arrival,
        air:m?.mode==='air'&&m.agl>3,
        final:m?.phase==='final'&&m.agl<3,
        stop:m?.event.kind==='stop',
        lift:a?.inLift&&a.p.y>61,
        roof:!a?.inLift&&a?.s.hotel.level==='roof',
        flyby:q?.at>=9.75,boom:q?.shocks.length>=2,
        local:q?.playing&&q.eta!==null&&q.eta<.38,
      };
      if((event==='air'||event==='final'||event==='stop')&&m){
        if(m.mode==='hit')return done('model hit '+m.hit);
        const v=a.view,dx=m.x-v.x,dz=m.z-v.z;
        rig.heading=v.yaw-Math.atan2(dx,-dz);
        rig.pitch=Math.atan2(m.y-v.y,Math.hypot(dx,dz));
      }
      if(event==='local'&&q?.pose&&q.pose.at&&ctx.craft.group.visible){
        const v=a.view,{x,y,z}=ctx.craft.group.position;
        rig.heading=v.yaw-Math.atan2(x,-z);rig.pitch=Math.atan2(y,Math.hypot(x,z));
      }
      if(count<3||(event&&!ready[event]))return;
      rig.grab=armed=true;
    };
  }),{name,event,limit});
  writeFileSync(resolve(dest,name+'.png'),Buffer.from(img.split(',')[1],'base64'));
  trace.shots[name]={...state,stats};save();
  if(state.home){
    const v=state.stationView,base=trace.shots.Pad2.stationView;
    for(const k of ['wheel','land','city'])assert.ok(v[k]&&v[k]===base[k],name+' changed '+k);
    assert.equal(v.visit,state.location);assert(v.visible&&v.atlas>0);
    assert.equal(v.parent,'District · flight Ring')
  }
  console.log(name,state.n,state.location,state.time,state.rc?.phase,state.pass?.at,state.pass?.shocks.length,state.audio.state);
  assert.deepEqual(errors,[]);
  assert.equal(stats.gl,0);
  assert.ok(stats.diff>7000&&stats.lo>0&&stats.hi>0,'both eye images required');
  assert.deepEqual(state.eyes,['left','right']);
  assert.ok(state.xr&&state.drawn&&!state.crash);
  return state;
}
async function flight(id){
  const i=VR_MENU.findIndex(row=>row[0]===id);
  assert.ok(i>=0);
  if(!(await read()).menu)await press(5);
  trace.controls.push(['seat',id,i]);
  await aim(tile(i));await frames(3);
}
async function menu(){
  const s=await read();
  if(!s.paused){
    if(s.yaw||s.pitch)await head();
    await press(5);
  }
  const p=await read();assert.ok(p.paused&&p.sheet,'B did not open the district panel');
}
async function choose(id){
  await menu();
  const p=await read(),i=p.buttons.indexOf(id);
  assert.ok(i>=0,id+' unavailable in '+p.tab+' '+JSON.stringify(p.buttons));
  trace.controls.push([p.n,p.tab,id,i]);
  await aim(tileHome24(i));
  await frames(2);
}
async function begin(){
  await frames(4);
  if(archive||!(await read()).allowed)await flight(archive?'scene-approach':'scene-deck');
  await page.waitForFunction(()=>orbitSketch.state.whole&&!orbitSketch.state.held&&orbitSketch.ctx.xr.drawn,
    null,{timeout:180000});
  await frames(3);
  await press(5); // B closes the flight panel. Crew approach or parked flight.
  if(archive){
    const land=await shot('CrewPark','park',1100);
    assert.ok(land.archive.duration>55&&land.archive.touch>50&&land.allowed);
  }else{
    assert.ok(!(await read()).menu);
    await press(5);
  }
  const gate=await shot('Pad2');
  assert.ok(gate.allowed&&gate.parked&&!gate.auto&&gate.menu);
  await flight('home24');await frames(7);
  if((await read()).paused)await press(5);
  const street=await shot('Court');
  assert.ok(street.home&&!street.paused&&street.bar&&street.saved);
  assert.equal(street.location,'homestead');
  assert.ok(street.left.shown&&street.right.shown&&street.left.tracked&&street.right.tracked);
  assert.ok(street.left.fingers>100&&street.right.fingers>100);
  return street;
}
function sameShip(a,b){
  assert.ok(b.parked&&!b.auto&&!b.crash);
  near(a.fuel,b.fuel);assert.equal(a.guard,b.guard);
  assert.deepEqual(a.controls,b.controls);
  near(b.station-a.station,b.time-a.time,.021);
}
async function court(){
  const before=await read();
  await page.evaluate(()=>{rig.R.gamepad.buttons[1].pressed=true});await frames(2);
  await page.evaluate(()=>{rig.R.gripSpace.position.x=.18;rig.R.gripSpace.position.y=-.16});
  const grip=await shot('Glove');
  assert.equal(grip.right.curl,1);near(grip.right.at[0],.18);
  sameShip(before,grip);
  await page.evaluate(()=>{rig.R.gamepad.buttons[1].pressed=false});
  await frames(3);await stick(.99,0,3,'R');
  const turn=await read();near(turn.p.yaw-before.p.yaw,Math.PI/6);
  await stick(0,-1,5);
  const walked=await read();
  assert.ok(Math.hypot(walked.p.x-turn.p.x,walked.p.z-turn.p.z)>.5);
  await menu();await shot('Controls');await choose('go-porch');
  const porch=await read();assert.equal(porch.action,'front');
  if(!porch.front)await press(4);
  await frames(10);await stick(0,-1,14);
  const hall=await shot('Doorway');
  assert.ok(hall.front&&hall.door>.99&&hall.sheltered&&porch.p.z-hall.p.z>2);
}
async function trainer(){
  await choose('go-field');await choose('radioTab');
  const start=await shot('Radio');
  await choose('demo');
  const air=await shot('Takeoff','air',80);
  assert.ok(air.rc.charge<start.rc.charge&&air.rc.launches===start.rc.launches+1);
  assert.ok(air.rc.speed>4&&air.rc.watts>0&&air.rc.auto);
  await head();
  await page.evaluate(()=>{rig.loss=rig.L.gripSpace});await frames(4);
  const lost=await shot('TrackingLoss');
  assert.ok(lost.paused&&!lost.left.shown&&lost.lock==='focus'&&lost.neutral);
  await page.evaluate(()=>{rig.loss=null;rig.L.gamepad.axes=[0,0,0,-1]});
  await frames(4);await press(5);
  const held=await shot('Interlock');
  assert.ok(held.paused&&held.neutral&&held.left.shown);
  assert.equal(held.station,lost.station);assert.deepEqual(held.rc,lost.rc);
  await page.evaluate(()=>{rig.L.gamepad.axes=[0,0,0,0]});await frames(3);
  await press(5);await frames(3);
  const flying=await read();assert.ok(!flying.paused&&flying.rc.time>lost.rc.time);
  await choose('radioTab');await choose('land');
  const final=await shot('Final','final',500);
  assert.equal(final.rc.mode,'air');
  const stop=await shot('Stopped','stop',145);
  assert.equal(stop.rc.landings,start.rc.landings+1);
  assert.equal(stop.rc.touch.surface,'strip');
  assert.ok(stop.rc.touch.sink>0&&stop.rc.touch.sink<1.62&&stop.rc.touch.time<stop.rc.event.time);
  assert.ok(!stop.rc.ground&&!stop.rc.hits&&stop.rc.charge<air.rc.charge&&stop.rc.charge>0);
  sameShip(start,stop);
  await head();
}
async function computer(){
  await choose('go-study');await stick(0,-1,11);
  const desk=await read();assert.equal(desk.action,'pc');
  await press(0);await head(0,-.14);
  const pc=await shot('Desk');assert.equal(pc.focus,'pc');
  await press(0);await press(4);await frames(5);
  const active=await shot('Prairie');
  assert.equal(active.pc.app,'flight');assert.equal(active.pc.flight.mode,'fly');
  assert.ok(active.pc.flight.time>0&&active.pc.flight.z>pc.pc.flight.z);
  await press(5);await press(5);await head();
  const out=await read();assert.equal(out.focus,'walk');
  assert.equal(out.pc.flight.mode,'pause');sameShip(desk,out);
}
function visible(s){
  const q=s.pass,p=frame24(s.location).point(q.pose);
  assert.ok(q.rendered&&q.range>0);
  const delta=[p[0]-s.eye.x,p[1]-s.eye.y,p[2]-s.eye.z];
  near(Math.hypot(...delta),q.range,.01);
  for(let i=0;i<3;i++)near(delta[i],q.ship[i],.01);
}
async function pool(){
  await choose('go-pool');
  const at=await shot('Pool');
  assert.equal(at.location,'riviera');
  assert.ok(at.swim>.9&&at.eye.y>71.88&&at.eye.y<72.5);
  await stick(0,-1,6);
  const wet=await read();assert.ok(at.p.z-wet.p.z>.25);
  await choose('observerTab');await shot('Observer');await choose('show');
  await head(-.89,.61);
  const pass=await shot('Overhead','flyby',155);
  assert.ok(pass.pass.staged&&pass.pass.mach>1.2&&pass.pass.at<10.1);
  visible(pass);assert.equal(pass.pass.shocks.length,0);
  const sound=await shot('PressurePair','boom',25);
  const [nose,tail]=sound.pass.shocks;
  assert.deepEqual(sound.pass.shocks.map(k=>k.kind),['nose','tail']);
  near(tail.arrival-nose.arrival,GAP);
  assert.ok(!nose.wrapped&&nose.arrival>nose.emission&&nose.arrival>10&&nose.arrival<=nose.at);
  assert.ok(sound.audio.on&&sound.audio.scene&&sound.audio.shared&&sound.audio.pass&&sound.audio.nodes>0);
  assert.ok(nose.routed&&tail.routed&&!sound.audio.fault&&!sound.pass.error);
  sameShip(at,sound);await head();
  await choose('observerTab');await choose('pause');await press(5);
  const hold=await read();await frames(5);const later=await read();
  assert.ok(later.pass.paused&&!later.paused&&later.station>hold.station);
  near(later.pass.at,hold.pass.at);
  await choose('observerTab');await choose('end');await choose('homeTab');await choose('go-suite');
  const suite=await shot('Suite');
  assert.ok(suite.sheltered&&!suite.pass.playing&&suite.hotel.level==='suite');
  await stick(.316,1,18);
  assert.equal((await read()).action,'roof');
  await press(4);
  const travel=await shot('Lift','lift',70);
  assert.ok(travel.lift&&travel.p.y<72&&travel.hotel.target==='roof');
  const roof=await shot('Roof','roof',95);
  near(roof.p.y,72);assert.ok(!roof.sheltered);sameShip(suite,roof);
}
async function returnVisit(){
  await menu();
  const prior=await shot('BeforeExit');
  assert.ok(prior.saved&&prior.disk.front&&prior.disk.landings===prior.rc.landings);
  near(prior.disk.time,prior.time);
  await choose('settingsTab');await choose('exit');await frames(5);
  const parked=await read();
  assert.ok(!parked.home&&parked.menu&&parked.parked&&parked.allowed);
  assert.equal(parked.stationView.visit,null);
  assert.equal(parked.stationView.city,prior.stationView.city);
  await flight('home24');await frames(6);
  const next=await shot('Return');
  assert.ok(next.home&&next.saved&&next.front&&next.time>=prior.time);
  assert.deepEqual(next.p,prior.p);
  assert.deepEqual(next.rc.touch,prior.rc.touch);near(next.rc.charge,prior.rc.charge);
  assert.deepEqual(next.pc,prior.pc);near(next.fuel,prior.fuel);
}
async function recording(start){
  const id=start.archive.id;
  await choose('observerTab');await shot('Archive');await choose('original');
  const old=await shot('AsRecorded');
  assert.ok(!old.pass.staged&&old.pass.playing&&old.pass.id===id);
  assert.deepEqual(old.pass.pose,old.pass.original);
  near(old.pass.duration,start.archive.duration);
  await choose('observerTab');await choose('end');await choose('local');
  const here=await shot('AtTheCourt','local',190);
  assert.ok(here.pass.staged&&here.pass.mode==='local'&&here.pass.id===id);
  visible(here);
  const p=here.pass.pose,src=here.pass.original;
  assert.ok(Math.abs(p[1]-src[1])>20);
  near(Math.hypot(p[0],p[2]),Math.hypot(src[0],src[2]));
  assert.equal(here.pass.shocks.length,0);
  await head();await stick(0,-1,6);
  const moved=await read();
  assert.ok(moved.pass.at>here.pass.at&&moved.p.z<here.p.z);
  await choose('observerTab');await choose('end');await choose('original');
  const again=await shot('OriginalAgain');
  assert.deepEqual(again.pass.pose,again.pass.original);
  assert.deepEqual(again.archive,start.archive);sameShip(start,again);
}
try{
  await prepare();
  const street=await begin();
  if(archive)await recording(street);
  else{await court();await trainer();await computer();await pool();await returnVisit()}
  assert.deepEqual(errors,[]);
  trace.ok=true;trace.frames=(await read()).n;
  console.log('PASS Web 24 XR',archive?'personal recording':'home, trainer, desk, pool and lift',trace.frames);
}catch(error){
  trace.ok=false;trace.issue=String(error.stack||error).slice(0,1600);
  trace.last=await read().catch(()=>null);
  console.error(trace.issue,JSON.stringify(trace.last)?.slice(0,3500));
  if(trace.last?.xr)await shot('Issue').catch(()=>{});
  process.exitCode=1;
}finally{save();await browser.close()}
