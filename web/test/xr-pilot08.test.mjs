// Controller authority, recovery and projection-independent grip tests. MIT.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {XRPilot08,tracked} from '../src/xr-pilot08.js';
import {idle07,Journey07} from '../src/journey07.js';
import {Pilot07} from '../src/manual07.js';
import {pose,press,source,rig,aimAt} from './xr-pilot08-fixture.mjs';

const close=(a,b,eps=1e-6)=>assert(Math.abs(a-b)<eps,a+' expected '+b);
const rotation=(axis,angle)=>{
  const r=angle*Math.PI/360;
  const q=[0,0,0,Math.cos(r)];q[axis]=Math.sin(r);return q;
};
const grip=(q=[0,0,0,1],z=0)=>({pos:[0,0,z],quat:q,squeeze:true,axes:[0,0]});

function setup() {
  const core={s:{auto:0,gear:1,onGround:1,t:0,crashed:0},guard:{on:1,flying:0},tv:{hands:0},
    deck:{onDeck:0},m:{_oc_form_active:()=>0}};
  const hands={...idle07(),brake:1,gear:true};
  const r=rig({core,city:{},hands}),d=r.direct;
  Object.assign(d,{active:true,ready:true,demo:false,hand:{...hands},pilot:new Pilot07(),j:new Journey07(),cue:{t:0,valid:true}});
  r.read();
  return {...r,core,hands};
}

test('signed wrist axes, both thumbsticks and the throttle are independent of the camera',()=>{
  const {left,right,read,select,xr,hands:h}=setup();
  select('resume');
  press(left,1);press(right,1);read();
  left.gripSpace=pose(-.35,-.5,-.36);right.gripSpace=pose(.18,-.18,-.23,rotation(0,30));
  left.gamepad.axes=[0,0,1,-1];right.gamepad.axes=[0,0,1,-1];read(200);
  close(h.throttle,.5);assert(h.pitch>.99 && h.roll===0);
  assert.deepEqual([h.tx,h.ty,h.yaw,h.tz],[1,1,1,-1]);
  xr.pose=pose(.5,.2,-.12,rotation(1,135));read(200);
  assert(h.pitch>.99);close(h.throttle,.5);
  right.gripSpace=pose(0,0,0,rotation(2,30));
  left.gamepad.axes=[0,0,-1,1];right.gamepad.axes=[0,0,-1,1];read(200);
  assert(h.roll<-.99 && h.pitch===0);
  assert.deepEqual([h.tx,h.ty,h.yaw,h.tz],[-1,-1,-1,1]);
  right.gripSpace=pose(0,0,0,rotation(2,-30));read(200);assert(h.roll>.99);
  right.gripSpace=pose(0,0,0,rotation(0,-30));read(200);assert(h.pitch<-.99);
  press(left);press(right);read();
  assert(h.pitch===0 && h.roll===0);close(h.throttle,.5);
});

test('trigger-selected fine grips have a fifth of the travel with no mid-grip gain jump',()=>{
  const p=new XRPilot08(),hand=idle07(),left=grip(),right=grip();
  const step=()=>p.update({left,right,hand,dt:.25});
  left.trigger=right.trigger=true;step();
  left.pos[2]=-.1;right.quat=rotation(0,32);right.axes[0]=1;
  const a=step();close(a.pitch,.2,.0001);close(a.throttle,.1);close(a.yaw,.2);
  assert(a.fineL && a.fineR);
  left.trigger=right.trigger=false;
  const b=step();close(b.pitch,.2,.0001);close(b.throttle,.1);
  left.squeeze=right.squeeze=false;
  assert(!step().gripR);
});

test('a deliberate rail slide reaches both stops through a sub-dead-zone final increment',()=>{
  const p=new XRPilot08(),hand=idle07(),left=grip();
  for(let i=0;i<=120;i++){
    left.pos[2]=-.2*i/120;
    hand.throttle=p.update({left,hand,dt:1/72}).throttle;
  }
  assert.equal(hand.throttle,1);
  for(let i=120;i>=0;i--){
    left.pos[2]=-.2*i/120;
    hand.throttle=p.update({left,hand,dt:1/72}).throttle;
  }
  assert.equal(hand.throttle,0);
});

