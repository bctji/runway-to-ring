import {Ripples17,canal17,wetGrate19} from './wash17.js';
import {sameSurfaceMark17} from './surface-tape17.js';
// Finite material, wheel-by-wheel contact energy and marks in the surface frame. MIT.
import * as THREE from 'three';
import {Y} from '../../vendor/flight-web/src/airport-layout.js';
import {seeded} from './fx-math.js';
const TAU=2*Math.PI,cap=x=>Math.max(0,Math.min(x,1));
export function smoke17(joules,speed){
  if(!Number.isFinite(joules)||!Number.isFinite(speed))return 0;
  return cap(1-Math.exp(-Math.max(0,joules)/58000))*cap((Math.abs(speed)-1)/14);
}
export function plume17(jet,remaining,wet=false){
  if(!jet.on||jet.gap>65||jet.gap<0)return 0;
  const intensity=cap((jet.wash-22)/210);
  return intensity*intensity*cap(1-jet.gap/65)**2*(wet?1:.18+.82*cap(remaining));
}
export function wheelContact17(body,x,z,foot,U){
  const contact=new THREE.Vector3(x,-3,z).applyQuaternion(body.quaternion).add(body.position);
  return contact.addScaledVector(U,.045-contact.clone().sub(foot).dot(U));
}
const xyz=[[10,0],[-3,-3.5],[-3,3.5]];
const v3=(p)=>new THREE.Vector3(...p);
class Stripes {
 constructor(parent){
   this.max=1152;this.index=0;this.count=0;
   const g=new THREE.BufferGeometry();
   this.p=new THREE.BufferAttribute(new Float32Array(this.max*18),3);
   this.c=new THREE.BufferAttribute(new Float32Array(this.max*24),4);
   g.setAttribute('position',this.p);g.setAttribute('color',this.c);
   g.setDrawRange(0,0);
   const m=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false,vertexColors:true,
     polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,side:THREE.DoubleSide,toneMapped:false});
   m.forceSinglePass=true;
   this.mesh=new THREE.Mesh(g,m);this.mesh.name='Zero-One · rubber';this.mesh.frustumCulled=false;
   this.mesh.renderOrder=2;
   parent.add(this.mesh);
 }
 reset(){this.count=this.index=0;this.mesh.geometry.setDrawRange(0,0);}
 draw(a,b,width,strength){
   const j=(this.index++%this.max)*6;
   for(let i=0;i<6;i++){
     const point=[a,b,a,b,b,a][i],side=[-1,-1,1,-1,1,1][i];
     const p=point.p.clone().addScaledVector(point.side,side*width);
     this.p.setXYZ(j+i,p.x,p.y,p.z);this.c.setXYZW(j+i,.011,.013,.016,strength);
   }
   this.count=Math.min(this.count+1,this.max);
   this.mesh.geometry.setDrawRange(0,this.count*6);this.p.needsUpdate=this.c.needsUpdate=true;
 }
 dispose(){this.mesh.removeFromParent();this.mesh.material.dispose();this.mesh.geometry.dispose();}
}
export class Rubber17 {
 constructor(ctx,film=false){
   this.film=film;this.ripples=new Ripples17(ctx.ring.spin);
   this.earth=new Stripes(ctx.airport?.group||ctx.near);this.deck=new Stripes(ctx.ring.spin);this.clear();
 }
 clear(){
   this.ripples.clear();this.deck.reset();this.earth.reset();this.prev=[];this.t=-1;this.mark=null;
   this.dust=new Map();this.carry=[0,0,0];this.n=0;this.carryJet=[0,0,0];this.grate=new Map();
 }
 sync(c){
   const token=this.film?c:c.depot17?.generation;
   // A seek can move forward by less than one normal frame, or backwards
   // while paused. Break the strip even when the caller skips update().
   if(this.generation!==token||this.t>c.s.t||
      this.film&&(this.seek!==c.surfaceSeek17||!c.ground17&&this.t>=0)){
     this.clear();this.generation=token;this.seek=c.surfaceSeek17;
   }
 }
 dispose(){this.replay?.dispose();this.ripples.dispose();this.earth.dispose();this.deck.dispose();}
 display(ctx){
   if(!this.film){
     const film=!!ctx.core.ground17?.film||!!ctx.box31?.flying||!!(ctx.cinema?.playing||ctx.autoland?.film?.on||ctx.replay?.playing||ctx.xr?.review?.active);
     this.earth.mesh.visible=this.deck.mesh.visible=!film;
     if(film){
       this.ripples.clear();
       if(!this.replay)this.replay=new Rubber17(ctx,true);
       this.replay.display(ctx);return;
     }
     if(this.replay){this.replay.dispose();this.replay=null;}
   }else{
     this.sync(ctx.core);
     this.earth.mesh.visible=this.deck.mesh.visible=!!ctx.core.ground17;
   }
   if(!ctx.core.ground17?.jets.some(j=>j.on))this.ripples.clear();

 }
 update(ctx,frame,dt,onDeck,puff,foot,side,U,fwd,pose,jetTint){
   const c=ctx.core,g=c.ground17,t=c.s.t;
   if(!this.film&&this.replay)return this.replay.update(ctx,frame,dt,onDeck,puff,foot,side,U,fwd,pose,jetTint);
   this.sync(c);
   if(!g||!this.film&&!c.depot17)return;
   if(this.t===t)return;
   const close=this.t>=0&&t-this.t<.44&&this.onDeck===onDeck;
   const held=this.film&&close&&sameSurfaceMark17(this.mark,g);
   if(this.film)this.mark=g;
   this.t=t;this.onDeck=onDeck;
   const stripes=onDeck?this.deck:this.earth;
   const ax=v3(frame.way(side)).normalize();
   for(let k=0;k<3;k++){
     const w=g.wheels[k],last=this.prev[k],[x,z]=xyz[k];
     // Keep the last loaded patch until the next measured work sample.
     // While airborne keep following the wheel right up to first contact.
     if(held&&last&&w.load>35)continue;
     // Project the pitched/banked wheel, not the centre of gravity. The
     // Earth airport art follows a tangent plane that drops with distance.
     const centre=wheelContact17(ctx.craft.group,x,z,foot,U);
     const p=onDeck?v3(frame.place(centre)):ctx.airport?.group?centre.clone().sub(ctx.airport.group.position):v3(frame.place(centre));
     if(!onDeck)p.y=Y.paint+.008;
     const h={p,side:ax,work:w.work,load:w.load,speed:Number.isFinite(w.speed)?w.speed:0,t};this.prev[k]=h;
     if(!close||!last||t-last.t>=.44||!(w.load>35||last.load>35))continue;
     const loss=w.work-last.work;
     const spacing=p.distanceTo(last.p);
     if(!(loss>.1&&spacing>.015&&spacing<70))continue;
     // A release sample can contain slip work but zero speed. Older films
     // don't carry rim speed. Use the last observation for that interval.
     const intensity=smoke17(loss,h.speed||(Number.isFinite(w.rim)?w.rim:last.speed));
     if(intensity>.002){
       for(const sign of [-1,1]){
         const groove=k===0?.061:.104;
         const shift=o=>({p:o.p.clone().addScaledVector(o.side,sign*groove),side:o.side});
         stripes.draw(shift(last),shift(h),groove*.84,.08+.67*cap(loss/(spacing*32000))*(.84+.16*seeded(this.n,4)));
       }
     }
     this.carry[k]+=intensity*9.4;
     for(let i=0;this.carry[k]>=1&&i<12;i++,this.carry[k]--){
       const seed=++this.n;
       // Stay on the pavement even with a pitched or banked airframe.
       const billow=centre.clone().addScaledVector(fwd,-spacing*seeded(seed,0))
         .addScaledVector(U,.26).addScaledVector(side,.36*(seeded(seed,1)-.5))
         .sub(ctx.craft.group.position).applyQuaternion(ctx.craft.group.quaternion.clone().invert());
       puff(billow.toArray(),fwd.clone().multiplyScalar(Math.min(16,Math.abs(h.speed)*.13))
         .addScaledVector(side,(seeded(seed,2)-.5)*6).addScaledVector(U,2.95+seeded(seed,3)*1.8),
         {drag:1.15,size:1.15,grow:3.85,life:1.65+1.5*seeded(seed,5),rise:.92,tint:[.74,.77,.81],hide:.44+.54*intensity},seed);
     }
   }
   this.ripples.clear();
   for(const [i,jet] of g.jets.entries()){
     if(!jet.on||jet.wash<22||jet.gap>65)continue;
     const base=v3(jet.point).applyQuaternion(ctx.craft.group.quaternion).add(ctx.craft.group.position);
     const b=frame.place(base),key=(onDeck?'r':'e')+b.map(v=>Math.floor(v/10)).join(',');
     const supply=this.dust.get(key)??1;
     const water=onDeck?canal17(b):0;
     const grate=onDeck&&!water?wetGrate19(b):0;
     // This is a finite visual reservoir of water, separate from loose
     // dust. A stationary burn dries the strip. It never supplies thrust.
     const moisture=grate?(this.grate.get(key)??1):0;
     const vapor=grate*moisture*cap((jet.wash-28)/99)*cap(1-jet.gap/32);
     if(grate)this.grate.set(key,Math.max(0,moisture-dt*vapor*.057));
     const power=Math.max(vapor,plume17(jet,supply,water>0));
     if(water>1&&!this.ripples.mesh.visible)this.ripples.show(b,power,water,t);
     this.dust.set(key,Math.max(0,supply-dt*power*.031));if(this.dust.size>360)this.dust.delete(this.dust.keys().next().value);
     this.carryJet[i]=Math.min(12,this.carryJet[i]+dt*power*(i===0?29:42));
     for(;this.carryJet[i]>=1;this.carryJet[i]--){
       const n=++this.n,a=TAU*seeded(n,1),r=jet.radius*(.56+.8*seeded(n,2));
       const radial=fwd.clone().multiplyScalar(Math.cos(a)).addScaledVector(side,Math.sin(a));
       const d=radial.clone().multiplyScalar(r).addScaledVector(U,.32).applyQuaternion(ctx.craft.group.quaternion.clone().invert());
       if(water)d.addScaledVector(U.clone().applyQuaternion(ctx.craft.group.quaternion.clone().invert()),-.75);
       const pos=jet.point.map((x,k)=>x+d.getComponent(k));
       const edge=seeded(n,3)<.29,speed=(edge?9:24)*(1+.5*seeded(n,4));
       puff(pos,radial.multiplyScalar(speed).addScaledVector(U,water?8.1:(edge?5.5:2.75)+vapor*2),
          {drag:edge?1.09:.84,size:1.25+.57*vapor,grow:(edge?6.2:4.2)+2.1*vapor,
           life:2.25+1.7*seeded(n,5),rise:(edge?1.4:.65)+vapor,tint:water||vapor>.12?[.81,.91,1]:jetTint,
           hide:power*(edge?.62:.43)+.39*vapor},n);
     }
   }
 }
}
