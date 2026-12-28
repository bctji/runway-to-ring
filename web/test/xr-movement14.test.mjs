// CPU tests. Exercise the live controller path, rendered Three geometry
// and both compiled walkers. No WebXR runtime or browser required. MIT.
import assert from 'node:assert/strict';
import test from 'node:test';
import {dirname,resolve} from 'node:path';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Scene,Vector3,Quaternion,PerspectiveCamera} from 'three';
import {vessel,start,built} from './city-guard-flight.mjs';
import {SCENE} from '../src/scenes-cards.js';
import {WALK,WHERE,USE,WalkCore,PLACE} from '../src/walk-core.js';
import {visit,withVisit} from '../src/visit-walk.js';
import {CAR,GATEWAY,HALL,VIEW,setLift,world} from '../src/visit-plan.js';
import {LandTeller,withDeck,TILE_S} from '../src/walk-land.js';
import {DECK_ANGLE,FENCE} from '../src/ring-deck-plan.js';
import {OpenSolids} from '../src/ground-solid.js';
import {RF,wrapPi,viewAxes} from '../src/walk-math.js';
import {move14} from '../src/xr-steps14.js';
import {FootSession11} from '../src/xr-foot11.js';
import {headYaw11,walkGuide11} from '../src/xr-stride11.js';
import {HOLD14,REACH14,hopTarget14} from '../src/xr-hop14.js';
import {pressEdges} from '../src/xr-seat.js';
import {walkTargets11,walkPanel11,walkHit11,wristPose11,fingerTip11} from '../src/xr-walk-panel11.js';

const near=(a,b,d=1e-7)=>assert(Math.abs(a-b)<d,a+' vs '+b);
const quat=(pitch=0,yaw=0)=>new Quaternion().setFromAxisAngle(new Vector3(0,1,0),-yaw)
  .multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),pitch)).toArray();
function hand(side){
  const x=side==='left'?-.22:.22;
  return {pos:[x,-.24,-.34],quat:quat(),axes:[0,0],trigger:false,thumb:false,
    rawSqueeze:false,squeeze:false,primary:false,secondary:false,
    ray:{pos:[x,-.21,-.38],quat:quat()},source:{handedness:side}};
}
function canvas(){
  const check=(...values)=>assert(values.every(Number.isFinite));
  return {text:[],clearRect(){this.text.length=0;},fillRect:check,roundRect:check,arc:check,moveTo:check,lineTo:check,
    beginPath(){},fill(){},stroke(){},closePath(){},createLinearGradient(){return {addColorStop(){}};},
    fillText(s,x,y,w){check(x,y,w);assert(!/undefined|NaN|Infinity/.test(s));this.text.push(s);}};
}
const view={fwd:[0,0,-1],right:[1,0,0],lean:[0,1,0]};
const tracked=()=>({position:{x:0,y:0,z:0},orientation:{x:0,y:0,z:0,w:1}});
const floor=()=>({open:1,where:WHERE.floor,ground:1,breath:1,s:0,c:50,h:0,heading:0,
  eyeX:0,eyeY:50,eyeZ:RF-WALK.eye,upTheta:0,speed:0,pressure:100000,use:USE.nothing});
