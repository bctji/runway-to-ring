// Host-free controller and display checks with the actual Web 21 pilot modules,
// Web 23 plant, mesh ray transforms and an instrument canvas. No graphics device.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from 'three';
import {create21} from '../src/moon21.js';
import {act23,create23,step23,snapshot23} from '../src/hab23.js';
import {PANEL,seatOrigin,xrButtons} from '../src/xr-seat.js';
import {MoonUI21} from '../src/moon-ui21.js';
import {MoonDesk21} from '../src/moon-ui21-desktop.js';
import {frame21,hit21,tile21} from '../src/moon-ui21-xr.js';
import {controls23,tile23} from '../src/cabin-ui23.js';

function surface(){
  const g={text:[],clearRect(){this.text=[];},fillText(str,x,y,w){
    assert(str&&typeof str==='string'&&!/undefined|NaN|Infinity/.test(str));
    assert([x,y,w].every(Number.isFinite)&&w>0);this.text.push(str);
  }};
  for(const k of ['fill','fillRect','roundRect','stroke','beginPath','closePath','arc','moveTo','lineTo'])g[k]=()=>{};
  return {getContext:()=>g};
}
function hand(k){
  const pos=[k==='left'?-.24:.24,-.26,-.32],quat=[0,0,0,1];
  const buttons=Array.from({length:6},()=>({pressed:false,value:0}));
  const gamepad={buttons,axes:[0,0,0,0]};
  return {pos,quat,ray:{pos,quat},source:{handedness:k,gamepad},buttons,
    sample(){Object.assign(this,xrButtons(gamepad));this.rawSqueeze=this.squeeze;}};
}
function aim(h,id,frame){
  const b=tile23(id)||tile21(id);
  const x=PANEL.x+((b.x+b.w/2)/PANEL.pixelsX-.5)*PANEL.width;
  const y=PANEL.y+(.5-(b.y+b.h/2)/PANEL.pixelsY)*PANEL.height;
  const p=new Vector3(x,y,PANEL.z).applyAxisAngle(new Vector3(0,1,0),-frame.yaw).add(new Vector3(...frame.pos));
  const d=p.sub(new Vector3(...h.pos)).normalize();
  h.ray={pos:h.pos,quat:new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),d).toArray()};
}
function fixture(run,immersive=true){
  const original=globalThis.document;
  globalThis.document={createElement:surface,querySelector:()=>null};
  const left=hand('left'),right=hand('right'),p={x:0,y:0,z:0};
  const pose={transform:{position:p,orientation:{...p,w:1}}};
  const xr={active:immersive,pose,origin:seatOrigin(pose.transform),left,right};
  const h=create23(),s=Object.assign(create21(),{
    inspected:true,x:50,z:20,samples:1,picked:['r1'],
    builds:['science','solar','beacon','habitat'].map((id,i)=>({id,x:53,z:38-i*6,y:0,yaw:0}))
  });
  const extras={hab:h,paused:false,panel23:false,nearDoor:true,lang:'en'};
  const events=[];
  let now=0;
  // Confirmation and the clock belong to the host. A panel visit never
  // consumes a cartridge or a second allocation by redrawing a button.
  const ui=new MoonUI21({xr},code=>{
    events.push(code);
    if(code==='menu'||code==='resume'){extras.paused=code==='menu';ui.reset();return;}
    if(!code.startsWith('hab-'))return;
    const id=code.slice(4);
    if(id==='open'){extras.paused=true;extras.panel23=true;return;}
    if(id==='close'){extras.panel23=false;return;}
    if(id==='back'){extras.panel23=false;extras.paused=false;return;}
    if(id==='shift'){step23(h,60);return;}
    if(['dispatch','leak','escape','trip','fail'].includes(id)&&extras.confirm23!==id){
      extras.confirm23=id;
    }else{
      extras.confirm23=null;
      assert(act23(h,id),id);
    }
  });
  function frame(ms=18){
    left.sample();right.sample();
    const cmd=ui.read(s,ms/1000,now+=ms,extras.paused);
    ui.draw(s,null,now,extras);
    return cmd;
  }
  function tap(h,i){
    h.buttons[i].pressed=true;frame();h.buttons[i].pressed=false;frame();
  }
  function select(h,id){aim(h,id,ui.frame);tap(h,0);}
  try{ui.open(s);frame();run({h,s,ui,xr,left,right,events,extras,frame,tap,select});}
  finally{ui.close();if(original)globalThis.document=original;else delete globalThis.document;}
}

test('both rays follow the same rotated in-headset desk, separate from the underlying survey',()=>fixture(r=>{
  const {ui,xr,left,right,frame,tap,select,events}=r;
  xr.pose.transform.position={x:.11,y:-.17,z:.07};
  xr.pose.transform.orientation={x:0,y:-.36,z:0,w:Math.sqrt(1-.36**2)};
  const facing=frame21(xr);
  tap(right,5);assert.deepEqual(events,['menu']);
  assert.equal(ui.frame.yaw,facing.yaw);
  assert(ui.glass.sheet.g.text.includes('Housing'));
  select(left,'open');assert(ui.field.hab.panel);
  assert(ui.glass.sheet.g.text.includes('Homestead One'));
  for(const hand of [left,right])for(const id of controls23){
    aim(hand,id,ui.frame);
    assert.equal(hit21(hand,ui.frame,ui.field.hab).id,'hab-'+id);
  }
  aim(left,'open',ui.frame);frame();
  assert.equal(hit21(left,ui.frame,ui.field.hab).id,'');
  tap(right,5);assert(!ui.field.hab.panel);
  assert(ui.glass.sheet.g.text.includes('Surface controls'));
  tap(right,5);assert(!ui.paused&&ui.glass.strip.mesh.visible);
  assert.deepEqual(events,['menu','hab-open','hab-close','resume']);
}));

