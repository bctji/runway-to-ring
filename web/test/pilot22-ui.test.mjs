// CPU-only terminal pilot tests. No display, browser or headset required.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3 as V,Raycaster,Euler} from 'three';
import {create22,action22,describe22,step22} from '../src/pilot22.js';
import {PilotUI22,hit22,tile22,frame22,panelIds22,field22} from '../src/pilot22-ui.js';
import {PilotDesk22} from '../src/pilot22-ui-desktop.js';
import {style22,compact22} from '../src/pilot22-ui-style.js';
import {navigation22} from '../src/pilot22-ui-fields.js';
import {scale22} from '../src/pilot22-ui-plot.js';
import {PANEL,xrButtons,seatOrigin} from '../src/xr-seat.js';
const field=(s,e={})=>field22(s,describe22(s),e);
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' vs '+b);

function controller(handedness){
  const gamepad={connected:true,buttons:Array.from({length:6},()=>({pressed:false,value:0})),axes:[0,0,0,0]};
  const pos=[handedness==='left'?-.13:.27,-.085,-.46];
  const quat=new Quaternion().setFromEuler(new Euler(.33,-.44,-.16,'YXZ')).toArray();
  return {source:{gamepad,handedness},pos,quat,ray:{pos,quat:[0,0,0,1]},
    press(i,v=1){gamepad.buttons[i]={pressed:v>.65,value:v};},
    move(x,y){gamepad.axes=[0,0,x,y];},
    sample(){Object.assign(this,xrButtons(gamepad));this.rawSqueeze=this.squeeze;}};
}
function tracker(){
  const p={x:0,y:0,z:0},pose={transform:{position:p,orientation:{...p,w:1}}};
  return {pose,origin:seatOrigin(pose.transform),left:controller('left'),right:controller('right'),
    readCount:0,active:true,session:{visibilityState:'visible'},ctx:{state:{whole:true}}};
}
function aim(h,id,frame){
  const b=tile22(id);
  const x=PANEL.x+((b.x+b.w/2)/PANEL.pixelsX-.5)*PANEL.width;
  const y=PANEL.y+(.5-(b.y+b.h/2)/PANEL.pixelsY)*PANEL.height;
  const t=new V(x,y,PANEL.z);
  if(frame)t.applyAxisAngle(new V(0,1,0),-frame.yaw).add(new V(...frame.pos));
  h.ray={pos:h.pos,quat:new Quaternion().setFromUnitVectors(new V(0,0,-1),t.sub(new V(...h.pos)).normalize()).toArray()};
}
function rig(options={}){
  const xr=tracker(),s=create22(options),events=[];
  let paused=false,now=0;
  const ui=new PilotUI22({xr},id=>{
    events.push(id);
    if(id==='menu'||id==='resume'){paused=id==='menu';ui.reset();}
    else if(action22(s,id)&&paused){paused=false;ui.reset();}
  });
  ui.open(s);
  function read(ms=20,tick=false,fresh=true){
    now+=ms;if(fresh)xr.readCount++;
    xr.left.sample();xr.right.sample();
    const cmd=ui.read(s,ms/1000,now,paused);
    if(!cmd.paused&&tick)step22(s,cmd,ms/1000);
    ui.draw(s,null,now,{paused,lang:'en',practice:true});
    return cmd;
  }
  function tap(h,i){
    h.press(i);const cmd=read();h.press(i,0);read();return cmd;
  }
  read();
  return {ui,xr,s,read,tap,events,paused:()=>paused};
}

