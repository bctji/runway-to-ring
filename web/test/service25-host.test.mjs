// Actor, aircraft, service controller, measured XR view and flight clock.
// Only the walk renderer, pose acquisition and DOM button clicks are fixtures.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {Quaternion,Euler,Vector3} from 'three';
import {vessel,start} from './city-guard-flight.mjs';
import {mountSurface17} from '../src/surface17.js';
import {Service25} from '../src/service25-host.js';
import {servicePose25,serviceSight25,trackedService25} from '../src/service25-host-view.js';
import {walkView11} from '../src/xr-walk-render11.js';
import {seatOrigin,PANEL} from '../src/xr-seat.js';
import {tile25} from '../src/service25-ui.js';

const factory=process.env.ORBIT_CORE||fileURLToPath(new URL('../generated/orbit_core.js',import.meta.url));
async function stand(scene=8,xr=null){
  const core=await vessel(factory);core.reset();start(core,scene);
  const d=core.depot17||mountSurface17(core);core.enableSurface17();
  const actions=[],hands={gear:true,brake:1,throttle:0};
  const c={core,xr,now:0,port17:{d},state:{warp:2,view:1,debt:.01,whole:true},
    input:{hands,held:new Set(),commands:[]},walk:{v:{on:false}},
    traffic15:{stationStep(k){assert.equal(k,core);this.calls=(this.calls||0)+1;}},
    equipment:{begin(profile){actions.push('equip');return core.equip(profile);}},
    startService25(){actions.push('mount');c.walk.v.on=true;return true;},
    endService25(){assert(!host.active);actions.push('unmount');c.walk.v.on=false;}
  };
  if(xr)xr.ctx=c;
  const host=new Service25(c);
  function step(dt=.02){
    if(xr)xr.readCount++;
    c.now+=dt*1000;return host.advance(dt,c.now);
  }
  function draw(){return host.draw(c.now);}
  function act(id){
    assert.equal(host.act(id),true,id+' refused');
    draw();
  }
  function run(ticks){
    for(let i=0;i<ticks;){
      const n=Math.min(5,ticks-i);
      assert.equal(step(.02*n),n,'service tick '+i);i+=n;
    }
    return host.details().hull;
  }
  return {c,host,actions,core,d,step,act,draw,run};
}
const equal=(actual,expected)=>assert.equal(actual.length,expected.length)||
  actual.forEach((v,i)=>assert(Math.abs(v-expected[i])<1e-8));
function headset(){
  const source=handedness=>({handedness,gamepad:{buttons:Array.from({length:6},()=>({value:0,pressed:false}))}});
  const hand=k=>({pos:[k==='left'?-.23:.23,-.21,-.34],quat:[0,0,0,1],axes:[0,0],source:source(k),
    ray:{pos:[0,-.22,-.32],quat:[0,0,0,1]}});
  const xr={active:true,readCount:0,session:{visibilityState:'visible'},left:hand('left'),right:hand('right')};
  xr.move=(pos=[0,0,0],yaw=0,pitch=0,roll=0)=>{
    const q=new Quaternion().setFromEuler(new Euler(pitch,-yaw,roll,'YXZ'));
    const transform=distance=>({orientation:q,position:new Vector3(distance,0,0).applyQuaternion(q).add(new Vector3(...pos))});
    xr.pose={transform:transform(0),views:[-.032,.032].map(d=>({transform:transform(d),
      projectionMatrix:[1.1,0,0,0,0,1.1,0,0,d*.45,0,-1,-1,0,0,-.08,0]}))};
  };
  xr.move();xr.origin=seatOrigin(xr.pose.transform);
  return xr;
}