test('velocity trim latches only the gripped command and re-grabs at the current setting',()=>{
  const p=new XRPilot08(), right=grip(), hand={...idle07(),pitch:.45,roll:-.52};
  const apply=()=>{
    const o=p.update({right,hand,trim:true,dt:.25});
    Object.assign(hand,{pitch:o.pitch,roll:o.roll});return o;
  };
  right.trigger=true;
  close(apply().pitch,.45);
  right.quat=rotation(0,30);
  close(apply().pitch,.65,.0001);
  right.squeeze=false;
  const retained=apply();
  p.reset();
  close(apply().pitch,retained.pitch);
  right.squeeze=true;right.quat=rotation(2,-10);
  const same=apply();close(same.pitch,retained.pitch);close(same.roll,-.52);
  right.squeeze=false;
  assert.equal(p.update({right,hand,trim:false}).pitch,0);
});

test('pause, standby and blocked Fly never start the guide on a held pose',()=>{
  const {read,select,xr,direct,ctx,left,right}=setup();
  press(left,1);read();select('resume');
  assert(direct.ready && xr.menu && !xr.canFly());assert.match(xr.note,/grips/);
  press(left);left.gamepad.axes=[0,0,.47,0];read();select('resume');
  assert(direct.ready && xr.menu);assert.match(xr.note,/thumbsticks/);
  left.gripSpace.lost=true;read();select('resume');
  assert(direct.ready && xr.menu && ctx.state.warp===0);
  left.gripSpace.lost=false;left.gamepad.axes=[0,0,0,0];read();select('resume');
  assert(!direct.ready && !xr.menu && ctx.state.warp===1);
  press(right,5);read();
  assert(xr.menu && direct.slow(ctx)===0);
  assert.equal(direct.step(ctx,12),ctx.core.s);
  read();read();assert(xr.menu);
});

test('tracking loss, stale samples and a swapped controller require an explicit fresh resume',()=>{
  const {read,xr,select,left,right,frame,hands,ctx}=setup();
  select('resume');press(right,1);read();
  right.gripSpace=pose(0,0,0,rotation(2,-30));read(100);assert(hands.roll>.97);
  right.gripSpace.lost=true;read();
  assert(xr.menu && hands.roll===0 && ctx.state.warp===0);
  right.gripSpace.lost=false;
  press(right,1,5);read();read();assert(xr.menu);
  press(right);read();select('resume');
  const replacement=source('left');press(replacement,3);
  frame.session.inputSources[0]=replacement;read();read();
  assert(xr.menu && hands.brake===1);
  press(replacement);read();select('resume');
  read(600);assert(xr.menu && ctx.state.warp===0);
  read();select('resume');xr.poll(.02);assert(xr.menu);
  read();select('resume');
  right.gamepad.axes[2]=NaN;read();assert(xr.menu);
  assert(!tracked(pose(NaN).transform));
  assert(!tracked(pose(0,0,0,[0,0,0,0]).transform));
  assert(!tracked(null));
  assert(!left.gripSpace.lost);
});

test('A accepts only the offered live reference and never starts a demo',()=>{
  const {select,direct:d,right,tap,commands,core}=setup();
  select('resume');tap(right,4);
  assert(!d.demo && !d.j.armed);
  d.j.pending=2;d.j.phase='transfer';
  d.cue={valid:true,stage:'transfer',action:2,t:-1};tap(right,4);assert(!d.j.armed);
  d.cue={valid:true,stage:'transfer',action:3,t:0};tap(right,4);assert(!d.j.armed);
  d.cue={valid:true,stage:'sweep',action:2,t:0};tap(right,4);assert(!d.j.armed);
  d.cue={valid:true,stage:'transfer',action:2,t:0};core.guard.flying=1;tap(right,4);assert(!d.j.armed);
  core.guard.flying=0;tap(right,4);
  assert.equal(d.j.armed,2);
  tap(right,4);
  assert.equal(commands.filter(c=>c.id==='guide-arm').length,1);
  assert(!d.demo);
});

