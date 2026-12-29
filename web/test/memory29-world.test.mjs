// Web 29. Real flight and walk observations, including the native black
// box sampling path, with a read-only observer in place of the GPU.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {vessel,start} from './city-guard-flight.mjs';
import {SCENE,handsFor} from '../src/scenes-cards.js';
import {DT,SAS} from '../src/core.js';
import {Recorder} from '../src/cinema.js';
import {FlightTape08} from '../src/flight-tape08.js';
import {Traffic15} from '../src/traffic15.js';
import {WalkCore,PLACE} from '../src/walk-core.js';
import {RingLine} from '../src/transit-run.js';
import {viewAxes,ringFrame,siteDirToRing} from '../src/walk-math.js';
import {add,scale,sub,three,bodyAxes,length,dot} from '../src/frames.js';
import {captureWorld29,validWorld29,WorldView29,lookWorld29} from '../src/memory29-world.js';
import {film29,maxBytes29,readout29} from '../src/memory29-world-record.js';
import {sampleWalk29,shutterPath29,walkAt29} from '../src/memory29-world-path.js';
import {WorldTraffic29} from '../src/memory29-world-traffic.js';
import {makeAirspace} from '../src/airspace.js';
import {Suit16} from '../src/eva16.js';
import {OpenSolids} from '../src/ground-solid.js';
import {withVisit,visit} from '../src/visit-walk.js';
import {LandTeller,withDeck} from '../src/walk-land.js';
import {LineScene26} from '../src/line26-scene.js';
import {line26} from '../src/line26.js';
import {journey26,ride26} from '../src/line26-plan.js';
import {openLight} from '../src/ring-light.js';
import {Craft} from '../src/craft.js';
import {CraftDepth} from '../src/fx-volume.js';
import {WalkWarm29,WorldEffects29} from '../src/memory29-world-scene.js';
import {disposeWalkWorld29} from '../src/memory29-world-walk.js';

const point=s=>[s.siteE,s.siteN,s.siteU];
const near=(a,b,tolerance=1e-6)=>assert(Math.abs(a-b)<tolerance,a+' vs '+b);
const same=(a,b)=>near(length(sub(a,b)),0);
async function context(){
  const core=await vessel();
  for(const {key,names} of film29({data:[0]}).parts){
    if(key==='s'||key==='pilot'||core[key])continue;
    const id=key==='ret'?'return':key;
    core.addBlock(key,'_oc_'+id+'_out','_oc_'+id+'_out_len',names)
  }
  start(core,SCENE.runway);
  const ctx={core,traffic15:new Traffic15(),camera:new T.PerspectiveCamera(60,1.5,.5,1e6),
    VIEWS:['chase','cockpit','from the Ring'],state:{view:0},renderer:{toneMappingExposure:1.4},pipeline:{},
    ring:{group:new T.Group(),air:{},spin:new T.Group()},craft:{group:new T.Group()},
    input:{hands:handsFor(core.s,core.deck,SAS)},walk:{v:{}},recordVisuals:true};
  ctx.cinema={recorder:new Recorder(core)};
  return ctx
}
function mount(ctx){
  const s=ctx.core.s,B=bodyAxes([s.qw,s.qx,s.qy,s.qz]);
  ctx.cam=add(point(s),add(scale(B.fwd,-65),scale(B.down,-12)));
  ctx.camera.up.set(...three(scale(B.down,-1)));
  ctx.camera.lookAt(...three(sub(point(s),ctx.cam)));
  ctx.camera.updateMatrixWorld(true)
}
function snap(c){
  const {core,traffic15:f}=c;
  return structuredClone({hash:core.hash(),s:core.s,deck:core.deck,guard:core.guard,
    hands:c.input.hands,clock:f.rt,ships:f.ships,station:f.station.tick,airport:f.airport.t,
    tape:c.blackbox?.tape.count,recorded:c.cinema.recorder.size})
}

