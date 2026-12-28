// The wash belongs to the moving ground. The replay projects recorded jet
// strikes directly into the same turning coordinates used by the walker. MIT.
import * as T from 'three';
import {onDeck,PADS} from './ring-deck-plan.js';
import {Puffs} from './fx-puffs.js';
import {seeded} from './fx-math.js';
import {RF,wrapS,waterAt,WATER_M} from './ring-land.js';
const axis=new T.Vector3(0,0,1);
export function canal17(p){
 if(!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite))return 0;
 return Math.max(0,waterAt(wrapS(Math.atan2(p[0],p[2])*RF),p[1]));
}
// Wet fire trenches run across the two aft positions of each pad.
// Project the actual outlet onto the rotating grating, so a gimbal sweep
// off the apron loses the steam even at unchanged engine power.
export function wetGrate19(p){
 const [s,c,h]=onDeck(p);
 if(!(Math.abs(c)<7&&Math.abs(h)<2))return 0;
 const ds=Math.min(...PADS.map(x=>Math.abs(Math.abs(s-x)-17.6)));
 return Math.max(0,1-Math.max(0,ds-2.7)/3)*Math.min(1,(7-Math.abs(c))/3);
}
export class Ripples17 {
 constructor(scene){
   const mat=new T.ShaderMaterial({
     transparent:true,depthWrite:false,side:T.DoubleSide,
     uniforms:{clock:{value:0},strength:{value:0}},
     vertexShader:`varying vec2 v;
     void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
     fragmentShader:`varying vec2 v;uniform float clock,strength;
     void main(){
       float a=length(v),r=a+.013*sin(23.*v.x+11.*v.y+clock)+.006*sin(43.*v.y-11.*v.x-4.*clock);
       if(a>.997)discard;
       float front=.5+.5*cos(51.*r-8.5*clock);
       float glint=pow(front,5.)*(1.-smoothstep(.28,1.,a));
       gl_FragColor=vec4(.49+.42*glint,.79+.18*glint,.95,strength*(.48*glint+.09*(1.-a)));
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
   });
   mat.forceSinglePass=true;
   this.mesh=new T.Mesh(new T.CircleGeometry(1,52),mat);this.mesh.visible=false;
   this.mesh.name='Water impingement · wave fronts';this.mesh.renderOrder=4;
   scene.add(this.mesh);
 }
 show(p,w,clearance,t){
   const up=new T.Vector3(-p[0],0,-p[2]).normalize();
   this.mesh.quaternion.setFromUnitVectors(axis,up);
   this.mesh.position.copy(up).multiplyScalar(-(RF-WATER_M-.05));this.mesh.position.y=p[1];
   this.mesh.scale.setScalar(Math.min(23,clearance*.84,4+20*w));
   this.mesh.visible=true;this.mesh.material.uniforms.strength.value=w;
   this.mesh.material.uniforms.clock.value=t%2048;
 }
 clear(){this.mesh.visible=false;}
 dispose(){this.mesh.removeFromParent();this.mesh.material.dispose();this.mesh.geometry.dispose();}
}
const vec=v=>new T.Vector3(...v);
export class WashPlay17 {
 constructor(scene){
   this.pool=new Puffs(236,true);
   // A private playback must never use the aircraft's live visibility mask.
   this.pool.uniforms.uKeep={value:new T.Vector4(0,0,0,0)};
   this.pool.uniforms.uKeepAlong={value:new T.Vector3(1,0,0)};
   this.pool.mesh.name='Arrival · recorded downwash';scene.add(this.pool.mesh);
   this.reset();
 }
 reset(){this.pool.clear();this.pool.mesh.visible=false;this.tick=null;this.track=null;}
 advance(clock,q,sun,lit,seek=false){
   const t=clock.time,step=Math.floor(t*50+1e-6),track=clock.track;
   if(!q.wash17||!track){if(this.track)this.reset();return;}
   if(this.track!==track||seek||this.tick==null||step<this.tick||step-this.tick>12){
     this.reset();this.tick=Math.max(-1,step-150);this.track=track;
   }
   const pool=this.pool;
   // Refill the last three seconds on a seek. Pausing or drawing the other
   // eye at the same time never lays another cloud on top of the last one.
   for(let j=this.tick+1;j<=step;j++){
     const time=j/50,s=track.read(time);
     if(!s?.wash17?.length||!s.inAir)continue;
     const p=vec(s.at),u=vec(s.up),f=vec(s.fwd),r=vec(s.right);
     const gap=RF-Math.hypot(s.at[0],s.at[2]);
     if(gap>63)continue;
     for(const [i,jet] of s.wash17.entries()){
       const power=Math.min(1,jet.wash/220)*(1-Math.max(0,gap-1.9)/65)**2;
       const seed=j*5+i;
       if(seeded(seed,88)>power*.93)continue;
       const a=seeded(seed,1)*Math.PI*2;
       const pos=p.clone().addScaledVector(f,jet.point[0]).addScaledVector(u,jet.point[1]).addScaledVector(r,jet.point[2]);
       const up=new T.Vector3(-pos.x,0,-pos.z).normalize();
       const radial=new T.Vector3(-up.z*Math.cos(a),Math.sin(a),up.x*Math.cos(a));
       const water=canal17(pos.toArray())>0,wet=wetGrate19(pos.toArray());
       pos.addScaledVector(up,water?WATER_M+.35:.35).addScaledVector(radial,.7+seeded(seed,4));
       const vel=radial.multiplyScalar(11+14*seeded(seed,2)).addScaledVector(up,2+seeded(seed,3)*(water?7:3.2));
       if(pool.ends<time)pool.hold(pos.toArray().map(Math.round));
       pool.add(time,pos.toArray(),vel.toArray(),{drag:1.04,size:1.1+.4*wet,grow:4.6+2.2*wet,life:2.6+.38*seeded(seed,5),rise:.9+wet,
         tint:water||wet?[.8,.92,1]:[.67,.72,.79],hide:power*(water?.55:.42+.41*wet)});
     }
   }
   this.tick=step;pool.mesh.position.set(...pool.anchor);
   const up=new T.Vector3(-q.at[0],0,-q.at[2]).normalize();
   pool.update(t,{up:up.toArray(),floorAt:-RF,sun:vec(sun),sunLight:lit?[.8,.78,.71]:[0,0,0],skyLight:[.31,.37,.44]});
 }
 dispose(){this.pool.dispose();}
}