function rig(t,custom={},session={}){
  const progress={queries:0,moves:0,finish:0,watch:[]};
  const v={on:true,look:{heading:0,pitch:0},core:{o:floor()},pressed:new Set(),stage:{scene:new Scene()},
    arrival:{ready:true,clock:{duration:60,playing:false},items:[],action(...a){progress.watch.push(a);}},
    finish14(){progress.finish++;},
    step14(ds,dc,commit){
      if(commit)progress.moves++;else progress.queries++;
      const o=this.core.o,p={s:o.s+ds,c:o.c+dc,h:o.h};
      if(commit)Object.assign(o,p);
      return p;
    },...custom};
  const ctx={state:{whole:true},core:{s:{t:47}},walk:{v,visit}};
  const L=hand('left'),R=hand('right'),xr=Object.assign(session,{ctx,left:L,right:R,pose:{transform:tracked()}});
  const old=globalThis.document;
  globalThis.document={createElement(tag){assert.equal(tag,'canvas');return {getContext:canvas};}};
  let foot;
  try{xr.foot=foot=new FootSession11(xr,0,v);}
  finally{if(old)globalThis.document=old;else delete globalThis.document;}
  t.after(()=>foot.dispose());
  let prevL={...L},prevR={...R},now=0;
  const frame=(ms=20)=>{
    now+=ms;
    foot.read(pressEdges(prevL,L),pressEdges(prevR,R),now);
    prevL={...L};prevR={...R};
    const result=foot.controls(ms/1000);
    foot.draw(now,view);
    return result;
  };
  const click=(h,key='trigger')=>{h[key]=true;const cmd=frame();h[key]=false;frame();return cmd;};
  const hold=()=>{L.trigger=true;frame();frame(HOLD14);return foot.snapshot.hop;};
  const release=()=>{L.trigger=false;return frame();};
  const select=(id,h=R)=>{
    const m=foot.snapshot,s=walkPanel11(m),button=walkTargets11(m).find(b=>b.id===id&&b.enabled);
    assert(button,'missing '+id);
    const x=s.x+s.width*((button.x+.5*button.w)/s.pixelsX-.5),y=s.y+s.height*(.5-(button.y+.5*button.h)/s.pixelsY);
    h.ray={pos:[x,y,-.25],quat:quat()};
    assert.equal(walkHit11(h,m,xr)?.id,id);return click(h);
  };
  const yaw=angle=>{
    const [x,y,z,w]=quat(0,angle);
    xr.pose.transform.orientation={x,y,z,w};
  };
  frame();
  return {xr,L,R,v,foot,progress,frame,click,hold,release,select,yaw};
}

test('body walking survives a sideways look, a pause and an arrival panel without a heading change',t=>{
  const {foot,xr,L,R,frame,click,yaw,select,v}=rig(t);
  assert.equal(foot.snapshot.basis,'gaze');
  yaw(Math.PI/2);L.axes=[0,-1];
  let c=frame();near(c.right,1);near(c.fwd,0);
  L.axes=[0,0];click(R,'secondary');select('basis',L);
  assert.equal(foot.snapshot.basis,'body');
  select('resume',L);
  near(headYaw11(xr),Math.PI/2);near(v.look.heading,0);
  L.axes=[0,-1];
  for(const angle of [-2.3,-.35,0,.66,1.8]){
    yaw(angle);c=frame();near(c.right,0);near(c.fwd,1);
  }
  R.axes=[.8,0];for(let i=0;i<4;i++)near(frame().heading,Math.PI/6);
  L.axes=R.axes=[0,0];click(L,'primary');assert.equal(foot.mode,'watch');
  click(L,'primary');near(v.look.heading,Math.PI/6);near(headYaw11(xr),1.8);
  click(R,'secondary');select('turn');select('resume');
  assert.equal(foot.snapshot.turn,'smooth');
  R.axes=[-1,0];for(let n=0;n<50;n++)frame();
  near(v.look.heading,-Math.PI/4);
});

test('a fresh left edge owns aim, holds for XR time and commits the shown point exactly once',t=>{
  for(const hz of [72,90,120]){
    const {L,frame,v,foot,progress,release}=rig(t);
    const ms=1000/hz;
    frame();L.trigger=true;frame(ms);
    const origin={...v.core.o};
    assert.equal(foot.snapshot.hop.ready,false);
    for(let i=1;i<=Math.ceil(HOLD14/ms);i++){
      const c=frame(ms);assert(!c.use&&!c.jump&&!c.run&&!c.fwd&&!c.right);
      if(i*ms<HOLD14-1e-6)assert(!foot.snapshot.hop.ready);
    }
    const shown=foot.snapshot.hop;
    assert(shown.ready);assert.deepEqual(v.core.o,origin);
    L.ray.pos[0]+=.055;release();
    near(v.core.o.s,origin.s+shown.ds);near(v.core.o.c,origin.c+shown.dc);
    assert(!foot.snapshot.hop&&!foot.marker.group.visible);
    for(let i=0;i<5;i++)frame(ms);
    assert.equal(progress.moves,1);
  }
});