test('every supplied scene captures with finite registered data and no timetable writes',async t=>{
  const ctx=await context(),scenes=[];
  for(const [name,scene] of Object.entries(SCENE)){
    start(ctx.core,scene);mount(ctx);
    const before=snap(ctx),m=captureWorld29(ctx);
    assert.ok(validWorld29(m),name);
    const raw=JSON.stringify(m);assert(raw.length<maxBytes29);
    assert.deepEqual(JSON.parse(raw),m);
    assert.deepEqual(snap(ctx),before);
    const film=film29(m.shot,null),copy=film.read(0,film.scratch());
    assert.equal(copy.s.t,m.t);same(point(copy.s),point(ctx.core.s));
    assert.equal(copy.sky.jd,ctx.core.sky.jd);
    if(name==='runway'){assert.equal(m.frame,'earth');assert.equal(m.traffic.air.length,10)}
    if(name==='deck'){assert.equal(m.frame,'ring');assert.equal(m.traffic.ships.length,2)}
    scenes.push(name)
  }
  t.diagnostic(scenes.join(', '))
});

test('actual 50 Hz black box, short approach, backward seeks and Then/Now leave the pilot and recorder alone',async t=>{
  const ctx=await context(),c=ctx.core;
  start(c,SCENE.approach);ctx.input.hands=handsFor(c.s,c.deck,SAS);
  const tape=new FlightTape08(ctx,()=>{},15);
  ctx.blackbox={tape};c.recorder=tape;
  const truth=new Map();
  for(let i=0;i<342;i++){
    c.controls(ctx.input.hands);c.step(1);truth.set(c.s.t,point(c.s))
  }
  mount(ctx);
  const m=captureWorld29(ctx);
  assert.ok(m?.history);assert(m.history.samples.length>=14);
  const raw=JSON.stringify(m);assert(raw.length<maxBytes29);
  const rec=film29(m.shot,m.history);
  assert(rec.duration>=5.65&&rec.duration<=6.0001);
  for(const mark of rec.marks)same(point(rec.read(mark.at,rec.scratch()).s),truth.get(mark.t));
  c.step(132);
  const before=snap(ctx),oldCam=ctx.camera.clone(),view=new WorldView29(ctx,JSON.parse(raw));
  assert.equal(view.duration,rec.duration);assert.equal(view.mark,rec.duration);
  const rendered=[];
  const draw=(frame,time,xr,film,feed)=>{
    assert.equal(feed,true);assert.equal(film,false);
    assert.notEqual(ctx.core,frame.core);assert.notEqual(ctx.core.s,frame.s);
    assert(!frame.core.step&&!frame.core.controls&&!frame.core.m._oc_step&&!frame.core.m.HEAPF64);
    assert.notEqual(ctx.input,frame.input);assert.notEqual(ctx.input.hands,frame.input.hands);
    const pose=frame.ferry27.camera(),F=ringFrame(frame.s);
    rendered.push({t:frame.s.t,eye:siteDirToRing(F,sub(pose.eye,F.centre)),up:siteDirToRing(F,pose.up),
      fwd:siteDirToRing(F,sub(pose.target,pose.eye)),s:point(frame.s)});
    ctx.camera.fov=22;ctx.renderer.toneMappingExposure=.55
  };
  for(const at of [view.mark,0,view.duration/2,view.mark]){
    const angle={at,pitch:.27,yaw:.63};
    view.draw({...angle,then:true},draw);view.draw({...angle,then:false},draw);
    const [a,b]=rendered.slice(-2);
    near(a.t,m.t-view.mark+at);near(b.t,before.s.t);
    same(a.eye,b.eye);same(a.fwd,b.fwd);same(a.up,b.up);near(dot(a.up,a.fwd),0);
    if(at===view.mark)same(a.eye,m.eye);
    same(b.s,point(before.s));assert.deepEqual(snap(ctx),before)
  }
  view.dispose();view.dispose();assert.equal(view.draw({},draw),false);
  assert.equal(ctx.camera.fov,oldCam.fov);assert.equal(ctx.renderer.toneMappingExposure,1.4);
  assert.deepEqual(snap(ctx),before);
  t.diagnostic(JSON.stringify({bytes:raw.length,marks:rec.marks.length,duration:rec.duration,hash:c.hash()}))
});

