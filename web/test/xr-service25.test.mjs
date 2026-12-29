// Fresh gamepad edges through the actual XR flight reader, Copilot and
// service host on a disposable Core. The browser, optics and poses are fixtures.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {Vector4} from 'three';
import {vessel,start} from './city-guard-flight.mjs';
import {aimAt,pose,press,source} from './xr-pilot08-fixture.mjs';
import {SCENE} from '../src/scenes-cards.js';
import {mountSurface17} from '../src/surface17.js';
import {Service25} from '../src/service25-host.js';
import {Coach25} from '../src/coach25.js';
import {XRFlight} from '../src/xr-flight.js';
import {drawPanel08,panel08} from '../src/xr-hud08-draw.js';
import {PANEL,seatOrigin,tile,tileEnabled} from '../src/xr-seat.js';
import {locale,setLocale} from '../src/i18n/registry.js';

const factory=process.env.ORBIT_CORE||fileURLToPath(new URL('../generated/orbit_core.js',import.meta.url));
const noop=()=>{};
const head=()=>({...pose(),views:[-.032,.032].map(x=>({...pose(x),projectionMatrix:
  [1.1,0,0,0,0,1.1,0,0,x*.5,0,-1,-1,0,0,-.08,0]}))});
const canvas=()=>({
  words:[],clearRect:noop,beginPath:noop,roundRect:noop,moveTo:noop,lineTo:noop,arc:noop,
  fill:noop,stroke:noop,createLinearGradient:()=>({addColorStop:noop}),
  fillText(text,x,y,w){this.words.push({text,x,y,w});}
});
function replace(t,obj,key,value){
  const prior=Object.getOwnPropertyDescriptor(obj,key);
  Object.defineProperty(obj,key,{configurable:true,writable:true,value});
  t.after(()=>{if(prior)Object.defineProperty(obj,key,prior);else delete obj[key];});
}
async function seat(t,scene=SCENE.deck){
  const lang=locale();
  t.after(()=>setLocale(lang));
  replace(t,globalThis,'document',{getElementById:()=>null});
  replace(t,globalThis,'location',{search:''});
  const core=await vessel(factory);
  start(core,scene);
  const d=core.depot17||mountSurface17(core);
  core.enableSurface17();
  const actions=[],hands={throttle:.31,gear:true,brake:1,pitch:0,roll:0,yaw:0,tx:0,ty:0,tz:0};
  const c={core,s:core.s,now:0,port17:{d},walk:{v:{on:false}},ring:{},
    input:{hands,commands:[],held:new Set(),pads:{letGo:noop},look:{}},
    state:{whole:true,warp:0,debt:0,view:1},equipment:{begin(n){actions.push('equip');return core.equip(n);}},
    startService25(){actions.push('mount');this.walk.v.on=true;return true;},
    endService25(){actions.push('unmount');this.walk.v.on=false;},
    command(id){assert.fail('unexpected flight command '+id);},
    front:{leave(){assert.fail('departed menu by replacing flight');}}};
  const x=c.xr=new XRFlight(c,{enter(){actions.push('enter');},exit(){actions.push('exit');}});
  const S=c.service25=new Service25(c),A=c.advice25=new Coach25(c);
  t.after(()=>{A.dispose();S.ui.dispose();});
  const l=source('left'),r=source('right');
  const frame={session:{visibilityState:'visible',inputSources:[r,l]},getPose(p){
    this.samples++;return p.lost?null:p;
  }};
  Object.assign(x,{active:true,lastSource:{},pose:head(),session:frame.session});
  x.origin=seatOrigin(x.pose.transform);x.reset('Paused');
  const step=(ms=20)=>{
    c.now+=ms;frame.samples=0;
    const prior=x.readCount;
    x.read(frame,c.now);
    assert.equal(x.readCount,prior+1);
    assert.equal(frame.samples,4,'two grip samples and two rays per input frame');
    x.poll(ms/1000);
    if(x.adviceClosed25)return;
    if(A.active)A.draw(c.now);
    else if(S.active){
      S.advance(ms/1000,c.now);
      if(S.active)S.draw(c.now);
    }
  };
  const tap=(device,button)=>{
    press(device);step();press(device,button);step();press(device);step();
  };
  const choose=(device,id)=>{
    const button=(A.active?A:S).ui.targets.find(t=>t.id===id);
    assert(button&&!button.disabled,'no active target '+id);
    const {x,y,w,h}=button;
    device.targetRaySpace=pose(PANEL.x+((x+w/2)/PANEL.pixelsX-.5)*PANEL.width,
      PANEL.y+(.5-(y+h/2)/PANEL.pixelsY)*PANEL.height,-.25);
    tap(device,0);
  };
  function open(device){
    aimAt(device,'copilot25');tap(device,0);
    assert(A.active&&x.menu&&A.group.visible);
    assert.equal(A.ui.goal,'brief');
  }
  const stamp=()=>({hash:core.hash(),t:core.s.t,prop:core.s.prop,auto:core.s.auto,
    guard:core.guard.on,hull:S.op.readHull(),hands:{...hands},power:S.op.tech.droneJ});
  return {c,x,S,A,r,l,actions,step,tap,choose,open,stamp};
}

