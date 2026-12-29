import test from 'node:test';
import assert from 'node:assert/strict';
import {
  court24Blocked as blocked,court24Ground as ground,court24Hit as hit,court24Sweep as sweep,
  court24Anchors as at,court24Surface as surface,offset24,home24,turn24,polar24,
  trees24,homes24,curbRamps24
} from '../src/court24-plan.js';

const home=(x,z)=>offset24(home24,x,z);
const xz=([x,y,z])=>[x,z];
function free(a,b,r=.31){
  const length=Math.hypot(a[0]-b[0],a[1]-b[1]),n=Math.max(1,Math.ceil(length/.05));
  for(let i=0;i<=n;i++){
    const x=a[0]+i*(b[0]-a[0])/n,z=a[1]+i*(b[1]-a[1])/n;
    assert.equal(blocked(x,z,r),false,'blocked at '+[x,z]+' by '+hit(x,.31,z,r));
  }
}
function route(...pts){for(let j=1;j<pts.length;j++)free(pts[j-1],pts[j])}

test('The 1999 address faces the surveyed turning circle. Thresholds join real surfaces.',()=>{
  const [x,z]=home(0,Math.hypot(5.64,18.92));
  assert.ok(Math.hypot(x-turn24.x,z-turn24.z)<1e-9);
  assert.ok(Math.abs(home24.yaw*180/Math.PI+16.6)<.002);
  for(const id of ['bulb','porch','garage','drive','transit','pilot','threshold','strip','lawn','yard']){
    const [x,y,z]=at[id];
    assert.ok(Math.abs(ground(x,z)-y)<.001,id+' misses grade at '+ground(x,z));
    assert.equal(blocked(x,z),false,id);
  }
  assert.equal(surface(...xz(at.bulb)),'asphalt');
  assert.equal(surface(...xz(at.strip)),'strip');
  assert.equal(surface(...xz(at.transit)),'concrete');
  assert.equal(surface(...xz(at.lawn)),'grass');
  assert.equal(surface(...polar24(0,9.36)),'curb');
  let previous=-.058;
  for(let i=0;i<=26;i++){
    const p=polar24(.669,9.30+.015*i),y=ground(...p);
    assert.equal(surface(...p),'concrete');
    assert.ok(y>=previous-.001&&y-previous<.009,'ramp height '+y);
    previous=y;
  }
  assert.ok(previous>=.039);
});
test('The street reaches the porch, both side yards, the bench and the station on foot.',()=>{
  const bulb=xz(at.bulb);
  route(xz(at.eye),bulb,home(-.54,8.6),xz(at.porch));
  route(bulb,xz(at.drive),xz(at.garage));
  route(bulb,[1.6,10.57],[-6,10.57],xz(at.pilot),[-6,17],xz(at.threshold));
  route(bulb,[-10,-5.2],xz(at.transit));
  for(const side of [-1,1]){
    route(bulb,home(10.43*side,7.56),home(10.43*side,-15.22),xz(at.yard),home(-.97,-14));
  }
  route(xz(at.porch),home(-.54,6.2),xz(at.lawn));
  for(const a of ['bike','mailbox','sprinkler','charge'])assert.ok(blocked(...xz(at[a])),a);
  assert.ok(blocked(-55,0));
  assert.ok(blocked(NaN,0));
});
test('A stopped model, full prop sweep and obstacle overflight are different cases.',()=>{
  assert.equal(hit(...at.charge,.13),'bench');
  assert.equal(hit(-8,1.5,11,.25),null);
  assert.equal(hit(...at.bike,.08),'bike');
  assert.equal(hit(0,Infinity,0,.1),'invalid');
  const run=sweep(-22,.58,-6.12,-9,.58,-6.12,.01);
  assert.equal(run.kind,'hydrant');
  assert.ok(run.t>.42&&run.t<.45);
  const fence=sweep(...as3(home(8,-11)),...as3(home(17,-11)),.1);
  assert.equal(fence.kind,'fence');
  assert.equal(sweep(...as3(home(8,-11),2.1),...as3(home(17,-11),2.1),.1),null);
  function as3(p,h=.66){return [p[0],h,p[1]]}
});
test('RC approach, climb lane and seven metre orbit clear the outdoor envelopes.',()=>{
  for(const z of [14,17,20])for(const h of [.15,1.1,3.1,7.5,9.3]){
    assert.equal(sweep(-84,h,z,53,h,z,.58),null,'blocked strip at '+[z,h]);
  }
  for(const x of [0,2,6,10])assert.equal(sweep(x,4,14,x,9.3,-4,.7),null);
  for(let i=0;i<140;i++){
    const a=polar24(Math.PI*i/70,7),b=polar24(Math.PI*(i+1)/70,7);
    assert.equal(sweep(a[0],9.3,a[1],b[0],9.3,b[1],.84),null,'orbit '+i);
  }
  for(const x of [-84,-75,-70,-64,-57,-52,-43,-38])assert.equal(sweep(x,5.2,0,x,5.2,22,.4),null);
});
test('Both pedestrian curb cuts are connected and every trunk and mast stands outside a dwelling.',()=>{
  for(const a of curbRamps24){
    let prev=turn24.road;
    for(let i=0;i<42;i++){
      const p=polar24(a,turn24.r+i*.025),height=ground(...p);
      assert.equal(surface(...p),'concrete');
      assert.ok(Math.abs(height-prev)<.021);
      assert.equal(blocked(...p),false);
      prev=height;
    }
  }
  for(const [x,z] of [...trees24,xz(at.sock)]){
    assert.equal(surface(x,z),'grass','hardscape at '+[x,z]);
    for(const q of [...homes24,home24]){
      const u=(x-q.x)*Math.cos(q.yaw)-(z-q.z)*Math.sin(q.yaw);
      const v=(x-q.x)*Math.sin(q.yaw)+(z-q.z)*Math.cos(q.yaw);
      const inside=q===home24?Math.abs(u)<8.7&&v>-10.5&&v<2.4:Math.abs(u)<6.94&&v>-9.4&&v<.2;
      assert.ok(!inside,'object inside house at '+[x,z]);
    }
  }
});