test('a stale or discontinuous flight film cannot invent an approach',async()=>{
  const ctx=await context(),c=ctx.core,r=ctx.cinema.recorder;
  start(c,SCENE.orbit);
  for(let i=0;i<70;i++){r.keep(c,ctx.input.hands);c.step(2)}
  mount(ctx);
  const shot=captureWorld29(ctx);assert(shot.history);
  c.step(50);
  mount(ctx);assert.equal(captureWorld29(ctx).history,null);
  r.keep(c,ctx.input.hands,{force:true});
  assert.equal(captureWorld29(ctx).history,null);
  const m=captureWorld29(ctx);assert.ok(validWorld29(m));
  assert.deepEqual(m.shot,readout29(ctx))
});

test('eye offset, changed daylight, look and camera cleanup use the exact Earth anchor',async()=>{
  const ctx=await context(),c=ctx.core;mount(ctx);
  ctx.state.view=1;
  const eye=ctx.camera.clone();
  eye.position.set(.032,.021,-.13);eye.updateMatrixWorld(true);
  const m=captureWorld29(ctx,eye);
  assert.equal(m.mode,'cockpit');same(m.eye,add(ctx.cam,[.032,.13,.021]));
  const aim=lookWorld29(m,Math.PI/2,0);
  near(dot(m.fwd,aim.fwd),0);same(aim.up,m.up);
  start(c,SCENE.deck);
  const state=snap(ctx),v=new WorldView29(ctx,m),cams=[];
  const draw=q=>cams.push({pose:q.ferry27.camera(),sun:q.s.sunU,view:q.state.view});
  v.draw({then:true},draw);v.draw({then:false},draw);
  assert.equal(cams[0].view,1);assert.notEqual(cams[1].view,1);
  same(cams[0].pose.eye,m.eye);same(cams[1].pose.eye,m.eye);
  assert.notEqual(cams[0].sun,cams[1].sun);
  assert.throws(()=>v.draw({then:true},()=>{throw Error('interrupted')}),/interrupted/);
  v.dispose();assert.deepEqual(snap(ctx),state)
});

test('walking and the express carriage retain the real Ring eye while the pilot remains parked',async()=>{
  const ctx=await context(),c=ctx.core;
  start(c,SCENE.deck);
  const wc=new WalkCore(c.m),o=wc.reset(PLACE.craft);
  const v={on:true,core:wc,land:{},look:{heading:o.heading,pitch:0},warp:1};
  const line=new RingLine();
  ctx.walk={v,ringLine:line};
  const camera=new T.PerspectiveCamera(66,1.7,.05,40);
  const expose=sample=>{
    const eye=[sample.eyeX,sample.eyeY,sample.eyeZ],axes=viewAxes(sample.upTheta,v.look.heading,v.look.pitch);
    camera.position.fromArray(eye);camera.up.fromArray(axes.up);
    camera.lookAt(...add(eye,axes.fwd));camera.updateMatrixWorld(true);
    const before=[c.hash(),wc.hash(),line.elapsed],m=captureWorld29(ctx,camera,{o:sample,open:true,fov:66});
    assert(validWorld29(m));assert.deepEqual(before,[c.hash(),wc.hash(),line.elapsed]);
    same(m.eye,eye);same(m.fwd,axes.fwd);assert.equal(m.frame,'ring');return m
  };
  assert.equal(expose(o).mode,'walk');
  assert(line.board(v,'exchange').ok);line.update(v,100);
  const ride=expose(line.view(v,o,.5));
  assert.equal(ride.mode,'train');assert.equal(ride.traffic.express[1],'exchange');
  assert(ride.eye[1]>400);assert.equal(c.deck.onDeck,1);assert.equal(line.elapsed,2);
  line.cancel(v)
});

