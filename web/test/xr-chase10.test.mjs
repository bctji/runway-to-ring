// Live XR chase. Exercise the mount only, without lenses, DOM, GPU or a browser.
// The final test also runs the released 50 Hz dynamics and geometric guard. MIT.
import assert from 'node:assert/strict';
import test from 'node:test';
import {XRChase10} from '../src/xr-chase10.js';
import {add, sub, scale, length, unit, dot, cross, bodyAxes, heightOf, RE} from '../src/frames.js';
import {DT, RING, SAS} from '../src/core.js';
import {SCENE,handsFor} from '../src/scenes-cards.js';
import {vessel,start} from './city-guard-flight.mjs';
import {CityGuard} from '../src/city-guard.js';
import {makeAirspace} from '../src/airspace.js';

const pi=Math.PI,rad=pi/180;
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const ahead=q=>unit(sub(q.target,q.eye));
const angle=(a,b)=>Math.atan2(length(cross(a,b)),dot(a,b));
const horizon=(q,u)=>unit(sub(ahead(q),scale(u,dot(ahead(q),u))));
const earth=p=>unit(add(p,[0,0,RE]));
const near=(a,b,tol=1e-6)=>assert(length(sub(a,b))<tol,JSON.stringify({a,b,tol}));
const body=(yaw=0,pitch=0,roll=0)=>{
 const f=[Math.sin(yaw),Math.cos(yaw),0],r=cross(f,Z);
 const mix=(a,b,t)=>add(scale(a,Math.cos(t)),scale(b,Math.sin(t)));
 const d=mix(scale(Z,-1),f,pitch);
 return {fwd:mix(f,Z,pitch),right:mix(r,d,roll),down:mix(d,scale(r,-1),roll)};
};
const ring={ringE:0,ringN:0,ringU:500000,ringAxE:0,ringAxN:1,ringAxU:0};
const place=(c=0,h=10)=>[0,c,ring.ringU+RING.floor-h];
function valid(q,P){
 const v=ahead(q),toCraft=unit(sub(P,q.eye));
 assert([...q.eye,...q.target,...q.up].every(Number.isFinite));
 assert(Math.abs(length(q.up)-1)<1e-8);
 assert(Math.abs(dot(q.up,v))<1e-7);
 assert(dot(v,toCraft)>.99,'ship near optical center');
 assert(length(sub(q.eye,P))>21,'mount outside the aircraft');
}

test('airframe roll and vertical loops leave the horizon stable',()=>{
 const p=[0,0,3000],ctx=Object.freeze({s:Object.freeze({})});
 for(const sign of [-1,1]){
   const view=new XRChase10();
   const initial=view.pose(ctx,body(),p,Z,DT);
   for(let j=0;j<=720;j++){
     const q=view.pose(ctx,body(0,0,sign*j*rad),p,Z,DT);
     near(q.eye,initial.eye);near(q.up,initial.up);
   }
   for(let j=0;j<=720;j++){
     const q=view.pose(ctx,body(0,sign*j*rad,0),p,Z,DT);
     valid(q,p);near(q.eye,initial.eye);near(q.up,initial.up);
   }
 }
});

test('the first vertical attitude, sustained turns, opposite headings and dropped frames stay finite',()=>{
 const p=[0,0,3000],cam=new XRChase10(),ctx={s:{}};
 let q=cam.pose(ctx,body(0,pi/2),p,Z,0);
 valid(q,p);
 for(const yaw of [pi/2,-pi/2,0]){
   let peak=0;
   for(let i=0;i<400;i++){
     const dt=i===0?.45:.02;
     const next=cam.pose(ctx,body(yaw,.1,i*.25),p,Z,dt);
     valid(next,p);
     const delta=angle(horizon(q,Z),horizon(next,Z));
     peak=Math.max(peak,delta/Math.min(dt,.1));
     q=next;
   }
   assert(peak<=.600001&&peak>.2);
   assert(angle(horizon(q,Z),body(yaw).fwd)<.001);
 }
});

