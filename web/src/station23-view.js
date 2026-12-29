// One rendering of the stored site for the pilot, the suited visitor and
// the inhabitant. Eye or camera changes never create additional inventory.
import * as T from 'three';
import {Quarters23,dimensions23} from './quarters23.js';
import {Delivery23} from './delivery23.js';
import {cargoes23} from './yard23.js';
import {height21} from './moon21-world.js';
import {locale} from './i18n/registry.js';
const {PI,sin,cos}=Math;
function bay(p,site){
 const c=cos(p.yaw),s=sin(p.yaw),lander=new Delivery23();
 const ground=(x,z)=>height21(p.x+c*x-s*z,p.z+s*x+c*z,site)-p.y;
 lander.group.rotation.y=-p.yaw;
 lander.group.position.set(p.x,p.y,p.z);
 // Segmented pad lights remain fixed to the survey while a booster is
 // approaching. Power and contact state set their color.
 const points=[];
 for(let i=0;i<32;i++){
   const a=PI*i/16,b=a+.13;
   const vertex=(angle,r)=>{const x=cos(angle)*r,z=sin(angle)*r;return [x,ground(x,z)+.041,z]};
   const [u,v,w,q]=[vertex(a,2.25),vertex(b,2.25),vertex(b,2.37),vertex(a,2.37)];
   points.push(...u,...v,...w,...u,...w,...q)
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
 const lights=new T.Mesh(geo,new T.MeshBasicMaterial({color:0xfabe66,side:T.DoubleSide}));
 lights.position.copy(lander.group.position);lights.rotation.y=-p.yaw;lights.name='Supply landing lights';
 return {lander,lights,update(state,cargo,sun,dt){
    lights.visible=state.powered&&state.beacon&&!!cargo&&cargo.stage!=='claimed';
    const underway=cargo?.stage==='queued'||cargo?.stage==='flight';
    lights.material.color.set(cargo?.failed||cargo?.stage==='lost'?0xf25039:underway?0xffb240:0x8af5da);
    lander.update(cargo?{cargo}:null,dt,{ground,sun:[sun[0]*c+sun[2]*s,sun[1],-sun[0]*s+sun[2]*c]})
   },
   dispose(){lights.removeFromParent();lights.material.dispose();geo.dispose();lander.dispose()}
 }
}
export class StationView23{
 constructor(){this.bays=[]}
 draw(art,st,s,time,dt,opts){
   if(!st?.h){if(this.house)this.dispose();art.update(s,time,opts);return}
   if(st.yard!==this.yard){
     this.dispose();this.yard=st.yard;
     this.house=new Quarters23();
   }
   const {h,yard,shell:b}=st,q=this.house;
   q.update(h,dt,{lang:locale()});
   art.update(s,time,{...opts,shadow23:q.shadow,occupied23:st.occupied});
   if(q.group.parent!==art.group)art.group.add(q.group);
   const orig=art.structures.find(m=>m.name==='habitat'),size=orig?.scale.y??1;
   if(orig)orig.visible=false;
   q.group.position.set(b.x,b.y+dimensions23.floor*size,b.z);
   q.group.rotation.y=-b.yaw;q.group.scale.y=size;q.group.visible=!!orig;
   const deliveries=cargoes23(h);
   for(let i=0;i<Math.max(deliveries.length,this.bays.length);i++){
     if(!yard.pads[i])continue;
     if(!this.bays[i]){
       this.bays[i]=bay(yard.pads[i],s.site);
       art.group.add(this.bays[i].lander.group,this.bays[i].lights)
     }
     this.bays[i].update(h,deliveries[i],opts.sun,dt)
   }
 }
 dispose(){
  this.house?.dispose();this.house=this.yard=null;
  for(const b of this.bays)b.dispose();this.bays=[]
 }
}
