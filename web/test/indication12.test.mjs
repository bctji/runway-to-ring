// Signal paths are exercised on the CPU. The audio stand records synthesis
// calls without opening a browser, an audio device or a renderer. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {AUTO,DT,SAS} from '../src/core.js';
import {SCENE,handsFor} from '../src/scenes-cards.js';
import {switchStates,quick07} from '../src/quick07.js';
import {coach,few,readouts} from '../src/hud.js';
import {readings} from '../src/craft-panel.js';
import {handsStatus,HANDS} from '../src/hands-hud.js';
import {PadDirector} from '../src/pad-guide.js';
import {pilotHint,PadPanel} from '../src/pad-guide-panel.js';
import {reasons,newWatch,watchFor} from '../src/sound-alerts.js';
import {gearInputs12,detect,newMemory,newEvents,mix,newMix,newInputs} from '../src/sound-mix.js';
import {built,start,vessel} from './city-guard-flight.mjs';
import {skip,stand} from './sound-stand.mjs';

function fixture(){
  const legs=Array.from({length:3},()=>({state:0,locked:true,pos:1,valid:true,watts:0,doorLost:false}));
  const systems={legs,inhibit:0,gear:true};
  const s={auto:AUTO.off,sas:SAS.deck,equipment12:systems,gear:1,t:10,alt:16,tas:85,vs:-2,mach:.3,
    pitch:0,roll:0,hdg:180,qbar:4000,alpha:1,beta:0,g:1,throttle:.22,prop:8000,inc:32,vorb:7520,
    apo:5000,peri:-1000,ringRange:4990,ringRate:0,vrelE:0,vrelN:0,vrelU:0,airLaw:1,onGround:0};
  const deck={along:0,across:0,vertical:-.5,heading:180,setAlong:0,setAcross:0,sectorS:0,c:0,height:20};
  const hands={gear:true,brake:0,throttle:.5,pitch:0,roll:0,yaw:0,tx:0,ty:0,tz:0};
  const core={s,systems,deck,ringAir:{open:1},guard:{flying:0,on:1},tv:{hands:0},m:{}};
  const ctx={core,input:{hands},direct07:{active:true,demo:false}};
  return {core,s,systems,legs,hands,ctx};
}

test('quick switch, full and compact instruments and cockpit agree on delivered gear and invalid data',()=>{
  const {ctx,s,legs,systems}=fixture();
  const check=label=>{
    const button=switchStates(ctx).gear;
    assert.equal(button.value,label);
    assert.equal(button.tone==='green',label==='LOCKED');
    assert(button.pressed,'the lever remains commanded down');
    for(const text of [readouts(s,{}),readouts(s,{},true),few(s,{})])
      assert(text.includes(label)&&!text.includes('gear DOWN'),text);
    assert.equal(readings(s).gear,label);
    assert.equal(readings({...s,equipment12:null},{systems}).gear,label);
    assert.equal(reasons(s,{},newWatch()).gear,label==='LOCKED'?0:1);
  };
  check('LOCKED');
  legs[1].valid=false;check('NO DATA');
  legs[1].valid=true;legs[1].locked=false;legs[1].pos=.52;check('MOVING');
  systems.inhibit=1;check('INHIBIT');systems.inhibit=0;
  for(const state of [2,3,4,7,5,6]){
    legs[1].state=state;check(state===5?'LOST':state===6?'FOLDED':'CHECK');
  }
  for(const leg of legs)Object.assign(leg,{locked:false,pos:0,state:0});
  check('UP');
  delete s.equipment12;ctx.core.systems=null;
  assert.equal(readings(s).gear,'DOWN');
  assert.equal(switchStates(ctx).gear.value,'DOWN');
  assert.equal(reasons(s,{},newWatch()).gear,0);
});

test('weight inhibits lever movement without claiming a lock and approach advice tracks the indication',()=>{
  const {ctx,s,hands,legs}=fixture();
  legs[0].state=4;legs[0].pos=.4;legs[0].locked=false;
  assert.match(coach(s,hands),/CHECK/);
  const hand=handsStatus({hands:HANDS.free,free:0},s,hands);
  assert.match(hand.line,/GEAR CHECK/);assert.doesNotMatch(hand.line,/WHEELS ARE DOWN/);
  s.onGround=1;
  let said;ctx.say=x=>{said=x;};
  assert(quick07.command('gear',ctx));
  assert(hands.gear);assert.match(said,/retraction blocked/i);
  assert.doesNotMatch(switchStates(ctx).gear.action,/\blocked\b/i);
});

test('Pad guidance withholds descent until three valid locks and revokes it when the indication fails',()=>{
  const {core,s,hands,legs}=fixture();
  const director=new PadDirector();
  const nodes=n=>Array.from({length:n},()=>({style:{},dataset:{}}));
  const panel=Object.assign(new PadPanelStand(),{
    el:{hidden:false},dots:nodes(2),levers:nodes(2),rails:nodes(2),read:nodes(6)
  });
  function PadPanelStand(){
    for(const field of ['fly','again','title','order','engine','slider','actual','glide','rate','goal','sink'])
      this[field]={};
  }
  const check=(label,ok)=>{
    const cue=director.sample(core,hands);
    assert.equal(cue.down,ok);assert.equal(cue.aim.throttle,ok?0:.5);
    if(!ok)assert.match(pilotHint(cue),/Hold/);
    PadPanel.prototype.show.call(panel,cue,false,false);
    assert.equal(panel.read[2].textContent,label);
    assert.equal(panel.read[2].dataset.good,String(ok));
  };
  legs[2].locked=false;legs[2].pos=.7;
  for(let i=0;i<=50;i++){s.t+=DT;check('MOVING',false);}
  legs[2].locked=true;legs[2].pos=1;s.t+=DT;check('LOCKED',true);
  legs[1].valid=false;check('NO DATA',false);
  legs[1].valid=true;legs[0].state=5;legs[0].locked=false;s.t+=DT;check('LOST',false);
});