test('the camera follows translation immediately and freezes the relative mount on pause',()=>{
 const cam=new XRChase10(),p=[0,0,500000],ctx={s:{}};
 const a=cam.pose(ctx,body(),p,Z,.02);
 near(sub(a.eye,p),[0,-47,12]);
 let last=p;
 for(let j=1;j<=180;j++){
   const next=add(p,scale(X,j*7616/90));
   const q=cam.pose(ctx,body(),next,Z,1/90);
   near(sub(q.eye,next),sub(a.eye,p));last=next;
 }
 const b=cam.pose(ctx,body(1),last,Z,.02);
 const locked={s:ring,cityGuard:{camera(){throw Error('paused frame probed the city');}}};
 for(let i=0;i<20;i++)assert.deepEqual(cam.pose(locked,body(2,1,2),last,Y,0),b);
 b.up[0]+=2;
 valid(cam.pose(locked,body(),last,Z,0),last);
 cam.reset();
 const fresh=cam.pose(ctx,body(pi/2),last,Z,0);
 near(sub(fresh.eye,last),[-47,0,12]);
});

test('a 180 degree Earth to Ring handover and return has bounded per-frame motion',()=>{
 const ctx={s:ring},cam=new XRChase10(),nose=body(pi/2);
 let previous;
 for(const sign of [1,-1]){
   for(let i=0;i<=1500;i++){
     const c=sign===1?Math.max(0,10000-i*8):Math.min(10000,i*8);
     const p=place(c,1300);
     const q=cam.pose(ctx,nose,p,Z,DT);
     valid(q,p);
     if(previous){
       assert(angle(previous.up,q.up)<=.301*DT);
       assert(angle(previous.fwd,ahead(q))<=.301*DT);
       assert(length(sub(previous.mount,sub(q.eye,p)))<.32);
     }
     previous={up:q.up,fwd:ahead(q),mount:sub(q.eye,p)};
   }
   assert(dot(previous.up,Z)*sign<-.96);
 }
 // At the hub the cylindrical normal is undefined. Yaw still follows a
 // well-defined Earth reference, independent of which side was approached.
 for(const x of [-.0001,0,.0001]){
   const p=[x,0,ring.ringU],v=new XRChase10().pose(ctx,body(),p,Z,DT);
   valid(v,p);near(sub(v.eye,p),[0,-47,12]);
 }
});

test('ground, a ridge on the sight line and the rotating wall bound the eye',()=>{
 const cam=new XRChase10(),p=[0,0,3];
 const ctx={s:{},groundUnder:pos=>Math.abs(pos[1]+23.5)<1?18:0};
 const ridge=cam.pose(ctx,body(),p,Z,0);valid(ridge,p);
 assert(heightOf(scale(add(ridge.eye,p),.5))>19.99);
 ctx.groundUnder=()=>0;
 const recovered=cam.pose(ctx,body(),p,Z,.02);
 assert(recovered.eye[2]<ridge.eye[2]&&ridge.eye[2]-recovered.eye[2]<2);
 for(const sign of [-1,1]){
   const g=place(sign*456,12);
   const q=new XRChase10().pose({s:ring},body(sign>0?pi:0),g,Z,DT);
   valid(q,g);
   assert(Math.abs(q.eye[1])<=464.001);
   assert(RING.floor-Math.hypot(q.eye[0],q.eye[2]-ring.ringU)>=27.99);
 }
 const corner=(c,h)=>new XRChase10().pose({s:ring},body(pi),place(c,h),Z,DT);
 for(const h of [60,296,330,400,445]){
   const a=corner(499.999,h),b=corner(500.001,h);
   near(a.eye,b.eye,.01);near(a.up,b.up,.001);
 }
 for(const c of [0,435,458]){
   const a=corner(c,295.999),b=corner(c,296.001);
   near(a.eye,b.eye,.01);near(a.up,b.up,.001);
 }
});

test('wall and yoke corners keep shoulder room through axial heading reversals',()=>{
 let samples=0,nearest=Infinity;
 for(const side of [-1,1])for(const h of [269,276,285,295,296,300,322,342])
 for(const c of [419,443,454,464,465,490,500]){
   const p=place(side*c,h),view=new XRChase10();
   let last;
   for(let j=-90;j<=90;j++){
     const yaw=(side===1 ? pi : 0)+j*rad*.2;
     const q=view.pose({s:ring},body(yaw),p,Z,DT);
     valid(q,p);
     nearest=Math.min(nearest,length(sub(q.eye,p)));
     if(last) {
       assert(length(sub(last.eye,q.eye))<1.01);
       assert(angle(ahead(last),ahead(q))<.05);
       assert(angle(last.up,q.up)<.05);
     }
     if(h<=295)assert(RING.floor-Math.hypot(q.eye[0],q.eye[2]-ring.ringU)<296.01);
     last=q;samples++;
   }
 }
 assert(samples===20272&&nearest>=25.99);
});

