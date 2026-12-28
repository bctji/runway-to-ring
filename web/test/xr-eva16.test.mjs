// Run against the actual Quest read, hit, release and draw path without a
// headset, GPU or native flight build. The fake host only records intents.
// MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Quaternion,Vector3} from 'three';
import {FootSession11} from '../src/xr-foot11.js';
import {xrButtons,pressEdges} from '../src/xr-seat.js';
import {walkHit11,walkPanel11,walkTargets11,wristPose11} from '../src/xr-walk-panel11.js';
import {USE,WHERE} from '../src/walk-core.js';
import {visit} from '../src/visit-walk.js';

const id=[0,0,0,1],head={position:{x:0,y:0,z:0},orientation:{x:0,y:0,z:0,w:1}};
function controller(side){
  const pos=[side==='left'?-.23:.23,-.25,-.35];
  const gamepad={buttons:Array.from({length:6},()=>({pressed:false,value:0})),axes:[0,0,0,0],connected:true};
  const h={pos,quat:id,ray:{pos:[...pos],quat:id},source:{gamepad,handedness:side},...xrButtons(gamepad)};
  h.button=(i,value)=>Object.assign(gamepad.buttons[i],{pressed:value>.5,value:+value});
  h.stick=(x,y)=>{gamepad.axes=[0,0,x,y];};
  return h;
}
function recorder(){
  const finite=(...n)=>assert(n.every(Number.isFinite),'Invalid geometry');
  return {words:[],colors:new Map(),clearRect(){this.words.length=0;this.colors.clear();},arc:finite,fillRect:finite,roundRect:finite,
    moveTo:finite,lineTo:finite,beginPath(){},closePath(){},fill(){},stroke(){},
    createLinearGradient(){return {addColorStop(){}};},
    fillText(value,...n){finite(...n);assert(!/NaN|Infinity|undefined/.test(value));this.words.push(value);
      this.colors.set(value,this.fillStyle);}};
}
function setup(t,canvas=()=>({getContext:recorder}),session){
  const actions=[],signals=[],extras=[],pulses=[];
  const e={available:true,active:false,canArm:true,canStow:false,grounded:true,failed:false,
    law:'Assisted',protect:true,guard:false,assist:false,guided:false,route:'Launch terrace',eta:20,
    distance:200,bearing:32,vertical:0,speed:0,height:1,fuel:18,air:720,pressure:101325,
    charge:1,heat:0,thrust:0,line:0,tension:0,aim:'',cue:'Rise',note:'',canTarget:true};
  const eva={get active(){return e.active;},get available(){return e.available;},info(){return {...e};},
    control(c){signals.push(c);},neutral(){extras.push('neutral');},
    action(k){
      actions.push(k);
      if(k==='arm'&&e.canArm){e.active=true;e.canStow=true;}
      if(k==='stow'&&e.canStow){e.active=false;v.look.heading=.52;}
      if(k==='guard')e.protect=!e.protect;
      if(k==='law')e.law='Direct';
      if(k==='next')e.route='Across · Scenic';
      if(k==='prev')e.route='Launch terrace';
      if(k==='assist')e.assist=!e.assist;
      if(k==='target')e.guided=!e.guided;
      if(k==='retry')e.failed=false;
      if(k==='release')e.line=0;
      return '';
    }};
  const v={on:true,look:{heading:0,pitch:0},pressed:new Set(),stage:{scene:new Scene()},
    core:{o:{where:WHERE.floor,open:1,s:2643,c:-5,h:0,ground:1,craft:1,craftS:2640,craftC:0,
      eyeX:0,eyeY:0,eyeZ:4998,upTheta:0,heading:0,pressure:101325,breath:1,use:USE.board}},
    step14(){extras.push('teleport');return null;},eva,
    arrival:{ready:true,clock:{duration:55},items:[],action(k){extras.push(k);}}};
  const l=controller('left'),r=controller('right');
  for(const h of [l,r])h.source.gamepad.hapticActuators=[{pulse(){pulses.push(h.source.handedness);}}];
  const xr={session,ctx:{state:{whole:true},walk:{v,visit},core:{s:{t:45}}},pose:{transform:structuredClone(head)},
    left:l,right:r,menu:false,end(){extras.push('leave');}};
  const old=globalThis.document;
  globalThis.document={createElement:canvas};
  try{xr.foot=new FootSession11(xr,0,v);}finally{if(old)globalThis.document=old;else delete globalThis.document;}
  const f=xr.foot;
  t.after(()=>f.dispose());
  let now=0;
  function frame(){
    const edges=h=>{
      const b=xrButtons(h.source.gamepad),next=pressEdges(h,b);
      Object.assign(h,b,{rawSqueeze:b.squeeze});
      return next;
    };
    f.read(edges(l),edges(r),now+=14);
    const c=f.controls(.014);
    f.draw(now,{fwd:[0,0,-1],right:[1,0,0],lean:[0,1,0]});
    return c;
  }
  const click=(h,i)=>{h.button(i,1);const c=frame();h.button(i,0);frame();return c;};
  const aim=(h,idName)=>{
    const m=f.snapshot,s=walkPanel11(m),b=walkTargets11(m).find(b=>b.id===idName&&b.enabled);
    assert(b,'No enabled '+idName+' in '+m.mode);
    const x=s.x+s.width*((b.x+b.w/2)/s.pixelsX-.5),y=s.y+s.height*(.5-(b.y+b.h/2)/s.pixelsY);
    h.ray={pos:[x,y,-.25],quat:id};
    assert.equal(walkHit11(h,m,xr)?.id,idName);
  };
  const select=(k,h=r)=>{aim(h,k);return click(h,0);};
  const menu=()=>click(r,5),pack=()=>{menu();select('pack');};
  const arm=()=>{pack();select('arm');assert(e.active&&!xr.menu);};
  frame();
  return {frame,click,aim,select,menu,pack,arm,l,r,xr,e,f,v,signals,actions,extras,pulses};
}
const inert=c=>assert(!c.fwd&&!c.right&&!c.jump&&!c.use&&!c.run);

