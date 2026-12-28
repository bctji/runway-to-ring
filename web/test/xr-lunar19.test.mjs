// Two synthetic Quest input sources. No headset, browser or GPU is used.
import assert from 'node:assert/strict';
import test from 'node:test';
import {rig,pose,press} from './xr-pilot08-fixture.mjs';
import {PANEL,tileEnabled,seatOrigin} from '../src/xr-seat.js';
import {lunarTile19,lunarHit19,resumeLunar19} from '../src/xr-lunar19.js';
import {XRConsole} from '../src/xr-console.js';
import {MoonOps19} from '../src/lunar-ops19.js';
import {startLunar19} from '../src/lunar19.js';
import {AUTO} from '../src/core.js';

const TRIGGER=0,GRIP=1,STICK=3,A=4,B=5,X=4,Y=5;
function aim(i,u=.5,v=.5){
  const b=lunarTile19(i),p=PANEL;
  return [p.x+((b.x+b.w*u)/p.pixelsX-.5)*p.width,p.y+(.5-(b.y+b.h*v)/p.pixelsY)*p.height,p.z];
}
test('Both rays reach every Lunar tile and back without overlapping neighbours',()=>{
  for(let i=0;i<=15;i++){
    const b=lunarTile19(i);
    assert(b.x>0&&b.x+b.w<PANEL.pixelsX&&b.y>0&&b.y+b.h<PANEL.pixelsY);
    for(const x of [-.25,.25])for(const u of [.01,.99])for(const v of [.01,.99]){
      const o=[x,-.22,-.27],d=aim(i,u,v).map((a,k)=>a-o[k]);
      assert.equal(lunarHit19(o,d.map(a=>a/Math.hypot(...d))).index,i);
    }
  }
  assert.equal(lunarHit19([0,0,0],[0,0,1]),null);
  assert.equal(lunarHit19([0,.42,-.23],[0,0,-1]).index,-1);
});

function harness(prop=30000){
  const s={auto:AUTO.off,t:12,gear:1,throttle:0,prop,crashed:0,onGround:1,alt:0,tas:0,portRange:5000};
  const d={stock:32000,open:false,generation:1,reason(){return '';},
    setTarget(t){this.target=t;return true;},start(){this.open=true;return true;},stop(){this.open=false;}};
  const core={s,deck:{onDeck:1},ringAir:{open:true},surface17:true,depot17:d,guard:{},m:{},
    auto(k){s.auto=k;},sas(k){s.sas=k;}};
  const hands={pitch:0,roll:0,yaw:0,tx:0,ty:0,tz:0,gear:true,brake:1,throttle:0};
  const r=rig({core,city:{},hands}),{ctx,xr,right,read,tap}=r;
  ctx.port17={toggle(on){this.open=on;},freight:{actor:()=>null,leave(){},enabled:true}};
  const op=ctx.moon19=new MoonOps19(ctx),m=op.m;
  function point(id,device=right){
    const i=typeof id==='number'?id:op.panel().keys.findIndex(k=>k.id===id);
    assert(i>=0,'missing '+id);
    const [x,y]=aim(i);
    device.targetRaySpace=pose(x,y,-.26);
  }
  function selectMoon(id,device=right){assert(xr.menu&&xr.moonPage);point(id,device);tap(device,TRIGGER);}
  function acquire(){
    m.plan=m.preview();assert(m.plan.ok,m.plan.reason);
    m.flight=startLunar19(m.plan);m.wait=20;m.result=m.read();m.departing=false;
    core.deck.onDeck=0;s.auto=AUTO.approach;s.prop=0;
    read();read();
    assert(xr.menu&&xr.moonPage&&xr.moonOwned);
  }
  read();
  return {...r,d,core,hands,op,m,point,selectMoon,acquire};
}
test('Pad planner reaches real load, stops for a refusal, and requires confirmation after release',()=>{
  const r=harness(3800),{xr,ctx,read,left,right,op,m,d,core,select,selectMoon,point,tap}=r;
  assert(tileEnabled('moon19',ctx,xr));
  select('moon19');selectMoon('land',left);
  assert.equal(m.route,'land');
  selectMoon('depart');assert(xr.menu&&!m.departing);
  selectMoon('fuel');assert(!xr.menu&&m.fueling&&op.fast&&d.open);
  tap(right,B);assert(xr.menu&&xr.moonPage);selectMoon('fast');
  assert(!xr.menu&&!op.fast&&m.fueling);
  core.s.prop=30000;op.fill();assert(!m.fueling&&!d.open);
  tap(right,B);selectMoon('brake');assert.equal(m.entryMode,'direct');
  point('depart');press(right,TRIGGER);read();read();read();
  assert(xr.menu&&!m.departing);assert.match(xr.note,/Confirm/i);
  press(right);read();selectMoon('depart');assert(!xr.menu&&m.departing&&op.fast);
  assert.equal(core.s.auto,AUTO.takeoff);
  xr.reset('Tracking gap');assert(!op.fast&&xr.menu);
  assert.deepEqual(r.commands,[]);
});