test('malformed cameras, alien records, broken clocks and corrupt cabin or actor data fail closed',async()=>{
  const ctx=await context(),r=ctx.cinema.recorder;
  for(let i=0;i<20;i++){r.keep(ctx.core,ctx.input.hands);ctx.core.step(2)}
  mount(ctx);const m=captureWorld29(ctx);assert(m.history);
  assert(!validWorld29(null)&&!validWorld29({kind:'world'}));
  for(const mutate of [
    q=>q.eye.push(9),q=>q.t++,q=>q.v=2,q=>q.fwd=q.up,q=>q.up[0]=Infinity,
    q=>q.fov=0,q=>q.kind='moon',q=>q.frame='home',q=>q.mode='eva',
    q=>q.shot.data.fill(0),q=>q.shot.data[1]=NaN,q=>q.shot.ground=[1],
    q=>q.shot.gear=[1],q=>q.history.columns[0]=-1,q=>q.history.samples[0].values[0]=q.t,
    q=>q.history.samples.push(...q.history.samples),q=>q.traffic.air.push(q.traffic.air[0]),
    q=>q.traffic.air[0].kind='bogus',q=>q.traffic.line.cars=[0,0,0],q=>q.traffic.line.trip=['gateway','no',0,true],
    q=>q.traffic.express=['foo','bar',0,0],q=>q.unrelated='not stored'
  ]){
    const broken=structuredClone(m);mutate(broken);
    assert.equal(validWorld29(broken),false,String(mutate));
    assert.throws(()=>new WorldView29(ctx,broken))
  }
  assert.equal(captureWorld29({...ctx,world29:{}}),null);
  assert.equal(captureWorld29({...ctx,mem29:{viewer:{}}}),null)
});

test('Ring Line lead-in follows the passenger and the real car, stops on exit and never advances an owner',async t=>{
  const ctx=await context(),c=ctx.core;
  start(c,SCENE.deck);ctx.mem29={};
  const wc=new WalkCore(c.m),o=wc.reset(PLACE.craft);
  const v={on:true,core:wc,land:{},look:{heading:o.heading,pitch:0},warp:1};
  const line=new RingLine();
  ctx.walk={v,ringLine:line};
  const camera=new T.PerspectiveCamera(70,1.5,.05,40);
  const sample=()=>{
    const ride=line.view(v,wc.o),eye=[ride.eyeX,ride.eyeY,ride.eyeZ];
    const {up,fwd}=viewAxes(ride.upTheta,v.look.heading,v.look.pitch);
    camera.position.fromArray(eye);camera.up.fromArray(up);
    camera.lookAt(...add(eye,fwd));camera.updateMatrixWorld(true);
    const w={o:ride,open:true};
    sampleWalk29(ctx,camera,w);return w
  };
  assert(line.board(v,'exchange').ok);
  let w;
  const cost=[];
  for(let i=0;i<=425;i++){
    c.step(1);wc.step(1);line.update(v,1);
    const a=performance.now();w=sample();cost.push(performance.now()-a)
  }
  const initial=[c.hash(),wc.hash(),line.elapsed],m=captureWorld29(ctx,camera,w);
  assert.ok(validWorld29(m)&&m.history,'real ride has history');
  const h=film29(m.shot,m.history);
  assert(h.duration>5.6);
  const traffic=new WorldTraffic29(ctx,m.traffic),moved=[];
  try{
    for(const at of [0,h.duration/2,h.duration]){
      const p=walkAt29(m,shutterPath29(m),h.first+at,false);
      const expected=p?.eye??m.eye;
      traffic.present(true,h.first+at,p);
      same(expected,new T.Vector3().setFromMatrixPosition(traffic.car.group.matrix).toArray());
      moved.push(expected)
    }
    assert(length(sub(moved[0],moved[2]))>350);
    const copy=structuredClone(m);copy.history.samples[0].path[2]=NaN;
    assert(!validWorld29(copy));
    assert.deepEqual(initial,[c.hash(),wc.hash(),line.elapsed]);
    line.cancel(v);w=sample();
    assert.equal(captureWorld29(ctx,camera,w).history,null);
    t.diagnostic(JSON.stringify({seconds:h.duration,marks:h.marks.length,bytes:JSON.stringify(m).length,
      sampleCostUs:Math.round(cost.reduce((a,b)=>a+b)*1000/cost.length)}))
  }finally{traffic.dispose()}
});

