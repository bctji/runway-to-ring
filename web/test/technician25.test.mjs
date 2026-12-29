// Physical service access and paid intervals, independent of the aircraft's
// own gate, inventory and evidence. No browser or module build needed. MIT.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTech25,commandTech25,observeTech25,stepTech25} from '../src/technician25.js';
import {LADDER25,DOCK25,STAND25,LENS25,PATCH25,distance25,clear25,route25} from '../src/technician25-route.js';

const step=(s,input={})=>stepTech25(s,input,.02);
const near=(x,y,e=1e-8)=>assert.ok(Math.abs(x-y)<e,x+' expected '+y);
const yes=(s,id)=>assert.equal(commandTech25(s,id),true,id);
const no=(s,id)=>assert.equal(commandTech25(s,id),false,id);
const coast=(s,n,input={})=>{
  let out;
  for(let i=0;i<n;i++)out=step(s,input);
  return out;
};

function follow(s,until,input={}){
  const out=[observeTech25(s)];
  while(!until(out.at(-1))){
    assert.ok(out.length<2500,'guide failed to reach destination');
    const a=out.at(-1),b=step(s,input);
    assert.equal(b.blocked,false);
    assert.equal(b.paidMs,0);
    const speed=a.actor===2?2.35:3.2;
    if(b.actor){
      assert.ok(clear25(a.eye,b.eye),'swept volume at tick '+b.tick);
      assert.ok(distance25(a.eye,b.eye)<=speed*.02+1e-9,'no teleport');
      assert.ok(Math.abs(b.speed-a.speed)<=(a.actor===2?3.4:4)*.02+1e-8);
      if(a.actor===2)assert.equal(b.eye.y,-1.35);
      assert.ok(b.droneJ<=a.droneJ&&b.kitJ<=a.kitJ);
    }else{
      const end=a.actor===2?LADDER25:DOCK25;
      assert.ok(distance25(a.eye,end)<.002,'must physically reach home before camera change');
    }
    out.push(b);
  }
  return out;
}
function arrive(s,id){
  yes(s,id);
  return follow(s,o=>o.mode==='hold',{op:1});
}
function home(s){
  yes(s,'home');
  return follow(s,o=>!o.actor);
}

test('only accepted 20 ms steps move either actor or spend energy',()=>{
  const s=createTech25();
  for(const id of ['lamp','guide','aim','board','home','stop','seal',''])no(s,id);
  const start=observeTech25(s);
  assert.equal(start.mode,'aboard');assert.equal(start.kit,false);
  assert.equal(start.actor,0);assert.equal(start.canScan,false);
  assert.equal(step(s,{op:3}).paidMs,0);
  yes(s,'drone');no(s,'drone');no(s,'walk');no(s,'kit');
  const copy=structuredClone(s);
  for(const dt of [0,-.02,.01,.01999999,.04,20,NaN,Infinity,null,undefined]){
    assert.equal(stepTech25(s,{op:1},dt).paidMs,0);
  }
  step(s,{paused:true,op:1});
  const o=observeTech25(s);
  o.eye.x=0;o.drone.yaw=0;o.droneJ=0;
  assert.deepEqual(s,copy);assert.equal(observeTech25(s).paidMs,0);
  const moved=step(s);
  assert.ok(moved.speed>0&&moved.droneJ<start.droneJ);
  assert.equal(moved.kitJ,start.kitJ);
});

test('suited round trip passes the extended nose, aligns, pays for work and boards',()=>{
  const s=createTech25();
  yes(s,'kit');
  const path=arrive(s,'walk'),out=path.at(-1);
  near(distance25(path[0].eye,LADDER25),0);
  near(distance25(out.eye,STAND25),0);
  assert.equal(path.length-1,927);
  assert.ok(path.some(o=>o.eye.x>18.7&&Math.abs(o.eye.z)<.1));
  assert.ok(path.every(o=>o.drone===null&&o.droneJ===out.droneMaxJ));
  assert.equal(out.actor,2);assert.equal(out.atPatch,true);
  assert.equal(out.atLadder,false);assert.equal(out.speed,0);
  assert.ok(out.canScan&&out.canTool&&out.sight&&out.light>.95);
  near(out.range,1.3743446625937756);near(out.aim,1);near(out.facing,.83772801253);
  near(out.bearing,0);near(out.elevation,0);
  near(out.kitJ,out.kitMaxJ-927*.02*7);
  no(s,'drone');no(s,'kit');no(s,'board');
  for(const [op,total,power] of [[1,1200,11],[2,1600,25],[3,4800,167],[4,2600,41]]){
    const before=s.kitJ;
    let paid=0;
    for(let i=0;i<total;i+=20){
      paid+=step(s,{op}).paidMs;
      assert.equal(observeTech25(s).paidMs,0);
    }
    assert.equal(paid,total);near(before-s.kitJ,total*.001*power);
  }
  const back=home(s);
  assert.ok(back.some(o=>o.eye.x>18.7&&Math.abs(o.eye.z)<.1));
  assert.equal(back.length-1,927);
  const remaining=s.kitJ;
  yes(s,'kit');yes(s,'kit');
  assert.equal(s.kitJ,remaining,'stowing never renews a battery');
});

