// Seeded six-second challenge trajectories. These are constructed flight paths,
// separate from actual paired pilot-command flights in guard06-flights.mjs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AIRSPACE_B64} from '../web/src/airspace-module.js';
import {instantiate} from '../web/src/airspace-plain.js';
import {makeAirspace} from '../web/src/airspace.js';
import {DECK_S, RF as R} from '../web/src/ring-land.js';
import {treesIn,CELL,STRIDE} from '../web/src/ring-wood.js';
const seed=60603221;
// Verify the projected support balls cover every hull probe, including gear,
// at either endpoint of a forecast chord. This holds at every bank angle.
const source=readFileSync(new URL('../core/city_airspace.cpp',import.meta.url),'utf8');
const rows=part=>Array.from(part.matchAll(/\{([^{}]+)\}/g),m=>m[1].split(',').map(Number));
const hull=rows(source.match(/Probe\s+hull\[\]\s*=\s*\{([\s\S]*?)\};/)[1]);
const stations=rows(source.match(/double\s+along\[\]\[2\]\s*=\s*\{([\s\S]*?)\};/)[1]);
assert.equal(hull.length,38);
assert(stations.every(([x,r])=>Math.abs(x)+r<23));
for(const [x,y,z,r] of hull){
  assert([[0,14],...stations].some(([u,a])=>Math.hypot(x-u,y,z)+r<=a));
}
const xyz=(s,c,h)=>[(R-h)*Math.sin(s/R),c,(R-h)*Math.cos(s/R)];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub=(a,b)=>a.map((x,j)=>x-b[j]);
function run(plain){
  let state=seed;
  const rnd=(a,b)=>a+(b-a)*((state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32);
  const imports={env:{sin:Math.sin,cos:Math.cos,atan2:Math.atan2,tan:Math.tan,exp:Math.exp,triangles:()=>0}};
  const w=plain?instantiate(imports):new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(AIRSPACE_B64,'base64')),imports).exports;
  const p=new Float64Array(w.memory.buffer,w.rollPath(),183),f=new Float64Array(w.memory.buffer,w.pathAxes(),183);
  const out=new Float64Array(w.memory.buffer,w.output(),48);
  const stats={mode:plain?'plain':'WASM',seed,lowHits:0,lowClear:0,missedByOldMargin:0,trafficHits:0,trafficClear:0};
  // At t* the belly of a pitched-up or pitched-down hull reaches the top
  // of a low object. All central positions stay above the 14 m forecast.
  assert(w.addForm(1,2,0,0,10,10,0,14,0));
  for(let i=0;i<2048;i++){
    const nose=!!(i&1),hit=!!(i&2),k=Math.floor(rnd(14,45));
    const yaw=rnd(-.16,.16),a0=(nose?1:-1)*Math.PI/2+yaw;
    const x=nose?15.25:-16.8,left=nose?0:-1.3;
    const v=rnd(50,100),rate=rnd(-.8,.8),lift=rnd(2,6);
    const h=14+(hit?x*Math.sin(a0):rnd(25,34));
    for(let j=0;j<=60;j++){
      const t=.1*(j-k),a=a0+t*rate;
      p.set([-x*Math.cos(a0)+t*v,left,R-h-lift*t*t],3*j);
      f.set([Math.cos(a),0,Math.sin(a)],3*j);
    }
    const legacy=w.scanRoll(60,0),now=w.scanRoll(60,1);
    assert.equal(now===1,hit);
    if(hit){stats.lowHits++;if(legacy<0)stats.missedByOldMargin++;assert(out[0]<=k*.1);}
    else stats.lowClear++;
  }
  // Measured movers, no knowledge of future turns. Independent closest
  // simultaneous point across every chord rather than the solver's entry root.
  for(let i=0;i<2048;i++){
    w.clearTraffic();
    const k=Math.floor(rnd(6,36)),v=rnd(-180,180),trace=rnd(-1,1),bend=rnd(-25,25);
    const vs=rnd(-26,26),vc=rnd(-30,30),vh=rnd(-8,8),r=rnd(.2,6);
    const s=rnd(-120,120),c=2500+rnd(-50,50),h=rnd(40,215);
    const offset=rnd(-46,46);
    const track=t=>xyz(s+vs*t,c+vc*t,h+vh*t);
    let prior=null,minimum=Infinity;
    for(let j=0;j<=60;j++){
      const t=.1*j,d=.1*(j-k);
      const knot=xyz(s+vs*.1*k+v*d+14*d*d,c+vc*.1*k+trace*36*d+bend*d*d,h+vh*.1*k+offset+30*Math.sin(d));
      p.set(knot,3*j);f.set([Math.cos(t),0,Math.sin(t)],3*j);
      const relative=sub(knot,track(t));
      if(j>0&&j<=40){
        const delta=sub(relative,prior);
        const u=Math.max(0,Math.min(1,-dot(prior,delta)/dot(delta,delta)));
        // The danger detector permits a craft already inside its warning
        // shell to separate. Actual overlapping hulls still stop the flight.
        if(u>0)minimum=Math.min(minimum,Math.hypot(...prior.map((a,l)=>a+delta[l]*u)));
      }
      prior=relative;
    }
    assert(w.insertTraffic(17,s,c,h,vs,vc,vh,r,s,c,h));
    const id=w.scanRoll(60,1);
    assert.equal(id===4000017,minimum<=r+19.5,JSON.stringify({i,id,minimum,r}));
    if(id>=0){stats.trafficHits++;assert.equal(out[1],4);assert(out[0]>=0&&out[0]<=4);}
    else stats.trafficClear++;
  }
  assert.equal(stats.missedByOldMargin,1024);
  assert(stats.trafficHits>500&&stats.trafficClear>500);
  console.log(JSON.stringify(stats));
  // Exercise the JS policy with synthetic roll copies. A static conflict
  // that is safe to defer must not silence a later crossing. Only sample
  // the current time. A second encounter is outside the speed-only radius.
  const base=xyz(0,0,60),epoch=17;
  const mock={s:{t:epoch},tv:{hands:1,on:0},guard:{flying:0},m:{HEAPF64:new Float64Array(400),_oc_path_axes:()=>1}};
  const d={sectorS:-DECK_S,along:-60,across:0,vertical:0,height:60,c:0,heading:180};
  const site={id:'tower',s:0,c:56,h:75,w:5,l:5,proxy:true};
  let truncated=false,mover=true,far=false,block=false,reach=0;
  const world=makeAirspace({plain,sites:[site],landscape:false,traffic:(s,c,h,t,range,visit)=>{
    assert.equal(t,epoch);reach=Math.max(reach,range);
    if(mover&&range>=(far?450:100))visit(77,0,far?450:96,60,0,-8,0,1);
  }});
  function copy(_pitch,_roll,_yaw,_lever,_tx,_ty,_tz,_gear,_brake,escape){
    const mem=mock.m.HEAPF64;
    mem[185]=escape&&truncated?33:60;
    for(let j=0;j<=60;j++){
      const t=j*.1,dist=far?38*t*t:6*t*t;
      const c=escape&&!block?-dist:dist;
      mem.set([base[0],c,base[2]],2+j*3);mem.set([1,0,0],186+j*3);
    }
    return 16;
  }
  mock.m._oc_roll_path=copy;
  const ask=()=>{world.reset();return world.threat(d,{inside:1},{pitch:.8,roll:0},false,mock);};
  assert.equal(ask()?.b.id,'traffic-77');assert.equal(world.rollReview.crossing,'traffic-77');
  assert.equal(world.rollReview.canWait,false);
  far=true;
  assert.equal(ask()?.b.id,'traffic-77');assert(reach>600);
  mover=false;
  assert.equal(ask(),null);assert(world.rollReview.canWait);
  block=true;
  assert.equal(ask()?.b.id,'tower');assert.equal(world.rollReview.blockedBy,'tower');
  block=false;truncated=true;
  assert.equal(ask()?.b.id,'tower');assert.equal(world.rollReview.complete,false);
  // A real tree appears only in the escape band. The retained pilot projection
  // stays near the launch site. A truncated recovery may never allow waiting.
  const treeCell=155,D=treesIn(treeCell).data;
  let j=0;while(j<D.length&&D[j+3]<8)j+=STRIDE;
  assert(j<D.length);
  const s0=D[j]-1350,c0=D[j+1],tip=D[j+2]+D[j+3]*.64;
  const obstacle={...site,s:s0,c:c0+55,h:280};
  const forest=makeAirspace({plain,sites:[obstacle],landscape:true,traffic:null});
  mock.m._oc_roll_path=(...args)=>{
    const mem=mock.m.HEAPF64,escape=args.at(-1);mem[185]=60;
    for(let j=0;j<=60;j++){
      const u=j/60;
      const q=escape?xyz(s0+1350*u,c0,250-(250-tip)*u**4):xyz(s0,c0+u*60,250);
      mem.set(q,2+j*3);mem.set([1,0,0],186+j*3);
    }
    return 16;
  };
  const forestD={...d,sectorS:s0-DECK_S,c:c0,height:250};
  assert(forest.threat(forestD,{inside:1},{pitch:.8,roll:0},false,mock));
  assert(forest.loaded.has(treeCell)&&forest.loaded.has(Math.floor(s0/CELL)));
  assert.equal(forest.rollReview.canWait,false);
  assert(forest.rollReview.blockedBy.startsWith('tree-'));
  console.log(JSON.stringify({mode:stats.mode,policyCases:6,expandedReach:reach,forest:forest.rollReview}));
}
run(false);run(true);