test('the two airport and station observations reuse each visual pool with no route decisions',async()=>{
  const ctx=await context(),c=ctx.core;
  ctx.airport={group:new T.Group()};ctx.near=new T.Scene();
  for(const mode of [SCENE.runway,SCENE.deck]){
    start(c,mode);mount(ctx);
    ctx.airport.group.visible=mode===SCENE.runway;
    const m=captureWorld29(ctx),view=new WorldTraffic29(ctx,m.traffic),before=snap(ctx);
    try{
      const copy={...ctx,s:c.s};
      copy.traffic15=view.present(true,c.s.t);
      for(let i=0;i<3;i++)copy.traffic15.draw(copy,.5,false);
      const group=mode===SCENE.runway?ctx.traffic15.earthView:ctx.traffic15.ringView;
      assert(group.models.size>0);
      assert.equal(group.root.children.length,group.models.size);
      assert.deepEqual(snap(ctx),before)
    }finally{view.dispose()}
  }
});

test('the native pack can rise, brake and view a previous eye without changing fuel, battery, air or the hull',async t=>{
  const ctx=await context(),c=ctx.core;
  start(c,SCENE.deck);ctx.mem29={};
  const w=new WalkCore(c.m),o=w.reset(PLACE.craft),land=new LandTeller(w,withVisit(withDeck(new OpenSolids())));
  land.round(o.s,o.c,Infinity);w.step(0);
  const v={on:true,core:w,land,look:{heading:o.heading,pitch:0},pressed:new Set()};
  ctx.walk={v};ctx.cityGuard={world:makeAirspace({traffic:ctx.traffic15.stationTracks})};
  const e=v.eva=new Suit16(ctx,v,visit,null,()=>assert.fail('unrequested reset'));
  assert(e.canArm);e.action('arm');assert(e.active);
  const cam=ctx.camera;
  e.control({lift:.7});
  for(let i=0;i<207;i++){
    if(i===125)e.control({brake:true});
    e.step();
    const {eye,fwd,lean}=e.pose(.5);
    cam.position.fromArray(eye);cam.up.fromArray(lean);cam.lookAt(...add(eye,fwd));cam.updateMatrixWorld(true);
    sampleWalk29(ctx,cam,{o:w.o,open:true})
  }
  const state=()=>[c.hash(),w.hash(),c.s.prop,e.pack.o.fuel,e.pack.o.air,e.pack.o.charge,e.frame];
  const before=state();
  assert(e.pack.o.h>3);
  const m=captureWorld29(ctx,cam,{o:w.o,open:true});
  assert(validWorld29(m)&&m.history&&m.mode==='eva');
  const h=film29(m.shot,m.history),path=shutterPath29(m);
  assert(h.duration>3.5);
  const first=walkAt29(m,path,h.first,false);
  assert(length(sub(m.eye,first.eye))>2);
  for(const xr of [true,false])for(let i=0;i<20;i++){
    const q=walkAt29(m,path,h.first+i/20*h.duration,xr);
    near(length(q.fwd),1);near(dot(q.fwd,q.up),0)
  }
  assert.deepEqual(state(),before);
  t.diagnostic(JSON.stringify({height:e.pack.o.h,seconds:h.duration,bytes:JSON.stringify(m).length}))
});