test('Copilot uses both tracked hands in three languages on the same parked aircraft',async t=>{
  const {c,x,S,A,r,l,actions,step,tap,choose,open,stamp}=await seat(t);
  const before=stamp(),b=tile(35);
  for(const [lang,name,hand] of [['en','COPILOT',r],['zh-Hans','副驾驶',l],['es','COPILOTO',r]]){
    setLocale(lang);
    const g=canvas(),p=panel08(c,x,'','PILOT');
    assert(p.entries[35].enabled);
    drawPanel08(g,p,[35]);
    const title=g.words.find(w=>w.text===name);
    assert(title&&title.x===b.x+b.w/2&&title.y>b.y&&title.y<b.y+b.h);
    assert(!g.words.some(w=>w.y>=b.y&&w.x<b.x&&w.x+w.w>b.x),'no footer overprint');
    open(hand);
    assert.equal(A.ui.field.lang,lang);
    choose(l,'tab-2');assert.equal(A.ui.goal,'gear');
    choose(r,'tab-4');choose(l,'topic-service');
    assert(!A.ui.field.buttons.service.disabled&&!S.active);
    press(l,1,4);press(r,0,1,3,4);step();
    assert(!x.hands.stick&&!x.hands.lever&&!x.user&&A.active);
    press(l);press(r);step();
    tap(r,5);assert(!A.active&&!S.active&&x.menu);
    assert.deepEqual(stamp(),before);
  }
  assert.deepEqual(actions,[]);
  x.review.mode='list';assert(!tileEnabled('copilot25',c,x));x.review.close();
  x.languagePage=true;assert(!tileEnabled('copilot25',c,x));x.languagePage=false;
  x.systemsPage=true;open(l);tap(r,5);assert(x.systemsPage&&x.menu);
  x.portPage=true;x.systemsPage=false;open(r);tap(r,5);assert(x.portPage&&x.menu);
});

test('17C crew retains the same clock and authority across Y, stale rays, B and a held trigger',async t=>{
  const {c,x,A,r,l,step,tap,choose,open,stamp}=await seat(t,SCENE.runway);
  const before=stamp();assert(before.auto);
  l.targetRaySpace.lost=true;aimAt(r,'copilot25');tap(r,0);
  assert(!A.active&&!x.release25);l.targetRaySpace.lost=false;
  aimAt(r,'copilot25');press(l,1);tap(r,0);assert(!A.active);
  press(l);open(r);choose(l,'tab-4');choose(r,'topic-service');
  assert(A.ui.field.buttons.service.disabled);
  c.input.commands.push('crew');c.input.held.add('x');step();
  assert(!c.input.commands.length&&!c.input.held.size);
  x.pose.transform.position.x=.12;tap(l,5);assert.equal(x.origin.x,.12);
  l.targetRaySpace.lost=true;press(r,5);step();
  l.targetRaySpace.lost=false;step();assert(A.active,'no fresh B after a gap');
  press(r);step();press(r,5);step();assert(!A.active&&x.adviceClosed25&&x.menu);
  aimAt(l,'scene-deck');press(l,0);press(r);step();assert(x.menu&&!x.adviceClosed25);
  press(l);r.gamepad.buttons[1].value=.22;step();press(r,5);step();assert(x.menu);
  r.gamepad.buttons[1].value=0;step();assert(x.menu);
  press(r);step();assert(x.menu&&!x.release25&&c.state.warp===0);
  assert.deepEqual(stamp(),before);
  tap(r,5);assert(!x.menu&&c.state.warp===1);tap(r,5);assert(x.menu&&c.state.warp===0);
  assert.deepEqual(stamp(),before);
});

test('a guided pause cannot promote a controller edge into a camera or pilot command',async t=>{
  const {x,c,l,r,open,tap,step,stamp}=await seat(t,SCENE.approach);
  const before=stamp();
  c.direct07={active:true,j:{phase:'sweep'},ready:true};
  x.systemsPage=true;x.liveView='chase';
  open(l);
  press(r,4);press(l,5);step();step(600);
  assert(c.advice25.active&&x.systemsPage&&x.menu&&c.direct07.ready);
  assert.equal(x.liveView,'chase');
  press(r);press(l);step();tap(r,5);
  assert(x.systemsPage&&x.menu&&c.direct07.ready);
  assert.deepEqual(stamp(),before);
});

