import test from 'node:test';
import assert from 'node:assert/strict';
import {create21,step21,action21,restore21} from '../src/moon21.js';
import {height21,barrier,distance,BOOT,occupy23} from '../src/moon21-world.js';
import {CAP} from '../src/lunar-dynamics19.js';
import {planLunar19,startLunar19,advanceLunar19} from '../src/lunar19.js';
import {create23,act23,step23,restore23} from '../src/hab23.js';
import {contact23,thrust23} from '../src/hab23-freight.js';
import {yard23,clear23,pad23,solids23,cargoes23} from '../src/yard23.js';

const near=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,a+' differs from '+b);
const action=(h,id,options)=>assert.ok(act23(h,id,options),id+' refused with '+h.note);
const offset=(p,x,z=0)=>({x:p.x+x*Math.cos(p.yaw)-z*Math.sin(p.yaw),
  z:p.z+x*Math.sin(p.yaw)+z*Math.cos(p.yaw)});
const survey=site=>{
  // Same timing, rover controls and use sequence as moon21-visit.test.mjs.
  const s=create21(site);
  function run(n,command={}) {
    for (let i=0;i<n;i++) step21(s,command,.1);
  }
  function use(note) {
    assert.ok(action21(s,'use')); assert.equal(s.note,note);
  }
  assert.ok(action21(s,'jump')); run(4); run(29);
  s.yaw-=5*Math.PI/6;
  run(33,{forward:1}); run(7);
  for (const id of ['cache','deploy','drive']) use(id);
  run(68,{forward:1}); run(42,{brake:true});
  for (const id of ['park','sample','science','solar','beacon','habitat']) use(id);
  assert.deepEqual(restore21(s),s);
  return s;
};
function walk(s,y,h,to) {
  // Use the live dynamic barriers and independently reject any step
  // intersecting the added solids, without needing a host view.
  const obstacles=solids23(y,h);
  occupy23(s,obstacles);
  for (let i=0;i<320;i++) {
    const d=distance(s,to);
    if (d<.03 && Math.hypot(s.vx,s.vz)<.06) return;
    s.yaw=Math.atan2(to.z-s.z,to.x-s.x);
    const before=s.elapsed;
    step21(s,{forward:Math.min(.7,.85*d)},.05);
    step23(h,s.elapsed-before);
    assert.ok(s.grounded && s.mode==='walk');
    near(s.y,height21(s.x,s.z,s.site));
    for (const q of obstacles) assert.ok(distance(s,q)>BOOT+q.r,'intersected vehicle or annex');
  }
  assert.fail('No walking route from '+[s.x,s.z]+' to '+[to.x,to.z]);
}

