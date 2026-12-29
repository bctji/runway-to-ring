import test from 'node:test';
import assert from 'node:assert/strict';
import {Coach25} from '../src/coach25.js';
import {locale,setLocale} from '../src/i18n/registry.js';
import {PANEL,seatOrigin} from '../src/xr-seat.js';

function desk(){
  const actions=[];
  const h={enabled:1,alert:1,tick:200,tileTick:0,tileReport:0,sensorTick:0,sensorReport:0};
  const hands={gear:true,throttle:.31,brake:1,pitch:.5,roll:-.2,yaw:1,tx:1,ty:1,tz:1};
  const c={
    state:{warp:10,running:10,debt:.01,whole:true},dt:.02,
    input:{hands,held:new Set(['r','e']),commands:['crew','gear'],given:['cut'],
      touch:{active:true,roll:1,pitch:1},throttleDrag:true,look:{dragging:true}},
    core:{s:{auto:0,phase:5,t:4,prop:2500,gear:1,throttle:0},deck:{onDeck:1,pad:1},
      depot17:{generation:2},ringAir:{open:1},step(){assert.fail('no time advance')}},
    command(){assert.fail('flight command')},
    service25:{active:false,eligible:true,events:[],reason:'',
      observation(){return {...h,active:this.active,scenario:'withheld',art:'withheld'};},
      open(){actions.push('panel');this.active=true;this.paused=true;return true;},
      interrupt(){actions.push('pause');this.paused=true;},
      act(){assert.fail('service command');}}
  };
  const coach=c.advice25=new Coach25(c);
  return {c,coach,h,S:c.service25,ui:coach.ui,actions};
}
function key(coach,key,extra={}){
  const e={key,code:key,type:'keydown',preventDefault(){this.prevent=true;},
    stopImmediatePropagation(){this.stop=true;},...extra};
  return {...e,handled:coach.fence(e),prevent:!!e.prevent,stop:!!e.stop};
}

test('desktop opens once, clears spring input and keeps the brake, throttle, gear and pause choice',()=>{
  const {c,coach,ui}=desk();
  assert(coach.open());assert(!coach.open());
  assert.equal(c.dt,0);assert.equal(c.state.warp,0);assert.equal(c.state.running,0);
  assert.deepEqual(c.input.commands,[]);assert.equal(c.input.held.size,0);
  assert.deepEqual(c.input.given,[]);assert(!c.input.throttleDrag&&!c.input.look.dragging&&!c.input.touch.active);
  assert.deepEqual(c.input.hands,{gear:true,throttle:.31,brake:1,pitch:0,roll:0,yaw:0,tx:0,ty:0,tz:0});
  assert.equal(ui.snapshot.t,4);assert.equal(ui.field.card.code,'service.warning');
  assert(key(coach,'r').stop);assert(!key(coach,'e').prevent);
  assert(!key(coach,'Escape',{isComposing:true}).prevent);assert(coach.active);
  assert(key(coach,'Enter',{repeat:true,target:{closest:()=>true}}).prevent);
  assert(key(coach,'Escape').prevent);assert(!coach.active);
  assert(key(coach,'r',{repeat:true}).stop);assert(key(coach,'r',{type:'keyup'}).prevent);
  assert(!key(coach,'r').stop);assert(!key(coach,'r',{type:'keyup'}).stop);
  assert.equal(c.state.warp,10);assert.equal(c.state.debt,0);assert.equal(c.core.s.t,4);
  c.state.warp=0;c.core.m={_oc_form_active:()=>1};c.input.hands.pitch=.6;
  assert(coach.open());assert(coach.close());assert.equal(c.state.warp,0);
  assert.equal(c.input.hands.pitch,.6);assert(!coach.close());coach.dispose();assert(!coach.open());
});