test('an airborne ship, old replay, ordinary walk, live transfer or failed renderer cannot arm the service visit',async()=>{
  const air=await stand(6),hash=air.core.hash();
  assert(!air.host.eligible&&!air.host.open());
  assert.deepEqual(air.actions,[]);assert.equal(air.core.hash(),hash);
  const {host,c,core,d,actions}=await stand();
  const initial=core.hash();
  assert(host.eligible);assert.equal(host.reason,'');
  c.cinema={playing:true};assert(!host.open());c.cinema.playing=false;
  c.walk.v.on=true;assert(!host.open());c.walk.v.on=false;
  c.walk.v.arrival={clock:{playing:true}};assert(!host.open());c.walk.v.arrival.clock.playing=false;
  assert(d.start(core));assert(!host.open());d.stop(core);
  assert.equal(core.hash(),initial);assert.deepEqual(actions,[]);
  c.startService25=()=>false;assert(!host.open());assert.equal(c.state.warp,2);
  assert(!host.active);assert.equal(core.hash(),initial);
});
test('pause, desk and camera changes preserve the single 50 Hz clock and discard interrupted work',async()=>{
  const {c,host,core,actions,step,run,draw,act}=await stand();
  const original=structuredClone(c.input.hands),tick=host.op.readHull().tick;
  assert(host.open());draw();assert(host.active&&host.paused);
  assert(!host.ui.field.buttons['start-blind'].disabled);
  assert(!host.act('resume'));assert.equal(step(.1),0);assert.equal(host.op.readHull().tick,tick);
  act('start-3');assert(!host.act('start-2'));assert(host.paused);
  assert.equal(host.op.readHull().tick,tick);
  assert.deepEqual(actions,['mount','equip']);assert.equal(c.state.warp,0);
  act('drone');assert(!host.paused);
  assert.equal(step(.014),0);assert.equal(step(.006),1);assert.equal(host.lastAdvance,.02);
  run(289);assert(host.details().tech.canScan);
  assert(!host.close());assert(!host.act('exit'));
  act('camera');assert.equal(host.camera,'external');assert(!host.act('scan'));
  assert(!host.details().allow.scan);assert(!host.artData().firstPerson);
  act('camera');assert.equal(host.camera,'drone');assert(host.artData().firstPerson);
  act('scan');const part=run(11);assert.equal(part.elapsedMs,220);
  act('menu');const paused=host.details();assert.equal(paused.pending,0);
  assert.equal(paused.hull.op,0);assert.equal(paused.hull.spentMs,220);
  const interval=core.hash();
  for(let i=0;i<5;i++){draw();host.details();host.poseLocal();host.artData();assert.equal(step(.1),0);}
  assert.equal(core.hash(),interval);
  act('scan');const end=run(60);assert.equal(end.tileReport,2);assert.equal(end.sensorReport,0);
  assert.equal(end.tick-tick,c.traffic15.calls);
  act('home');run(290);assert.equal(host.camera,'external');assert.equal(host.details().tech.actor,0);
  const used=host.details().tech.droneJ;
  act('exit');assert(!host.active);assert.deepEqual(actions,['mount','equip','unmount']);
  assert.equal(c.state.warp,2);assert.equal(c.state.view,1);assert.deepEqual(original,c.input.hands);
  assert(host.open());draw();assert.equal(host.details().tech.droneJ,used);
  assert(!host.act('start-0'));assert.equal(host.details().hull.tileReport,2);
  assert.equal(host.op.readHull().tick-tick,c.traffic15.calls);
  assert.doesNotMatch(JSON.stringify(host.details()),/"bits"|"scenario"/);
  assert(host.close());
});

test('one paid service visit preserves stock, warm batteries and reports on returning aboard',async()=>{
  const {host,c,run,draw,act}=await stand();
  assert(host.open());draw();act('start-3');act('kit');assert(host.paused);
  act('walk');run(927);assert(host.details().tech.canTool);
  assert(!host.act('seal'));
  for(const [id,time] of [['scan',60],['probe',80],['seal',240],['scan',60],['calibrate',130],['probe',80]]){
    act(id);assert.equal(host.details().hull.elapsedMs,0);
    const before=host.details().hull.spentMs,after=run(time);
    assert.equal(after.spentMs-before,time*20);
  }
  act('home');run(927);
  const saved=host.details();assert.equal(saved.tech.actor,0);
  assert.deepEqual([saved.hull.seals,saved.hull.calKits,saved.hull.tileReport,saved.hull.sensorReport],[0,0,1,1]);
  assert(saved.tech.kitJ<saved.tech.kitMaxJ);
  const prop=c.core.s.prop;
  assert(host.close());const controller=new Service25(c);assert(controller.open());
  const reopened=controller.details();
  assert.deepEqual(reopened.hull,saved.hull);assert.equal(reopened.tech.kitJ,saved.tech.kitJ);
  assert.equal(c.core.s.prop,prop);assert(controller.close());
});