test('the walk-on line draws an occupied and a counter car without touching the operating timetable',async()=>{
  const ctx=await context(),core=ctx.core;
  start(core,SCENE.deck);mount(ctx);
  const rail=new LineScene26(0,openLight(),line26);
  ctx.ring.open={line26:rail};
  const prior=JSON.stringify(line26),route=journey26('gateway','homestead');
  const q=captureWorld29(ctx).traffic;
  q.line.trip=['gateway','homestead',route.duration/2,false];
  const state=new WorldTraffic29(ctx,q),s=core.s;
  try{
    for(const t of [0,route.duration/3,route.duration/2,route.duration*.8]){
      state.present(true,s.t,{ride:t,held:false});
      const rider=ride26(route,t),other=ride26(route,t,true);
      assert.deepEqual(rail.service.pose,rider);assert.deepEqual(rail.service.counter,other);
      rail.refresh(new T.Vector3(0,0,0));
      assert.equal(rail.cars[rail.service.trip.car].group.parent,rail.group);
      assert.equal(rail.cars[rail.service.trip.empty].group.parent,rail.group)
    }
  }finally{rail.service=line26;rail.dispose();state.dispose()}
  assert.equal(JSON.stringify(line26),prior)
});

test('an interrupted observer returns the real aircraft, lights, panel and pass state before the next district borrows them',async()=>{
  const ctx=await context();mount(ctx);
  const craft=ctx.craft=new Craft({craft:{detail:0}}),near=new T.Scene();
  const panel=craft.uniforms.uPanel.value,temporary=new T.Texture();
  const fx=ctx.fx={depth:new CraftDepth(),eyeDepth:true};
  const earth=ctx.earth={moon:{dir:[0,1,0],lit:.44},time:361,adapt:1.5,ratio:1,up:new T.Vector3(1,0,0)};
  const start=earth.moon;
  ctx.renderer.shadowMap={autoUpdate:true};
  near.add(craft.group);
  const view=new WorldView29(ctx,captureWorld29(ctx));
  const snapshot=()=>JSON.stringify({
    pos:craft.group.position,turn:craft.group.quaternion,pose:craft.state,
    contact:craft.contact.visible,shadow:craft.contact.position,shade:craft.contact.material.uniforms.uThrow.value,
    lamps:craft.lamps,skin:craft.uniforms.uSkin12.value,glow:craft.uniforms.uGlowTint.value,
    warm:craft.uniforms.uHot.value,inspect:craft.uniforms.uInspection26.value,day:craft.shared.uDaylight.value,
    sky:craft.materials[0].envMapIntensity,axis:craft.materials[0].envMapRotation,
    glass:craft.glass.visible,depth:fx.depth.uniforms.uCraftOn.value,clear:fx.depth.uniforms.uClear.value,
    eye:fx.eyeDepth,earth,reach:craft.reach,flow:craft.flow,shadows:ctx.renderer.shadowMap.autoUpdate
  });
  const before=snapshot();
  try{
    assert.throws(()=>view.draw({then:true},frame=>{
      new T.Scene().add(craft.group);craft.group.position.set(9,5,-3);
      craft.move({legs:null,gear:.25,aboard:1});craft.lamps[2].p.set(31,29,37);craft.lamps[3].size=7;
      craft.uniforms.uPanel.value=temporary;craft.uniforms.uSkin12.value.fill(890);
      craft.uniforms.uGlowTint.value[3].set(.4,.2,2);craft.uniforms.uHot.value.setScalar(900);
      craft.uniforms.uInspection26.value.w=1;craft.shared.uDaylight.value=.25;craft.glass.visible=false;
      craft.contact.visible=true;craft.contact.position.set(6,5,7);craft.contact.material.uniforms.uThrow.value.set(3,8);
      craft.materials[0].envMapIntensity=.1;craft.materials[0].envMapRotation.set(.1,.2,.3);
      fx.depth.uniforms.uClear.value=2.6;fx.depth.uniforms.uCraftOn.value=1;fx.eyeDepth=false;
      craft.flow.set(1,2,3);craft.reach=85;earth.moon=null;earth.time=frame.s.t;earth.up.set(1,2,3);
      delete earth.adapt;earth.viewportHeight=910;ctx.renderer.shadowMap.autoUpdate=false;
      throw Error('interrupted')
    }),/interrupted/);
    view.dispose();view.dispose();
    assert.equal(craft.group.parent,near);assert.equal(craft.uniforms.uPanel.value,panel);
    assert.equal(earth.moon,start);assert(!Object.hasOwn(earth,'viewportHeight'));
    assert.deepEqual(JSON.parse(snapshot()),JSON.parse(before))
  }finally{view.dispose();craft.dispose();fx.depth.dispose();temporary.dispose()}
});

