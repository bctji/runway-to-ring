// CPU-only instrument and desktop input fixtures. The GPU is not sampled.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3 as V,Quaternion,Euler,Raycaster} from 'three';
import {create21,action21,context21,nav21,sites21} from '../src/moon21.js';
import {MoonUI21} from '../src/moon-ui21.js';
import {MoonDesk21} from '../src/moon-ui21-desktop.js';
import {bearing21,field21,panelIds21} from '../src/moon-ui21-fields.js';

function field(s,lang,extras={}){
  return field21(s,{lang,...extras},{nav:nav21(s),home:sites21(s.site).ladder,use:context21(s)});
}
test('range is measured to the actual ladder, positive bearings are right and looking does not steer',()=>{
  const s=create21(),before=structuredClone(s);
  const at=field(s,'en');
  assert.equal(at.clock,'30:00');
  assert.equal(at.ladder.degrees,0);
  assert.equal(at.ladder.metres,3);
  assert(at.target.degrees<0);
  assert.equal(bearing21(s,sites21('near').ladder,-Math.PI/2).degrees,90);
  assert.deepEqual(s,before);
  s.limit=40;s.elapsed=37.4;
  assert.equal(field(s,'en').clock,'00:03');
  s.elapsed=40;assert.equal(field(s,'en').clock,'00:00');
});
test('guidance switches from finding the gold lander to checking supplies at the physical interaction range',()=>{
  const s=create21(),first=field(s,'en');
  assert.equal(first.title,'Supply cache');
  assert.equal(first.primary,'Find supplies');
  assert.equal(action21(s,'use'),false);
  assert.equal(field(s,'en').status,'Turn left 130°   ·   Gold lander   7.8 m');
  Object.assign(s,{x:13,z:-10});
  assert.equal(field(s,'en').primary,'Check supplies');
  assert(action21(s,'use'));
  assert.equal(field(s,'en').primary,'Deploy rover');
  action21(s,'recover');
  assert.equal(field(s,'en').primary,'Board Zero-One');
});
test('all menus and warnings preserve stable ids while language, power, time and local replay change',()=>{
  const s=create21('far');
  for(const lang of ['en','zh-Hans','es']){
    const menu=field(s,lang);
    for(const id of panelIds21){
      assert(menu.buttons[id].name,id);
      assert(menu.buttons[id].sub,id);
    }
    assert(menu.buttons.replay.disabled);
    assert(!field(s,lang,{canReplay:true}).buttons.replay.disabled);
    assert(!field(s,lang,{replaying:true}).buttons.replay.disabled);
    assert.notEqual(field(s,lang,{practice:true,canReplay:true}).buttons.replay.sub,
      field(s,lang,{canReplay:true}).buttons.replay.sub);
    for(const note of ('cache jump jet walk dry recover board timeout reserve low edge impact deploy drive park brake '+
        'battery sample science solar beacon habitat used closer inspect land clear rock grid survey aboard').split(' ')){
      s.note=note;
      const status=field(s,lang).status;
      assert(status,note);
      if(lang==='zh-Hans')assert.match(status,/\p{Script=Han}/u);
      if(lang==='es')assert.doesNotMatch(status,/\p{Script=Han}/u);
    }
    s.note='ready';
    assert.equal(field(s,lang,{saveError:true}).status,menu.labels.saveError);
  }
  s.oxygen=.1;s.heat=.9;s.power=.54;
  const reading=field(s,'es');
  assert.deepEqual(reading.meter.map(m=>m.value),[10,54,100,90]);
  assert(reading.alert&&reading.meter[0].alert&&reading.meter[3].alert);
});

function surface(){
  const g={words:[],clearRect(){this.words=[];},
    fillText(str,x,y,w){
      assert([x,y,w].every(Number.isFinite)&&w>0);
      assert.doesNotMatch(str,/NaN|undefined|Infinity/);
      this.words.push(str);
    }};
  for(const name of ['fill','stroke','moveTo','lineTo','roundRect','fillRect','beginPath','closePath','arc'])g[name]=()=>{};
  return {getContext:()=>g};
}
function hand(side){
  const source={handedness:side,gamepad:{buttons:Array.from({length:6},()=>({pressed:false})),connected:true}};
  return {pos:[side==='left'?-.13:.27,-.085,-.46],quat:new Quaternion().setFromEuler(new Euler(.33,-.44,-.16,'YXZ')).toArray(),
    source,axes:[0,0],ray:{pos:[0,0,0],quat:[0,0,0,1]}};
}
function rig(run){
  const old=globalThis.document;
  globalThis.document={createElement:surface};
  const p={x:0,y:0,z:0};
  const xr={active:true,pose:{transform:{position:p,orientation:{...p,w:1}}},origin:{...p,c:1,s:0},
    left:hand('left'),right:hand('right')};
  const ui=new MoonUI21({xr},()=>assert.fail('No state changes on display'));
  const s=create21();
  const draw=(now,extras={})=>{ui.draw(s,null,now,{lang:'en',...extras});ui.group.updateMatrixWorld(true);};
  try{ui.open(s);draw(0);run({ui,xr,s,draw,glass:ui.glass});}
  finally{ui.close();if(old)globalThis.document=old;else delete globalThis.document;}
}

