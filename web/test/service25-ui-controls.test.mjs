// Controller-only samples and real Three geometry. CPU fixtures never install
// the exercise, select a scenario for the player or modify a live aircraft.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Quaternion,Euler} from 'three';
import {PANEL,xrButtons,seatOrigin} from '../src/xr-seat.js';
import {frame21} from '../src/moon-ui21-xr.js';
import {point25} from '../src/advice25-ui-controls.js';
import {ServiceUI25,tile25} from '../src/service25-ui.js';
import {ServiceDesk25} from '../src/service25-ui-desktop.js';
import {stick25} from '../src/service25-ui-controls.js';
import {cases25,tools25} from '../src/service25-ui-fields.js';
import {createTech25,commandTech25,stepTech25,observeTech25} from '../src/technician25.js';

const noop=()=>{};
function canvas(){
  const c={width:0,height:0};
  const g={words:[],clearRect(){this.words.length=0;},
    fillText(s,x,y,w){
      assert(s&&typeof s==='string'&&!/undefined|NaN|Infinity/.test(s));
      assert([x,y,w].every(Number.isFinite)&&w>0&&x>=0&&y>=0&&x<=c.width&&y<=c.height);
      this.words.push(s);
    }};
  for(const k of ['stroke','fill','fillRect','roundRect','moveTo','lineTo','beginPath','closePath','arc'])g[k]=noop;
  c.getContext=()=>g;return c;
}
const pose=()=>({transform:{position:{x:0,y:0,z:0},orientation:{x:0,y:0,z:0,w:1}}});
function controller(handedness){
  const pos=[handedness==='left'?-.25:.25,-.26,-.31],quat=[0,0,0,1];
  const gamepad={buttons:Array.from({length:6},()=>({value:0,pressed:false})),axes:[0,0,0,0]};
  return {pos,quat,source:{handedness,gamepad},ray:{pos,quat},
    press(i,v){gamepad.buttons[i]={pressed:v>.65,value:v};},
    stick(x,y){gamepad.axes[2]=x;gamepad.axes[3]=y;},
    update(){Object.assign(this,xrButtons(gamepad));this.rawSqueeze=this.squeeze;}};
}
function tracker(){
  const t=pose();
  return {active:true,left:controller('left'),right:controller('right'),readCount:0,pose:t,origin:seatOrigin(t.transform),
    session:{visibilityState:'visible'},ctx:{state:{whole:true}}};
}
function aim(h,id,frame){
  const b=tile25(id),x=PANEL.x+((b.x+b.w/2)/PANEL.pixelsX-.5)*PANEL.width;
  const y=PANEL.y+(.5-(b.y+b.h/2)/PANEL.pixelsY)*PANEL.height;
  const p=new Vector3(x,y,PANEL.z).applyAxisAngle(new Vector3(0,1,0),-frame.yaw).add(new Vector3(...frame.pos));
  h.ray={pos:h.pos,quat:new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),p.sub(new Vector3(...h.pos)).normalize()).toArray()};
}
function rig(run,immersive=true){
  const previous=globalThis.document;globalThis.document={createElement:canvas};
  const xr=tracker(),l=xr.left,r=xr.right;xr.active=immersive;
  const events=[],tech=createTech25(),hull={tick:1200,enabled:0,eligible:1,alert:-1,calKits:1,seals:1};
  const state={branch:4,hull,tech:observeTech25(tech),paused:true,lang:'en',camera:'external',allow:()=>true};
  const ui=new ServiceUI25({xr},id=>{
    events.push(id);
    if(id==='resume')state.paused=false;
    if(id==='menu'||id==='interrupt')state.paused=true;
    if(id.startsWith('start-'))Object.assign(hull,{enabled:1,alert:1});
  });
  let now=0;
  function draw(){return ui.draw(state,now);}
  function sample(ms=20){
    now+=ms;l.update();r.update();xr.readCount++;
    const cmd=ui.read(now,ms/1000,state.paused);draw();return cmd;
  }
  function tap(h,i){h.press(i,1);const cmd=sample();h.press(i,0);sample();return cmd;}
  function select(h,id){aim(h,id,ui.pad.frame);tap(h,0);}
  function deploy(actor){
    if(actor===2)commandTech25(tech,'kit');
    assert(commandTech25(tech,actor===1?'drone':'walk'));
    for(let i=0;i<1600;i++){
      state.tech=stepTech25(tech,{},.02);
      if(state.tech.mode==='hold')break;
    }
    assert(state.tech.canScan);
    state.camera=actor===1?'drone':'human';state.paused=false;
    Object.assign(hull,{enabled:1,alert:1});draw();sample();
  }
  try{ui.open();draw();sample();run({xr,l,r,ui,state,hull,events,tech,deploy,draw,sample,tap,select});}
  finally{ui.dispose();if(previous)globalThis.document=previous;else delete globalThis.document;}
}
test('setup and installed layouts are disjoint within each page and reachable by both hands off-axis',()=>rig(({ui,xr,l,r,draw,hull})=>{
  for(const enabled of [0,1])for(const yaw of [0,-.77,.94]){
    hull.enabled=enabled;xr.pose.transform.position={x:.05,y:-.12,z:.04};
    xr.pose.transform.orientation={x:0,y:-Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)};
    ui.reset();draw();
    const frame=frame21(xr);
    for(const id of enabled?tools25:cases25)assert(ui.targets.some(b=>b.id===id));
    for(const id of enabled?cases25:tools25)assert(!ui.targets.some(b=>b.id===id));
    for(const b of ui.targets){
      assert(b.x>=0&&b.x+b.w<=1440&&b.y>=0&&b.y+b.h<=1024);
      for(const a of ui.targets)if(a!==b)assert(b.x+b.w<=a.x||a.x+a.w<=b.x||b.y+b.h<=a.y||a.y+a.h<=b.y);
      for(const h of [l,r]){
        aim(h,b.id,frame);
        const hit=point25(h,frame,ui.targets);
        assert.equal(hit.id,b.disabled?null:b.id);
      }
    }
  }
}));
test('held or conflicting gestures cannot cross profiles, arm an operation or exit the aircraft',()=>rig(({ui,l,r,events,hull,sample,tap,select})=>{
  tap(r,5);assert.deepEqual(events,[]);
  aim(r,'start-blind',ui.pad.frame);l.stick(0,-.6);tap(r,0);assert(!hull.enabled);
  l.stick(0,0);sample();l.press(1,.26);tap(r,0);assert(!hull.enabled);
  l.press(1,0);sample();l.press(0,1);r.press(0,1);sample();assert(!hull.enabled);
  l.press(0,0);r.press(0,0);sample();
  r.press(0,.33);sample();r.press(0,1);sample();
  assert.deepEqual(events,['start-blind']);
  aim(r,'exit',ui.pad.frame);sample();sample();assert.deepEqual(events,['start-blind']);
  r.press(0,0);sample();select(l,'drone');assert.deepEqual(events,['start-blind','drone']);
  ui.choose('start-2');ui.choose('not-a-command');assert.deepEqual(events,['start-blind','drone']);
  tap(r,5);tap(r,5);assert.deepEqual(events.slice(-2),['resume','menu']);
}));
test('single live scan, no repeated request on hold, then deliberate cancellation and menu',()=>rig(({r,ui,events,deploy,sample,tap})=>{
  deploy(1);r.press(0,.4);sample();r.press(0,1);sample();sample();sample();
  assert.deepEqual(events,['scan']);r.press(0,0);sample();
  tap(r,3);assert.equal(events.at(-1),'cancel');
  tap(r,5);assert(ui.field.paused);
}));
test('tracking loss requires both hands, valid rays, fresh counters and a released sample before the next click',()=>{
  for(const damage of [
    a=>{a.l.source={...a.l.source};},a=>{a.r.ray=null;},a=>{a.r.pos[0]=NaN;},
    a=>{a.xr.pose.emulatedPosition=true;},a=>{a.r.source.gamepad.connected=false;},
    a=>{a.r.source.gamepad.buttons[0].value=NaN;},a=>{a.xr.readCount--;},
    a=>{a.xr.session.visibilityState='hidden';}
  ])rig(a=>{
    a.deploy(2);a.r.press(0,1);damage(a);assert(a.sample().paused);assert.deepEqual(a.events,['interrupt']);
    a.sample();a.sample();assert.deepEqual(a.events,['interrupt']);
  });
  rig(a=>{a.deploy(1);a.r.press(0,1);assert(a.sample(600).paused);assert.deepEqual(a.events,['interrupt']);});
});
test('snap hysteresis and hand steering use one local frame while the drone pays only for its accepted steps',()=>rig(({l,r,deploy,sample,tech})=>{
  deploy(1);const saved=structuredClone(tech);
  l.stick(.8,-.8);const move=sample();assert(move.right>.69&&move.forward>.69);
  assert(Math.abs(Math.hypot(move.forward,move.right)-1)<1e-8);l.stick(0,0);
  l.press(0,.7);assert(sample().up>.6);l.press(0,0);l.press(1,1);assert.equal(sample().up,-1);l.press(1,0);
  r.stick(1,0);assert.equal(sample().snap,Math.PI/6);assert.equal(sample().snap,0);
  r.stick(-1,0);assert.equal(sample().snap,0);r.stick(0,0);sample();
  r.press(1,1);sample();
  r.quat=new Quaternion().setFromEuler(new Euler(.18,-.20,0)).toArray();
  const trim=sample();assert(trim.turn>0&&trim.tilt>0);assert.equal(trim.snap,0);
  r.stick(1,0);r.press(1,0);assert.equal(sample().snap,0);
  r.stick(0,0);sample();r.stick(-1,0);assert.equal(sample().snap,-Math.PI/6);
  assert.deepEqual(tech,saved);
  const o=stepTech25(tech,move,.02);assert(o.droneJ<saved.droneJ);
  assert.deepEqual(stick25(.1,.1),{forward:0,right:0});
}));
test('the calibrated scanner follows the measured eye and hides in chase view, on the panel and after disposal',()=>rig(({ui,xr,deploy,draw,state})=>{
  deploy(2);
  const q=ui.glass,ret=q.reticle;
  assert(ret.visible);assert(Math.abs(ret.position.z+state.tech.range)<1e-6);
  const pitch=-.41;
  xr.pose.transform.orientation={x:Math.sin(pitch/2),y:0,z:0,w:Math.cos(pitch/2)};
  draw();assert(ret.position.y<0&&q.bar.mesh.position.y>0);
  state.camera='external';draw();assert(!ret.visible);
  state.paused=true;draw();assert(q.frame.visible&&!q.bar.mesh.visible);
  const textures=[q.panel.map,q.bar.map,ret.material.map,q.hands.map];let count=0;
  for(const texture of textures)texture.addEventListener('dispose',()=>count++);
  ui.close();ui.close();assert.equal(count,4);assert.equal(ui.group.children.length,0);
}));
test('stereo readings repaint once per displayed value, not per eye, and each language has the same data',()=>rig(({ui,state,draw,hull})=>{
  const {panel}=ui.glass;
  const initial=panel.map.version;draw();draw();assert.equal(panel.map.version,initial);
  for(const lang of ['es','zh-Hans','en']){
    state.lang=lang;draw();
    assert(panel.g.words.includes(ui.field.w.choose));
    assert(panel.g.words.includes(ui.field.w.blind));
  }
  hull.enabled=1;hull.alert=1;draw();
  assert(panel.g.words.includes('Warning'));
  assert(!panel.g.words.includes(ui.field.w.pick3));
  const version=panel.map.version;draw();assert.equal(panel.map.version,version);
  state.allow=id=>id!=='kit';draw();assert.equal(panel.map.version,version+1);
}));