test('desktop requests only select local topics, even with an eligible and installed exercise',()=>{
  const {coach,c,ui,actions}=desk(),saved=locale();
  try{
    setLocale('en');coach.open();
    for(const [lang,request] of [['en','repair the tile'],['zh-Hans','修复隔热瓦'],['es','reparar la loseta']]){
      assert.equal(ui.field.lang,lang);
      ui.ask(request);assert.equal(ui.goal,'service');
      assert.equal(ui.field.card.code,'service.warning');assert.equal(ui.field.card.level,'hold');
      assert(!ui.field.buttons.service.disabled);
      assert.doesNotMatch(JSON.stringify([ui.field,ui.snapshot]),/withheld|scenario/);
      assert(!JSON.stringify(ui.field).includes(request));
      assert(coach.act('language'));
    }
    for(const id of ['resume','reset','takeoff','crew','guard','scan','seal','calibrate','start-0','start-blind','constructor']){
      assert(!coach.act(id));ui.ask(id);
    }
    ui.ask('unmapped phrase');assert.equal(ui.field.card.id,'unknown');
    assert(!coach.act('service'));assert.deepEqual(actions,[]);assert.equal(c.core.s.t,4);
  }finally{coach.dispose();setLocale(saved);}
});

test('the service button rechecks branch, tick, visibility of the control and current eligibility',()=>{
  const {coach,c,ui,S,actions}=desk();coach.open('service');
  S.eligible=false;S.reason='Check brake';
  assert(!coach.act('service'));assert.equal(ui.field.reason,S.reason);
  S.eligible=true;coach.draw();c.core.s.t+=.02;
  assert(!coach.act('service'));assert.equal(ui.snapshot.t,c.core.s.t);
  c.core.depot17.generation++;assert(!coach.act('service'));assert.equal(ui.goal,'brief');
  assert.deepEqual(actions,[]);ui.ask('inspect');assert.equal(ui.goal,'service');
  assert(coach.act('service'));assert(!coach.active&&S.active&&S.paused);
  assert(!coach.act('service'));assert.deepEqual(actions,['panel']);
  assert.equal(c.state.warp,0);assert.equal(ui.snapshot,null);
});
test('a failed renderer or a replay cannot open service or supply a false reading',()=>{
  const {coach,c,S,ui}=desk();
  S.open=()=>false;coach.open('service');assert(!coach.act('service'));
  assert(ui.field.buttons.service.disabled&&ui.field.reason);assert(coach.active);
  assert.equal(c.state.warp,0);coach.close();
  S.observation=()=>assert.fail('review read a service observation');
  Object.defineProperty(S,'eligible',{get(){assert.fail('review ran a service gate');}});
  c.cinema={playing:true};coach.open('service');
  assert.equal(ui.field.card.code,'review');assert(!ui.snapshot.live);
  assert(!coach.act('service'));assert(!coach.act('enter'));coach.close();
});

test('inspection borrows the walk view but returns paused on the ship clock with fixed event labels',()=>{
  const {c,coach,ui,S,actions}=desk();
  c.walk={v:{on:true}};S.active=true;S.paused=false;
  S.events=[{tick:175,id:'scan-complete',text:'withheld'},{tick:188,id:'withheld'},
    {tick:190,id:'constructor'},{tick:201,id:'probe-complete'}];
  coach.open('history');assert.deepEqual(actions,['pause']);assert(S.paused);
  assert.equal(ui.snapshot.mode,'flight');assert.equal(ui.field.card.code,'history.local');
  assert.equal(ui.field.rows.length,1);assert.match(ui.field.rows[0],/T\+3\.50 s/);
  assert.doesNotMatch(JSON.stringify(ui.field),/withheld|constructor/);
  ui.ask('inspect');assert(ui.field.buttons.service.disabled);assert(!coach.act('service'));
  coach.interrupt();assert(coach.close());assert(S.active&&S.paused);
  assert.equal(c.state.warp,0);assert.deepEqual(actions,['pause']);
});
test('the wing loop alone never identifies the cause, credits spent parts or clears a flight',()=>{
  const {coach,h,c}=desk();coach.open('service');
  const code=changes=>{Object.assign(h,changes);return coach.draw().card.code;};
  assert.equal(code({}),'service.warning');
  assert.equal(code({tileReport:1,tileTick:130}),'service.warning');
  assert.equal(code({sensorReport:2,sensorTick:190}),'service.loose');
  assert.equal(code({tileReport:2}),'service.both');
  assert.equal(code({sensorReport:1}),'service.gap');
  assert.equal(code({alert:0}),'service.conflict');
  assert.equal(code({tileReport:0,tileTick:0}),'service.unverified');
  assert.equal(code({tileReport:1,tileTick:201}),'service.unverified');
  assert.equal(code({tileTick:200}),'service.checked');
  assert.equal(code({alert:-1}),'service.unavailable');
  assert.equal(code({tick:199,alert:1}),'service.unavailable');
  c.core.s.t=304;
  assert.equal(code({tick:15200,alert:0,tileTick:200,sensorTick:200}),'service.checked');
  c.core.s.t+=.02;
  assert.equal(code({tick:15201}),'service.unverified');coach.close();
});