test('a moving rotating frame carries the eye around the floor through an entire revolution',()=>{
 const camera=new XRChase10();
 let last;
 for(let j=0;j<=3000;j++) {
   const a=j*2*pi/3000,normal=[-Math.sin(a),0,-Math.cos(a)],spin=[Math.cos(a),0,-Math.sin(a)];
   const center=[j*152,0,500000];
   const p=sub(center,scale(normal,4960));
   const s={...ring,ringE:center[0]};
   const q=camera.pose({s},{fwd:spin,down:scale(normal,-1)},p,earth(p),DT);
   valid(q,p);
   const r=sub(q.eye,p);
   assert(dot(normal,r)>11&&dot(spin,r)<-46);
   assert(dot(q.up,normal)>.96);
   if(last)assert(angle(last.up,q.up)<.003);
   last=q;
 }
});

test('a building shortens the sight line and the eye recovers gradually',()=>{
 const camera=new XRChase10(),p=[0,0,100],core={s:{}};
 let distance=31;
 const ctx={core,cityGuard:{camera(c,q,origin){
   assert.equal(c,core);near(origin,p);
   const ray=sub(q.eye,p);
   return ray[1]<-distance ? {...q,eye:add(p,scale(ray,distance/-ray[1]))}:q;
 }}};
 let a=camera.pose(ctx,body(),p,Z,DT);
 assert(a.eye[1]>=-31.00001);valid(a,p);
 distance=16;
 a=camera.pose(ctx,body(),p,Z,DT);
 assert(a.eye[1]>=-16.00001);valid(a,p);
 distance=60;
 for(let i=0;i<300;i++){
   const b=camera.pose(ctx,body(),p,Z,DT);
   valid(b,p);assert(angle(ahead(a),ahead(b))<.025,'bounded return');a=b;
 }
 near(sub(a.eye,p),[0,-47,12]);
 const inside={core,cityGuard:{camera:()=>({eye:p})}};
 valid(camera.pose(inside,body(),p,Z,DT),p);
});

test('50 Hz WASM loops, repeated laps and a roll leave controls, dynamics and guard untouched',async t=>{
 // The standard suite exercises the actual WASM pilot and native guard,
 // plus the real city camera queries. Opt in to the expensive city pilot
 // recovery forecasts as well with XR_CHASE_GUARD=1.
 const fullGuard=process.env.XR_CHASE_GUARD==='1';
 const c=await vessel(),city=new CityGuard();
 city.world=makeAirspace({plain:false});
 const ctx={core:c,cityGuard:city};
 for(const [scene,steps] of [[SCENE.loop,800],[SCENE.loops,1450],[SCENE.floor,330]]){
   const cam=new XRChase10();
   const run=inspect=>{
     start(c,scene,1,1);city.reset();cam.reset();
     const h=handsFor(c.s,c.deck,SAS);
     let previous,peak=0,minDistance=Infinity,inverted=false;
     for(let j=0;j<steps;j++){
       h.pitch=scene===SCENE.loops||scene===SCENE.loop&&j<650?1:0;
       h.roll=scene===SCENE.floor?1:0;
       const s=c.s;
       if(inspect){
         const P=[s.siteE,s.siteN,s.siteU],axes=bodyAxes([s.qw,s.qx,s.qy,s.qz]);
         const q=cam.pose(ctx,axes,P,earth(P),DT);
         valid(q,P);
         const direction=ahead(q);
         if(previous)peak=Math.max(peak,angle(previous,direction));
         previous=direction;minDistance=Math.min(minDistance,length(sub(q.eye,P)));
         inverted ||=Math.abs(c.ringAir.bank)>130;
       }
       c.controls(h);
       if(fullGuard)city.step(c,h,1);else c.step(1);
     }
     assert(!c.guard.saves&&!city.takes&&!city.hit&&!c.s.crashed);
     return {hash:c.hash(),time:c.s.t,fuel:c.s.prop,peak,minDistance,inverted};
   };
   const a=run(true),b=run(false);
   assert.deepEqual([a.hash,a.time,a.fuel],[b.hash,b.time,b.fuel]);
   assert(a.inverted&&a.minDistance>40&&a.peak<.20*rad);
   t.diagnostic('Scene '+scene+' · peak optical step '+(a.peak/rad).toFixed(5)+'° · nearest '+a.minDistance.toFixed(3)+' m');
 }
});
