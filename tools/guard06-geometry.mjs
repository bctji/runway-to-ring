// Edition 06. Seeded, camera-free collision oracle for both shipped implementations.
// Construct positive sweeps through a known point on a solid, negative sweeps entirely
// beyond its supporting plane. This oracle needs no copy of the runtime cast code.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {AIRSPACE_B64} from '../web/src/airspace-module.js';
import {instantiate} from '../web/src/airspace-plain.js';
import {makeAirspace} from '../web/src/airspace.js';
import {BUILDINGS} from '../web/src/city-plan.js';
import {Block} from '../web/src/city-render-mesh.js';
import {buildSite} from '../web/src/city-render-sites.js';
import {wallVolumes} from '../web/src/ring-edges.js';
import {treesIn,STRIDE,CELLS} from '../web/src/ring-wood.js';

const Cpp=readFileSync(new URL('../core/city_airspace.cpp',import.meta.url),'utf8');
const probes=Array.from(Cpp.match(/Probe\s+hull\s*\[\s*\]\s*=\s*\{([\s\S]*?)\};/)[1].matchAll(/\{([^{}]+)\}/g),m=>m[1].split(',').map(Number));
assert.equal(probes.length,38);
const seed=0x060bdaf1,legacy=process.argv.includes('--baseline');
const bytes=Buffer.from(AIRSPACE_B64,'base64');
const R=5000,turn=2*Math.PI;
const add=(a,b,k=1)=>a.map((v,j)=>v+b[j]*k),scale=(a,k)=>a.map(v=>v*k);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const point=(s,c,z)=>[(R-z)*Math.sin(s/R),c,(R-z)*Math.cos(s/R)];
const polar=([x,y,z])=>[R*Math.atan2(x,z),y,R-Math.hypot(x,z)];
const norm=a=>scale(a,1/Math.hypot(...a));
const first=(n,gear)=>{
  // Lowest point of the craft in outward normal n. Body Z is down.
  let selected,value=Infinity;
  for(const [x,y,z,r] of probes.slice(0,gear?38:35)){
    const p=[x,y,-z],v=dot(n,p)-r;
    if(v<value){selected={p,r};value=v;}
  }
  return selected;
};
const trees=[];
for(let i=0;i<36;i++){
 const {data:D,count}=treesIn(i*13%CELLS);
 for(let j=0;j<count*STRIDE;j+=STRIDE)trees.push([D[j+3],D[j+4]]);
}
const walls=[...wallVolumes()];
function run(plain){
 let state=seed;
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32);
 const between=(a,b)=>a+rand()*(b-a);
 const imports={env:{...Object.fromEntries(['sin','cos','tan','atan2','exp'].map(k=>[k,Math[k]])),triangles:()=>0}};
 const w=plain?instantiate(imports):new WebAssembly.Instance(new WebAssembly.Module(bytes),imports).exports;
 const out=new Float64Array(w.memory.buffer,w.output(),48);
 const stats={},bad=[];
 function check(family,i,hit,wanted){
   const a=stats[family]??={trials:0,hits:0,clear:0,missed:0,falseStops:0};
   a.trials++;
   if(wanted)a.hits++;else a.clear++;
   if(hit!==wanted){if(wanted)a.missed++;else a.falseStops++;if(bad.length<10)bad.push({family,i,hit,wanted});}
 }
 // Keep each tested solid >140 m from every other one, with room for full hull
 // excursions, and include wrap at the floor seam. Real wall dimensions, tree
 // heights and species are sampled but the individual sites are isolated fixtures.
 for(let i=0;i<8192;i++){
   const j=i%8,gear=!!((i>>4)&1),wanted=!!((i>>3)&1);
   const s=(i%160)*R*turn/160,c=(Math.floor(i/160)-26)*200;
   const sn=Math.sin(s/R),cs=Math.cos(s/R);
   const toWorld=([x,y,z])=>[x*cs+(R-z)*sn,c+y,(R-z)*cs-x*sn];
   out.set([cs,0,-sn,0,1,0,sn,0,cs],8);
   const az=between(0,turn),elev=between(.09,1.56);
   let n=[Math.cos(az)*Math.cos(elev),Math.sin(az)*Math.cos(elev),Math.sin(elev)];
   let shape=0,kind,L,W,H,z=0,edge;
   if(j<4){
     const [h,species]=trees[Math.floor(rand()*trees.length)],shrub=species===7;
     shape=shrub?4:2; H=h;
     const a=h*[.45,.38,.175,.25,.32,.39,.43,.30][species],b=h*(shrub?.50:.37),mid=h*(shrub?.5:.64);
     W=L=2*a;
     // A point with known normal on an ellipsoid of revolution. The trunk is
     // wholly behind this tangent plane for these samples on the upper crown.
     if(j===0)n=[0,0,1];
     const d=Math.hypot(a*n[0],a*n[1],b*n[2]);
     edge=[a*a*n[0]/d,a*a*n[1]/d,mid+b*b*n[2]/d];
     if(!shrub)assert(dot(edge,n)>.74*h*n[2]+.032*h);
     kind=shrub?'shrub':j===0?'crownTop':'crownSlope';
   }else if(j===4){
     const b=walls[Math.floor(rand()*walls.length)];
     L=b.l;W=b.w;z=b.bottom;H=b.h;shape=3;kind='wall';
     edge=[Math.sign(n[0])*L*.5*(R-H)/(R-z),Math.sign(n[1])*W*.5,H];
   }else if(j===5){
     H=between(11,26);z=H-between(1,4);L=between(6,27);W=between(7,15);shape=5;kind='roof';
     n=norm([between(-.5,.5),between(-.9,.9)*2*(H-z)/W,1]);edge=[Math.sign(n[0])*L*.5,0,H];
     assert(Math.abs(n[1])*W/2<(H-z)*n[2]);
   }else{
     kind=j===6?'building':'underside';
     W=between(.15,49);L=between(.15,59);H=between(30,122);z=H-between(.1,25);
     if(j===7)n[2]*=-1;
     edge=[Math.sign(n[0])*L*.5,Math.sign(n[1])*W*.5,j===6?H:z];
   }
   assert.equal(w.addForm(i,shape,s,c,L,W,z,H,0),1);
   const {p,r}=first(n,gear);
   const gap=between(.002,.045)*(wanted?-1:1);
   const centre=add(add(edge,n,r+gap),p,-1);
   const axis=j===5?norm([-n[1],n[0],0]):[-Math.sin(az),Math.cos(az),0];
   assert(Math.abs(dot(axis,n))<1e-9);
   const a=toWorld(add(centre,axis,-between(.3,22))),b=toWorld(add(centre,axis,between(.3,22)));
   w.contact(...a,...a,0,+gear);
   const got=w.contact(...a,...b,1,+gear);
   assert(got===-1||got===i);
   check(kind,i,got===i,wanted);
 }
 // Simultaneous relative-motion oracle. Includes paths intersecting at different
 // instants, oblique motion, gear changes between scenarios and seam crossings.
 out.set([1,0,0,0,1,0,0,0,1],8);
 for(let i=0;i<4096;i++){
   const gear=+(rand()<.5),r=between(.2,5);
   const a=point(between(-30,30),6800,90),b=add(a,[between(-35,35),between(-20,20),between(-10,10)]);
   const j=Math.floor(rand()*(gear?38:35));
   const start=add(a,[probes[j][0]+between(-14,14),-between(4,56),between(-9,9)]);
   const end=add(b,[probes[j][0]+between(-14,14),between(4,56),between(-9,9)]);
   w.clearTraffic();w.contact(...a,...a,0,gear);
   assert.equal(w.insertTraffic(1,...polar(end),0,0,0,r,...polar(start)),1);
   let gap=Infinity;
   for(const [x,y,z,size] of probes.slice(0,gear?38:35)){
     const from=add(add(a,[x,y,z]),start,-1),to=add(add(b,[x,y,z]),end,-1),d=add(to,from,-1);
     const t=Math.min(1,Math.max(0,-dot(d,from)/dot(d,d)));
     gap=Math.min(gap,Math.hypot(...add(from,d,t))-size-r);
   }
   check('moving',i,w.contact(...a,...b,1,gear)===4000001,gap<=0);
 }
 const world=makeAirspace({sites:BUILDINGS,landscape:false,plain});
 let vertices=0,over=0,largest=0;
 // Touch the highest vertex of each static mesh with the support probe from
 // exactly above and contrast with a second pass just clear of the roof.
 for(const b of BUILDINGS){
   if(b.kind==='wheel')continue;
   const g=new Block(2);buildSite(g,b);
   let top=-Infinity,peak;
   for(let j=0;j<g.position.length;j+=3){
     const [x,y,z]=g.position.slice(j,j+3);
     const h=R-x*g.sn-z*g.cs;
     assert(Math.abs(x*g.cs-z*g.sn)<b.l/2&&Math.abs(y-b.c)<b.w/2&&h>=-4);
     if(h>top){top=h;peak=[x,y,z];}
     vertices++;
   }
   if(top>b.h){over++;largest=Math.max(largest,top-b.h);}
   const axis=[g.sn,0,g.cs],m=first([0,0,1],true);
   const base=add(add(peak,axis,-m.r+.004),[m.p[0]*g.cs,m.p[1],-m.p[0]*g.sn],-1);
   const centre=add(base,axis,m.p[2]);
   const q={s:{qw:Math.cos(g.s/2),qx:0,qy:Math.sin(g.s/2),qz:0,gear:1,
     ringRefE:1,ringRefN:0,ringRefU:0,ringAxE:0,ringAxN:1,ringAxU:0}};
   check('meshTop',b.id,world.contact(q,centre,null)?.id===b.id,true);
   check('meshClear',b.id,!!world.contact(q,add(centre,axis,-.012),null),false);
 }
 const totals=Object.values(stats).reduce((o,a)=>{for(const k in a)o[k]=(o[k]||0)+a[k];return o;},{});
 return {mode:plain?'plain':'WASM',seed,sha256:createHash('sha256').update(bytes).digest('hex'),vertices,over,largest,stats,totals,bad};
}
const one=run(false);console.log(JSON.stringify(one));
const two=run(true);console.log(JSON.stringify(two));
assert.deepEqual(one.stats,two.stats);
if(!legacy)assert.equal(one.totals.missed+one.totals.falseStops,0);