test('Both pointers can choose a route. The Pack page stays paused until fully neutral.',t=>{
  const {f,pack,xr,aim,l,r,select,frame,e,signals,actions,extras}=setup(t);
  assert(f.ui.strip.g.words.some(s=>s.includes('Pack flight')));
  pack();
  assert(f.snapshot.pack&&xr.menu&&f.mode==='pause');
  const controls=walkTargets11(f.snapshot);
  for(const b of controls){
    assert(b.h>=80&&b.w>=160);
    if(b.enabled)for(const h of [l,r])aim(h,b.id);
  }
  assert(!controls.find(b=>b.id==='assist').enabled);
  select('next',l);select('law',r);select('guard',l);
  assert.deepEqual(actions,['next','law','guard']);
  assert(f.ui.panel.g.words.includes('Across · Scenic')&&!e.guided&&!e.protect);
  aim(l,'arm');l.button(0,1);inert(frame());
  assert.equal(f.snapshot.pending,'arm');
  r.button(0,.25);l.button(0,0);frame();
  assert(!e.active&&xr.menu);assert.match(f.snapshot.lock,/triggers/);
  r.button(0,0);l.button(1,.21);frame();
  assert.match(f.snapshot.lock,/grips/);
  l.button(1,0);l.stick(.5,0);frame();
  assert.match(f.snapshot.lock,/sticks/);
  l.stick(0,0);r.button(4,1);frame();
  assert(!e.active&&xr.menu);r.button(4,0);inert(frame());
  assert(e.active&&!xr.menu&&!signals.length);
  assert(f.ui.hands.g.words.includes('EVA'));
  assert(f.ui.strip.g.words.includes('Across · Scenic'));
  l.button(0,.55);l.button(1,.55);inert(frame());
  assert.equal(signals.at(-1).lift,0);
  l.button(1,0);inert(frame());assert(signals.at(-1).lift>.4&&signals.at(-1).lift<.6);
  assert(!signals.some(c=>c.fire||c.cut));assert(!extras.includes('teleport'));
});

test('Suit axes remain independent of head pose and suppress use, lift, playback and teleport',t=>{
  const {arm,xr,l,r,frame,f,signals,extras}=setup(t);arm();
  xr.pose.transform.orientation={x:0,y:.70710678,z:0,w:.70710678};
  l.stick(0,-1);r.stick(.75,-.8);l.button(3,1);l.button(4,1);r.button(4,1);
  for(let i=0;i<5;i++){
    inert(frame());const c=signals.at(-1);
    assert(c.brake&&c.yaw>.5&&c.pitch<-.6);assert.equal(c.cut,i===0);
    assert.equal(c.forward,1);assert(c.side===0);assert(!c.fire);
  }
  assert.equal(f.mode,'walk');assert(!f.snapshot.hop&&!f.aim.busy);
  assert(!extras.some(k=>k!=='neutral'));
});

