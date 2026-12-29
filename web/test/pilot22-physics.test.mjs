// Independent interval, conservation and control tests. No UI or page state.
import test from 'node:test';
import assert from 'node:assert/strict';
import {CAP,DRY,EXHAUST,MAX,MM,RM,RATE} from '../src/lunar-dynamics19.js';
import {mouth} from '../src/craft-shape.js';
import {action22,create22,describe22,guide22,step22,predict22,H22} from '../src/pilot22.js';
import {gravity22} from '../src/pilot22-motion.js';
import {basis22} from '../src/pilot22-ground.js';

const near=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,`${a} vs ${b} ±${t}`);
const state=o=>create22({x:0,y:100,z:0,pilot:'manual',guard:false,...o});
const one=(s,u={})=>step22(s,u,H22);

test('A full interval in vacuum conserves mass and impulse, follows lunar gravity, and has no drag',()=>{
  for(const prop of [1000,CAP]){
    const s=state({prop,throttle:1});
    const {gravity,hover,twr}=describe22(s);
    const g=MM/(RM+s.y)**2-RATE**2*(RM+s.y);
    near(gravity,g);near(hover,g*(DRY+prop)/MAX);near(twr,1/hover);
    assert.ok(g>1.62&&g<1.63);
    one(s,{throttle:1});
    near(s.spent,H22*MAX/EXHAUST);
    near(s.jetImpulse,0);
    near(s.mainImpulse,MAX*H22);
    near(s.vy,EXHAUST*Math.log((DRY+prop)/(DRY+s.prop))-H22*g);
    near(s.vx,0);near(s.vz,0);
  }
  const s=state({vx:100,vz:50,throttle:0});
  const g=gravity22(s);
  one(s);
  near(s.vx,100);near(s.vz,50);near(s.vy,g.ay*H22);
  assert.equal(s.spent,0);
});

test('A partial last burn stops exactly at depletion and coasts for the unpowered fraction',()=>{
  const dt=.007,prop=MAX/EXHAUST*dt;
  const s=state({prop,throttle:1});
  const {ay}=gravity22(s),dv=EXHAUST*Math.log1p(prop/DRY);
  const y=s.y;
  one(s,{throttle:1});
  near(s.mainImpulse,MAX*dt);near(s.dv,dv);
  near(s.vy,dv+ay*H22);
  near(s.y,y+dv*(H22-.5*dt)+.5*ay*H22*H22);
  assert.equal(s.prop,0);assert.equal(s.thrust,0);assert.equal(s.flow,0);
  const impulse=s.mainImpulse;
  for(let j=0;j<80;j++)one(s,{pitch:1,roll:1,turn:1,throttle:1});
  near(s.mainImpulse,impulse);near(s.jetImpulse,0);
  assert.equal(s.yaw+s.pitch+s.roll,0);
});

test('Attitude jets spend from the same feed. No control axis can bypass the limit',()=>{
  const s=state({throttle:1,prop:CAP});
  one(s,{turn:1,roll:1,pitch:1,throttle:1});
  assert.ok(s.thrust<MAX&&s.jetImpulse>0);
  near(s.thrust+s.rcs,MAX,1e-6);
  assert.ok(s.yaw>0&&s.roll>0&&s.pitch>0);
  const a=basis22(s);
  assert.ok(a.f[1]>0&&a.f[2]>0&&a.r[1]<0);
  for(let i=0;i<180;i++){
    const k=i%60<30?1:-1;
    one(s,{pitch:k,turn:-k,roll:k,throttle:1,forward:k,right:-k});
    assert.ok(s.thrust+s.rcs<=MAX+1e-8&&s.flow<=MAX/EXHAUST+1e-8);
    assert.ok(Math.hypot(s.gimbalPitch,s.gimbalYaw)<=.43+1e-12);
    assert.ok(Math.abs(s.pitchRate)<=.34&&Math.abs(s.yawRate)<=.46&&Math.abs(s.rollRate)<=.46);
  }
  near(s.mainImpulse+s.jetImpulse,EXHAUST*s.spent,1e-4);
});

