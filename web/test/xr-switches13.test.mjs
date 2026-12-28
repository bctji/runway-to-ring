// Pure CPU tests, including real Three.js mesh intersections. No browser or GL context. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {Euler,Quaternion,Raycaster,Scene,Vector3} from 'three';
import {BANKS13,SWITCHES13,HOVER13,TOUCH13,hit13,Switches13,indication13} from '../src/xr-switches13.js';
import {Touch13,status13,LOOP13,THROW13} from '../src/xr-touch13.js';
import {Rotor13} from '../src/xr-switches13-rotor.js';
import {Body13} from '../src/xr-body13.js';
import {fingerTip11} from '../src/xr-walk-hands11.js';
import {XRPilot08} from '../src/xr-pilot08.js';
import {HUD08} from '../src/xr-hud08.js';
import {ACTION12} from '../src/systems12.js';
import {pressEdges} from '../src/xr-seat.js';
import {SAS} from '../src/core.js';
import {SCENE,handsFor} from '../src/scenes-cards.js';
import {built,start,vessel} from './city-guard-flight.mjs';

const vector=a=>new Vector3(...a);
const near=(a,b,t=1e-7)=>assert(Math.abs(a-b)<t,a+' vs '+b);
function at(id,out=0,x=0,y=0){
  const bank=BANKS13[+(SWITCHES13[id][0]>0)];
  return vector(SWITCHES13[id]).addScaledVector(vector(bank.out),out)
    .addScaledVector(vector(bank.across),x).addScaledVector(vector(bank.up),y).toArray();
}
function pose(source,id,d=0){
  const b=BANKS13[+(SWITCHES13[id][0]>0)];
  const quat=new Quaternion().setFromEuler(new Euler(b.tilt,b.yaw,0,'YXZ')).toArray();
  const h={source,quat,pos:[0,0,0],axes:[0,0],rawSqueeze:false,squeeze:false,trigger:false};
  h.pos=vector(at(id,d)).sub(vector(fingerTip11(h))).toArray();
  return h;
}

test('every switch can be reached with either real glove offset and has one unambiguous hover volume',()=>{
  assert.deepEqual(BANKS13[1].cells.map(c=>c.id),['crew','guard','hands','tv','fd','tie']);
  assert.deepEqual(BANKS13[0].cells.map(c=>c.id),['gear','brake','coverL','coverR','cutL','cutR']);
  for(const [id,point] of Object.entries(SWITCHES13)){
    const face=hit13(point);
    assert.deepEqual(face,{id,point,distance:0});
    assert(Object.isFrozen(face.point));
    assert(Math.hypot(...point)>.55&&Math.hypot(...point)<.65);
    for(const handedness of ['left','right'])for(const d of [0,.021,TOUCH13,.065,HOVER13]){
      const h=pose({handedness},id,d);
      const hit=hit13(fingerTip11(h));
      assert.equal(hit.id,id);
      near(hit.distance,d);
    }
    for(const dx of [-.042,.042])for(const dy of [-.036,.036]){
      const hover=hit13(at(id,.013,dx,dy));
      assert.equal(hover.id,id);
      assert(hover.distance>TOUCH13);
    }
    for(const p of [at(id,-.022),at(id,HOVER13+.0001),at(id,0,.053),at(id,0,0,-.040)])assert.equal(hit13(p),null);
  }
  for(const p of [null,{},[],[0,1],[NaN,0,0],[0,Infinity,0],[0,0,'0'],[0,0,0]])assert.equal(hit13(p),null);
});
test('armrest grips, center stick and the full emergency throw clear both banks',()=>{
  for(let i=0;i<=20;i++){
    for(const sign of [-1,1]){
      const hand={pos:[sign*.22,-.34,-.03-i*.009],source:{handedness:sign>0?'right':'left'},quat:[0,0,0,1]};
      assert.equal(hit13(fingerTip11(hand)),null);
      const [x,y,z]=LOOP13;
      assert.equal(hit13([x+.052*sign,y+THROW13*i/20,z]),null);
    }
    assert.equal(hit13([0,-.45,-.32-i*.008]),null);
  }
});