test('a deliberate inspection starts paused, samples one clock and loses partial tool work on tracking loss',async t=>{
  const {x,S,A,r,l,step,tap,choose,open,stamp,actions}=await seat(t);
  const before=stamp();
  open(l);choose(r,'tab-4');choose(l,'topic-service');choose(r,'service');
  assert(S.active&&S.paused&&!A.active);
  assert.deepEqual(stamp(),before);assert.deepEqual(actions,['mount']);
  choose(l,'start-2');assert(S.paused);assert.equal(S.op.readHull().tick,before.hull.tick);
  choose(r,'drone');assert.equal(S.camera,'drone');assert(!S.paused);
  for(let i=0;i<58;i++)step(100);
  assert(S.details().tech.canScan);assert.equal(S.op.readHull().tick,before.hull.tick+291);
  tap(r,0);step(100);
  const paid=stamp();assert.equal(paid.hull.spentMs,120);assert(paid.hull.op);
  l.targetRaySpace.lost=true;step();assert(S.paused);
  const halted=stamp();assert.equal(halted.hull.spentMs,120);assert.equal(halted.hull.op,0);
  assert.equal(paid.t,halted.t);assert.equal(paid.power,halted.power);
  press(r,5);l.targetRaySpace.lost=false;step();step();assert(S.paused);
  press(r);step();tap(r,5);assert(!S.paused);tap(r,5);assert(S.paused&&x.menu);
  assert.equal(S.op.readHull().tileReport,0);
  const atRest=stamp();
  assert(A.open('service'));step();assert(A.active&&S.active&&S.paused);
  x.reset('Tracking interrupted',true,'head');step();
  tap(r,5);assert(!A.active&&S.active&&S.paused);
  assert.deepEqual(stamp(),atRest);
  choose(l,'home');for(let i=0;i<58;i++)step(100);
  tap(r,5);assert(S.paused);assert.equal(S.op.tech.actor,0);
  choose(l,'exit');assert(!S.active&&x.menu);
  assert.deepEqual(actions,['mount','equip','unmount']);
  assert.deepEqual(stamp().hands,before.hands);assert(stamp().power<before.power);
});

test('both asymmetric HUD eyes show only Copilot while the service and flight displays are suspended',async t=>{
  const {c,x,S,A,stamp}=await seat(t);
  assert(S.open());S.draw();assert(A.open('service'));
  const before=stamp(),seen=[],old={};
  x.layer={framebuffer:{},getViewport:()=>({x:0,y:0,width:640,height:640})};
  x.target={viewport:new Vector4(),scissor:new Vector4()};
  x.panel={draw(){assert.fail('painted cockpit over Copilot');}};
  c.renderer={getRenderTarget:()=>old,setRenderTargetFramebuffer:noop,clear:noop,clearDepth:noop,
    setRenderTarget(n){this.target=n;},
    render(group,eye){assert.equal(group,A.group);seen.push([eye.position.x,eye.projectionMatrix.elements[8]]);}};
  x.draw(null,[],null,c.now);
  assert.deepEqual(seen,[[-.032,-.016],[.032,.016]]);
  assert.equal(c.renderer.target,old);assert.deepEqual(stamp(),before);
});

test('headset entry, lost focus and exit keep the same protected desktop panel and ship',async t=>{
  const {c,x,A,S,actions,stamp}=await seat(t);
  const events={};
  const ref={addEventListener:noop};
  const session={visibilityState:'visible',requestReferenceSpace:async()=>ref,
    updateRenderState:noop,requestAnimationFrame:noop,addEventListener(name,f){events[name]=f;},
    async end(){events.end();}};
  replace(t,navigator,'xr',{requestSession:async()=>session});
  replace(t,globalThis,'XRWebGLLayer',class {framebufferWidth=1280;framebufferHeight=640;});
  c.renderer={getContext:()=>({}),properties:{remove:noop}};
  x.button={disabled:false};x.active=false;x.session=x.pose=null;
  c.state.view=0;c.state.warp=2;
  assert(x.keepFlight25);
  for(const owner of [A,S]){
    assert(owner.open());owner.draw();
    const before=stamp();
    assert(!owner.ui.field.buttons.enter.disabled);
    document.createElement=()=>({getContext:canvas});
    await x.start();delete document.createElement;
    assert(x.active&&owner.active&&x.menu);
    session.visibilityState='hidden';events.visibilitychange();
    assert(owner.active&&x.menu&&c.state.warp===0);
    session.visibilityState='visible';x.end();owner.draw();
    assert(!x.active&&owner.active&&c.state.warp===0);
    assert.equal(c.state.view,0);assert.deepEqual(stamp(),before);
    assert(owner.close());assert.equal(c.state.warp,0);
  }
  assert.deepEqual(actions,['enter','exit','mount','enter','exit','unmount']);
});