test('Session re-entry preserves a load in progress, a loaded ship, the hold, transfer and the stopped return',()=>{
  const r=harness(),{op,m,core}=r;
  assert(!resumeLunar19());assert(!resumeLunar19(op));
  m.fueling=true;assert(resumeLunar19(op));
  m.fueling=false;op.open=true;assert(resumeLunar19(op));
  core.deck.onDeck=0;assert(!resumeLunar19(op));
  Object.assign(core.s,{gear:0,auto:AUTO.approach,portRange:2,vrelE:3,vrelN:0,vrelU:0});
  assert(!resumeLunar19(op),'Still closing on the hold too quickly');
  core.s.vrelE=.71;assert(resumeLunar19(op));
  op.open=false;r.acquire();assert(resumeLunar19(op));
  m.returning=true;assert(resumeLunar19(op));
  m.flight=null;m.returning=false;m.log.push({event:'17C'});
  op.open=true;core.s.auto=AUTO.off;core.ret={stopped:true};
  assert(resumeLunar19(op));
  core.s.crashed=1;assert(!resumeLunar19(op));
});
test('Space owns shortcuts and analogue axes, including across menu, controller loss and recovery',()=>{
  const r=harness(),{xr,ctx,read,left,right,m,op,hands,select,selectMoon,tap}=r;
  select('live-view');select('resume');assert.equal(xr.liveView,'chase');
  press(left,X,GRIP);press(right,A,GRIP,STICK);r.acquire();
  assert.equal(m.wait,20);assert(!m.running);
  press(left);press(right);read();selectMoon('run');
  assert(!xr.menu&&m.running);assert.equal(ctx.state.warp,1);
  const prior={...hands};
  xr.touch.read=()=>assert.fail('Seat switches read during lunar leg');
  xr.hands.update=()=>assert.fail('Flight grip read during lunar leg');
  for(const id of ['gear','crew','cut','step-out','scene-deck','systems12','port17','live-view','black-box']){
    assert(!tileEnabled(id,ctx,xr));xr.dispatch(id,0);
  }
  assert(!xr.escape.launch(xr,0));
  left.gamepad.axes=[0,0,.8,-.8];right.gamepad.axes=[0,0,.9,-.8];
  press(left,TRIGGER,GRIP,STICK);press(right,TRIGGER,GRIP);read();
  assert.deepEqual(hands,prior);
  left.gamepad.axes=right.gamepad.axes=[0,0,0,0];press(left);press(right);read();
  tap(left,X);assert.equal(m.camera,'cockpit');
  press(right,A);read();read();read();assert.equal(m.wait,0);assert(!m.running&&m.result.t===0);
  press(right);read();tap(right,STICK);assert(m.running);
  tap(right,B);assert(m.running&&xr.menu&&ctx.state.warp===0);
  tap(right,B);assert(m.running&&!xr.menu);
  op.accelerate=true;right.gripSpace.lost=true;read();
  assert(xr.menu&&!m.running&&!op.accelerate);
  tap(left,TRIGGER);assert(xr.menu);
  press(right,STICK,B);right.gripSpace.lost=false;read();read();
  assert(xr.menu&&!m.running);press(right);read();tap(right,B);
  assert(!xr.menu&&!m.running);tap(right,STICK);assert(m.running);
  xr.pose=pose(.22,-.04,.1);tap(left,Y);
  assert.deepEqual(xr.origin,seatOrigin(xr.pose.transform));
  assert(xr.menu);assert.equal(xr.liveView,'chase');assert.equal(xr.viewPress,null);
  tap(right,B);read(501);assert(xr.menu&&!m.running);
  assert.deepEqual(r.commands,[]);assert.deepEqual(hands,prior);
});
test('An interrupted confirmation cannot forfeit fuel or replace the aircraft',()=>{
  const r=harness(),{xr,read,left,right,m,selectMoon,tap}=r;
  r.acquire();
  m.abandon=()=>assert.fail('Stale confirmation forfeited propellant');
  selectMoon('end');assert(m.confirm);
  tap(right,B);tap(right,B);assert(!m.confirm&&xr.menu&&m.owns);
  selectMoon('end');assert(m.confirm);
  left.targetRaySpace.lost=true;read();read();
  assert(!m.confirm&&xr.menu&&m.owns);
  tap(right,B);assert(xr.menu);selectMoon('end');assert(!m.confirm);
  left.targetRaySpace.lost=false;read();
  selectMoon('end');assert(m.confirm&&m.owns);
  selectMoon(15);assert(!xr.menu&&!m.confirm&&m.owns);
  assert.deepEqual(r.commands,[]);
});
test('Real free return reaches the entry switch, a refused transfer stays paused, acceptance restores aircraft input',()=>{
  const r=harness(),{xr,right,tap,m,selectMoon}=r;
  r.acquire();tap(right,B);
  for(let i=0;i<30&&!m.result.done;i++)tap(right,A);
  assert(m.result.success&&m.result.handoff);
  tap(right,B);let attempts=0;
  m.transfer=()=>{
    if(!attempts++){m.message='Interface unavailable';return false;}
    m.returning=true;return true;
  };
  selectMoon('entry');assert(xr.menu&&m.owns);assert.equal(xr.note,'Interface unavailable');
  selectMoon('entry');assert(!xr.menu&&!m.owns&&!xr.moonOwned&&m.returning);
  assert.equal(attempts,2);assert.deepEqual(r.commands,[]);
  tap(right,A);assert.equal(r.commands[0].id,'crew');
});