function aircraft(){
  const s={auto:0,onGround:0,gear:1,fdOn:0,crashed:0};
  const hands={gear:true,brake:0,throttle:.2,pitch:0,roll:0};
  const systems={gear:true,switches:0,tieOpen:false,tie:false,fault:0,displays:[true,true],
    legs:[0,1,2].map(()=>({valid:true,locked:true,state:0,pos:1}))};
  const core={s,systems,guard:{on:1,flying:0},tv:{hands:1,on:0}};
  const ctx={core,s,input:{hands},direct07:{active:false}};
  const covers={L:false,R:false};
  const frame={live:true,covers,labels:status13(ctx,covers),hover:{},pressed:{},reject:{}};
  return {ctx,systems,covers,frame};
}
function stand(withPilot=false){
  const scene=new Scene(),old=globalThis.document,words=[];
  const noop=()=>{};
  const g={clearRect:noop,fillRect:noop,roundRect:noop,beginPath:noop,lineTo:noop,moveTo:noop,closePath:noop,fill:noop,
    fillText(s,x,y,w){assert([x,y,w].every(Number.isFinite));words.push(s);}};
  const o=aircraft();
  let ui,pilot;
  try{
    globalThis.document={createElement:k=>{assert.equal(k,'canvas');return {getContext:()=>g};}};
    ui=new Switches13(scene);
    if(withPilot)pilot=new Body13(scene);
  }finally{
    if(old===undefined)delete globalThis.document;else globalThis.document=old;
  }
  function draw(t,xr={}){
    o.frame.labels=status13(o.ctx,o.covers);
    const before=JSON.stringify(o);
    ui.draw(o.ctx,xr,o.frame,t);
    assert.equal(JSON.stringify(o),before);
    scene.updateMatrixWorld(true);
  }
  draw(0);
  return {...o,scene,ui,pilot,draw,words};
}
test('both seated eyes see the intended hardware at every center through both lever positions and each lid',()=>{
  const {ui,ctx,covers,systems,draw}=stand();
  const ray=new Raycaster();
  for(const [i,open] of [[0,''],[1,'L'],[2,'LR'],[3,'R'],[4,'']]){
    systems.gear=!(i%2);ctx.input.hands.brake=i%2;
    covers.L=open.includes('L');covers.R=open.includes('R');
    draw(i*300);draw(i*300+250);
    for(const ipd of [-.032,.032])for(const [id,p] of Object.entries(SWITCHES13)){
      const origin=new Vector3(ipd,0,0);
      ray.set(origin,vector(p).sub(origin).normalize());
      const hit=ray.intersectObject(ui.group,true)[0];
      const want=id.startsWith('cut')&&!open.includes(id.at(-1))?'shell'+id.at(-1):id;
      assert.equal(hit?.object.name,want,id+' from '+ipd);
      assert(hit.point.distanceTo(vector(p))<.014);
    }
  }
  ui.dispose();
});
test('a stationary hand stays clear of the moving shutter at the release and drive switch',()=>{
  const {ui,pilot,ctx,frame,draw,covers}=stand(true);
  const out=vector(BANKS13[0].out),ray=new Raycaster(),pt=new Vector3();
  let rays=0;
  for(const side of ['left','right'])for(const id of ['coverL','cutL','coverR','cutR'])for(const front of [true,false]){
    const h=pose({handedness:side},id);
    if(front){
      h.quat=[0,0,0,1];h.pos=[0,0,0];
      h.pos=vector(SWITCHES13[id]).sub(vector(fingerTip11(h))).toArray();
    }
    const xr={[side]:h};
    frame.tips={[side]:fingerTip11(h)};frame.targets={[side]:SWITCHES13[id]};frame.hover={[side]:id};
    covers.L=covers.R=false;
    ui.hide();pilot.hide();pilot.draw(ctx,xr,frame,0);draw(0,xr);
    const glove=pilot[side].skin,lid=ui.group.getObjectByName('shell'+id.at(-1));
    const local=lid.matrixWorld.clone().invert().multiply(glove.matrixWorld);
    const probes=[];
    for(let i=0;i<glove.geometry.attributes.position.count;i++){
      glove.getVertexPosition(i,pt);pt.applyMatrix4(local);
      // Only vertices within the bounds of the full swept volume need a
      // ray. Test the actual moving face, stripes, edges and pull tab.
      if(Math.abs(pt.x)<38&&pt.y<0&&pt.y> -66&&pt.z<10&&pt.z> -2)
        probes.push(pt.clone().applyMatrix4(lid.matrixWorld).addScaledVector(out,.02));
    }
    covers.L=covers.R=true;
    for(let t=0;t<=190;t+=10){
      draw(t,xr);
      if(!lid.visible)continue;
      for(const origin of probes){
        ray.set(origin,out.clone().negate());
        const hit=ray.intersectObject(lid,false)[0];
        assert(!hit||hit.distance>=.01999,side+' hand inside '+id+' at '+t+' ms');
        rays++;
      }
    }
  }
  assert(rays>0);pilot.dispose();ui.dispose();
});
test('the drive contact gate stays closed through the lid sweep and both eyes see the target at release',()=>{
  const {ui,ctx}=stand();
  const xr={ctx};
  for(const letter of ['L','R'])for(const elapsed of [144.999,145,145.001]){
    const input=new Touch13(),cover='cover'+letter,cut='cut'+letter;
    const source={handedness:'left'};
    const calls=[];
    ctx.core.equipmentAction=id=>{calls.push(id);return true;};
    function sample(id,t,trigger){
      const previous=xr.left;
      xr.left={...pose(source,id),trigger};
      input.read(xr,{left:pressEdges(previous,xr.left)},t);
      ui.draw(ctx,xr,input.presentation(ctx,xr),t);
      ui.group.updateMatrixWorld(true);
    }
    ui.hide();
    sample(cover,50,false);sample(cover,100,true);
    assert(input.covers[letter]);
    sample(cut,150,false);sample(cut,100+elapsed-.001,false);
    for(const ipd of [-.032,.032]){
      const eye=new Vector3(ipd,0,0),point=vector(SWITCHES13[cut]);
      const ray=new Raycaster(eye,point.sub(eye).normalize());
      assert.equal(ray.intersectObject(ui.group,true)[0]?.object.name,cut);
    }
    sample(cut,100+elapsed,true);
    assert.deepEqual(calls,elapsed<145?[]:[cut]);
    assert.equal(input.covers[letter],elapsed<145);
    sample(cut,450,true);
    assert.deepEqual(calls,elapsed<145?[]:[cut],'holding through the delay is inert');
  }
  ui.dispose();
});
test('all rigid parts use depth, clear the forward guide and share one persistent texture',()=>{
  const {ui,scene,draw,frame}=stand();
  let objects=0,triangles=0,released=0;
  const count=()=>released++;
  const p=new Vector3();
  ui.group.traverse(o=>{
    if(!o.isMesh)return;
    assert.equal(o.material,ui.material);
    assert(o.material.depthTest&&o.material.depthWrite&&!o.material.transparent);
    const g=o.geometry;
    objects++;triangles+=g.index.count/3;
    g.addEventListener('dispose',count);
    for(let i=0;i<g.attributes.position.count;i++){
      p.fromBufferAttribute(g.attributes.position,i).applyMatrix4(o.matrixWorld);
      assert(Number.isFinite(p.lengthSq())&&Math.abs(p.x)>.24&&p.z<-.15);
      for(const eye of [-.032,.032]){
        const x=eye+(p.x-eye)*HUD08.z/p.z,y=p.y*HUD08.z/p.z;
        assert(Math.abs(x-HUD08.x)>HUD08.width/2||Math.abs(y-HUD08.y)>HUD08.height/2);
      }
    }
  });
  assert(objects<=20&&triangles<11000);
  const version=ui.map.version;
  for(let i=1;i<=90;i++)draw(i*11);
  assert.equal(ui.map.version,version);
  frame.hover.right='guard';draw(1100);
  assert(ui.map.version>version);
  const hover=ui.map.version;
  frame.pressed.guard=1100;draw(1101);draw(1120);draw(1350);
  assert.equal(ui.map.version,hover);
  for(const xr of [{menu:true},{review:{active:true}},{liveView:'chase'},{foot:{}}]){
    draw(1500,xr);assert(!ui.group.visible);draw(1600);assert(ui.group.visible);
  }
  frame.ejected=true;draw(1700);assert(!ui.group.visible);
  ui.map.addEventListener('dispose',count);ui.material.addEventListener('dispose',count);
  ui.dispose();
  assert.equal(released,objects+2);assert(!scene.children.length);
});
test('pulse, latch, detent, refusal, actuator positions and circuit readings are independent',()=>{
  const {ui,frame,ctx,systems,covers,draw,words}=stand();
  const get=id=>ui.group.getObjectByName(id);
  assert(words.includes('LOCKED')&&words.includes('FREE')&&words.includes('AUTO'));
  frame.hover.left='gear';frame.hover.right='crew';draw(1);
  assert(words.includes('GEAR   /   LOCKED')&&words.includes('AP   /   OFF'));
  frame.pressed.gear=frame.reject.gear=2;
  frame.pressed.crew=2;
  const gear=get('gear').rotation.x;
  draw(12);
  assert(words.includes('GEAR   /   BLOCKED'));assert.equal(get('gear').rotation.x,gear);
  assert.equal(get('crew').position.z,22);assert.equal(get('guard').position.z,28);
  assert.equal(frame.labels.crew.value,'OFF');
  draw(180);assert.equal(get('crew').position.z,28);
  const tie=get('tie').rotation.z;
  systems.tie=true;draw(200);
  assert.equal(get('tie').rotation.z,tie);
  assert.equal(indication13('tie',ctx,frame).closed,true);
  systems.tie=false;systems.tieOpen=true;systems.gear=false;
  covers.L=true;draw(250);draw(325);
  const edge=side=>get('shell'+side).geometry.attributes.position.getY(0);
  assert(edge('L')>edge('R')&&edge('L')<=0);
  assert(get('shellR').visible);
  assert(Math.abs(get('tie').rotation.z)<.2);draw(500);
  assert(!get('shellL').visible);assert(get('shellR').visible);
  assert.equal(get('cutL').position.z,28);assert.equal(get('cutR').position.z,16);
  near(get('tie').rotation.z,-tie);near(get('gear').rotation.x,-gear);
  covers.L=false;systems.switches=ACTION12.cutL;systems.legs[1].valid=false;
  const count=words.length;
  draw(510);draw(720);
  assert(get('shellL').visible);near(edge('L'),edge('R'));
  assert.equal(words.slice(count).filter(s=>s==='CUT').length,2,'lid and switch');
  assert.equal(indication13('gear',ctx,frame).value,'NO DATA');
  assert.equal(indication13('gear',ctx,frame).tone,'amber');
  systems.displays=[false,false];draw(750);
  for(const id of Object.keys(SWITCHES13)){
    const reading=indication13(id,ctx,frame);
    assert.equal(reading.value,'');assert.equal(reading.tone,'idle');assert.equal(reading.closed,null);
  }
  systems.displays=[true,true];draw(780);
  assert.equal(indication13('cutL',ctx,frame).value,'CUT');
  assert.equal(indication13('cutR',ctx,frame).value,'RUN');
  assert.equal(indication13('tie',ctx,frame).value,'OPEN');
  ui.dispose();
});
function turn(h,degrees,axis=BANKS13[1].out){
  const rot=new Quaternion().setFromAxisAngle(vector(axis),degrees*Math.PI/180);
  return {...h,quat:rot.multiply(new Quaternion(...h.quat)).toArray()};
}
test('the selector measures twist about its own shaft and commits once at a detent',()=>{
  for(const handedness of ['left','right'])for(const direction of [-1,1]){
    const r=new Rotor13(),h={...pose({handedness},'tie'),trigger:true};
    assert(r.start(handedness,h,10));
    assert.equal(r.side,handedness);
    assert(!r.start(handedness,h,20));
    const sample=(hand,t)=>r.update(handedness,hand,hit13(fingerTip11(hand)),t);
    assert.equal(sample(turn(h,direction*5),30),null);
    near(r.turn,0);
    const halfway=turn(h,direction*18);
    halfway.quat=halfway.quat.map(a=>-a);
    assert.equal(sample(halfway,70),null);near(r.turn,.5*direction);
    assert.equal(sample(turn(h,direction*29.99),110),null);
    assert.equal(sample(turn(h,direction*30),130),direction>0?'open':'auto');
    assert.equal(r.side,null);near(r.turn,0);
    assert.equal(sample(turn(h,direction*31),145),null);
    assert.equal(sample({...h,trigger:false},170),null);
  }
});
test('only a short, steady release can count as a tap, and a grip or stale pose cancels the gesture',()=>{
  const hand={...pose({handedness:'right'},'tie'),trigger:true};
  const hit=hit13(SWITCHES13.tie),r=new Rotor13();
  const begin=()=>assert(r.start('right',hand,20));
  const release={...hand,trigger:false};
  assert(!r.start('right',release,20));
  begin();assert.equal(r.update('right',release,hit,370),'tap');
  begin();assert.equal(r.update('right',release,hit,371),'cancel');
  for(const h of [turn(hand,12.1),turn(hand,25,BANKS13[1].across)]){
    begin();assert.equal(r.update('right',h,hit,45),null);
    assert.equal(r.update('right',release,hit,85),'cancel');
  }
  for(const [bad,target=hit,now=55] of [
    [null],[{...hand,squeeze:true}],[{...hand,rawSqueeze:true}],[{...hand,source:{handedness:'right'}}],
    [{...hand,quat:[0,NaN,0,1]}],[{...hand,pos:[0,0,Infinity]}],[turn(hand,135)],
    [hand,null],[hand,hit13(SWITCHES13.fd)],[hand,{...hit,distance:.06}],
    [hand,hit,19],[hand,hit,521],[hand,hit,NaN]
  ]){
    begin();assert.equal(r.update('right',bad,target,now),'cancel');
    assert.equal(r.update('right',release,hit,90),null);assert.equal(r.side,null);
  }
  begin();r.reset();assert.equal(r.update('right',release,hit,90),null);
});
test('a partial turn moves only the pointer and relaxes toward the actual detent',()=>{
  const {ui,frame,draw}=stand(),knob=ui.group.getObjectByName('tie');
  const original=knob.rotation.z,stamp=ui.map.version;
  frame.rotor=.5;draw(60);near(knob.rotation.z,0);
  assert.equal(ui.map.version,stamp);
  frame.rotor=0;draw(100);assert(knob.rotation.z<0&&knob.rotation.z>original);
  draw(210);near(knob.rotation.z,original);
  assert.equal(ui.map.version,stamp);assert.equal(frame.labels.tie.value,'AUTO');
  ui.dispose();
});
test('either hand acquires fine grip at every switch without issuing a cockpit command',()=>{
  for(const side of ['left','right'])for(const id of Object.keys(SWITCHES13)){
    const {ctx}=aircraft();
    const source={handedness:side},input=new Touch13(),pilot=new XRPilot08();
    const xr={ctx,blocked:new Set()};
    const calls=[];
    ctx.command=key=>calls.push(key);
    ctx.sound={cue:key=>calls.push(key)};
    const read=(now,d,trigger,squeeze,edge=false)=>{
      xr[side]={...pose(source,id,d),trigger,squeeze,rawSqueeze:squeeze};
      assert.equal(input.read(xr,{[side]:{trigger:edge}},now),false);
      return pilot.update({left:xr.left,right:xr.right,dt:1/90,hand:ctx.input.hands});
    };
    read(0,.12,false,false);
    read(10,.075,true,false,true);
    assert.equal(input.frame.hover[side],id);
    assert.equal(input.frame.targets[side],null);
    const user=read(20,.002,true,true);
    assert(user[side==='left'?'fineL':'fineR']);
    assert.equal(input.frame.hover[side],null);
    read(30,.001,false,true);
    read(40,.001,true,true,true);
    read(50,.001,false,false);
    assert.deepEqual(calls,[]);
    assert.deepEqual(input.frame.pressed,{});
    assert.deepEqual(input.frame.targets[side],SWITCHES13[id]);
  }
});