test('movement choices survive another exit in this XR session only, with no menu trigger carryover',t=>{
  const session={};
  const at=rig(t,{},session);
  at.click(at.R,'secondary');
  for(const id of ['turn','basis','teleport'])at.select(id);
  assert.deepEqual(session.preferences14,{turn:'smooth',basis:'body',teleport:false});
  at.foot.dispose();
  const next=rig(t,{earth14:true,rescue14:true,arrival:undefined},session);
  assert.equal(next.foot.turn,'smooth');assert.equal(next.foot.basis,'body');assert(!next.foot.teleport);
  next.click(next.R,'secondary');next.select('teleport');
  next.L.trigger=true;
  next.foot.modeTo('walk',210);
  for(let i=0;i<10;i++)next.frame(30);
  assert(!next.foot.snapshot.hop);
  next.release();assert.equal(next.progress.moves,0);
  assert(next.hold().ready);next.release();assert.equal(next.progress.moves,1);
  const fresh=rig(t);
  assert.equal(fresh.foot.turn,'snap');assert.equal(fresh.foot.basis,'gaze');assert(fresh.foot.teleport);
});

test('short taps, conflicts, dropped rays, source changes, stale samples and shifted destinations cancel',t=>{
  const {L,R,xr,v,foot,progress,hold,release,frame,click}=rig(t);
  click(L);assert(!progress.moves);
  for(const [obj,key,value] of [[L,'squeeze',true],[R,'rawSqueeze',true],[R,'primary',true],
    [R,'trigger',true],[L,'thumb',true],[R,'thumb',true],[L,'primary',true],
    [L,'axes',[.3,0]],[R,'axes',[1,0]],[L,'source',{}],[R,'source',{}],
    [L,'ray',null],[R,'ray',null],[R,'quat',[0,0,0,0]],[xr,'pose',null],[xr.ctx.state,'held',true],
    [v,'on',false],[v,'rescue14',true],[v.core.o,'ground',0],[v.core.o,'climbing',1]]){
    const was=obj[key];
    assert(hold()?.ready,key);
    obj[key]=value;
    const c=release();
    assert(!c.use&&!c.jump&&!c.fwd&&!c.right&&!c.run,key);
    assert(!foot.snapshot.hop&&!foot.marker.group.visible,key);
    assert.equal(foot.mode,'walk');assert.equal(progress.moves,0,key);
    obj[key]=was;frame();
  }
  assert(hold().ready);frame(251);release();frame();
  assert(hold().ready);L.ray.pos[0]+=.4;release();frame();
  assert(hold().ready);v.core.o.s+=1;release();frame();
  assert(hold().ready);v.step14=()=>null;release();
  assert.equal(progress.moves,0);assert.deepEqual(progress.watch,[]);
});

test('pause, recenter, interrupted tracking and the optional off switch leave no armed target',t=>{
  const {L,R,xr,foot,progress,hold,release,frame,click,select}=rig(t);
  assert(hold().ready);
  click(R,'secondary');assert.equal(foot.mode,'pause');assert(!foot.snapshot.hop);
  click(R,'secondary');release();frame();assert.equal(progress.moves,0);
  assert(hold().ready);click(L,'secondary');release();assert(!foot.snapshot.hop);
  assert(hold().ready);foot.interrupt('Tracking lost');xr.menu=true;
  release();assert.equal(foot.mode,'pause');assert(!foot.snapshot.hop);
  select('teleport',L);assert(!foot.snapshot.teleport);
  select('resume',L);assert.equal(hold(),null);
  release();assert.equal(progress.moves,0);
  const c=click(R,'primary');assert(c.use);assert(!c.jump);
  click(L,'primary');assert.equal(foot.mode,'watch');
  select('seek',L);assert.deepEqual(progress.watch,[['seek',30]]);
});