for (const site of ['near','far']) {
  test(site+' • fly to the survey, walk to each pallet and keep the original ship fuel',()=>{
    const plan=planLunar19({site,route:'land',entryMode:'brake-interface',prop:CAP,departureDv:300});
    assert.ok(plan.ok,plan.reason);
    const flight=startLunar19(plan), touchdown=advanceLunar19(flight,plan.launchTime-1800);
    assert.equal(touchdown.phase,'surface');
    assert.equal(touchdown.site,site);
    const s=survey(touchdown.site), before=structuredClone(s);
    const h=create23({site}), y=yard23(s);
    const b=s.builds.find(k=>k.id==='habitat');
    assert.deepEqual(clear23(s,y,h),{door:true,annex:true,dispatch:true,landing:false});
    assert.deepEqual(s,before);
    near(distance(y.door,offset(b,3.32)),0);
    near(y.door.y,height21(y.door.x,y.door.z,site));
    near(distance(y.annex,offset(b,-4)),0);
    near(y.annex.y,b.y);
    assert.equal(y.pads.length,3);
    assert.deepEqual(cargoes23(h),[]);
    assert.deepEqual(solids23(y,h),[]);
    const surveyTime=s.elapsed;
    walk(s,y,h,y.door); action(h,'commission'); step23(h,8);
    for (const [i,pad] of y.pads.entries()) {
      assert.ok(y.pads.slice(0,i).every(p=>distance(p,pad)>5.1));
      near(distance(y.door,pad),11);
      assert.equal(barrier(s,pad.x,pad.z,2.05),-Infinity);
      for (const x of [-.96,.96]) for (const z of [-.91,.91]) {
        const foot=offset(pad,x,z);
        assert.ok(Math.abs(height21(foot.x,foot.z,site)-pad.y)<.12);
      }
      action(h,'enter'); step23(h,6);
      assert.equal(h.where,'inside');
      if (i===1) {
        action(h,'expand',{clear:clear23(s,y,h).annex});
        assert.equal(solids23(y,h).length,2);
        occupy23(s,solids23(y,h));
        assert.equal(barrier(s,y.annex.x,y.annex.z,BOOT),y.annex.y+y.annex.h);
        assert.equal(clear23(s,y,h).annex,true);
        step23(h,10,{expansionClear:clear23(s,y,h).annex});
        assert.ok(h.expanded);
      }
      action(h,'dispatch',{clear:clear23(s,y,h).dispatch});
      const count=i+Number(h.expanded);
      assert.equal(solids23(y,h).length,count);
      step23(h,4);
      const force=thrust23(h.cargo);
      near(force.x,200); near(force.y,480*2.095);
      near(distance(pad23(y,h.cargo),offset(pad,120)),0);
      assert.equal(clear23(s,y,h).dispatch,false);
      step23(h,23.95);
      assert.equal(solids23(y,h).length,count);
      step23(h,.05,{landingClear:clear23(s,y,h).landing});
      assert.equal(h.cargo.stage,'landed');
      assert.equal(solids23(y,h).length,count+1);
      occupy23(s,solids23(y,h));
      near(barrier(s,pad.x,pad.z,BOOT),pad.y+2.72);
      assert.deepEqual(thrust23(h.cargo),{x:0,y:0});
      action(h,'exit'); step23(h,6);
      const access=offset(pad,-2.6);
      walk(s,y,h,access);
      near(distance(s,offset(pad,-1.43)),1.17,.04);
      action(h,'unload'); step23(h,4); action(h,'claim');
      assert.equal(solids23(y,h).length,count+1);
      assert.equal(cargoes23(h).length,i+1);
      walk(s,y,h,y.door);
      assert.equal(yard23(s),y);
      assert.deepEqual(yard23(restore21(s)),y);
      const restored=restore23(JSON.stringify(h));
      assert.deepEqual(cargoes23(restored),cargoes23(h));
      assert.deepEqual(solids23(y,restored),solids23(y,h));
    }
    assert.deepEqual(s.builds,before.builds);
    assert.equal(solids23(y,h).length,4);
    assert.equal(clear23(s,y,h).dispatch,false);
    const elapsed=surveyTime+h.elapsed;
    const after=advanceLunar19(flight,elapsed);
    assert.equal(after.phase,'surface');
    near(after.prop,touchdown.prop);
    near(after.t-touchdown.t,elapsed);
  });

  test(site+' • pilot and rover inhibit an unsafe plot without changing assignments',()=>{
    const s=survey(site), q=structuredClone(s), y=yard23(s), h=create23({site});
    const nominal=y.pads[0], check=()=>clear23(s,y,h);
    const park=p=>Object.assign(s.rover,{x:p.x,z:p.z,y:height21(p.x,p.z,site)});
    park(y.door); assert.equal(check().door,false);
    park(y.annex); assert.equal(check().annex,false);
    park(nominal); assert.equal(check().dispatch,false);
    assert.equal(act23(h,'dispatch',{clear:check().dispatch}),false);
    assert.equal(h.stock.boosters,3);
    assert.deepEqual(yard23(s),y);
    Object.assign(s.rover,q.rover);
    Object.assign(s,nominal);
    assert.equal(check().dispatch,false);
    Object.assign(s,{x:y.annex.x,z:y.annex.z});
    assert.equal(check().annex,false);
    Object.assign(s,y.door);
    assert.equal(check().door,true);
    action(h,'dispatch',{clear:check().dispatch});
    assert.equal(check().landing,true);
    step23(h,27.8);
    Object.assign(s,nominal);
    assert.equal(check().landing,false);
    Object.assign(s,y.door);
    park(nominal); assert.equal(check().landing,false);
    step23(h,.2,{landingClear:check().landing});
    assert.equal(h.cargo.stage,'lost');
    assert.equal(h.cargo.blocked,true);
    assert.equal(solids23(y,h).length,1);
    Object.assign(s.rover,q.rover);
    assert.ok(check().dispatch);
    assert.deepEqual(yard23(s),y);
    const shadow=structuredClone(s);
    shadow.builds.find(k=>k.id==='beacon').x=y.annex.x;
    shadow.builds.find(k=>k.id==='beacon').z=y.annex.z;
    assert.equal(clear23(shadow,y,h).annex,false);
  });

  test(site+' • failed engines retain the true impact point and each landed body after restore',()=>{
    const s=survey(site), y=yard23(s), h=create23({site}), impacts=[];
    for (const cut of [4,8,23.9]) {
      action(h,'dispatch',{clear:clear23(s,y,h).dispatch});
      step23(h,4+cut);
      const f=thrust23(h.cargo);
      assert.ok(f.x>0 && f.y>f.x);
      const charged=h.cargo.fuelKg;
      action(h,'fail');
      assert.deepEqual(thrust23(h.cargo),{x:0,y:0});
      const expected=contact23(h.cargo);
      const target=pad23(y,{id:h.cargo.id,...expected});
      if (cut===4) {
        assert.ok(expected.x>27);
        const original={...s.rover};
        Object.assign(s.rover,y.pads[0]);
        assert.ok(clear23(s,y,h).landing);
        Object.assign(s.rover,target);
        assert.equal(clear23(s,y,h).landing,false);
        Object.assign(s.rover,original);
      }
      step23(h,24,{landingClear:clear23(s,y,h).landing});
      near(h.cargo.fuelKg,charged);
      if (cut===23.9) {
        assert.equal(h.cargo.stage,'landed');
        action(h,'unload'); step23(h,4); action(h,'claim');
      } else assert.equal(h.cargo.stage,'lost');
      const p=pad23(y,h.cargo);
      near(distance(p,target),0);
      near(p.y,height21(p.x,p.z,site));
      impacts.push({x:p.x,y:p.y,z:p.z,r:2.05,h:2.72});
      const restored=restore23(JSON.stringify(h));
      const all=cargoes23(restored);
      assert.equal(all.length,h.cargo.id);
      assert.deepEqual(solids23(y,restored),impacts);
      for (const [i,c] of all.entries()) {
        assert.equal(c.id,i+1);
        assert.ok(c.failed);
        near(c.vy,contact23(c).vy);
        near(c.fuelKg,contact23(c).fuelKg);
        near(distance(pad23(y,c),impacts[i]),0);
        assert.ok(impacts.slice(0,i).every(q=>distance(q,impacts[i])>4.1));
      }
    }
    assert.equal(h.stock.claimed,1); assert.equal(h.stock.lost,2);
    const detached=cargoes23(h);
    detached[0].stage='claimed'; detached.at(-1).trace[0][1]=0;
    assert.equal(h.stock.records[0].stage,'lost');
    assert.equal(h.cargo.trace[0][1],120);
  });
}