test('Commanded deflection accelerates opposite the physical bell direction in the rotated frame',()=>{
  for(const yaw of [0,Math.PI/2,-.74]){
    const s=state({yaw,throttle:.2,pitch:.17,roll:-.13});
    const u={forward:.5,right:-.48,throttle:.2};
    const b=basis22(s),g=gravity22(s);
    one(s,u);
    const {d}=mouth(1,{swivel:s.nozzle,gimbalPitch:s.gimbalPitch,gimbalYaw:s.gimbalYaw});
    const v=[s.vx-g.ax*H22,s.vy-g.ay*H22,s.vz-g.az*H22];
    for(let i=0;i<3;i++)near(v[i],-s.dv*(d[0]*b.f[i]+d[1]*b.u[i]+d[2]*b.r[i]));
  }
  const s=predict22(state({yaw:Math.PI/2,throttle:.2}),{forward:1,right:1},1);
  assert.ok(s.vx<0&&s.vz>0);
});

test('Command, valve, travel and gear interlock distinguish the 139th and 140th ticks',()=>{
  const s=state({gear:0});
  action22(s,'gear');
  one(s,{throttle:1});
  assert.equal(s.throttleCommand,1);near(s.throttle,.033);
  for(let i=1;i<139;i++)one(s,{});
  assert.ok(s.gear<1&&s.gear>.99);
  one(s);
  assert.equal(s.gear,1);assert.equal(s.throttle,1);
  action22(s,'gear');
  for(let i=0;i<140;i++)one(s);
  assert.equal(s.gear,0);
  const parked=create22({landed:true});
  assert.equal(action22(parked,'gear'),false);
  assert.equal(parked.gear,1);
});

test('Manual coast and brake differ. The brake spends fuel, releasing retains the current throttle',()=>{
  const setup={x:-6,y:35,vx:5,vz:-2,vy:-4};
  const idle=predict22(state(setup),{},7);
  assert.equal(idle.mode,'crashed');assert.equal(idle.spent,0);
  const held=predict22(state(setup),{brake:true},7);
  assert.ok(held.braking&&held.mode==='flying'&&held.pilot==='manual');
  assert.ok(held.spent>40&&held.y>30&&Math.hypot(held.vx,held.vy,held.vz)<.02);
  const command=held.throttle;
  one(held);
  assert.ok(!held.braking&&held.pilot==='manual');
  near(held.throttle,command);
  const overridden=create22();
  one(overridden,{forward:.1});assert.equal(overridden.pilot,'assist');
  one(overridden,{throttle:0});assert.equal(overridden.pilot,'manual');
});

test('Guard permission does not affect crew, hover, or pilot input until a predicted crash',()=>{
  for(const pilot of ['manual','crew','assist']){
    const s=state({pilot,guard:true,throttle:.12});
    const u=pilot==='manual'?{throttle:.13}:{};
    const off=predict22({...s,guard:false},u,1);
    const on=predict22(s,u,1);
    assert.equal(on.taken,false);assert.equal(on.guardProof,null);
    for(const k of ['x','y','z','vx','vy','vz','pitch','yaw','roll','prop','elapsed','mainImpulse','jetImpulse']){
      assert.equal(on[k],off[k]);
    }
  }
});

test('Fixed 50 Hz motion is independent of display cadence. Pause, preview and JSON reload preserve it',()=>{
  const s=state({vx:1,vy:2,throttle:.25});
  const u={pitch:.2,right:-.5,throttle:.16};
  step22(s,u,.01);
  assert.equal(s.elapsed,0);
  const original=structuredClone(s);
  describe22(s);guide22(s,u);step22(s,u,0);
  const preview=predict22(s,u,2.01);
  assert.deepEqual(s,original);
  const restored=JSON.parse(JSON.stringify(s));
  for(let i=0;i<120;i++)step22(restored,u,1/60);
  step22(restored,u,.01);
  for(let i=0;i<20;i++)step22(s,u,.1);
  step22(s,u,.01);
  assert.deepEqual(restored,s);
  assert.deepEqual(preview,s);
  near(s.elapsed,2.02);
  assert.throws(()=>step22(s,u,-1),RangeError);
  assert.throws(()=>step22(s,u,.11),RangeError);
});

test('A loaded Guard recovery replays its accepted force interval exactly and does not alias a preview',()=>{
  const s=state({y:47,vy:-16,guard:true});
  one(s);assert.ok(s.guardProof&&s.taken);
  const before=structuredClone(s);
  const prediction=predict22(s,{throttle:1,pitch:1},45);
  const reloaded=JSON.parse(JSON.stringify(s));
  for(let i=0;i<1500&&reloaded.mode==='flying';i++)one(reloaded);
  assert.deepEqual(prediction,reloaded);
  prediction.guardProof.loss.contact.first.gap=100;
  prediction.target.x=100;
  assert.deepEqual(s,before);
});
