// Synthetic two-hand tracking, real indexed suit meshes and dial. No WebGL.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Vector3 as V,Euler,Quaternion} from 'three';
import {DISPLAYS} from '../src/craft-parts.js';
import {EYE} from '../src/craft-shape.js';
import {XRConsole} from '../src/xr-console.js';
import {wristRead19} from '../src/xr-suit19.js';
import {fingerTip11} from '../src/xr-walk-hands11.js';

const hands=['left','right'];
const hand=side=>({pos:[side==='left'?-.27:.27,-.28,-.35],quat:[0,0,0,1],source:{handedness:side},
  ray:{pos:[0,-.05,-.3],quat:[0,0,0,1]},axes:[0,0]});
function canvas(){
  const noop=()=>{};
  const g={words:[],clearRect(){this.words=[];},createLinearGradient:()=>({addColorStop:noop}),
    fillText(s,x,y,w){assert([x,y,w].every(Number.isFinite));assert.doesNotMatch(s,/NaN|undefined|Infinity/);this.words.push(s);}};
  for(const k of ['moveTo','lineTo','roundRect','beginPath','fill','stroke','strokeRect','arc','translate','scale',
      'setLineDash','save','restore','rect','closePath','clip','fillRect'])g[k]=noop;
  return g;
}
function rig(run){
  const old=globalThis.document;
  globalThis.document={createElement:()=>({getContext:canvas})};
  const m={owns:true,wait:0,camera:'cockpit',running:false,rateNow:()=>12000,
    result:{phase:'surface',t:248668,throttle:0,prop:12772.3,groundAlt:0,moonAlt:3.9,earthAlt:378471234,
      moonRadial:-.000002,nextEvent:{kind:'ascent'},eta:3750}};
  const no=()=>assert.fail('Lunar suit sampled a frozen aircraft control or instrument');
  const xr={liveView:'chase',left:hand('left'),right:hand('right'),touch:{read:no,presentation:no}};
  const ctx={moon19:{m,panel:()=>({title:'On the Moon',sub:'Landing',heads:[],keys:[]}),chart(){}},
    get core(){return no();},get s(){return no();},get input(){return no();},command:no};
  const ui=new XRConsole();
  let now=0;
  function draw(dt=15){ui.draw(ctx,xr,now+=dt);ui.scene.updateMatrixWorld(true);}
  try{draw();run({xr,ctx,ui,m,draw,p:ui.pilot13});}
  finally{ui.dispose();if(old)globalThis.document=old;else delete globalThis.document;}
}

test('Only tracked hands animate the lunar suit, with no grips, switches, pedals or emergency loop',()=>rig(({xr,p,m,ui,draw})=>{
  assert(p.root.visible&&p.lap.visible);
  assert(!ui.controls13&&!ui.cell13&&!ui.guide.mesh.visible&&!ui.sight.visible);
  const result=structuredClone(m.result);
  for(const side of hands){
    assert(!ui.models[side].shell.visible&&!ui.models[side].beam.visible);
    const arm=p[side];
    assert(arm.hand.visible&&arm.fore.visible&&arm.upper.visible&&!arm.grip.visible&&!arm.pedal.visible);
    const h=xr[side];h.pos[2]-=.09;h.quat=new Quaternion().setFromEuler(new Euler(.2,.4,.1)).toArray();
    draw();
    assert.deepEqual(arm.hand.position.toArray(),h.pos);
    const tip=new V(...fingerTip11(h)),v=new V();
    let best=Infinity;
    for(let i=0;i<arm.skin.geometry.attributes.position.count;i++){
      best=Math.min(best,arm.skin.getVertexPosition(i,v).applyMatrix4(arm.skin.matrixWorld).distanceTo(tip));
    }
    assert(arm.hand.quaternion.angleTo(new Quaternion().fromArray(h.quat))<1e-6);
    assert(best<.025,'relaxed index stays within 25 mm of the extended fingertip');
    assert.equal(arm.skin.morphTargetInfluences[1],.26);
    h.source.gamepad={buttons:[{value:.4}]};draw();
    assert(Math.abs(arm.skin.morphTargetInfluences[1]-.556)<.001);
    h.trigger=true;draw(90);assert.deepEqual(arm.skin.morphTargetInfluences,[0,1]);
    h.rawSqueeze=true;draw(90);assert.deepEqual(arm.skin.morphTargetInfluences,[1,1]);
    assert(!arm.grip.visible&&!arm.pedal.visible);
    xr[side]=null;draw();assert(!arm.hand.visible&&!arm.fore.visible&&!arm.upper.visible);
    xr[side]=hand(side);draw();
  }
  assert.equal(xr.liveView,'chase');assert.deepEqual(m.result,result);
  for(const camera of ['chase','moon','earth','chart']){
    m.camera=camera;draw();assert(!p.root.visible&&!ui.hud.mesh.material.depthTest);
  }
  m.camera='cockpit';draw();assert(p.root.visible&&ui.hud.mesh.material.depthTest);
  xr.menu=true;draw();assert(!p.root.visible&&ui.menu.mesh.visible&&ui.models.left.shell.visible);
}));