test('desktop keyboard ownership and late key releases remain isolated from flight actions',()=>rig(({ui,events,deploy,state,draw,sample})=>{
  function key(code,type='keydown',repeat=false){
    const e={type,key:code,code,repeat,stopImmediatePropagation(){this.stop=true;},preventDefault(){this.prevent=true;}};
    return [ui.fence(e),e];
  }
  key('KeyE');assert.deepEqual(events,[]);
  deploy(1);key('KeyW');key('ArrowRight');key('KeyQ');
  const move=sample();assert.equal(move.forward,1);assert.equal(move.turn,1);assert.equal(move.up,-1);
  key('KeyE');key('KeyE','keydown',true);assert.deepEqual(events,['scan']);
  key('KeyB');draw();assert.equal(events.at(-1),'menu');assert.equal(sample().forward,0);
  key('Escape');draw();assert(!state.paused);
  ui.close();assert(key('KeyW','keyup')[0]);assert(!key('KeyW')[0]);
},false));

test('touch translation, climb and drag are independent, and a view change releases all three',()=>rig(({ui,deploy,state,draw,sample})=>{
  deploy(1);
  const stick={style:{},getBoundingClientRect:()=>({left:0,top:0,width:100,height:100})};
  const desk=Object.assign(Object.create(ServiceDesk25.prototype),{
    owner:ui,root:{hidden:false,setPointerCapture(){}},touch:true,q:()=>stick,
  });
  function p(pointerId,type,clientX,clientY){
    return {pointerId,type,clientX,clientY,button:0,pointerType:'touch',preventDefault(){},stopPropagation(){},
      target:{closest(s){
        if(s==='.s25-stick'&&type==='stick')return stick;
        if(s==='button'&&type.startsWith('Key'))return {dataset:{hold:type}};
        return null;
      }}};
  }
  desk.down(p(1,'stick',50,10));desk.down(p(2,'KeyR',150,0));desk.down(p(3,'look',110,70));
  desk.drag(p(3,'look',170,20));
  const first=sample();assert(first.forward>.99&&first.up===1&&first.snap>0&&first.lookPitch>0);
  const next=sample();assert(next.snap===0&&next.lookPitch===0&&next.forward>.99&&next.up===1);
  desk.up(p(2,'KeyR'));assert.equal(sample().up,0);
  state.camera='external';draw();
  assert.equal(sample().forward,0);assert.equal(ui.keys.pointers.size,0);
},false));

test('a held input crossing a replacement aircraft must be released before any service command',()=>rig(({ui,state,hull,events,sample,tap,r,draw})=>{
  aim(r,'start-1',ui.pad.frame);
  r.press(0,1);state.branch=5;hull.tick=140;draw();
  assert(sample().paused);assert.deepEqual(events,[]);
  r.press(0,0);sample();tap(r,0);assert.deepEqual(events,['start-1']);
  tap(r,5);assert.equal(events.at(-1),'resume');
  r.stick(1,0);hull.tick=20;draw();assert.equal(sample().snap,0);
  assert(!ui.choose('start-0'));
}));