function canvas(){
  const noop=()=>{},g={words:[],clearRect(){this.words=[];},
    createLinearGradient:()=>({addColorStop:noop}),
    fillText(s,x,y,w){
      assert([x,y,w].every(Number.isFinite));
      assert.doesNotMatch(s,/NaN|undefined|Infinity/);
      assert(parseInt(this.font.match(/(\d+)px/)[1])<=40);
      this.words.push(s);
    }};
  for(const k of ['moveTo','lineTo','roundRect','beginPath','fill','stroke','strokeRect','arc','translate','scale',
      'setLineDash','save','restore','rect','closePath','clip','fillRect'])g[k]=noop;
  return g;
}
test('Preview and live chart share one large instrument, do not advance the mission and leave a clear sightline',()=>{
  const r=harness(),{xr,ctx,m,op,select,selectMoon,tap,left,right}=r;
  document.createElement=()=>({getContext:canvas});
  const ui=new XRConsole();
  try{
    select('moon19');ui.draw(ctx,xr,1);assert.equal(ui.mode,'lunar-menu');
    assert(ui.menu.g.words.includes('FLIGHT PANEL'));selectMoon('map');ui.draw(ctx,xr,2);
    assert(ui.menu.g.words.includes('PREVIEW'));assert(op.review);
    selectMoon('depart');assert(!m.departing&&xr.menu&&op.review);
    tap(right,B);assert(!op.review&&xr.menu&&xr.moonPage);
    selectMoon(15);assert(xr.menu&&!xr.moonPage);
    r.acquire();selectMoon('map');assert(!xr.menu&&m.camera==='chart');
    const state=structuredClone(m.result);
    ui.draw(ctx,xr,10);assert.equal(ui.mode,'lunar-chart');
    assert(ui.menu.g.words.includes('PAUSED'));assert(ui.hud.g.words.includes('T− 00:00:20'));
    assert(ui.menu.mesh.visible&&ui.hud.mesh.visible&&!ui.guide.mesh.visible&&!ui.sight.visible);
    assert(!ui.pilot13&&!ui.controls13);
    const v=ui.menu.map.version;
    ui.draw(ctx,xr,200);assert.equal(ui.menu.map.version,v);
    assert.deepEqual(state,m.result);
    tap(left,X);ui.draw(ctx,xr,250);
    assert(!ui.menu.mesh.visible&&ui.hud.mesh.visible&&ui.mode==='lunar');
    assert(ui.hud.g.words.some(s=>s.includes('Next event')));
    tap(right,B);ui.draw(ctx,xr,260);assert.equal(ui.mode,'lunar-menu');
    assert(ui.menu.g.words.includes('RETURN TO VIEW'));assert(!ui.hud.mesh.visible);
  }finally{ui.dispose();}
});

test('A disconnect at the service desk cancels the lunar load without reopening the hose',()=>{
  const {op,d,core}=harness(3680);
  assert(op.prepare());assert(d.open);
  op.ctx.port17.toggle(true);
  core.s.prop=4900;d.stop(core);
  op.native();
  assert(!d.open&&!op.m.fueling&&!op.fast);
  op.native();assert(!d.open&&op.ctx.port17.open);
});

test('After walking, Brake & load waits for an actual brake receipt and respects failed interlocks',()=>{
  for(const reason of [0,5,6]){
    const {op,core,d,m,hands,ctx}=harness(3700);
    hands.brake=0;
    core.ground17={reason:5};
    const inputs=[];
    ctx.command=id=>{inputs.push(id);if(id==='brake')hands.brake=1;};
    const fuel=op.panel().keys.find(k=>k.id==='fuel');
    assert(fuel.enabled);assert.equal(fuel.name,'Brake & load');
    op.act('fuel');
    assert.deepEqual(inputs,['brake']);
    assert(op.lastOK&&op.fast&&m.fueling);
    assert(!d.open);assert.equal(core.s.prop,3700);
    core.ground17.reason=reason;core.s.t+=.02;
    ctx.port17.toggle(true);
    op.native();
    assert.equal(d.open,reason===0);
    assert.equal(m.fueling,reason===0);
    assert.equal(core.s.prop,3700);
  }
});
