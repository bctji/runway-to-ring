import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRiviera24 as create,restoreRiviera24 as restore,walkRiviera24 as walk,
  stepRiviera24 as step,nearRiviera24 as near,actRiviera24 as act,eyeRiviera24 as eye,
  validRiviera24 as valid,swimRiviera24 as swim,rideRiviera24 as ride,
  stationsRiviera24 as stations,levels24,pool24 as pool
} from '../src/riviera24-plan.js';
const pos=id=>({...stations[id]});
const go=(p,h,x,z)=>Object.assign(p,walk(p,x,z,h));
const lift=key=>({...stations.lift,y:levels24[key]});
test('All visit anchors have a floor and an unoccupied body envelope.',()=>{
  for(const [k,list] of Object.entries({
    roof:['roof','pool','lift','lounger'],suite:['suite','bed','window','lamp','lounge'],lobby:['lobby','transit']
  }))for(const key of list){
    assert.ok(valid(pos(key),create(k)),key);
  }
  assert.ok(!valid(pos('pool'),create('suite')));
  assert.ok(!valid({...pos('pool'),y:NaN},create()));
});
test('The same traveller walks down the slope, swims, exits and rides to the room.',()=>{
  const p=pos('roof'),h=create();
  const fixedX=p.x;
  let previous=eye(p,h),maxStep=0;
  for(let j=0;j<900;j++){
    go(p,h,0,-.031);
    assert.ok(valid(p,h));assert.equal(p.x,fixedX);
    const y=eye(p,h);
    assert.ok(y>=pool.water+.2);
    maxStep=Math.max(maxStep,Math.abs(y-previous));previous=y;
  }
  assert.ok(maxStep<.031);
  assert.equal(swim(p,h),1);
  assert.ok(p.z>pool.far+.22&&p.z<pool.far+.5);
  assert.ok(eye(p,h,.53)>pool.water+.18);
  assert.ok(eye(p,h,2.1)<pool.water+.4);
  go(p,h,-46,0);assert.ok(p.x>pool.left&&p.x<pool.left+.42);
  go(p,h,44,0);assert.ok(p.x<pool.right&&p.x>pool.right-.48);
  go(p,h,0,29);assert.equal(swim(p,h),0);
  assert.ok(!act(h,'suite',p));
  const r=pos('pool');
  for(let i=0;i<260;i++)go(r,h,0,.063);
  assert.equal(swim(r,h),0);assert.ok(r.z>0&&r.z<7.45);
  go(r,h,-1.4-r.x,0);go(r,h,0,9.4-r.z);
  assert.deepEqual(near(r,h),['suite','lobby']);
  assert.equal(act(h,'suite',r),true);
  step(h,10,r);
  assert.equal(h.level,'suite');assert.equal(r.y,57.6);
  go(r,h,0,-14.5);go(r,h,-.688,0);
  assert.ok(near(r,h).includes('bed'));
});
test('Every lift trip gates the car before travelling, replays midway and ends at the named floor.',()=>{
  for(const origin of Object.keys(levels24))for(const target of Object.keys(levels24)){
    if(origin===target)continue;
    const h=create(origin),p=lift(origin);
    assert.ok(act(h,target,p));
    const duration=ride(h).duration;
    assert.ok(duration>5&&duration<20);
    step(h,.38,p);assert.equal(p.y,levels24[origin]);assert.ok(ride(h).gate>0&&ride(h).gate<1);
    assert.deepEqual(near(p,h),[]);
    assert.ok(!act(h,origin,p));
    const y=p.y;step(h,0,p);step(h,-.2,p);step(h,Infinity,p);assert.equal(p.y,y);
    const q=walk(p,2,-1,h);assert.deepEqual(q,{x:p.x,y:p.y,z:p.z});
    step(h,duration/2-.38,p);
    assert.ok(Math.abs(p.y-(levels24[target]+levels24[origin])*.5)<.0001);
    assert.equal(ride(h).gate,0);assert.ok(Math.abs(ride(h).velocity)<=5.71);
    const copy=restore(JSON.stringify(h)),r={...p};
    assert.deepEqual(copy,h);assert.ok(valid(r,copy));
    step(h,200,p);while(copy.level!==target)step(copy,.063,r);
    assert.deepEqual(copy,h);assert.deepEqual(r,p);
    assert.equal(p.y,levels24[target]);assert.ok(valid(p,h));assert.equal(ride(h).gate,1);
    assert.ok(near(p,h).includes(origin));
  }
});
test('No transit from a room or lift request through a wall. The lobby stop has a continuous route.',()=>{
  const h=create('lobby'),p=pos('transit');
  assert.deepEqual(near(p,h),['transit']);assert.ok(act(h,'transit',p));
  go(p,h,0,27.9);assert.deepEqual(near(p,h),['roof','suite']);
  assert.ok(act(h,'roof',p));step(h,30,p);
  assert.equal(h.level,'roof');assert.equal(p.y,72);
  assert.ok(!act(h,'transit',p));go(p,h,0,-2.2);
  assert.ok(!act(h,'suite',p));
  go(p,h,-3.8,0);go(p,h,0,44);assert.ok(p.z<12.56);
  assert.ok(!valid({x:1.227,y:57.6,z:2.98},create('suite')));
});
test('Light switch and rest survive a save. Reclining is reversible with the view direction unchanged.',()=>{
  const h=create('suite'),p=pos('bed'),initial={...p};
  assert.equal(act(h,'bed',p),true);step(h,.558,p);
  const cached=restore(JSON.stringify(h));assert.ok(cached&&valid(p,cached));
  assert.equal(h.rest,cached.rest);step(h,3,p);
  assert.equal(h.rest,1);assert.ok(Math.abs(eye(p,h)-58.644)<1e-6);assert.equal(p.yaw,initial.yaw);
  assert.ok(valid(p,h));assert.deepEqual(near(p,h),['bed']);
  assert.ok(!act(h,'lights',p));go(p,h,12,1);assert.equal(p.x,-4.694);
  assert.ok(act(h,'bed',p));step(h,2,p);assert.deepEqual(p,initial);
  assert.ok(!h.asleep);assert.ok(act(h,'lights',pos('lamp')));assert.equal(restore(h).lights,false);
  assert.ok(act(h,'bed',p));step(h,.61,p);assert.ok(act(h,'bed',p));step(h,.989,p);assert.deepEqual(p,initial);
});
test('Corrupt trips, invented rooms, out-of-seat restores and impossible beds fail closed.',()=>{
  for(const input of [null,'[',{},'4'.repeat(800),
    ...[{version:23},{lights:0},{level:'void'},{target:'__proto__'},{alarm:0},{rest:NaN},{asleep:true},{elapsed:.4},{target:'lobby',elapsed:200}]
      .map(change=>({...create(),...change}))])assert.equal(restore(input),null);
  const h=create('roof'),p=lift('roof');act(h,'lobby',p);step(h,4,p);
  assert.ok(!valid({...p,x:4},h));assert.ok(!valid({...p,y:72},h));
  const t=h.elapsed;step(h,1,{...p,x:44});assert.equal(h.elapsed,t);
});