test('rescue keeps an independent return control and cannot offer or use the ladder',t=>{
  const location={s:Math.PI*2*RF-2,c:50,h:0};
  for(const earth14 of [true,false]){
    const {foot,xr,L,R,v,progress,click,select,frame}=rig(t,{earth14,rescue14:earth14||location,
      arrival:undefined,guide14:()=>({label:'E-01 cell',range:2,bearing:180})});
    const o=v.core.o;
    o.craft=1;o.use=USE.board;
    const guide=earth14?v.guide14(0):walkGuide11(v);
    near(guide.range,2);near(Math.abs(guide.bearing),180);
    assert.equal(guide.label,'E-01 cell');assert(!guide.action);
    assert(!click(R,'primary').use);assert(!click(R).use);
    click(L,'primary');assert.equal(foot.mode,'walk');
    const wrist=wristPose11(L),d=new Vector3(...wrist.pos).sub(new Vector3(...R.ray.pos)).normalize();
    R.ray.quat=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),d).toArray();
    frame();assert(!walkHit11(R,foot.snapshot,xr));assert(!click(R).use);
    foot.act('finish',null,0);assert.equal(progress.finish,0);
    click(R,'secondary');
    const list=walkTargets11(foot.snapshot);
    assert(list.some(t=>t.id==='finish')&&!list.some(t=>t.id==='watch'));
    assert(foot.ui.panel.g.text.includes('End walk'));
    select('finish',L);assert.equal(progress.finish,1);
  }
});

test('rescue keeps the return target still while recordings load and only offers a playable history',t=>{
  const {v,foot,L,R,click,frame}=rig(t,{rescue14:{s:1,c:50,h:0},
    arrival:{notice:'Checking your flight recordings…',clock:{duration:0},items:[]}});
  assert(foot.ui.hands.g.text.includes('E-01 cell'));
  assert(!foot.ui.hands.g.text.includes('ARRIVAL'));
  click(L,'primary');assert.equal(foot.mode,'walk');
  click(R,'secondary');
  const button=id=>walkTargets11(foot.snapshot).find(t=>t.id===id);
  const before=button('finish');
  assert(before.enabled&&!button('watch').enabled);
  v.arrival.notice='';frame();assert(foot.ui.panel.g.text.includes('No saved arrivals'));
  Object.assign(v.arrival.clock,{duration:30,track:{id:5,title:'Last landing'}});
  v.arrival.ready=true;frame();
  assert.deepEqual(button('finish'),before);assert(button('watch').enabled);
  click(L,'primary');assert.equal(foot.mode,'watch');
});

test('range, floor and pointing line use the walking basis, including the seam and the reach limit',t=>{
  const {v,L}=rig(t);
  L.ray.pos[1]=.15;
  v.core.o.s=RF*2*Math.PI-.6;
  v.step14=(ds,dc)=>({s:(v.core.o.s+ds)%(2*Math.PI*RF),c:v.core.o.c+dc,h:.16});
  for(const yaw of [0,.78,2.5,-2.2]){
    v.look.heading=yaw;
    for(const pitch of [-.85,-.2,0,.4]){
      L.ray.quat=quat(pitch,.31);
      const aim=hopTarget14(v,L.ray);
      assert(aim.valid&&aim.range<=REACH14);
      near(aim.to[1],.16-WALK.eye);
      near(aim.ds,-aim.to[2]*Math.cos(yaw)-aim.to[0]*Math.sin(yaw));
      near(aim.dc,-aim.to[2]*Math.sin(yaw)+aim.to[0]*Math.cos(yaw));
      if(pitch===.4)near(aim.range,REACH14,1e-5);
    }
  }
  L.ray.quat=quat(1);assert.equal(hopTarget14(v,L.ray).label,'Aim lower');
  L.ray.quat=quat(-Math.PI/2);assert(!hopTarget14(v,L.ray).valid);
  for(const p of [[0,NaN,-.21],[0,-WALK.eye,0],[2,0,-.3]])assert.equal(hopTarget14(v,{...L.ray,pos:p}),null);
  v.step14=()=>({s:0,c:50,h:0});L.ray.quat=quat();
  assert.equal(hopTarget14(v,L.ray).label,'Path blocked');
});