test('Fire, release before reeling, pay out and cut are mutually coherent. Capture pulses once.',t=>{
  const {arm,l,r,e,frame,signals,pulses,xr,f}=setup(t);arm();
  const w=wristPose11(l),direction=new Vector3(...w.pos).sub(new Vector3(...r.ray.pos)).normalize();
  r.ray.quat=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),direction).toArray();
  assert(!walkHit11(r,f.snapshot,xr));
  r.button(0,1);frame();assert(signals.at(-1).fire);
  e.line=8;e.tension=180;
  for(let i=0;i<10;i++){frame();assert.equal(signals.at(-1).reel,0);}
  assert.equal(signals.filter(c=>c.fire).length,1);
  assert.deepEqual(pulses,['right']);
  r.button(0,0);frame();r.button(0,.7);frame();
  assert(signals.at(-1).reel>.6&&signals.at(-1).reel<.8);
  r.button(1,1);frame();assert(!f.snapshot.rolling);
  l.button(4,1);frame();assert.equal(signals.at(-1).reel,-1);
  e.guard=true;r.button(4,1);inert(frame());
  assert(signals.at(-1).cut&&!signals.at(-1).reel);
  assert.deepEqual(pulses,['right','left']);
  r.button(0,0);frame();assert(!f.snapshot.rolling);
  r.button(1,0);r.button(4,0);l.button(4,0);frame();
  e.line=0;r.button(1,1);frame();
  assert(f.snapshot.rolling&&!signals.at(-1).ray);
  const q=new Quaternion().setFromAxisAngle(new Vector3(0,0,-1),.7);
  r.quat=q.toArray();r.button(0,1);frame();
  assert(signals.at(-1).roll>.8&&!signals.at(-1).fire);
  r.button(1,0);frame();assert(!signals.at(-1).fire);
  r.button(0,0);frame();r.button(0,1);frame();assert(signals.at(-1).fire);
});

test('Tracking interruption freezes commands and an old trigger cannot resume or hit a ladder',t=>{
  const {f,arm,xr,r,l,e,frame,menu,aim,click,v,signals,actions,select}=setup(t);
  arm();r.button(0,1);frame();e.line=11;
  const prior=signals.length,ray=r.ray;r.ray=null;frame();
  assert(xr.menu&&f.mode==='pause'&&f.snapshot.pack);
  assert.equal(signals.length,prior);assert.equal(e.line,11);
  r.ray=ray;frame();assert(xr.menu);menu();assert(xr.menu);
  r.button(0,0);frame();assert(!xr.menu);
  frame();assert(!signals.at(-1).fire&&!signals.at(-1).reel);
  menu();select('release');assert.equal(e.line,0);assert(!xr.menu);menu();
  aim(r,'stow');r.button(0,1);frame();r.button(4,1);r.button(0,0);inert(frame());
  assert(xr.menu&&e.active);r.button(4,0);inert(frame());
  assert(!xr.menu&&!e.active);assert.equal(v.look.heading,.52);
  assert.deepEqual(actions,['arm','release','stow']);
  inert(frame());assert(click(r,4).use);click(l,4);assert.equal(f.mode,'watch');
});

test('Pilot must choose automatic burns separately. Off stays paused, flight failure opens Retry.',t=>{
  const {arm,f,e,menu,select,frame,xr}=setup(t);arm();
  menu();select('target');assert(e.guided&&!e.assist&&xr.menu);
  select('assist');assert(e.assist&&!xr.menu);
  e.grounded=e.canStow=false;
  menu();select('assist');assert(!e.assist&&xr.menu);
  assert(!walkTargets11(f.snapshot).find(b=>b.id==='stow').enabled);
  select('resume');assert(!xr.menu);e.failed=true;frame();
  assert(xr.menu&&f.ui.panel.g.words.includes('Retry'));
  menu();assert(xr.menu);select('retry');assert(!e.failed&&!xr.menu);
});

test('Swapping controllers or canceling the pending selection cannot arm the pack',t=>{
  const {pack,e,r,frame,aim,f,menu,actions}=setup(t);
  pack();aim(r,'arm');r.button(0,1);frame();menu();r.button(0,0);frame();
  assert(!e.active&&!f.snapshot.pending);aim(r,'arm');r.button(0,1);frame();
  r.source={...r.source};r.button(0,0);frame();
  assert(!e.active&&!f.snapshot.pending&&f.mode==='pause');
  assert(!actions.length);
});