test('the measured optical midpoint matches both rendered eyes, including a shifted and rolled headset',()=>{
  const xr=headset(),eye={x:-4.9,y:-1.35,z:7.05,yaw:-.449,pitch:.577};
  for(const side of [1,2]){
    const camera=side===1?'drone':'human',tech={actor:side,eye};
    for(const p of [[0,0,0],[.15,-.06,.06],[.23,0,0]]){
      xr.move(p,.4,-.27,.11);
      const head=trackedService25(xr),base=servicePose25(tech,camera,head);
      const v=serviceSight25(tech,camera,true,head),glass=walkView11(xr,base);
      equal([v.x,v.y,v.z],glass.eye);
      const {sin,cos}=Math;
      equal([sin(v.yaw)*cos(v.pitch),sin(v.pitch),-cos(v.yaw)*cos(v.pitch)],glass.fwd);
      const [a,b]=glass.eyes.map(e=>e.eye);
      assert(Math.abs(Math.hypot(...a.map((x,i)=>x-b[i]))-.064)<1e-7);
      if(side===1)equal(glass.eye,[eye.x,eye.y,eye.z]);
    }
  }
  xr.move([.35,0,0]);
  assert.deepEqual(serviceSight25({actor:2,eye},'human',true,trackedService25(xr)),{});
  assert.deepEqual(serviceSight25({actor:1,eye},'external',false,null),{});
  xr.pose.views[1].projectionMatrix[0]=NaN;assert.equal(trackedService25(xr),null);
});

test('a broken headset frame, stale controller or gaze away from the marker cannot pay for a scan',async()=>{
  const xr=headset(),{host,act,run,draw,step}=await stand(8,xr);
  assert(host.open());draw();act('start-2');act('drone');run(290);
  assert(host.details().allow.scan);act('scan');run(5);
  xr.move([.11,0,0],1.2);step(.02);
  assert.equal(host.op.pending,0);assert.equal(host.op.readHull().spentMs,100);
  assert(!host.act('scan'));xr.move();step(.02);act('scan');run(3);
  xr.pose.views[1].transform.orientation.x=NaN;
  assert.equal(step(.02),0);assert(host.paused);
  assert.equal(host.op.readHull().spentMs,160);
  xr.move();act('resume');step(.02);act('scan');run(1);
  xr.right.ray=null;assert.equal(step(.02),0);assert(host.paused);
  assert.equal(host.op.pending,0);assert.equal(host.op.readHull().spentMs,180);
});

test('a controller click chooses a blind exercise without elapsed credit and cannot repeat on the installed page',async()=>{
  const xr=headset(),{host,draw,step}=await stand(8,xr);
  const r=xr.right;
  const point=id=>{
    const b=tile25(id);
    r.ray.pos=[PANEL.x+((b.x+b.w/2)/PANEL.pixelsX-.5)*PANEL.width,
      PANEL.y+(.5-(b.y+b.h/2)/PANEL.pixelsY)*PANEL.height,-.28];
  };
  const trigger=on=>{
    r.trigger=r.source.gamepad.buttons[0].pressed=on;
    r.source.gamepad.buttons[0].value=on?1:0;
    const n=step();draw();return n;
  };
  assert(host.open());draw();
  const initial=host.op.readHull();
  trigger(false);point('start-blind');trigger(true);point('drone');trigger(true);
  assert(host.paused);assert.equal(host.op.tech.actor,0);
  assert.equal(host.op.readHull().tick,initial.tick);
  assert.equal(host.details().hull.alert,1);
  trigger(false);assert.equal(trigger(true),0);
  assert.equal(host.op.tech.actor,1);assert(!host.paused);
  assert.equal(host.op.readHull().tick,initial.tick);
  trigger(true);assert.equal(host.op.readHull().tick,initial.tick);
  assert.equal(trigger(false),1);assert.equal(host.op.readHull().tick,initial.tick+1);
  assert.deepEqual(host.events.map(e=>e.id),['installed','drone']);
});