test('physical tracked dial reads in both eyes, no duplicate displays, panel and glove textures dispose once',()=>rig(({ui,s,glass,draw})=>{
  const {hands,strip,sheet}=glass;
  const pieces=[];ui.group.traverseVisible(o=>{if(o.isMesh)pieces.push(o);});
  assert.equal(pieces.filter(o=>o.material.map).length,2);
  assert(hands.g.words.includes('30:00'));
  assert(hands.g.words.includes('100%'));
  assert(strip.g.words.includes('Supply cache'));
  for(const x of [-.032,.032]){
    const eye=new V(x,0,0);
    for(const dx of [-.046,0,.046])for(const dy of [-.025,0,.025]){
      const direction=hands.dial.localToWorld(new V(dx,dy,0)).sub(eye).normalize();
      const hit=new Raycaster(eye,direction,.022,2).intersectObjects(pieces,false)[0];
      assert(hit?.object===hands.dial);
    }
  }
  const n=hands.map.version,k=strip.map.version;
  draw(17);assert.equal(hands.map.version,n);assert.equal(strip.map.version,k);
  s.oxygen=.47;draw(100);assert(hands.g.words.includes('47%'));
  draw(120,{paused:true,lang:'zh-Hans'});assert(sheet.g.words.includes('月面控制'));
  assert(hands.left.beam.visible&&hands.right.beam.visible&&!strip.mesh.visible);
  const count=sheet.map.version;draw(140,{paused:true,lang:'zh-Hans'});assert.equal(sheet.map.version,count);
  draw(155,{paused:true,lang:'es'});assert(sheet.g.words.includes('Controles lunares'));
  const disposed=[];
  for(const t of [hands.map,strip.map,sheet.map])t.addEventListener('dispose',()=>disposed.push(t));
  ui.close();ui.close();assert.equal(disposed.length,3);assert.equal(ui.group.children.length,0);
  ui.open(s);draw(200);assert.notEqual(ui.glass.hands.map,hands.map);
}));
test('laser tracking and sleep never mutate the suit or a stored replay',()=>rig(({s,draw,xr,glass})=>{
  const base=structuredClone(s);
  draw(75,{paused:true,canReplay:true});
  xr.right.ray=null;xr.left=null;draw(220,{paused:true,canReplay:true});
  assert(!glass.hands.left.group.visible&&!glass.hands.right.beam.visible);
  draw(650,{replaying:true});assert(glass.strip.g.words.includes('Landing replay'));
  assert.deepEqual(s,base);
}));

function desktop(run){
  const old=globalThis.document;globalThis.document={querySelector:()=>null};
  const events=[],s=create21();
  const desk=Object.assign(Object.create(MoonDesk21.prototype),{
    keys:new Set(),pointers:new Map(),pitch:0,lookYaw:0,stick:{style:{}},mode:s.mode,paused:false,
    node:{hidden:false,setPointerCapture(){},setAttribute(){}},send:id=>{events.push(id);action21(s,id);}
  });
  desk.reset();
  const key=(code,type='keydown',repeat=false)=>desk.key({type,code,key:code,repeat,target:{},
    stopImmediatePropagation(){},preventDefault(){}});
  const pointer=(pointerId,kind,clientX,clientY)=>({pointerId,clientX,clientY,button:0,
    target:{closest:selector=>selector==='button'&&kind?{dataset:{eva21:kind}}:null},
    stopPropagation(){},preventDefault(){}});
  try{run({s,desk,key,events,pointer,read:(paused=false)=>desk.read(s,.02,paused)});}
  finally{if(old)globalThis.document=old;else delete globalThis.document;}
}
test('desktop keyboard, drag and hold actions neutralize on mode change and during pause',()=>desktop(({s,desk,key,events,pointer,read})=>{
  key('KeyW');key('ShiftLeft');key('Space');key('Space','keydown',true);
  assert.deepEqual(events,['jump']);
  assert(read().forward===1&&read().fast);
  desk.down(pointer(1,null,100,100));desk.drag(pointer(1,null,180,45));
  const gaze=read();assert(gaze.snap>0&&gaze.pitch>0);assert.equal(read().snap,0);
  desk.up(pointer(1,null,180,45));
  assert(read(true).paused);key('KeyE');key('Space');assert.deepEqual(events,['jump']);
  read();assert.equal(read().forward,0);
  key('KeyJ');assert.equal(s.mode,'jet');assert.equal(read().vertical,0);
  key('Space');assert.equal(read().vertical,1);key('Space','keyup');key('KeyQ');assert.equal(read().vertical,-1);
  key('KeyB');assert.equal(events.at(-1),'menu');
}));
test('multiple touch points arbitrate thrust, joystick, drag and rover brake independently',()=>desktop(({s,desk,read,pointer})=>{
  s.mode='jet';read();
  const stick=pointer(1,null,50,0);
  stick.target.closest=id=>id==='.m21-stick'?{}:null;
  desk.ui={stick:{getBoundingClientRect:()=>({width:100,height:100,left:0,top:0})}};
  desk.down(stick);desk.down(pointer(2,'rise'));desk.down(pointer(3,null,0,0));desk.drag(pointer(3,null,80,0));
  const cmd=read();assert(Math.abs(cmd.forward-1)<1e-10);assert.equal(cmd.vertical,1);assert(cmd.snap>0);
  desk.up(pointer(2));assert.equal(read().vertical,0);assert(Math.abs(read().forward-1)<1e-10);
  desk.up(stick);assert.equal(read().forward,0);
  s.mode='rover';read();
  desk.down(pointer(4,'brake'));desk.down(pointer(5,null,0,0));desk.drag(pointer(5,null,-80,0));
  const rover=read();assert(rover.brake&&rover.lookYaw<0&&rover.turn===0&&rover.snap===0);
  desk.reset();assert(!read().brake);
}));