test('forgotten or exhausted kit denies all work but never strands a walker',()=>{
  const s=createTech25();
  const out=arrive(s,'walk').at(-1);
  assert.ok(out.atPatch&&out.sight&&!out.lamp&&!out.canTool&&!out.canScan);
  no(s,'kit');no(s,'lamp');no(s,'board');
  for(const op of [1,2,3,4])assert.equal(step(s,{op}).paidMs,0);
  home(s);assert.equal(s.kitJ,out.kitMaxJ);
  yes(s,'kit');yes(s,'walk');yes(s,'stop');
  assert.equal(observeTech25(s).atLadder,true);
  yes(s,'board');assert.equal(s.actor,0);
  arrive(s,'walk');
  s.kitJ=1; // test a near-empty pack with insufficient energy for the seal
  const denied=step(s,{op:3});
  assert.equal(denied.paidMs,0);near(denied.kitJ,.86);
  const dark=coast(s,7,{op:3});
  assert.ok(!dark.lamp&&!dark.canTool&&!dark.canScan);
  assert.equal(dark.kitJ,0);no(s,'lamp');
  home(s);assert.equal(s.kitJ,0);
});

test('separate carrier power, paid optical work only, automatic reserve return despite inputs',()=>{
  const s=createTech25();
  yes(s,'kit');
  const path=arrive(s,'drone'),o=path.at(-1);
  assert.equal(path.length-1,290);
  near(distance25(path[0].eye,DOCK25),0);near(distance25(o.eye,LENS25),0);
  assert.equal(o.actor,1);assert.ok(o.drone.lamp&&o.drone.powered);
  assert.ok(o.canScan&&!o.canTool);near(o.aim,1);near(o.facing,1,1e-6);
  no(s,'walk');no(s,'kit');no(s,'board');
  const before=s.droneJ;
  for(const op of [2,3,4,5,1.1,'1',null])assert.equal(step(s,{op}).paidMs,0);
  near(before-s.droneJ,7*.02*103);
  const optical=s.droneJ;
  for(let i=0;i<60;i++)assert.equal(step(s,{op:1}).paidMs,20);
  near(optical-s.droneJ,1.2*107);
  assert.equal(s.kitJ,o.kitMaxJ);
  // No HUD callback, command or wall time. Actual accepted hover ticks.
  let r=observeTech25(s);
  for(let i=0;i<4000&&!r.low;i++)r=step(s);
  assert.equal(r.mode,'reserve');assert.ok(r.low&&!r.lamp&&!r.canScan);
  no(s,'stop');no(s,'lamp');no(s,'guide');
  const back=follow(s,x=>!x.actor,{forward:-1,run:true,up:1,brake:true,op:1});
  assert.ok(back.length>250&&back.at(-1).droneJ>0);
  assert.equal(back.at(-1).canLaunch,false);no(s,'drone');
  const energy=s.droneJ;
  coast(s,300);assert.equal(s.droneJ,energy);
  yes(s,'walk');assert.equal(s.actor,2);
});

test('XR sight and illumination gate each end of a paid step and cannot supply a remote tool',()=>{
  const s=createTech25();yes(s,'kit');yes(s,'walk');
  const remote={...STAND25,yaw:-.449,pitch:.577};
  assert.equal(observeTech25(s,remote).sight,false);
  follow(s,o=>o.mode==='hold');
  const view={...s.eye},away={...view,yaw:view.yaw+Math.PI};
  for(const v of [away,{...view,pitch:NaN},{x:0,yaw:0,pitch:0},{...view,y:view.y+.26}]){
    const q=observeTech25(s,v);
    assert.ok(!q.canTool&&!q.canScan&&q.light<.55);
    assert.equal(step(s,{op:3,view:v}).paidMs,0);
  }
  assert.equal(step(s,{op:2,view}).paidMs,0,'previous invalid endpoint');
  assert.equal(step(s,{op:2,view}).paidMs,20);
  assert.equal(step(s,{op:2,view:away}).paidMs,0);
  assert.equal(step(s,{op:2,view}).paidMs,0);
  const shifted=step(s,{op:2,view:{...view,x:view.x+.05}});
  assert.equal(shifted.paidMs,20);near(shifted.eye.x,view.x+.05);
  near(s.eye.x,view.x);
  yes(s,'lamp');const dark=step(s,{op:3,view});
  assert.ok(dark.sight&&dark.light<.55&&!dark.canScan&&!dark.paidMs);
  yes(s,'lamp');assert.equal(step(s,{op:2,view}).paidMs,20);
  assert.equal(step(s,{op:2,forward:1}).paidMs,0);
});