test('private spray, valve and tire meshes have one lifetime and never reuse live motion buffers',()=>{
  const near=new T.Scene(),spin=new T.Group(),group=new T.Group(),airport=new T.Group();
  const live={parts:{smoke:{most:10},spray:{most:12}},group};
  const ctx={quality:{craft:{detail:0}},near,ring:{spin},airport:{group:airport}};
  const fx=new WorldEffects29(live,ctx);
  assert.notEqual(fx.parts.smoke,live.parts.smoke);assert.notEqual(fx.parts.spray,live.parts.spray);
  assert.equal(fx.parts.ports.mesh.parent,group);
  assert.equal(fx.parts.rubber17.earth.mesh.parent,airport);
  let count=0;
  for(const g of fx.meshes){g.visible=true;g.geometry.addEventListener('dispose',()=>count++)}
  fx.hide();assert([...fx.meshes].every(x=>!x.visible));
  fx.dispose();assert.equal(count,fx.meshes.size);
  for(const g of [near,spin,group,airport])assert.equal(g.children.length,0)
});

test('walk release removes private sign textures and pending shaders, retaining the shared world',()=>{
  const host=new T.Scene(),scene=new T.Scene(),camera=new T.PerspectiveCamera(),o=new T.Group();
  scene.add(o);
  const work=[{scene:host},{scene}],jobs={queue:[...work],wanted:[...work],waiting:[...work],
    known:new WeakMap([[o,new Map([[host,1],[scene,1]])]]),scenes:[host],
    watch(s){this.scenes.push(s)},unwatch(s){this.scenes=this.scenes.filter(q=>q!==s)}};
  const scope=new WalkWarm29(jobs);
  scope.watch(scene,camera);scope.dispose();
  for(const key of ['queue','wanted','waiting'])assert.deepEqual(jobs[key],[work[0]]);
  assert.deepEqual(jobs.scenes,[host]);assert(jobs.known.get(o).has(host)&&!jobs.known.get(o).has(scene));
  const lobby=new T.Group(),map=new T.CanvasTexture({}),mat=new T.MeshBasicMaterial({map});
  const marker=new T.MeshBasicMaterial(),ball=new T.MeshBasicMaterial(),shared=new T.ShaderMaterial();
  lobby.add(new T.Mesh(new T.PlaneGeometry(),mat),new T.Mesh(new T.PlaneGeometry(),shared));
  let count=0;
  for(const x of [map,mat,marker,ball])x.addEventListener('dispose',()=>count++);
  shared.addEventListener('dispose',()=>assert.fail('borrowed material disposed'));
  disposeWalkWorld29({lobby,mark:{material:marker},ball:{material:ball},dispose(){lobby.traverse(o=>o.geometry?.dispose())}});
  assert.equal(count,4)
});