test('Sideways pause turns the sheet and both ray targets without moving the headset or suit',t=>{
  const {arm,xr,f,l,r,menu,frame,v,click}=setup(t);arm();
  const origin=xr.origin,heading=v.look.heading;
  xr.pose.transform.orientation={x:0,y:-Math.SQRT1_2,z:0,w:Math.SQRT1_2};
  menu();
  const m=f.snapshot,s=walkPanel11(m),sheet=f.ui.panel.mesh;
  assert(Math.abs(s.yaw-Math.PI/2)<1e-7&&Math.abs(s.x-1.2)<1e-7);
  assert.equal(xr.origin,origin);assert.equal(v.look.heading,heading);
  for(const h of [l,r]){
    for(const b of walkTargets11(m).filter(b=>b.enabled)){
      const point=sheet.localToWorld(new Vector3(((b.x+b.w/2)/s.pixelsX-.5)*s.width,
        (.5-(b.y+b.h/2)/s.pixelsY)*s.height,0));
      const aim=point.sub(new Vector3(...h.pos)).normalize();
      h.ray={pos:h.pos,quat:new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),aim).toArray()};
      assert.equal(walkHit11(h,m,xr)?.id,b.id);
    }
  }
  xr.pose.transform.orientation=head.orientation;frame();
  assert.equal(f.snapshot.panelYaw,s.yaw);
  click(l,5);assert.equal(f.snapshot.panelYaw,0);assert(xr.menu);
  menu();assert(!xr.menu);assert.equal(v.look.heading,heading);
});

test('Landing restores walking, rearming retains reserves and fresh controls, and the wrist separates vacuum from suit air',t=>{
  const {arm,menu,select,f,e,r,frame,signals,actions}=setup(t);arm();
  e.pressure=0;e.air=411;e.fuel=7.6;e.charge=.83;e.grounded=e.canStow=false;
  e.estimate={arrivalKg:3.2,reserveKg:.7};e.assist=e.guided=true;
  frame();
  const wrist=f.ui.hands.g.words;
  for(const s of ['Vacuum','6:51','7.6','83%','AUTO'])assert(wrist.includes(s),s);
  assert(!wrist.includes('THIN AIR'));
  assert(f.ui.strip.g.words.includes('Stick to take over'));
  menu();assert(f.ui.panel.g.words.some(s=>s.includes('3.20 kg')&&s.includes('0.70 kg')));
  select('assist');
  e.grounded=e.canStow=true;frame();select('stow',r);
  arm();frame();
  assert.deepEqual(actions,['arm','assist','stow','arm']);
  assert(!signals.some(c=>c.fire||c.lift||c.brake));
  for(const s of ['6:51','7.6','83%'])assert(f.ui.hands.g.words.includes(s),s);
});

test('Grab Anywhere starts neutral at any seated reach, replaces all translation and preserves brake',t=>{
  const {pack,menu,select,f,l,r,xr,frame,signals}=setup(t);
  const last=()=>signals.at(-1);
  const idle=()=>assert(!last().forward&&!last().side&&!last().lift);
  pack();assert(!f.snapshot.grab&&!f.snapshot.stickRoll);
  select('grab',l);assert(f.snapshot.grab&&xr.menu);
  assert(f.ui.panel.g.words.includes('Hold and move in 3D'));
  select('arm',r);assert(f.ui.strip.g.words.includes('L grip · Raise hand'));
  l.stick(.7,-.4);l.button(0,1);inert(frame());idle();
  l.pos=[-.44,-.29,-.26];l.button(1,.72);frame();idle();
  l.pos[0]+=.012;frame();idle();assert(f.snapshot.grabbing);
  assert(f.ui.hands.g.words.includes('Release to reset'));
  xr.pose.transform.orientation={x:0,y:.70710678,z:0,w:.70710678};
  l.pos=[-.44,-.11,-.26];frame();
  assert(last().lift>.999&&!last().side&&!last().forward);
  l.pos=[-.30,-.42,-.44];l.button(3,1);frame();
  const c=last();
  assert(c.brake&&c.side>0&&c.lift<0&&c.forward>0);
  assert(Math.abs(Math.hypot(c.side,c.lift,c.forward)-1)<1e-6);
  l.button(1,0);frame();idle();assert(!f.snapshot.grabbing);
  l.button(3,0);l.button(0,0);l.stick(0,0);
  l.pos=[-.14,.03,-.18];l.button(1,1);frame();idle();
  l.pos[2]-=.1;frame();assert(last().forward>.4&&last().forward<.6);
  xr.pose.transform.orientation=head.orientation;
  menu();assert(!f.snapshot.grabbing);l.button(1,0);frame();
  select('grab');select('resume');l.button(0,1);frame();
  assert.equal(last().lift,1);
});