test('pilot sight lines follow the nose with independent target and motion axes',()=>{
  const s=create22({x:-4,z:3,vx:2,vz:-1,yaw:Math.PI/2});
  const before=structuredClone(s),b=navigation22(s);
  close(b.forward,-3);close(b.right,-4);close(b.across,-2);close(b.ahead,-1);
  close(b.range,5);
  const f=field(s,{reserve:2000});
  assert.equal(f.reserve,'2000 kg');
  assert.equal(f.range,'5.0 m');
  assert.match(f.nav.motion,/↓.*←/);
  for(const n of [0,.4,2,4,99,100,210,800,2001])assert(scale22(n)>=Math.max(n,2));
  assert.deepEqual(s,before);
});
test('each language reports live authority, selected versus deployed gear, limits and terminal actions',()=>{
  for(const lang of ['en','zh-Hans','es']){
    const s=create22(),f=field(s,{lang});
    for(const id of panelIds22){
      assert(f.buttons[id].name,id);assert(f.buttons[id].sub,id);
    }
    assert(f.buttons.crew.active&&f.buttons.lift.disabled&&f.buttons.eva.disabled);
    assert.notEqual(f.l.manualHelp,f.l.assistHelp);
    action22(s,'gear');
    assert(!field(s,{lang}).buttons.gear.active);
    step22(s,{},.1);
    assert.match(field(s,{lang}).gear,/↑/);
    for(const reason of ['rock','slope','gear','attitude','sink','drift','dry','hull']){
      const failure=field({...s,mode:'crashed',reason},{lang,canRetry:false});
      assert(failure.status.startsWith(failure.l.crashed),reason);
      assert(failure.buttons.crew.disabled&&failure.buttons.retry.disabled);
      if(lang==='zh-Hans')assert.match(failure.status,/\p{Script=Han}/u);
    }
    const lost=field({...s,taken:true,guardLost:true},{lang});
    assert(lost.alert&&lost.buttons.manual.disabled&&!lost.buttons.guard.disabled);
    assert.equal(lost.status,lost.l.unreachable);
    const landed=field(create22({landed:true}),{lang,canLaunch:true,canEVA:true,canContinue:true,confirm:'retry'});
    assert(!landed.buttons.eva.disabled&&!landed.buttons.launch.disabled&&!landed.buttons.lift.disabled);
    assert(landed.buttons.retry.warn&&landed.buttons.hover.disabled);
    const departed=field({...s,mode:'departed'},{lang,canContinue:true});
    assert(!departed.buttons.crew.disabled&&!departed.buttons.continue.disabled&&departed.buttons.manual.disabled);
  }
});
test('menu uses non-overlapping physical targets in both hands and off-centre seats',()=>{
  const ids=['center','resume','leave','test',...panelIds22],xr=tracker();
  for(const id of ids){
    const b=tile22(id);
    assert(b.x>=0&&b.x+b.w<=PANEL.pixelsX&&b.y>=0&&b.y+b.h<=PANEL.pixelsY);
    for(const other of ids)if(id!==other){
      const t=tile22(other);
      assert(b.x+b.w<=t.x||t.x+t.w<=b.x||b.y+b.h<=t.y||t.y+t.h<=b.y,id+' vs '+other);
    }
  }
  for(const yaw of [0,-.93,.86]){
    xr.pose.transform.position={x:.07,y:-.08,z:.11};
    xr.pose.transform.orientation={x:0,y:-Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)};
    const frame=frame22(xr);close(frame.yaw,yaw);
    for(const hand of [xr.left,xr.right])for(const id of ids){
      aim(hand,id,frame);assert.equal(hit22(hand,frame).id,id);
    }
  }
});
test('Guard drill is reachable by trigger only in a rehearsal and changes its return label',()=>{
  const {ui,xr,s,events,read,tap,paused}=rig();
  tap(xr.right,5);assert(paused());
  for(const lang of ['en','zh-Hans','es']){
    const practice=field(s,{lang,practice:true}),danger=field(s,{lang,practice:true,kind:'danger'});
    assert.match(practice.buttons.test.name,/44/);
    assert.equal(danger.buttons.test.name,danger.l.normal);
    assert(field(s,{lang,practice:false}).buttons.test.disabled);
  }
  ui.draw(s,null,120,{paused:true,practice:false});ui.act('test');
  assert.deepEqual(events,['menu']);
  read();aim(xr.left,'test',ui.frame);tap(xr.left,0);
  assert.deepEqual(events,['menu','test']);ui.close();
});
test('compact touch geometry preserves sightline and two pad targets at 320 × 550 and other portrait sizes',()=>{
  // This checks the CSS layout budget, not actual browser text measurement.
  const c=compact22;
  assert(style22.includes('(orientation:portrait)'));
  assert(style22.includes('(orientation:landscape)'));
  assert(!style22.includes('undefined'));
  for(const [width,height] of [[320,550],[360,640],[375,667],[412,680],[480,680]]){
    assert(width<=c.maxWidth&&height<=c.maxHeight);
    const room=width-2*c.inset,between=room-2*c.pad;
    assert(between>=76+2*c.gap);
    assert((room-c.gap)/2>145);
    const top=c.inset+c.header+c.gap+c.caption;
    const footer=c.inset+c.pad+2*c.gap+c.actions+c.instrument;
    assert(height-top-footer>=135);
  }
});
test('controller-only menu cannot leak a held trigger, grip, brake or stick across a handover',()=>{
  const {ui,xr,s,tap,read,events,paused}=rig(),l=xr.left,r=xr.right;
  r.press(0);r.press(5);read();
  assert(paused());assert.deepEqual(events,['menu']);
  aim(r,'manual');read();assert.equal(ui.pad.lock,'release');
  r.press(5,0);l.press(1,.19);read();assert.equal(ui.pad.lock,'grips');
  l.press(1,0);l.move(.15,0);read();assert.equal(ui.pad.lock,'sticks');
  r.press(0,0);l.move(0,0);read();
  aim(l,'exit');aim(r,'assist');
  l.press(0);r.press(0);read();
  assert.deepEqual(events,['menu','assist']);assert(!paused());assert.equal(s.pilot,'assist');
  l.press(0,0);r.press(4);l.move(1,0);
  assert(read().paused);assert(!read().brake);
  r.press(0,0);r.press(4,0);l.move(0,0);read();
  l.move(1,0);r.move(-1,-1);r.press(4);
  const cmd=read();assert(cmd.brake);close(cmd.right,1);close(cmd.vertical,1);close(cmd.turn,-1);
  r.press(4,0);l.move(0,0);r.move(0,0);assert(!read().brake);
  tap(l,4);assert.equal(s.gearDown,false);tap(r,3);tap(l,5);
  assert.deepEqual(events.slice(-3),['gear','camera','center']);
  ui.close();ui.close();
});
test('Grab Anywhere takes up the existing command and retains only actual throttle motion across 120 Hz releases',()=>{
  const {s,xr,read,ui}=rig(),l=xr.left,r=xr.right;
  l.press(0);l.press(1);
  assert.equal(read(8,true).throttle,undefined);
  assert.equal(s.pilot,'crew');
  const before=s.throttleCommand;
  l.pos[2]-=.04;
  const next=read(8,true).throttle;
  close(next,before+.04);assert.equal(s.elapsed,0);
  l.press(0,0);l.press(1,0);
  close(read(8,true).throttle,next);
  assert.equal(s.pilot,'manual');close(s.elapsed,.02);close(s.throttleCommand,next);
  assert.equal(read(8,true).throttle,undefined);
  r.press(1);read();
  r.quat=new Quaternion().setFromAxisAngle(new V(1,0,0),.32).multiply(new Quaternion(...r.quat)).toArray();
  assert(read().pitch>0);r.press(1,0);assert.equal(read().pitch,0);
  l.press(1);read();l.pos[2]-=.02;assert(read().throttle>next);
  r.press(5);assert(read().paused);assert.equal(ui.pending,null);
});
test('tracking gaps, session changes and stale poses pause before accepting any input',()=>{
  for(const fail of [
    ({xr})=>{xr.left.source={...xr.left.source};},
    ({xr})=>{xr.right.source.gamepad.connected=false;},
    ({xr})=>{xr.left.press(1,NaN);},
    ({xr})=>{xr.left.move(NaN,0);},
    ({xr})=>{xr.right.ray=null;},
    ({xr})=>{xr.pose.transform.position.x=NaN;},
    ({xr})=>{xr.session.visibilityState='hidden';},
    ({xr})=>{xr.right.emulatedPosition=true;},
    ({xr})=>{xr.ctx.state.held=true;}
  ]){
    const h=rig();h.xr.left.press(4);fail(h);
    assert(h.read().paused&&h.paused());h.read();assert.deepEqual(h.events,['menu']);
  }
  const a=rig();assert(a.read(600).paused);assert.deepEqual(a.events,['menu']);
  const b=rig();assert(b.read(20,false,false).paused);assert.deepEqual(b.events,['menu']);
});
function desktop(run){
  const old=globalThis.document;
  globalThis.document={querySelector:()=>null};
  const s=create22(),events=[];
  const pad={firstChild:{style:{}},getBoundingClientRect:()=>({left:0,top:0,width:100,height:100})};
  const desk=Object.assign(Object.create(PilotDesk22.prototype),{
    keys:new Set(),pointers:new Map(),node:{hidden:false,setPointerCapture(){},setAttribute(){}},
    ui:{move:pad,lift:pad},send:id=>{events.push(id);action22(s,id);}
  });
  const read=(paused=false)=>desk.read(s,.02,paused);read();
  const key=(code,type='keydown',repeat=false)=>desk.key({type,code,key:code,repeat,target:{},
    stopImmediatePropagation(){},preventDefault(){}});
  const pointer=(pointerId,id,clientX,clientY)=>({pointerId,clientX,clientY,button:0,pointerType:'touch',
    target:{closest:k=>k==='button'&&id==='brake'?{dataset:{pilot22:id}}:k==='[data-pad]'&&id?{dataset:{pad:id}}:null},
    stopPropagation(){},preventDefault(){}});
  try{run({s,desk,events,key,pointer,read});}
  finally{if(old)globalThis.document=old;else delete globalThis.document;}
}
test('keyboard shortcuts are rising edges, trimmed controls release and pause neutralizes thrust',()=>desktop(({s,desk,key,events,read})=>{
  key('KeyM');key('KeyG');key('KeyG','keydown',true);key('KeyW');key('KeyF');key('KeyQ');
  key('ArrowDown');key('ArrowLeft');key('Space');key('ShiftLeft');
  const c=read();
  assert.deepEqual(events,['manual','gear']);assert.equal(s.pilot,'manual');
  assert(c.brake);close(c.forward,.25);close(c.vertical,-.25);close(c.turn,-.25);
  close(c.pitch,.25);close(c.roll,-.25);
  desk.throttle=.1;close(read().throttle,.1);assert.equal(read().throttle,undefined);
  key('Space','keyup');assert(!read().brake);
  assert(read(true).paused);key('KeyG');assert.deepEqual(events,['manual','gear']);
  key('KeyB');assert.equal(events.at(-1),'resume');
  const resumed=read();assert(!resumed.brake);close(resumed.vertical,0);close(resumed.forward,0);
}));
test('touch supports two simultaneous thumb pads, tilt and brake with independent release',()=>desktop(({desk,pointer,read})=>{
  const left=pointer(1,'move',50,0),right=pointer(2,'lift',50,100),brake=pointer(3,'brake',10,50);
  desk.down(left);desk.down(right);desk.down(brake);desk.down(pointer(4,'',0,0));desk.drag(pointer(4,'',60,60));
  const c=read();assert(c.brake&&c.pitch>0&&c.roll>0);close(c.forward,1);close(c.vertical,-1);
  desk.up(right);desk.up(brake);assert(!read().brake);close(read().vertical,0);close(read().forward,1);
  desk.reset();close(read().roll,0);close(read().pitch,0);
}));
test('the keyboard descent cue lands with Guard off while untrimmed descent loses the ship',()=>desktop(({s,key,read})=>{
  function run(fine){
    Object.assign(s,create22({x:0,y:8,z:0,throttle:.1,pilot:'assist',guard:false}));
    read();
    if(fine)key('ShiftLeft');
    key('KeyF');
    for(let i=0;i<420&&s.mode==='flying';i++)step22(s,read(),.02);
    key('KeyF','keyup');key('ShiftLeft','keyup');
    assert(s.contact&&s.spent>0&&!s.taken);
    assert.equal(Math.hypot(s.contact.vx,s.contact.vz)<.1,true);
    return field(s);
  }
  const good=run(true);
  assert(good.landed&&s.contact.sink>.85&&s.contact.sink<1.1);
  assert.match(good.margin,/^0\.\d+ m\/s$/);
  assert.equal(s.vy,0);assert.notEqual(good.vertical,'0.00 m/s');
  const fast=run(false);
  assert(fast.failed&&s.reason==='sink');assert.match(fast.margin,/^-/);
}));
test('a real paired emergency shows predicted Guard branches separately from a measured touchdown',()=>desktop(({s,key,read})=>{
  const o={x:0,y:47,z:0,vy:-16,pilot:'manual',throttle:0,guard:false};
  Object.assign(s,create22(o));read();key('KeyK');assert(s.guard);step22(s,read(),.02);
  const guard=field(s);
  assert(s.taken&&s.guardProof&&!s.contact);
  assert(guard.forecast.includes(guard.l.crashed)&&guard.forecast.includes(guard.l.landed));
  assert(!guard.impact&&guard.buttons.manual.disabled);
  const loss=create22(o);
  for(let i=0;i<200&&loss.mode==='flying';i++)step22(loss,{},.02);
  assert.equal(loss.mode,'crashed');close(loss.contact.elapsed,s.guardProof.loss.contact.elapsed);
  Object.assign(s,create22({...o,y:4,vy:-32,guard:true}));step22(s,read(),.02);
  const limit=field(s);assert(s.guardLost&&limit.status===limit.l.unreachable&&!s.contact);
}));
test('controller-only descent through assist, actual touchdown and a menu-selected powered climb',()=>{
  const {s,read,ui,xr,tap,events}=rig({x:0,y:8,z:0,pilot:'crew',throttle:.1,guard:false});
  xr.right.move(0,.51);
  for(let i=0;i<400&&s.mode==='flying';i++)read(20,true);
  assert.equal(s.mode,'landed');assert.equal(s.pilot,'assist');
  assert(s.spent>0&&s.contact.sink<1.15&&!s.taken);
  const descent=s.spent,stop=s.contact.elapsed;
  xr.right.move(0,0);read();tap(xr.right,5);aim(xr.left,'launch',ui.frame);tap(xr.left,0);
  assert.deepEqual(events,['menu','launch']);assert(s.launchArmed);
  for(let i=0;i<1000&&s.mode==='flying';i++)read(20,true);
  assert.equal(s.mode,'departed');assert(s.gate&&s.spent>descent&&s.gate.elapsed>stop);
  assert.equal(s.previousContact.elapsed,stop);
  assert(!ui.field.buttons.crew.disabled&&ui.field.buttons.manual.disabled);
  ui.close();
});
function surface(){
  const g={words:[],clearRect(){this.words=[];},fillText(str,x,y,w){
    assert([x,y,w].every(Number.isFinite)&&w>0);
    assert.doesNotMatch(str,/NaN|Infinity|undefined/);this.words.push(str);
  }};
  for(const k of ['fill','stroke','moveTo','lineTo','roundRect','fillRect','beginPath','closePath','arc'])g[k]=()=>{};
  return {getContext:()=>g};
}
test('one stereo deck with a tracked wrist, settled texture uploads and clean disposal',()=>{
  const old=globalThis.document;globalThis.document={createElement:surface};
  try{
    const {s,ui,xr}=rig(),base=structuredClone(s),{hands,sheet,strip}=ui.glass;
    const draw=(now,extras={})=>{ui.draw(s,null,now,{lang:'en',practice:true,...extras});ui.group.updateMatrixWorld(true);};
    draw(21);
    assert(strip.g.words.includes('Brake margin'));assert(hands.g.words.includes('Fuel'));
    const pieces=[];ui.group.traverseVisible(o=>{if(o.isMesh)pieces.push(o);});
    assert.equal(pieces.filter(o=>o.material.map).length,2);
    for(const x of [-.032,.032]){
      const eye=new V(x,0,0);
      for(const dx of [-.046,0,.046])for(const dy of [-.025,0,.025]){
        const ray=hands.dial.localToWorld(new V(dx,dy,0)).sub(eye).normalize();
        assert.equal(new Raycaster(eye,ray,.022,2).intersectObjects(pieces,false)[0]?.object,hands.dial);
      }
    }
    const version=strip.map.version;draw(32);assert.equal(strip.map.version,version);
    draw(40,{paused:true,lang:'es'});assert(sheet.g.words.includes('Cabina lunar'));
    assert(!strip.mesh.visible&&hands.left.beam.visible&&hands.right.beam.visible);
    const v=sheet.map.version;draw(160,{paused:true,lang:'es'});assert.equal(sheet.map.version,v);
    aim(xr.right,'assist',ui.frame);draw(175,{paused:true,lang:'es'});assert(sheet.map.version>v);
    draw(180,{paused:true,lang:'zh-Hans'});assert(sheet.g.words.includes('月球驾驶舱'));
    xr.left=null;draw(200);assert(!hands.left.group.visible);assert.deepEqual(s,base);
    const disposed=[];
    for(const t of [hands.map,strip.map,sheet.map])t.addEventListener('dispose',()=>disposed.push(t));
    ui.close();ui.close();assert.equal(disposed.length,3);assert.equal(ui.group.children.length,0);
  }finally{if(old)globalThis.document=old;else delete globalThis.document;}
});
