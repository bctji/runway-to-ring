// Offline. Controller samples, pointers, seat optics and menu logic are real
// game code. The test uses no browser session, headset or graphics process.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3 as V,Raycaster} from 'three';
import {AdviceUI25} from '../src/advice25-ui.js';
import {fields25,sections25} from '../src/advice25-ui-fields.js';
import {point25,targets25} from '../src/advice25-ui-controls.js';
import {paint25} from '../src/advice25-ui-xr.js';
import {PANEL,xrButtons,seatOrigin} from '../src/xr-seat.js';
import {goals25,snapshot25} from '../src/advice25.js';
import {create22} from '../src/pilot22.js';
import {create21} from '../src/moon21.js';
import {Station23,workshop23} from '../src/station23.js';
import {locale,setLocale} from '../src/i18n/registry.js';

const languages=['en','zh-Hans','es'];
function parked(){
 const s={t:450.5,phase:6,prop:12031,gear:1,throttle:0,auto:0,crashed:0,portRange:4600};
 const core={s,deck:{onDeck:1,pad:1},ret:{phase:0,stopped:0},ground17:{reason:0},ringAir:{open:1},depot17:{stock:4000,open:false,flow:0},
   guard:{on:1,flying:0,hopeless:0,silent:3,saves:0},
   systems:{tick:22525,schema:1,fault:0,authority:1,control:1,cooling:1,feed:[280,279],online:[true,true],battery:.76,
    sensors:[true,true],gear:true,legs:Array.from({length:3},()=>({state:0,valid:true,locked:true,pos:1,force:73500})),
    heat:Array(8).fill(410),equipment:Array(8).fill(340),hurt:Array(8).fill(.2)}};
 return snapshot25({core,blackbox:{tape:{enabled:true,last:22525,count:8,events:[{tick:22524,type:'Power'}]}}});
}
function hand(handedness){
 const pos=[handedness==='left'?-.21:.22,-.18,-.27],quat=[0,0,0,1];
 const buttons=Array.from({length:6},()=>({pressed:false,value:0})),gamepad={buttons,axes:[0,0,0,0],connected:true};
 return {pos,quat,ray:{pos,quat},source:{handedness,gamepad},
   sample(){Object.assign(this,xrButtons(gamepad));this.rawSqueeze=this.squeeze},
   push(i,v=1){buttons[i]={pressed:v>.65,value:v}}};
}
function device(yaw=0){
 const t={position:{x:0,y:0,z:0},orientation:{x:0,y:0,z:0,w:1}},origin=seatOrigin(t);
 t.position={x:.16,y:-.073,z:.18};
 t.orientation={x:0,y:-Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)};
 return {pose:{transform:t},origin,active:true,readCount:0,
  left:hand('left'),right:hand('right'),ctx:{state:{whole:true}},session:{visibilityState:'visible'}};
}
function aim(hand,b,frame){
 const x=PANEL.x+((b.x+b.w/2)/PANEL.pixelsX-.5)*PANEL.width;
 const y=PANEL.y+(.5-(b.y+b.h/2)/PANEL.pixelsY)*PANEL.height;
 const target=new V(x,y,PANEL.z).applyAxisAngle(new V(0,1,0),-frame.yaw).add(new V(...frame.pos));
 const ray=target.sub(new V(...hand.pos)).normalize();
 hand.ray={pos:hand.pos,quat:new Quaternion().setFromUnitVectors(new V(0,0,-1),ray).toArray()};
 return ray;
}
function rig(yaw=.15){
 const xr=device(yaw),events=[],ctx={xr};
 const ui=new AdviceUI25(ctx,id=>events.push(id)),snapshot=parked();
 const extras={canService:true,canXR:true};
 let now=0;
 const draw=()=>ui.draw(snapshot,now,extras);
 const read=(ms=15,fresh=true)=>{
   now+=ms;if(fresh)xr.readCount++;
   xr.left?.sample();xr.right?.sample();
   const id=ui.read(xr,now);draw();return id;
 };
 const target=id=>{
   const b=ui.targets.find(t=>t.id===id);
   assert(b,id);return b;
 };
 function fire(h,id){
   aim(h,target(id),ui.pointer.frame);
   h.push(0);const result=read();h.push(0,0);read();return result;
 }
 ui.open();draw();read();
 return {xr,ui,events,snapshot,extras,draw,read,fire,target};
}
test('typed topics cannot dispatch even an enabled inspection, arbitrary command, or flight operation',()=>{
 const events=[],ui=new AdviceUI25({},id=>events.push(id)),s=parked();
 ui.open();ui.draw(s,0,{canService:true});
 for(const raw of ['service','修复隔热瓦','Reparar la loseta','power off','crew','leave','enter','close',
    'center','language','Guard off','警报','launch','<button>restart</button>']){
   ui.ask(raw);assert.deepEqual(events,[]);
 }
 ui.ask('repair the ship');
 assert.equal(ui.field.card.id,'service');assert.equal(ui.field.buttons.service.disabled,false);
 const before=structuredClone(s);
 assert(!ui.choose('cut'));assert(!ui.choose('gear'));assert(!ui.choose('constructor'));
 ui.draw(s,30,{canService:false,reason:'Disconnect the hose.'});
 assert.equal(ui.field.reason,'Disconnect the hose.');assert(!ui.choose('service'));
 ui.draw(s,40,{canService:true});assert(ui.choose('service'));
 assert.deepEqual(events,['service']);assert.deepEqual(s,before);
 ui.draw({...s,practice:true},50,{canService:true});assert.equal(ui.goal,'brief');
 ui.select('service');assert(!ui.choose('service'));
 ui.close();assert(!ui.active);assert(!ui.ask('service'));assert(!ui.choose('service'));
 assert.equal(ui.snapshot,null);assert.equal(ui.field,null);
 ui.dispose();assert(!ui.open());
});
test('all 19 localized topics are reachable by touch targets with a single current reading',()=>{
 const a=parked(),before=structuredClone(a),events=[],ui=new AdviceUI25({},id=>events.push(id));
 const saved=locale();
 try{
  ui.open();
  for(const lang of languages){
    setLocale(lang);ui.draw(a,0);
    for(const [i,group] of sections25.entries()){
      assert(ui.choose('tab-'+i));
      for(const id of group){
        assert(ui.choose('topic-'+id));assert.equal(ui.goal,id);
        assert.equal(ui.field.card.title,goals25(lang).find(g=>g.id===id).label);
        const b=ui.field.buttons;
        if(b.toggle){
          assert.equal(ui.field.shown.length,1);
          assert(!ui.choose('previous'));assert(ui.choose('next'));
          assert.equal(ui.field.shown[0],ui.field.card.steps[1]);
          assert(ui.choose('toggle'));assert.deepEqual(ui.field.shown,ui.field.card.steps);
          assert(ui.choose('toggle'));assert.equal(ui.index,1);
        }
      }
    }
  }
  ui.select('gear');assert(ui.choose('see-power'));assert.equal(ui.goal,'power');
  assert(ui.choose('back'));assert.equal(ui.goal,'gear');
  ui.ask('gear');assert(ui.typed);
  ui.draw({...a,t:a.t-.02},100);assert.equal(ui.goal,'brief');assert(!ui.typed);
  assert.deepEqual(a,before);assert.deepEqual(events,[]);
 }finally{setLocale(saved);ui.dispose()}
});
test('early keyboard fence preserves editing, Chinese composition and button defaults; blocks flight edges',()=>{
 const events=[],ui=new AdviceUI25({},id=>{events.push(id);if(id==='close')ui.close()});
 ui.open();ui.draw(parked(),0);
 const input={},desk=ui.desk={query:input,submit:()=>ui.ask('飞船供电'),draw(){},show(){},hide(){},clear(){},dispose(){}};
 function key(k,extra={}){
   const event={key:k,code:k,type:'keydown',target:input,preventDefault(){this.prevent=true},
     stopImmediatePropagation(){this.stop=true},...extra};
   const handled=ui.fence(event);return {handled,stop:!!event.stop,prevent:!!event.prevent};
 }
 for(const k of ['g','G',' ','R','Backspace','ArrowLeft','Tab','y','b']){
   assert.deepEqual(key(k),{handled:true,stop:true,prevent:false});key(k,{type:'keyup'});
 }
 assert(!key('Enter',{isComposing:true}).prevent);assert.equal(ui.goal,'brief');
 assert(!key('Enter',{keyCode:229}).prevent);assert.equal(ui.goal,'brief');
 assert(!key('Enter',{target:{}}).prevent);assert.equal(ui.goal,'brief');
 assert(key('Enter').prevent);assert.equal(ui.goal,'power');assert.deepEqual(events,[]);
 assert(!key('Escape',{isComposing:true}).prevent);assert(ui.active);
 assert(key('Escape').prevent);assert.equal(ui.active,false);assert.deepEqual(events,['close']);
 assert(key('Escape',{repeat:true}).prevent);assert(key('Escape',{type:'keyup'}).stop);
 assert(!key('g').handled);assert(!ui.fence({type:'pointerup'}));assert.equal(ui.desk,desk);
 ui.dispose();
});
test('each target is bounded, disjoint, and addressed by either hand after yaw or seating offset',()=>{
 for(const yaw of [0,.84,-.97]){
   const {xr,ui}=rig(yaw);
   assert(Math.abs(ui.pointer.frame.yaw-yaw)<1e-8);
   for(const g of goals25()){
     ui.select(g.id);const targets=ui.targets;
     for(const t of targets){
       assert(t.w>=120&&t.h>=73&&t.x>0&&t.y>0&&t.x+t.w<PANEL.pixelsX&&t.y+t.h<PANEL.pixelsY);
       for(const b of targets)if(b!==t)assert(t.x+t.w<=b.x||b.x+b.w<=t.x||t.y+t.h<=b.y||b.y+b.h<=t.y,t.id+' vs '+b.id);
       for(const h of [xr.left,xr.right]){
         aim(h,t,ui.pointer.frame);
         assert.equal(point25(h,ui.pointer.frame,targets).id,t.disabled?null:t.id);
       }
     }
   }
   ui.dispose();
 }
});
test('triggers select topics and turn pages; recenter, close and explicit host request consume one edge',()=>{
 const {ui,xr,events,extras,draw,read,fire,target}=rig();
 const l=xr.left,r=xr.right;
 assert.equal(fire(l,'tab-2'),'tab-2');assert.equal(ui.goal,'gear');
 assert.equal(fire(r,'topic-power'),'topic-power');assert.equal(ui.goal,'power');
 fire(l,'tab-1');fire(r,'topic-return');fire(r,'toggle');assert(ui.full);
 fire(l,'tab-4');fire(r,'topic-service');assert.deepEqual(events,[]);
 extras.canService=false;draw();assert.equal(fire(l,'service'),null);assert.deepEqual(events,[]);
 extras.canService=true;draw();aim(l,target('service'),ui.pointer.frame);
 l.push(0,.22);read();l.push(0,.58);read();l.push(0);read();read();
 assert.deepEqual(events,['service']);
 l.push(0,0);read();l.push(5);read();read();l.push(5,0);read();
 r.push(5);read();read();assert.deepEqual(events,['service','center','close']);
 assert(!ui.ask('service'));ui.dispose();
});
test('no accepted command across a stale frame, loss of tracking, controller replacement or blocked grip',()=>{
 for(const mode of ['missing','ray','hidden','ghost','stale','gap','badTime','head','grip','stick','button','swapped','duplicate','badQuat','two']){
   const {xr,ui,read,events}=rig();
   const l=xr.left,r=xr.right;r.push(5);
   switch(mode){
    case 'missing':xr.left=null;break;
    case 'ray':l.ray=null;break;
    case 'hidden':xr.session.visibilityState='visible-blurred';break;
    case 'ghost':l.emulatedPosition=true;break;
    case 'head':xr.pose.emulatedPosition=true;break;
    case 'grip':l.push(1,.34);break;
    case 'stick':r.source.gamepad.axes[2]=-.4;break;
    case 'button':l.push(4);break;
    case 'swapped':l.source={...l.source};break;
    case 'duplicate':l.source=r.source;break;
    case 'badQuat':l.ray={pos:l.pos,quat:[0,0,0,0]};break;
    case 'two':l.push(5);break;
   }
   read(mode==='gap'?650:mode==='badTime'?0:16,mode!=='stale');assert.deepEqual(events,[],mode);
   xr.left=hand('left');xr.session.visibilityState='visible';xr.pose.emulatedPosition=false;r.source.gamepad.axes[2]=0;
   read();read();assert.deepEqual(events,[],mode+' held during reacquisition');
   r.push(5,0);read();r.push(5);read();assert.deepEqual(events,['close'],mode+' reacquired');
   ui.dispose();
 }
});
function canvas(){
 const node={width:1440,height:1024};
 const g={
  written:[],clearRect(){this.written=[]},
  measureText(s){
   const px=Number(this.font.match(/(\d+)px/)[1]);
   const span=[...s].reduce((n,ch)=>n+(/\p{Script=Han}/u.test(ch)?1:/[A-Z0-9]/.test(ch)?.67:.59),0);
   return {width:span*px};
  },
  fillText(s,x,y,w){
   assert(s&&typeof s==='string'&&!/NaN|undefined|\$0|Infinity/.test(s),s);
   const px=Number(this.font.match(/(\d+)px/)[1]);
   assert([x,y,w].every(Number.isFinite)&&w>0);
   const left=x-(this.textAlign==='center'?w/2:this.textAlign==='right'?w:0);
   assert(left>=0&&y>=px/2&&left+w<=node.width&&y+px/2<=node.height,s);
   assert(px>=18,s);
   this.written.push(s);
  }
 };
 for(const k of ['fill','fillRect','roundRect','stroke','beginPath','closePath','arc','ellipse','moveTo','lineTo'])g[k]=()=>{};
 node.getContext=()=>g;return node;
}
test('headset sheets preserve all text, step numbers and units in three languages on a measured CPU canvas',()=>{
 const station=new Station23(workshop23('far'));
 const snapshots=[
   parked(),snapshot25({pilot22:{active:true,practice:true,s:create22()}}),
   snapshot25({moon21:{active:true,practice:true,s:create21('far')}}),
   snapshot25({moon21:{active:true,practice:true,s:station.s,station}}),
   snapshot25({cinema:{playing:true}})
 ];
 const compact=s=>s.replace(/\s+/g,'');
 const g=canvas().getContext('2d');
 for(const a of snapshots)for(const {id} of goals25())for(const lang of languages){
   const f=fields25({goal:id,index:0,full:true,immersive:true},a,{canService:false},lang);
   paint25(g,f,targets25(f));
   const words=compact(g.written.join(' '));
   for(const s of [f.card.title,f.card.summary,...f.card.evidence,...f.card.steps])assert(words.includes(compact(s)),s);
 }
});
test('the same physical sheet serves both eyes and uploads once until hover or content changes',()=>{
 const before=globalThis.document;
 globalThis.document={createElement:canvas};
 try{
   const {ui,xr,draw,read,target}=rig(-.4);
   const group=ui.group,glass=ui.glass;
   assert(group.visible);assert.equal(glass.mount.children.length,1);
   const mesh=glass.mount.children[0],map=mesh.material.map;
   const vector=aim(xr.left,target('tab-4'),ui.pointer.frame);
   read();group.updateMatrixWorld(true);
   const hits=new Raycaster(new V(...xr.left.ray.pos),vector).intersectObject(mesh,false);
   const uv=hits[0].uv,uiHit=point25(xr.left,ui.pointer.frame,ui.targets);
   assert(Math.abs(uiHit.x-uv.x*PANEL.pixelsX)<.001);
   assert(Math.abs(uiHit.y-(1-uv.y)*PANEL.pixelsY)<.001);
   const v=map.version;draw();draw();assert.equal(map.version,v);
   ui.choose('tab-4');assert(map.version>v);
   ui.close();assert(!group.visible);ui.dispose();assert.equal(group.children.length,0);
 }finally{if(before)globalThis.document=before;else delete globalThis.document}
});
test('service observations stay on the current clock and a branch change clears the previous choice',()=>{
 const ui=new AdviceUI25({},()=>assert.fail('view only'));
 const a=snapshot25({core:{s:{t:45,phase:6,auto:0,gear:1,prop:4200}}});
 const history=[{clock:'mission',t:18,text:'other clock'},{clock:'flight',t:31,text:'Optical report'},
   {clock:'flight',t:99,text:'future'},{t:NaN,text:'invalid'}];
 ui.open('history');const f=ui.draw(a,1,{history,branch:5});
 assert.equal(f.card.code,'history.local');assert.deepEqual(f.rows,['T+31.00 s · Optical report']);
 ui.ask('inspect the tile');assert.equal(ui.goal,'service');assert.equal(ui.previous,'history');
 const b=ui.draw(a,2,{branch:6});
 assert.equal(b.card.id,'brief');assert.equal(ui.previous,null);assert.equal(ui.typed,false);
 assert(!JSON.stringify(b).includes('Optical report'));ui.dispose();
});
