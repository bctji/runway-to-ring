// Traverse the property in the original court frame. No renderer or input
// device, no world clock and no application save. MIT.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHouse24,restoreHouse24,walkHouse24,actHouse24,nearHouse24,
  stepHouse24,validFeet24,stations24 as S,smoothFloor24,dimensions24,
  floorHouse24,stair24,sweepHouse24} from '../src/house24.js';
import {home24,offset24,court24Blocked,court24Ground,turn24} from '../src/court24-plan.js';

const {abs,hypot}=Math;
const near=(x,y,e=1e-6)=>assert.ok(abs(x-y)<e,x+' expected '+y);
function walker(initial=S.approach){
  let p={...initial},h=createHouse24();
  function to(x,z){
    const n=Math.ceil(hypot(x-p.x,z-p.z)/.077);
    for(let i=n;i>0;i--){
      p=walkHouse24(p,(x-p.x)/i,(z-p.z)/i,h);
      assert.ok(validFeet24(p,h),'physical foot position '+JSON.stringify(p));
      const [u,v]=offset24(home24,p.x,p.z);
      assert.equal(court24Blocked(u,v,dimensions24.radius),false,'shared site clearance');
    }
    near(p.x,x);near(p.z,z);
  }
  function use(id){
    assert.ok(nearHouse24(p,h).includes(id),id+' unavailable at '+JSON.stringify(p));
    assert.ok(actHouse24(h,id,p));
    stepHouse24(h,3,p);
    if(id in h.doors)near(h.travel[id],h.doors[id]?1:0);
  }
  function save(){
    const copy=restoreHouse24(JSON.stringify(h));assert.deepEqual(copy,h);
    assert.notEqual(copy,h);assert.notEqual(copy.doors,h.doors);assert.notEqual(copy.travel,h.travel);
    h=copy;
  }
  return {get p(){return p},get h(){return h},to,use,save};
}
test('Court 01 pivot, driveway, steps and all named destinations share the survey',()=>{
  near(home24.x,7.24);near(home24.z,-29.42);
  const [x,z]=offset24(home24,0,hypot(home24.x-turn24.x,home24.z-turn24.z));
  near(x,turn24.x);near(z,turn24.z);
  const h=createHouse24();
  for(const [id,p] of Object.entries(S)){
    assert.ok(validFeet24(p,h),id);
    const [x,z]=offset24(home24,p.x,p.z);
    assert.ok(!court24Blocked(x,z,.255),id);
  }
  const apron=(x,z)=>court24Ground(...offset24(home24,x,z));
  near(apron(5.14,2.20),.04,.004);near(apron(-.54,2.603),.04,.004);
  near(floorHouse24(-.54,2.5),.108);near(floorHouse24(-.54,2.11),.216);
  near(floorHouse24(-.54,1.334),.325);
});

test('walk from the path through every room, upstairs and back, using only reached actions',()=>{
  const a=walker();
  a.to(-.54,1.34);a.use('paint');a.use('front');
  a.to(-.54,-1.72);a.use('lights');a.save();
  assert.equal(a.h.lights,false);assert.equal(a.h.paint,1);
  a.to(-.54,-2.58);a.to(-5.95,-2.58);a.to(-.97,-2.58);
  a.to(-.97,-7.28);a.to(-3.28,-7.28);a.to(-.97,-7.28);
  a.to(-.97,-3.18);a.to(1.05,-3.18);a.to(1.05,-9.39);
  near(a.p.y,dimensions24.upper);
  a.to(-.97,-9.39);a.use('balcony');a.to(-.97,-12.36);
  a.to(-.97,-6.991);a.to(-4.34,-6.991);a.to(-4.34,-7.56);
  a.to(-4.34,-6.991);a.to(-.97,-6.991);a.to(-.97,-2.32);
  a.to(-6,-2.32);a.to(-6,-.705);a.use('pc');a.save();
  assert.ok(a.h.pc);a.use('pc');
  a.to(-6,-2.32);a.to(-.97,-2.32);a.to(-.97,-9.39);
  a.to(1.05,-9.39);a.to(1.05,-2.42);
  near(a.p.y,dimensions24.floor);
  a.use('utility');a.to(5.14,-2.42);near(a.p.y,.04);
  a.to(5.14,1.15);a.use('garage');a.to(5.14,3.61);
  a.to(5.14,-4.45);a.to(4.79,-4.45);a.use('paint');a.save();
  a.to(4.79,-2.42);a.to(-.97,-2.42);a.to(-.97,-9.39);a.use('back');a.to(-.97,-15.22);
  near(a.p.y,0);assert.equal(a.h.paint,2);assert.equal(a.h.lights,false);
});