test('One readable wrist follows lunar T−, T+, fuel, ignition and entry through a return to the native watch',()=>rig(({p,xr,m,draw})=>{
  const watch=p.watch,texture=watch.map;
  assert.equal(watch.reading.time,'T+ 69:04:28');assert.equal(watch.reading.event,'Liftoff');
  assert.equal(watch.reading.fuel,'12772');assert.equal(watch.reading.eta,'01:02:30');
  const version=texture.version;draw(200);assert.equal(texture.version,version);
  m.wait=817;draw();assert.equal(watch.reading.time,'T− 00:13:37');
  assert.equal(watch.reading.event,'Injection');
  m.wait=0;m.running=true;Object.assign(m.result,{phase:'injection',t:1,prop:28480,throttle:.27,nextEvent:{kind:'cutoff'}});
  draw();assert.equal(watch.reading.fuel,'28480');assert.equal(watch.reading.thrust,'27');
  assert.equal(watch.reading.mode,'12000×');
  const upload=texture.version;m.result.prop=28460;draw(10);assert.equal(texture.version,upload);
  draw(100);assert.equal(watch.reading.fuel,'28460');
  m.running=false;Object.assign(m.result,{done:true,success:true,phase:'entry'});draw();
  assert.equal(watch.reading.mode,'AT GATE');assert.equal(watch.reading.event,'17C');
  m.lost=true;draw();assert.equal(watch.reading.mode,'STOPPED');assert.equal(watch.reading.event,'Review');
  const air={core:{s:{t:7,prop:780,auto:3}},input:{hands:{yaw:.2}}};
  const native=()=>p.draw(air,{...xr,liveView:'cockpit'},{live:true},1000);
  native();assert.equal(p.watch.map,texture);assert.equal(p.watch.reading.fuel,780);
  assert(p.left.pedal.visible);assert.equal(p.watch.reading.mode,'RETURN');
  draw();assert.equal(p.watch.reading.mode,'STOPPED');assert(!p.left.pedal.visible);
  native();assert(p.watch.g.words.includes('780'));assert(!p.watch.g.words.includes('STOPPED'));
  assert.equal(wristRead19({result:{}}).fuel,'—');
}));

test('At rest both eyes see the lunar instrument text and the forward view past the pressure suit',()=>rig(({p})=>{
  const pieces=[];
  p.root.traverseVisible(o=>{if(o.isMesh)pieces.push(o);});
  assert(pieces.length<18);
  const hits=[];
  for(const eye of [-.032,.032]){
    const o=new V(eye,0,0);
    function clear(pt,name){
      const d=pt.sub(o),len=d.length();
      const cast=new Raycaster(o,d.normalize(),.022,len);
      const hit=cast.intersectObjects(pieces,false)[0];
      if(hit)hits.push([eye,name,hit.object.name]);
    }
    for(const x of [-.25,0,.25])for(const y of [0,.2,.4])clear(new V(x,y,-1),'canopy');
    // The flight-deck face angles in craft-parts.js and the actual four
    // readout rows in lunar-view19.js. +Z across the craft is seat right.
    const k=Math.hypot(.30,.95);
    for(const {z,w,k:id} of DISPLAYS)for(const x of [18,40,80,120,160,200,240,280,298])
    for(const y of [30,43,51,80,98,110,137,153,164,186,199,208]){
      const u=.215-.387*y/278;
      const target=new V(z+w*(x/160-1),.955-EYE[1]+(.95*u+.30*.013)/k,
        EYE[0]-11.60-(.30*u-.95*.013)/k);
      clear(target,[id,x,y]);
    }
  }
  assert.deepEqual(hits,[]);
}));

test('Lifting the wrist clears the sleeve and the strip in both eyes without allocating another watch',()=>rig(({xr,p,draw,ui})=>{
  const dial=p.watch.dial,texture=p.watch.map;
  const left=xr.left;
  left.pos=[-.13,-.085,-.46];left.quat=new Quaternion().setFromEuler(new Euler(.33,-.44,-.16,'YXZ')).toArray();
  draw();
  assert(ui.hud.mesh.material.depthTest&&dial.material.depthWrite);
  const meshes=[];
  p.root.traverseVisible(o=>{if(o.isMesh)meshes.push(o);});
  for(const eye of [-.032,.032]){
    const origin=new V(eye,0,0);
    let overlap=false;
    for(const dx of [-.046,0,.046])for(const dy of [-.026,0,.026]){
      const direction=dial.localToWorld(new V(dx,dy,0)).sub(origin);
      const cast=new Raycaster(origin,direction.normalize(),.022,2);
      const hit=cast.intersectObjects(meshes,false)[0];
      assert(hit?.object===dial,'suit masked a wrist readout');
      const strip=cast.intersectObject(ui.hud.mesh,false)[0];
      if(strip)overlap=true;
      assert(!strip||strip.distance>hit.distance);
    }
    assert(overlap,'test actually projected the wrist onto the strip');
  }
  assert.equal(meshes.filter(o=>o.material.map).length,1);
  let disposed=0;texture.addEventListener('dispose',()=>disposed++);
  p.dispose();p.dispose();assert.equal(disposed,1);
}));