test('a work request cannot extinguish its own endpoint light',()=>{
  for(const [id,op,joules] of [['walk',3,3.34],['drone',1,2.14]]){
    const s=createTech25();yes(s,'kit');arrive(s,id);
    const key=id==='walk'?'kitJ':'droneJ',floor=id==='walk'?0:observeTech25(s).reserveJ;
    s[key]=floor+joules;
    const next=structuredClone(s);next[key]+=.01;
    const denied=step(s,{op}),paid=step(next,{op});
    assert.equal(denied.paidMs,0);assert.ok(denied[key]>floor);
    assert.equal(paid.paidMs,20);assert.ok(paid.lamp&&paid.light>=.55);
    near(paid[key],floor+.01);
  }
});

test('free look, aim aid, manual acceleration and collision on the wing and drone height limits',()=>{
  const s=createTech25();yes(s,'kit');arrive(s,'walk');
  const start=observeTech25(s);
  const away=step(s,{snap:1,lookPitch:-.55,op:2});
  near(away.bearing,-1);near(away.elevation,.55);
  assert.ok(!away.canTool&&!away.paidMs);
  const look=step(s,{turn:1,tilt:1});
  near(look.eye.yaw,away.eye.yaw+.044);near(look.eye.pitch,away.eye.pitch+.032);
  yes(s,'aim');const ready=coast(s,30);
  assert.equal(ready.canTool,true);
  near(ready.eye.yaw,start.eye.yaw);near(ready.eye.pitch,start.eye.pitch);
  const p=step(s,{forward:1,up:1});
  assert.ok(p.eye.z<start.eye.z&&p.eye.x<start.eye.x);
  assert.equal(p.eye.y,-1.35);
  let prev=p,hit=false;
  for(let k=0;k<80;k++){
    const out=step(s,{forward:1,run:true});
    assert.ok(clear25(prev.eye,out.eye));
    hit||=out.blocked;prev=out;
  }
  assert.ok(hit,'the wing must stop an inward walk');
  yes(s,'stop');assert.equal(coast(s,50).speed,0);
  yes(s,'guide');follow(s,o=>o.mode==='hold');
  assert.equal(coast(s,70).canTool,true);
  home(s);yes(s,'drone');yes(s,'stop');
  const up=coast(s,120,{up:1,run:true});
  assert.ok(up.blocked&&up.eye.y<=1.6&&up.eye.y>1.5);
  const down=coast(s,200,{up:-1,run:true});
  assert.ok(down.blocked&&down.eye.y>=-2.58&&down.eye.y<-2.5);
  const offset=step(s,{forward:1,view:{yaw:Math.PI/2,pitch:0}});
  assert.ok(offset.eye.x>down.eye.x);
  near(offset.eye.z,down.eye.z);
  assert.equal(coast(s,10,{brake:true}).speed,0);
  home(s);
});

test('restored moving guides replay deterministically and reverse only after braking',()=>{
  const s=createTech25();yes(s,'kit');yes(s,'walk');
  coast(s,315);
  const saved=JSON.stringify(s),copy=JSON.parse(saved);
  for(let i=0;i<90;i++)assert.deepEqual(step(s),step(copy));
  const original=structuredClone(s);
  yes(copy,'home');
  const a=step(copy);
  near(original.speed-a.speed,3.4*.02);
  follow(copy,o=>!o.actor);
  assert.deepEqual(s,original);
  follow(s,o=>o.mode==='hold');
  assert.equal(observeTech25(s).canTool,true);
});

test('whole-segment collision, wrong-side sight and recovery from stops across the apron',()=>{
  assert.equal(clear25(LADDER25,STAND25),false);
  const a={x:17,y:0,z:-2},b={...a,z:2};
  assert.ok(clear25(a,a)&&clear25(b,b)&&!clear25(a,b),'extended probe');
  assert.ok(!clear25({x:9,y:0,z:-3.3},{x:12,y:0,z:-3.3}),'ladder between endpoints');
  const s=createTech25();yes(s,'drone');yes(s,'stop');
  Object.assign(s.eye,{x:PATCH25.x,z:-7.05,y:PATCH25.y,yaw:Math.PI,pitch:0});
  const hidden=observeTech25(s);
  assert.ok(hidden.aim>.999&&!hidden.sight&&!hidden.light&&!hidden.canScan);
  let checks=0;
  for(let x=-10;x<=21;x+=.5)for(let z=-11;z<=11;z+=.5){
    const start={x,y:1.6,z};
    if(!clear25(start,start))continue;
    for(const goal of [LADDER25,DOCK25,STAND25,LENS25]){
      let p=start,d=0;
      const path=route25(start,goal);
      assert.ok(path.length>0);
      for(const q of path){
        assert.ok(clear25(p,q));d+=distance25(p,q);p=q;
      }
      near(distance25(p,goal),0);
      if(goal===DOCK25)assert.ok(d<65);
      checks++;
    }
  }
  assert.ok(checks>7000);
  // Reserve begins far aft on the opposite side, near the height limit.
  Object.assign(s.eye,{x:-10,y:1.6,z:-11});
  s.droneJ=hidden.reserveJ;
  const dock=follow(s,o=>!o.actor,{forward:1,up:1,brake:true});
  assert.ok(dock.at(-1).droneJ>0);
});