test('Grip + stick changes horizontal authority only after centering. Trigger-first still owns the shot.',t=>{
  const {pack,select,f,r,frame,signals}=setup(t),last=()=>signals.at(-1);
  pack();select('roll');assert(f.snapshot.stickRoll);select('arm');
  r.stick(.9,.7);frame();assert(last().yaw>.8&&!last().roll);
  r.button(1,1);frame();
  assert(!last().yaw&&!last().roll&&last().pitch>.5&&!last().ray);
  assert(f.ui.strip.g.words.includes('Center right stick'));
  r.stick(0,0);frame();
  assert(f.ui.strip.g.words.includes('R stick · Left / right'));
  assert(f.ui.hands.g.words.includes('R stick · Roll'));
  r.quat=[0,0,.70710678,.70710678];frame();assert(!last().roll);
  r.stick(-1,.6);frame();assert(last().roll===-1&&!last().yaw&&last().pitch>.45);
  r.button(1,0);frame();assert(!last().roll&&!last().yaw);
  r.stick(0,0);frame();r.stick(-1,0);frame();assert.equal(last().yaw,-1);
  r.button(0,1);frame();assert(last().fire);
  r.button(1,1);frame();assert(!f.snapshot.rolling&&!last().roll&&last().ray);
  r.button(0,0);frame();assert(!f.snapshot.rolling);
  r.button(1,0);frame();assert.equal(signals.filter(c=>c.fire).length,1);
});

test('A blocked return or failed fuel reserve is amber. Fresh feedback and tracking supersede forecasts.',t=>{
  const {arm,menu,frame,f,e,l,select}=setup(t);arm();
  e.planNote='100 s · 10.4 kg estimated · No return';e.planBlocked=true;
  e.note='Ready';e.estimate={arrivalKg:2.5,reserveKg:.9};
  menu();
  const {g}=f.ui.panel;
  assert.equal(g.colors.get(e.planNote),'#ffce7a');
  e.planBlocked=false;frame();assert.equal(g.colors.get(e.planNote),'#7cf1d6');
  e.planNote='';e.estimate.arrivalKg=.03;frame();
  const warning=g.words.find(w=>w.startsWith('Below reserve'));
  assert(warning&&g.colors.get(warning)==='#ffce7a');
  e.planNote='Landing reserve insufficient';e.planBlocked=true;frame();
  assert(g.words.includes(e.planNote));
  select('grab');assert(!g.words.includes(e.planNote));
  assert(g.words.some(w=>w.startsWith('Grab anywhere.')));
  l.stick(0,.6);frame();assert(g.words.includes('Center both sticks'));
  assert(!g.words.some(w=>w.startsWith('Grab anywhere.')));
});

test('Pack layout choices survive another walk in the same immersive session only',t=>{
  const session={};
  const first=setup(t,undefined,session);
  first.pack();first.select('grab');first.select('roll');
  first.select('arm');first.menu();first.select('stow');
  assert(first.f.snapshot.stickRoll&&first.f.snapshot.grab);
  first.f.dispose();
  const next=setup(t,undefined,session);next.pack();
  assert(next.f.snapshot.stickRoll&&next.f.snapshot.grab);
  const fresh=setup(t,undefined,{});fresh.pack();
  assert(!fresh.f.snapshot.stickRoll&&!fresh.f.snapshot.grab);
});

test('Recentering forgets a hand offset and requires both grips to open before a new drag',t=>{
  const {pack,select,l,r,frame,click,f,signals}=setup(t);
  pack();select('grab');select('roll');select('arm');
  l.button(1,1);r.button(1,1);frame();l.pos[1]+=.14;frame();
  assert(signals.at(-1).lift>.6);
  click(l,5);assert(!f.snapshot.grabbing&&!f.snapshot.rolling&&f.snapshot.waiting);
  const n=signals.length;
  l.button(1,0);frame();l.pos[1]-=.24;frame();
  assert.equal(signals.length,n);r.button(1,0);frame();
  l.button(1,1);frame();
  assert(f.snapshot.grabbing&&!signals.at(-1).lift);
  assert(f.snapshot.grab&&f.snapshot.stickRoll);
});