test('the shared curve starts at the visible finger and terminates at the floor in both eyes',t=>{
  const {L,foot,hold,v,frame,release}=rig(t);
  foot.nav=false;
  const h=hold(),{group,arc,goal}=foot.marker;
  assert(h.ready&&group.visible&&foot.ui.strip.mesh.visible);
  assert(foot.ui.strip.g.text.includes('Release to move'));
  assert(foot.ui.hands.g.text.includes('Release to move'));
  const verts=arc.geometry.attributes.position,mean=i=>{
    const p=new Vector3();
    for(let j=0;j<8;j++)p.add(new Vector3().fromBufferAttribute(verts,i+j));
    return p.multiplyScalar(1/8);
  };
  near(mean(0).distanceTo(new Vector3(...fingerTip11(L))),0);
  const last=mean(verts.count-8);
  near(last.x,goal.position.x);near(last.z,goal.position.z);
  assert(Math.abs(last.y-goal.position.y)<.05);
  assert(mean((verts.count-8)/2).y>mean(0).lerp(last,.5).y+.25);
  const axes=viewAxes(v.core.o.upTheta,v.look.heading,0);
  const target=goal.getWorldPosition(new Vector3()).sub(group.position);
  near(target.dot(new Vector3(...axes.up)),-WALK.eye+.044);
  near(target.dot(new Vector3(...axes.fwd)),h.ds);
  near(target.dot(new Vector3(...axes.right)),h.dc);
  const projected=[-.032,.032].map(x=>{
    const camera=new PerspectiveCamera(86,1,.02,5);
    camera.position.x=x;camera.updateMatrixWorld();
    const p=goal.position.clone().project(camera);
    assert(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1);
    return p.x;
  });
  assert(projected[0]>projected[1]);
  v.step14=()=>null;
  frame();
  assert(foot.marker.cross.visible&&!foot.marker.arrow.visible);
  assert(foot.ui.hands.g.text.includes('Path blocked'));
  assert.equal(arc.geometry.attributes.position,verts);
  assert(verts.array.every(Number.isFinite));release();
  const assets=new Set(),disposed=[];
  group.traverse(o=>{if(o.isMesh){assets.add(o.geometry);assets.add(o.material);}});
  for(const item of assets)item.addEventListener('dispose',()=>disposed.push(item));
  foot.dispose();
  assert.equal(group.parent,null);assert.equal(disposed.length,assets.size);
  assert.equal(new Set(disposed).size,assets.size);
});