test('motion and airflow follow delivered motor work and exposed gear through an interrupted extension',()=>{
  const {s,systems,legs}=fixture();
  const i={...newInputs(),qbar:3000,onGround:0};
  const listen=()=>{gearInputs12(i,s);return mix(i,newMix());};
  for(const g of legs)Object.assign(g,{state:1,pos:0,locked:false});
  systems.inhibit=1;
  const quiet=listen();assert.equal(quiet.actuator,0);
  systems.inhibit=0;
  for(const g of legs)Object.assign(g,{state:0,pos:.55,watts:4000});
  const running=listen();
  assert(running.actuator>0);assert(running.wind>quiet.wind);
  for(const g of legs)g.state=4;
  const jam=listen();assert(jam.actuator>0&&jam.actuatorHz<running.actuatorHz);
  for(const g of legs)g.watts=0;
  assert.equal(listen().actuator,0);assert.equal(listen().wind,running.wind);
  for(const g of legs)g.state=5;
  assert.equal(listen().wind,quiet.wind);
  legs[0].state=0;legs[0].watts=4000;
  i.warp=0;assert.equal(listen().actuator,0);
  i.warp=1;i.scene=1;assert.equal(listen().actuator,0);
  i.scene=0;delete s.equipment12;assert.equal(listen().actuator,0);
});

test('one physical click per observed lock edge, no false clicks after a sensor return, pause, or skip',()=>{
  const {s,legs}=fixture(),mem=newMemory(),out=newEvents();
  const step=(dt=DT)=>{s.t+=dt;return detect(mem,s,{},out);};
  for(const g of legs)g.locked=false;
  step();s.gear=0;assert.equal(step().gear,0);s.gear=1;assert.equal(step().gear,0);
  legs[0].locked=true;assert(step().gearLatch>0);
  assert.equal(step(0).gearLatch,0);
  legs[1].locked=legs[2].locked=true;assert.equal(step().gearLatch,1);
  legs[0].valid=false;assert.equal(step().gearLatch,0);
  legs[0].valid=true;assert.equal(step().gearLatch,0);
  legs[1].doorLost=true;assert(step().gearBreak>0);
  assert.equal(step().gearBreak,0);
  legs[1].state=5;legs[1].locked=false;assert.equal(step().gearBreak,1);
  legs[2].state=6;assert.equal(step(10).gearBreak,0);
  legs[1].state=0;legs[1].locked=true;assert.equal(step(-4).gearLatch,0);
});

test('approach warning still sounds with handle down and one invalid gear sensor',()=>{
  const {s,legs}=fixture(),w=newWatch();
  legs[0].valid=false;
  const warnings=[];
  for(let i=0;i<40;i++){s.t+=DT;const cue=watchFor(w,s,{},true);if(cue)warnings.push(cue);}
  assert.deepEqual(warnings,['gear']);
  legs[0].valid=true;
  for(let i=0;i<350;i++){s.t+=DT;assert.equal(watchFor(w,s,{},true),'');}
});

test('both flight modules keep inhibited and damaged gear off the green switch',
  {skip:!existsSync(built)&&'Build the flight modules to exercise physical changes'},async()=>{
  const traces=[];
  for(const mod of [built,resolve(dirname(built),'orbit_core_plain.js')]){
    const core=await vessel(mod);
    start(core,SCENE.aerobatics,1,0);assert(core.equip());
    const hands={...handsFor(core.s,core.deck,SAS),throttle:1,gear:false};
    const ctx={core,input:{hands}},memory=newMemory(),events=newEvents(),inputs=newInputs();
    const labels=new Set(),breaks=[];
    let powered=false;
    for(let i=0;i<520;i++){
      if(i===350)hands.gear=true;
      if(i===390)assert(core.equipmentAction('override'));
      core.controls(hands);core.step(1);
      const before=core.m._oc_systems_hash();
      const button=switchStates(ctx).gear,label=button.value;
      assert.notEqual(button.tone,'green');
      assert.equal(readings(core.s).gear,label);
      labels.add(label);
      gearInputs12(inputs,core.s);powered||=inputs.gearMotor>0;
      const event=detect(memory,core.s,{},events);
      assert.equal(event.gear,0);assert.equal(event.gearLatch,0);
      if(event.gearBreak)breaks.push(i);
      if(i>350&&i<390)assert.equal(inputs.gearMotor,0);
      assert.equal(core.m._oc_systems_hash(),before);
    }
    for(const key of ['INHIBIT','MOVING','CHECK','LOST'])assert(labels.has(key),key);
    assert(powered&&breaks.length>=2);
    traces.push(breaks);
  }
  assert.deepEqual(traces[0],traces[1]);
});

test('the full sound adapter reports physical breaks with no Classic timer or phantom lock',{skip},async()=>{
  const L=await stand({view:'cockpit'}),{core,ctx}=L;
  start(core,SCENE.aerobatics,1,0);assert(core.equip());
  Object.assign(ctx.input.hands,handsFor(core.s,core.deck,SAS),{throttle:1,gear:false});
  L.watch('gear','gearLatch','gearBreak');
  for(let i=0;i<520;i++){
    if(i===350)ctx.input.hands.gear=true;
    if(i===390)assert(core.equipmentAction('override'));
    L.frame(DT);
  }
  assert(L.events.length>=2);
  assert(L.events.every(e=>e.name==='gearBreak'));
  assert(L.sent.every(([,v,t])=>Number.isFinite(v)&&Number.isFinite(t)));
});