test('solid walls, glazing, roof deck edges and closed leaves stop a large walk',()=>{
  const h=createHouse24();
  const walk=(x,y,z,dx,dz)=>walkHouse24({x,y,z},dx,dz,h);
  assert.ok(walk(-.54,0,6,0,-24).z>.2,'front door');
  assert.ok(walk(5.14,0,7,0,-24).z>2.3,'garage');
  assert.ok(walk(-.97,0,-16,0,15).z< -10.5,'patio');
  assert.ok(walk(-.97,3.385,-12,0,15).z< -10.5,'balcony');
  assert.ok(walk(1.05,.325,-2.42,12,0).x<1.93,'utility');
  assert.ok(walk(-6,0,4,0,-29).z>1.47,'front glass');
  assert.ok(walk(-12,0,-8.72,24,0).x< -8.7,'side glass');
  assert.ok(walk(-.97,3.385,-12,0,-45).z> -13.18,'upper edge');
  assert.ok(walk(-.97,3.385,-5,9,0).x<.15,'stair void');
  assert.ok(walk(-5.95,.325,-2.58,0,6).z< -2.05,'coffee table');
  assert.equal(actHouse24(h,'pc',S.foyer),false,'other floor');
  assert.ok(!validFeet24({x:-6,y:3.385,z:-.144},h),'desk collision');
  assert.ok(!validFeet24({x:5,y:3.385,z:-5},h),'garage roof');
  assert.ok(!validFeet24({x:NaN,y:0,z:0},h));
});

test('all seventeen ridden treads have a continuous headset eye line',()=>{
  const h=createHouse24(),s=stair24;
  let p={...S.stairs};
  const levels=new Set();
  let eye=smoothFloor24(p);
  for(let i=0;i<201;i++){
    p=walkHouse24(p,0,-.03,h);
    if(p.y>.325)levels.add(p.y);
    assert.ok(abs(smoothFloor24(p)-eye)<.0201);
    eye=smoothFloor24(p);
  }
  assert.equal(levels.size,s.count);near(p.y,3.385);
  for(let i=0;i<201;i++)p=walkHouse24(p,0,.03,h);
  near(p.y,.325);near(p.z,S.stairs.z);
});

test('a trapped closing portal reverses, an obstructed opening pauses, valid in-progress saves resume',()=>{
  const h=createHouse24();
  assert.ok(actHouse24(h,'front',S.porch));
  stepHouse24(h,.29,S.porch);assert.ok(h.travel.front>0&&h.travel.front<1);
  const copy=restoreHouse24(h);stepHouse24(copy,.77,S.porch);near(copy.travel.front,1);
  const mid={x:-.54,y:.325,z:0};
  assert.ok(validFeet24(mid,copy));
  assert.ok(actHouse24(copy,'front',mid));stepHouse24(copy,2,mid);
  assert.ok(copy.doors.front&&validFeet24(mid,copy),'no crush');
  stepHouse24(copy,1,S.foyer);near(copy.travel.front,1);
  assert.ok(actHouse24(copy,'front',S.foyer));stepHouse24(copy,1,S.foyer);
  near(copy.travel.front,0);
  const inside={x:-.54,y:.325,z:-.62};
  assert.ok(actHouse24(copy,'front',inside));stepHouse24(copy,1,inside);
  assert.ok(copy.travel.front<1&&validFeet24(inside,copy));
  stepHouse24(copy,1,S.foyer);near(copy.travel.front,1);
  for(const dt of [NaN,-4,0,Infinity]){const b=structuredClone(copy);stepHouse24(copy,dt);assert.deepEqual(copy,b)}
  for(const edit of [o=>o.paint=3,o=>o.pc=1,o=>o.travel.front=-1,o=>o.lights=null,o=>o.version++,o=>o.doors.side=true]){
    const b=structuredClone(h);edit(b);assert.equal(restoreHouse24(b),null);
  }
  assert.equal(restoreHouse24('{'),null);
});

test('model-aircraft sweep sees sloping roofs, chimney, glazing and occupied balconies',()=>{
  const pass=(x,y,z,X,Y,Z)=>sweepHouse24(x,y,z,X,Y,Z,.22);
  assert.equal(pass(-6,11,9,-6,11,-21),null);
  assert.equal(pass(10,1.9,-3,17,1.9,-3),null);
  for(const [x,z] of [[-6,1.24],[5.14,2.15],[-.54,0],[-.97,-12.1]]){
    const hit=pass(x,1.75,z+6,x,1.75,z-2);
    assert.equal(hit.kind,'house');assert.ok(hit.t>=0&&hit.t<=1);
  }
  assert.equal(pass(-7.16,10.7,-6.21,-7.16,9.61,-6.21).kind,'house');
  const ridge=pass(-1,7.9,2,-1,7.9,-6);
  assert.ok(ridge.t>.26&&ridge.t<.7,'inclined roof, not eave height');
  assert.equal(pass(-.97,4,-16,-.97,4,-12).kind,'house');
});