test('Recovery of rotated shells is independent of the pilot and rover locations',()=>{
  for (const site of ['near','far']) {
    const s=survey(site), b=s.builds.find(p=>p.id==='habitat');
    for (let i=0;i<24;i++) {
      b.yaw=i*Math.PI/12;
      const y=yard23(s);
      const restored=restore21(s);
      assert.ok(restored);
      assert.equal(y.pads.length,3);
      const next=create21(site,restored);
      assert.deepEqual(yard23(next),y);
      Object.assign(next.rover,y.pads[0]);
      assert.deepEqual(yard23(structuredClone(next)),y);
    }
  }
});

test('An immediate cutoff reaches a steep near-side slope and the recorded wreck stays there',()=>{
  const s=survey('near'), y=yard23(s), h=create23();
  action(h,'dispatch'); action(h,'fail');
  assert.equal(clear23(s,y,h).landing,false);
  step23(h,28,{landingClear:clear23(s,y,h).landing});
  const p=pad23(y,h.cargo);
  assert.ok(h.cargo.blocked && h.cargo.x>40 && h.cargo.stage==='lost');
  const rise=Array.from({length:16},(_,i)=>Math.abs(p.y-
    height21(p.x+2.05*Math.cos(i*Math.PI/8),p.z+2.05*Math.sin(i*Math.PI/8),s.site)));
  assert.ok(Math.max(...rise)>.39);
  action(h,'dispatch',{clear:clear23(s,y,h).dispatch});
  const [wreck]=solids23(y,restore23(JSON.stringify(h)));
  near(wreck.y,height21(p.x,p.z,s.site));
  near(distance(wreck,p),0);
});

test('An old shell facing the beacon keeps its coordinates and refuses the obstructed approach',()=>{
  const s=survey('near'), b=s.builds.find(k=>k.id==='habitat'), beacon=s.builds.find(k=>k.id==='beacon');
  b.yaw=Math.atan2(beacon.z-b.z,beacon.x-b.x);
  Object.assign(beacon,offset(b,3.75));
  beacon.y=height21(beacon.x,beacon.z,s.site);
  const old=restore21(s);
  assert.ok(old);
  const baseline=structuredClone(old), h=create23(), y=yard23(old);
  assert.equal(clear23(old,y,h).door,false);
  assert.deepEqual(old,baseline);
  assert.deepEqual(yard23(restore21(baseline)),y);
});

test('No shell or a different site cannot grant use of somebody else’s plot',()=>{
  const old=create21(), h=create23();
  assert.equal(yard23(old),null);
  assert.equal(pad23(null,h.cargo),null);
  assert.deepEqual(cargoes23(null),[]);
  assert.deepEqual(solids23(null,null),[]);
  const blocked={door:false,annex:false,dispatch:false,landing:false};
  assert.deepEqual(clear23(old,null,h),blocked);
  const far=survey('far');
  assert.deepEqual(clear23(far,yard23(far),h),blocked);
});