for(const [kind,file] of [['Wasm',built],['JS',resolve(dirname(built),'orbit_core_plain.js')]]){
  test('guarded fingertip commands reach the parked flight once per edge · '+kind,
    {skip:!existsSync(file)&&'Requires the browser flight module'},async()=>{
    const core=await vessel(file);
    start(core,SCENE.deck);assert(core.equip());
    const hands={...handsFor(core.s,core.deck,SAS),gear:true,brake:1,throttle:0};
    core.controls(hands);core.step(1);
    const input=new Touch13(),{ui}=stand(),ctx={core,s:core.s,input:{hands}};
    const xr={ctx,blocked:new Set()},sources={left:{handedness:'left'},right:{handedness:'right'}};
    let now=0;
    function sample(id,side,trigger,d=.002,delta=15,angle=0,squeeze=false){
      const previous=xr[side],h=xr[side]={...turn(pose(sources[side],id,d),angle),trigger,squeeze,rawSqueeze:squeeze};
      now+=delta;
      input.read(xr,{[side]:pressEdges(previous,h)},now);
      const before=core.hash(),frame=input.presentation(ctx,xr);
      ui.draw(ctx,xr,frame,now);ui.draw(ctx,xr,frame,now);
      assert.equal(core.hash(),before);
      return frame;
    }
    function press(id,side){
      const hover=sample(id,side,false,.075,250);
      assert.equal(hover.hover[side],id);
      assert.equal(hover.targets[side],null);
      sample(id,side,false);
      sample(id,side,true);
      const serial=core.systems.serial;
      sample(id,side,true);sample(id,side,true);
      assert.equal(core.systems.serial,serial);
      core.step(1);
      return sample(id,side,false,.002,225);
    }
    const gear=press('gear','left');
    assert(Number.isFinite(gear.reject.gear)&&hands.gear&&core.systems.gear);
    assert.equal(gear.labels.gear.value,'LOCKED');
    for(const [letter,hand] of [['L','left'],['R','right']]){
      const cover='cover'+letter,cut='cut'+letter;
      const serial=core.systems.serial;
      press(cut,hand);
      assert.equal(core.systems.serial,serial);
      assert.equal(core.systems.authority,1);
      assert(press(cover,hand).covers[letter]);
      const isolated=press(cut,hand);
      assert(!isolated.covers[letter]);
      assert.equal(isolated.labels[cut].value,'CUT');
      assert.equal(core.systems.serial,serial+1);
      assert.equal(core.systems.switches,ACTION12[cut]);
      near(core.systems.authority,.5);
      press(cover,hand);
      const live=press(cut,hand);
      assert.equal(live.labels[cut].value,'RUN');assert(!live.covers[letter]);
      assert.equal(core.systems.serial,serial+2);near(core.systems.authority,1);
    }
    assert.equal(press('tie','right').labels.tie.value,'OPEN');
    assert(core.systems.tieOpen&&!core.systems.tie);
    assert.equal(press('tie','right').labels.tie.value,'AUTO');
    assert(!core.systems.tieOpen&&!core.systems.tie);
    for(const [side,sign] of [['left',1],['right',-1]]){
      const serial=core.systems.serial;
      sample('tie',side,false);sample('tie',side,true);
      near(sample('tie',side,true,.002,20,sign*18).rotor,sign*.5);
      assert.equal(core.systems.serial,serial);
      sample('tie',side,true,.002,30,sign*30);
      assert.equal(core.systems.serial,serial+1);
      assert.equal(core.systems.command,sign>0?ACTION12.tieOpen:ACTION12.tieAuto);
      sample('tie',side,true,.002,30,sign*32);sample('tie',side,false);
      assert.equal(core.systems.serial,serial+1,'no tap on post-detent release');
      sample('tie',side,true);sample('tie',side,true,.002,20,0,true);
      sample('tie',side,false);
      assert.equal(core.systems.serial,serial+1,'the grip cancels a pending index tap');
    }
    ui.dispose();
  });
}
