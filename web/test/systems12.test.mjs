import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ACTION12, gearLabel12, systemCondition12,transferLever12} from '../src/systems12.js';
import {flights12,actionFor12} from '../src/systems-panel12.js';
import {equipmentTiles12} from '../src/xr-systems12.js';
import {VR_MENU,tile,tileAt} from '../src/xr-seat.js';
import {jetsNow,paintAirframe12} from '../src/fx-now.js';
import {ready} from '../../tools/launch07.mjs';
import {SCENE} from '../src/scenes-cards.js';

test('crew handoff does not apply a partial power limit twice',()=>{
 assert.equal(transferLever12({throttle:.45,equipment12:{authority:.5}}),.9);
 assert.equal(transferLever12({throttle:0,equipment12:{authority:0}}),0);
 assert.equal(transferLever12({throttle:.38}),.38);
});
test('VR maps the new subpanel and all eight flights without taking over the seat controls',()=>{
 const ctx={s:{crashed:0},core:{}},rows=equipmentTiles12(ctx);
 assert.equal(rows.length,24);
 assert.equal(VR_MENU[31][0],'systems12');
 const targets=new Set(rows.filter(r=>r.enabled).map(r=>r.id));
 for(const [id] of flights12)assert(targets.has('sys:new-'+id));
 for(let i=3;i<27;i++){
  const b=tile(i);
  assert.equal(tileAt(b.x+b.w*.6,b.y+b.h*.7),i);
 }
 assert.equal(rows.filter(r=>r.enabled&&!r.id.startsWith('sys:new-')).length,1);
});
test('switches issue explicit commands and the cockpit never confirms a lock from an invalid indication',()=>{
 assert.equal(new Set(Object.values(ACTION12)).size,Object.keys(ACTION12).length);
 for(const bit of Object.values(ACTION12))assert.equal(bit&(bit-1),0);
 const o={control:1,authority:1,online:[true,true],sensors:[true,true],legs:[0,1,2].map(()=>({valid:true,locked:true,state:0,pos:1})),fault:0};
 assert.equal(gearLabel12(o),'LOCKED');
 assert.equal(actionFor12('sourceL',o),'isolateL');
 o.fault=1;assert.equal(actionFor12('sourceL',o),'resetL');
 o.legs[1].state=5;o.legs[1].locked=false;
 assert.equal(gearLabel12(o),'LOST');
 o.sensors=[false,false];o.legs.forEach(g=>{g.valid=false});
 assert.equal(gearLabel12(o),'NO DATA');assert.match(systemCondition12(o),/unavailable/);
});
test('each cutoff extinguishes the correct bell, all eight temperature observations reset on classic',()=>{
 for(const bias of [-1,1]){
  const jets=jetsNow({throttle:.5,bias,swivel:0});
  assert.equal(jets.length,2);
  for(const j of jets)assert.equal(j.power,Math.sign(j.p[2])===bias?2:0);
 }
 const u={uSkin12:{value:new Float32Array(8)},uWear12:{value:new Float32Array(8)},uBias12:{value:0}};
 const s={heat:[680,290,1090,360,400,312,336,300],hurt:[0,0,.8,0,0,0,0,0],bias:1};
 paintAirframe12(u,s);assert.deepEqual([...u.uSkin12.value],s.heat);assert.equal(u.uBias12.value,1);
 paintAirframe12(u,null);assert(u.uSkin12.value.every(x=>!x)&&u.uWear12.value.every(x=>!x));assert.equal(u.uBias12.value,0);
});
for(const plain of [false,true])test('station clock, duplicate requests, ordinary resets and service interlocks · '+(plain?'JS':'Wasm'),async()=>{
 const {core:c,hands:h}=await ready({plain});
 assert(c.m._oc_scene(SCENE.deck));c.read();assert(c.equip());
 Object.assign(h,{gear:true,brake:1,throttle:.5});c.controls(h);c.step(10);
 assert(c.m._oc_service_available());
 assert(c.equipmentAction('connect',10));c.step(1);assert(c.systems.ground);
 const hold=c.hash(),seq=c.systems.tick;
 for(let n=0;n<40;n++){c.read();assert(!c.equipmentAction('shortL',10));}
 assert.equal(c.hash(),hold);
 const budget=[...c.systems.source];c.step(100);
 assert.equal(c.systems.tick,seq+100);assert.deepEqual(c.systems.source,budget);
 assert(c.equipmentAction('disconnect'));c.step(300);
 assert(c.systems.source[0]<budget[0]&&c.systems.source[1]<budget[1]);
 assert.equal(c.systems.fault,0);
 assert(!c.equip());c.reset();assert.equal(c.systems,null);assert(!('equipment12' in c.s));
 assert.equal(c.m._oc_scene(SCENE.aerobatics),1);c.read();assert(c.equip());
 assert(!c.m._oc_service_available());
 c.equipmentAction('connect');c.step(1);assert(!c.systems.ground&&c.systems.denied);
});

test('side display power, data link and standby are independent',async()=>{
 const {PanelScreens}=await import('../src/craft-panel.js');
 const {core}=await ready();
 const panel=Object.create(PanelScreens.prototype),labels=[];
 const ctx=new Proxy({},{get:()=>()=>{}});
 Object.assign(panel,{canvas:{width:1200,height:348},texture:{},g:ctx,last:-1e3,
   drive(){labels.push('left');},flight(){labels.push('center');},way(){labels.push('right');},
   text(g,t){if(t==='DATA UNAVAILABLE')labels.push('stale');}});
 const draw=o=>{labels.length=0;panel.update(1,0,core.s,{systems:o});return [...labels];};
 assert.deepEqual(draw(),['left','center','right']);
 const normal={control:1,displays:[true,true],sensors:[true,true],legs:LEGS()};
 function LEGS(){return [0,1,2].map(()=>({valid:true,locked:true,state:0}));}
 assert.deepEqual(draw({...normal,displays:[false,true]}),['center','right']);
 assert.deepEqual(draw({...normal,sensors:[false,true]}),['stale','center','right']);
 assert.deepEqual(draw({...normal,displays:[false,false]}),['center']);
 assert.deepEqual(draw({...normal,control:0,displays:[false,false]}),[]);
});