const output=existsSync(built)?dirname(built):fileURLToPath(new URL('../generated/',import.meta.url));
for(const module of ['orbit_core.js','orbit_core_plain.js']){
  test(module+' · one real deck step, no clock or fuel change, and no passage through the closed Gateway',async t=>{
    visit.reset();t.after(()=>{setLift(HALL.floor,1,0);visit.reset();});
    const core=await vessel(resolve(output,module));
    start(core,SCENE.deck);
    const flight=[core.hash(),core.s.t,core.s.prop];
    const w=new WalkCore(core.m),o=w.reset(PLACE.craft);
    const land=new LandTeller(w,withVisit(withDeck(new OpenSolids())));
    land.round(o.s,o.c,Infinity);w.step(0);
    const {v,hold,release,frame,L,foot}=rig(t,{core:w,land,look:{heading:o.heading,pitch:0},
      step14(ds,dc,commit){return move14(this,visit,null,ds,dc,commit);}});
    const startPose={...o},hash=w.hash();
    const h=hold();
    assert(h.ready,JSON.stringify(h));
    assert.deepEqual(o,startPose);assert.equal(w.hash(),hash);
    release();near(o.s-startPose.s,h.ds);near(o.c-startPose.c,h.dc);
    near(o.h,h.h);near(o.t,startPose.t);near(o.heading,startPose.heading);
    assert(o.ground&&!o.aboard&&!o.jumps&&!o.speed);
    assert.deepEqual(v.prev,v.cur);assert.deepEqual(v.cur,o);
    assert.notEqual(w.hash(),hash);
    const approach=world(CAR.x,CAR.front-1.5);
    const place=p=>{
      v.land=new LandTeller(w,withVisit(withDeck(new OpenSolids())));
      v.land.round(p.s,p.c,Infinity);
      assert(w.put(p.s,p.c));v.look.heading=Math.PI/2;
      L.ray.pos[0]=0;frame();
    };
    // The exact same stroke is possible when the car is downstairs.
    setLift(HALL.floor,1,0);place(approach);
    const open=hold();assert(open.ready,JSON.stringify(open));
    assert(open.dc>2.5);near(open.ds,0);
    setLift(VIEW.floor,0,1);
    v.land=new LandTeller(w,withVisit(withDeck(new OpenSolids())));
    v.land.round(o.s,o.c,Infinity);
    const before=w.hash();release();
    assert.equal(w.hash(),before);near(o.c,approach.c);
    assert(!foot.marker.group.visible);
    const closed=hold();assert(!closed.ready&&!closed.valid);release();
    assert.equal(w.hash(),before);
    const outer=world(-4,HALL.front-1.5);
    place(outer);
    const obstacle=w.hash();
    assert.equal(hold().label,'Path blocked');release();assert.equal(w.hash(),obstacle);
    assert.equal(v.step14(0,3,true),null);
    // Demonstrate a free destination on the far side of the wall.
    assert(w.put(outer.s,outer.c+3));
    const a=.29,s=DECK_ANGLE*RF+Math.sin(a)*FENCE.r,c=Math.cos(a)*FENCE.r;
    place({s,c:c-1.9});
    const fence=w.hash();
    assert.equal(v.step14(0,3.8,true),null);
    assert.equal(w.hash(),fence);
    assert(w.put(s,c+1.9));
    assert.deepEqual([core.hash(),core.s.t,core.s.prop],flight);
    t.diagnostic(JSON.stringify({module,step:h.range,flight,time:o.t,gateway:[GATEWAY.s,GATEWAY.c]}));
  });

  test(module+' · missing tiles, narrow obstructions, low ceilings, wet patches and unsupported drops',async()=>{
    const core=await vessel(resolve(output,module));
    start(core,SCENE.deck);
    const w=new WalkCore(core.m);w.reset(PLACE.craft);
    const v={core:w,on:true,look:{heading:0}};
    const flat={groundAt:()=>0,wetAt:()=>-5,solids:()=>[]};
    for(const [i,c] of [[86,5],[215,113]]){
      const edge=i*TILE_S;
      v.land=new LandTeller(w,flat,0);
      v.land.round(edge-.75,c);
      assert(w.put(edge-.75,c));
      const before=w.hash();
      assert.equal(move14(v,null,null,2,0,true),null,'unloaded destination tile '+i);
      assert.equal(w.hash(),before);
      v.land.round(edge+1.25,c);
      assert(move14(v,null,null,2,0,false));
      // Expel only the start tile by reusing its native cache slot.
      v.land.round(edge-.75+7*TILE_S,c);
      assert.equal(move14(v,null,null,2,0,true),null,'unloaded start tile '+i);
    }
    const s=5700,c=172;
    const barrier=(start,end,h1,h0=0)=>({s:s+(start+end)/2,c,l:end-start,w:3,h0,h1});
    const cases=[
      ['thin angled fence',{solids:()=>[{...barrier(1.91,1.93,1.5),turn:.28}]}],
      ['grazing post',{solids:()=>[{s:s+1.94,c:c+.345,r:.05,h0:0,h1:2}]}],
      ['low lintel',{solids:()=>[barrier(1.4,1.7,2.4,1.79)]}],
      ['step then drop',{solids:()=>[barrier(.45,1.6,.47),barrier(1.6,2.85,.94)]}],
      ['water',{wetAt:x=>1-Math.abs(x-s-1.9)}],
    ];
    for(const [label,features] of cases){
      v.land=new LandTeller(w,{...flat,...features},1);
      v.land.round(s,c,Infinity);assert(w.put(s,c),label);
      assert(move14(v,null,null,-2,0,false),'unblocked control '+label);
      const before=w.hash();
      assert.equal(move14(v,null,null,3.8,0,false),null,label);
      assert.equal(move14(v,null,null,3.8,0,true),null,label);
      assert.equal(w.hash(),before,label);
      assert(w.put(s+3.8,c),'free far end '+label);
    }
  });
}