test('walking, home and mission contexts suspend owned inputs without creating a save',()=>{
  const {coach,c,ui}=desk();let pack=0,moon=0;
  c.walk={v:{on:true,eva:{active:true},wind:{},pressed:new Set(['e'])}};
  assert(!coach.open());c.walk.v.clearPackKeys25=()=>pack++;
  assert(coach.open('eva'));assert.equal(ui.snapshot.mode,'walk');
  assert(!c.walk.v.wind&&!c.walk.v.pressed.size);coach.close();assert.equal(pack,2);
  c.walk.v.on=false;c.home24={active:true,area:{s:{time:17}},keep(){assert.fail('save');}};
  coach.open();assert(c.home24.paused);assert.equal(ui.snapshot.mode,'home');coach.close();
  c.home24.active=false;c.moon19={m:{owns:true,wait:1},interrupt(){moon++;}};
  coach.open('return');assert.equal(ui.snapshot.clock,'mission');assert.equal(ui.snapshot.t,-1);
  coach.close();assert.equal(moon,1);
});

function headset(ctx){
  const pose={transform:{position:{x:0,y:0,z:0},orientation:{x:0,y:0,z:0,w:1}}};
  const hand=handedness=>{
    const pos=[0,0,-.21],quat=[0,0,0,1],gamepad={buttons:Array.from({length:6},()=>({value:0,pressed:false}))};
    return {pos,quat,ray:{pos,quat},source:{handedness,gamepad},axes:[0,0]};
  };
  const x=ctx.xr={pose,origin:seatOrigin(pose.transform),active:true,ctx,readCount:0,
    left:hand('left'),right:hand('right'),session:{visibilityState:'visible'}};
  return x;
}
test('headset requires a neutral pair after entry, lost tracking and recenter, then B returns to the paused seat',()=>{
  const {coach,c,ui}=desk(),x=headset(c);
  const read=()=>{x.readCount++;return coach.read(x,15*x.readCount);};
  x.right.secondary=true;assert(coach.open());assert(coach.group.visible);
  read();read();assert(coach.active);x.right.secondary=false;read();
  x.pose.transform.position.x=.17;x.left.secondary=true;
  assert.equal(read(),'center');assert.equal(x.origin.x,.17);
  x.left.secondary=false;read();x.session.visibilityState='hidden';x.right.secondary=true;
  read();x.session.visibilityState='visible';read();assert(coach.active);
  x.right.secondary=false;read();
  const t=ui.targets.find(b=>b.id==='tab-2');
  x.left.ray.pos=[PANEL.x+((t.x+t.w/2)/PANEL.pixelsX-.5)*PANEL.width,
    PANEL.y+(.5-(t.y+t.h/2)/PANEL.pixelsY)*PANEL.height,-.25];
  x.left.trigger=true;assert.equal(read(),'tab-2');assert.equal(ui.goal,'gear');
  x.left.trigger=false;read();coach.interrupt();
  x.right.secondary=true;read();assert(coach.active);x.right.secondary=false;read();
  x.right.secondary=true;assert.equal(read(),'close');assert(!coach.group.visible&&x.menu);
  assert.equal(c.state.warp,0);assert(!coach.active);assert.equal(read(),null);
});

test('a legacy VR start that resets the ship is unavailable, a retained session keeps it paused',()=>{
  const {coach,c,ui}=desk();let calls=0;
  c.xr={button:{disabled:false},start(){calls++;this.active=true;},end(){this.active=false;}};
  coach.open();assert(ui.field.buttons.enter.disabled);assert(!coach.act('enter'));
  c.xr.keepFlight25=true;coach.draw();assert(!ui.field.buttons.enter.disabled);
  assert(coach.act('enter'));coach.draw();assert.equal(calls,1);assert(coach.group.visible);
  assert(!coach.act('enter'));assert(coach.act('leave'));coach.draw();assert(!coach.group.visible);
  assert(coach.close());assert.equal(c.state.warp,0);assert.equal(c.core.s.t,4);
});