test('the demo requires its own panel selection, and A takes manual control at 1×',()=>{
  const {ctx,select,direct:d,xr,left,right,read,hands}=setup();
  select('guide-watch');assert(d.demo && xr.menu && !d.ready && ctx.state.warp===0);
  select('resume');assert(!xr.menu && d.demo && d.slow(ctx)===1);
  press(left,1);press(right,1);read();left.gripSpace=pose(0,0,-.45);
  right.gripSpace=pose(0,0,0,rotation(0,35));read();
  assert(!hands.pitch && !hands.throttle);
  press(right,1,4);read();assert(!d.demo && !d.follower && d.everDemo);
  assert.equal(ctx.state.warp,1);
  left.gripSpace=pose(0,0,-.55);read();
  assert(!hands.pitch && !hands.throttle,'must release old grips');
  press(left);press(right);read();press(left,1);read();
  left.gripSpace=pose(0,0,-.65);read();
  close(hands.throttle,.5);
});

test('gear squat lock, brake edges, stale rail after idle, and bookmark are independent actions',()=>{
  const {xr,left,right,read,tap,select,hands,ctx,core}=setup();
  let marks=0;ctx.blackbox={bookmark:()=>{marks++;return 'Marked';}};
  select('bookmark');assert.equal(marks,1);assert.equal(xr.note,'Marked');
  select('resume');tap(left,4);assert(hands.gear);assert.match(xr.note,/locked/);
  core.s.onGround=0;tap(left,4);assert(!hands.gear);
  press(left,3);read();read();assert.equal(hands.brake,0);
  press(left,1);read();left.gripSpace=pose(0,0,-.38);read();
  assert(hands.throttle>.5);
  tap(right,3);assert.equal(hands.throttle,0);
  left.gripSpace=pose(0,0,-.48);read();assert.equal(hands.throttle,0);
  tap(right,5);aimAt(right,'bookmark');press(right,0);read();read();
  assert.equal(marks,2);
});

test('a held right grip cannot carry the velocity setting into deck stick commands',()=>{
  const {xr,ctx,core,read,select,right,hands}=setup();
  select('resume');
  core.m._oc_form_active=()=>2;
  read();press(right,1);read();
  right.gripSpace=pose(0,0,0,rotation(0,24));read(100);
  assert(hands.pitch>.5);
  core.m._oc_form_active=()=>0;
  read();
  assert(xr.right.rawSqueeze && !xr.user.gripR && !hands.pitch && !hands.roll);
  right.gripSpace=pose(0,0,0,rotation(0,5));read(100);
  assert(!hands.pitch);
  press(right);read();press(right,1);read();
  assert(!hands.pitch && xr.user.gripR);
  assert.equal(ctx.state.warp,1);
});

test('recenter, final contact and exit do not grant a controller authority',()=>{
  const {xr,ctx,select,read,right,left,tap,direct:d}=setup();
  select('resume');xr.pose=pose(.3,.4,-.12);tap(left,5);
  assert(xr.menu && xr.origin.x===.3 && !d.demo);
  select('resume');d.j.finished=true;read();
  assert(xr.menu && !ctx.state.warp);assert.match(xr.note,/Parked/);
  read();press(right,5);read();assert(!xr.menu);
  d.j.finished=false;d.j.fail='Outside approach';read();
  assert(xr.menu);assert.match(xr.note,/Outside approach/);
  let exited=0;
  xr.button={};ctx.ring={};xr.hooks.exit=()=>exited++;
  const token=xr.session={};xr.finish(token);xr.finish(token);
  assert(!xr.active && exited===1 && !xr.user && !ctx.state.warp);
});