test('opening with A and a held trigger cannot buy supplies, bleed air, fire a second command or confirm a fault',()=>fixture(r=>{
  const {h,left,right,frame,events,ui,select}=r;
  const before=snapshot23(h);
  right.buttons[4].pressed=true;frame();assert(ui.field.hab.panel);
  aim(left,'dispatch',ui.frame);left.buttons[0].pressed=true;
  right.buttons[4].pressed=false;frame();frame();
  assert.deepEqual(events,['hab-open']);
  left.buttons[0].pressed=false;frame();left.buttons[0].pressed=true;frame();
  assert(ui.field.hab.buttons.dispatch.confirm);
  assert(ui.glass.sheet.g.text.includes('Confirm'));assert.deepEqual(h,before);
  for(let i=0;i<8;i++)frame();
  assert.deepEqual(events,['hab-open','hab-dispatch']);
  left.buttons[0].pressed=false;frame();
  select(left,'dispatch');assert.equal(h.stock.boosters,2);
  select(right,'dispatch');assert.equal(h.stock.boosters,2);
  assert.deepEqual(events,['hab-open','hab-dispatch','hab-dispatch']);
  select(right,'shift');assert.equal(h.elapsed,60);assert.equal(h.cargo.stage,'landed');
}));

test('airlock HUD reads the actual chamber and the occupied controls retain free look without initiating a jet',()=>fixture(r=>{
  const {h,left,right,frame,ui,select,events,extras,tap}=r;
  tap(right,4);select(right,'commission');
  select(left,'back');assert(!extras.paused);
  step23(h,8);frame(90);assert(h.safe);
  tap(right,4);select(right,'enter');step23(h,3);frame(90);select(left,'back');
  const {strip}=ui.glass;
  assert(strip.g.text.includes('Airlock'));
  assert(strip.g.text.some(line=>line.startsWith('Suit air')&&line.includes(h.lockKPa.toFixed(1)+' kPa')));
  step23(h,3);frame(90);frame();assert.equal(h.where,'inside');
  assert(strip.g.text.includes('Cabin'));
  assert(strip.g.text.some(line=>line.startsWith('Cabin air')));
  tap(left,0);tap(right,3);assert(!events.includes('jump'));assert(!events.includes('jet'));
  right.source.gamepad.axes[2]=.97;assert.equal(frame().snap,Math.PI/6);
  right.source.gamepad.axes[2]=0;left.source.gamepad.axes[3]=-.94;
  assert(frame().forward>.8);
  left.source.gamepad.axes[3]=0;frame();
  tap(right,5);select(right,'open');
  select(right,'trip');select(left,'trip');
  assert(!h.powered);assert(!ui.field.hab.buttons.escape.disabled);
  select(right,'escape');select(right,'escape');
  assert.equal(h.where,'outside');
}));

test('a nearby survey item keeps priority and the loss of a controller never activates even an allowed command',()=>fixture(r=>{
  const {h,s,ui,xr,left,right,frame,tap,events}=r;
  s.rover={x:53,z:20,y:0,yaw:0,power:1,speed:0};
  frame(90);tap(right,4);
  assert.deepEqual(events,['use']);assert.equal(ui.field.primary,'Drive rover');
  tap(right,5);aim(left,'open',ui.frame);
  const old=left.source;left.source={...old};
  left.buttons[0].pressed=true;frame();
  assert.deepEqual(events,['use','menu']);assert(!ui.field.hab.panel);
  xr.right.ray=null;frame();
  assert.equal(ui.pad.lock,'tracking');assert.equal(h.elapsed,0);
}));

test('desktop E, B and Escape preserve ownership and let the host override labels and target without mutating the site',()=>fixture(r=>{
  const {ui,s,h,extras,frame,events}=r;
  const before=structuredClone([h,s]);
  const desk=Object.assign(Object.create(MoonDesk21.prototype),{
    keys:new Set(),node:{hidden:false},paused:false,mode:'walk',send:id=>ui.act(id)
  });
  const key=code=>desk.key({type:'keydown',code,key:code,target:{},stopImmediatePropagation(){},preventDefault(){}});
  key('KeyE');frame();assert(ui.field.hab.panel);
  desk.paused=true;key('KeyB');frame();assert(!ui.field.hab.panel&&ui.paused);
  key('Escape');frame();
  assert.deepEqual(events,['hab-open','hab-close','resume']);
  extras.action23='Inspect the hatch';extras.targetName23='Outer hatch';
  extras.target23={x:s.x+1,z:s.z};extras.lang='es';frame();
  assert.equal(ui.field.primary,'Inspect the hatch');assert.equal(ui.field.title,'Outer hatch');
  assert.equal(ui.field.target.range,'1.0 m');
  desk.paused=false;key('KeyE');assert.equal(events.at(-1),'use');
  ui.act('hab-unknown');ui.act('hab-__proto__');ui.act('hab-shift');assert.equal(events.at(-1),'use');
  assert.deepEqual([h,s],before);
},false));
