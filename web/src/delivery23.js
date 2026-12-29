// Homestead One · one Web 23 freight bay. A read-only presentation of the
// accepted descent, impact and motor positions. Each bay retains its own
// spent vehicle on a return visit. No platform, timer or actor is created
// outside the supplied Three group. MIT.
import * as T from 'three';
import {thrust23} from './hab23-freight.js';
import {carrier23 as C,lip23,nominal23,frame23,pads23,parcel23,lift23} from './delivery23-craft.js';
import {materialDelivery23,plume23} from './delivery23-light.js';
import {shadeDelivery23} from './delivery23-shade.js';

export {carrier23} from './delivery23-craft.js';
const {min,max,cos,sin,PI,hypot}=Math;
const sat=t=>max(0,min(1,t)),ease=t=>.5-.5*cos(PI*sat(t));
const level=()=>0;
const day=[-.71,.52,-.48];
const lights={
  flight:[.63,.89,1],landed:[1,.49,.073],unloading:[1,.49,.073],
  delivered:[.099,1,.772],claimed:[.032,.043,.042],lost:[.706,.027,.006],
};

export function poseDelivery23(c,ground=level){
  if(!c||!Object.hasOwn(lights,c.stage))return null;
  const flying=c.stage==='flight',lost=c.stage==='lost',x=c.x;
  const floor=flying&&c.y>14?0:ground(x,0),y=flying?c.y:floor;
  const {x:fx,y:fy}=thrust23(c),thrust=hypot(fx,fy)/nominal23;
  const speed=hypot(c.vx??0,c.vy??0);
  // A blocked, otherwise normal touchdown does not imply buckled legs.
  // A hard arrival lowers the deck and cants the damaged forward strut.
  const crush=lost?sat((speed-1)/7):0;
  const released=c.stage==='delivered'||c.stage==='claimed';
  const t=released?4:c.stage==='unloading'?c.time:0;
  // Lift into the key, translate on rails, then lower vertically. All three
  // motions stop when the real powered-unload timer stops.
  const slide=C.parcelX*ease((t-.64)/1.20);
  const lift=C.deck+.102*ease(t/.64);
  const down=ease((t-1.84)/2.16);
  const bottom=down?lift+down*(ground(x+C.parcelX,0)-floor-lift):lift;
  return {x,y,flying,crush,slide,bottom,parcel:c.stage!=='claimed',thrust,fx,fy,
    clear:max(0,y-floor),shoes:[0,0,0,0]};
}

export class Delivery23 {
  constructor(){
    this.group=new T.Group();this.group.name='Homestead · freight bay';
    this.group.visible=false;
    this.carrier=new T.Group();this.carrier.name='Freight · centre of support';
    this.rig=new T.Group();
    this.material=materialDelivery23();
    this.frame=frame23(this.material);
    const parcel=parcel23(this.material);
    this.parcel=parcel.mesh;
    this.settle=parcel.settle;
    this.pads=pads23(this.material);
    this.hoist=lift23(this.material);
    this.jet=plume23();
    this.shade=shadeDelivery23();
    this.rig.add(this.frame,this.parcel,this.hoist.mesh,this.jet);
    this.carrier.add(this.rig,this.pads.mesh);
    this.group.add(this.carrier,this.shade.mesh);
    this.sun=new T.Vector3();
    this.lastSun=new T.Vector3();
    this.lastSite=new T.Vector3();
    this.last=null;
    this.disposed=false;
  }
  update(h,dt=0,opts={}){
    if(this.disposed)return;
    const c=h?.cargo;
    const ground=typeof opts.ground==='function'?opts.ground:level;
    const v=poseDelivery23(c,ground),prev=this.last;
    this.group.visible=!!v;
    this.last=v;
    if(!v){
      this.jet.visible=false;
      this.shade.mesh.visible=false;
      return;
    }
    const ray=opts.sun??day;
    if(ray.isVector3)this.sun.copy(ray);else this.sun.fromArray(ray);
    if(!(this.sun.lengthSq()>.000001))this.sun.fromArray(day);
    this.sun.normalize();
    this.carrier.position.set(v.x,v.y,0);
    this.rig.position.y=-.117*v.crush;
    this.rig.rotation.z=.084*v.crush;
    this.parcel.visible=v.parcel;
    this.parcel.position.set(v.slide,v.bottom,0);
    const shift=!prev||v.slide!==prev.slide||v.bottom!==prev.bottom;
    if(shift)this.hoist.adjust(v.slide,v.bottom+C.parcelHeight);
    const moved=!prev||this.groundSupplied!==(ground!==level)||
      prev.x!==v.x||prev.y!==v.y||prev.crush!==v.crush||
      prev.clear!==v.clear||!this.lastSite.equals(this.group.position)||this.yaw!==this.group.rotation.y;
    if(moved||shift)this.settle(v,ground);
    if(moved){
      if(v.clear<.68){
        const blend=ease((.68-v.clear)/.68);
        const base=ground(v.x,0);
        for(let i=0;i<this.pads.feet.length;i++){
          const {x,z}=this.pads.feet[i];
          const change=ground(v.x+x,z)-base;
          v.shoes[i]=blend*min(.16,max(-.16,change));
        }
      }
      if(!prev||v.crush!==prev.crush||v.shoes.some((y,i)=>y!==prev.shoes[i]))
        this.pads.adjust(v.shoes,this.rig);
    }else v.shoes=prev.shoes;
    if(moved||shift||v.parcel!==prev.parcel||v.thrust!==prev.thrust||
      this.lastSun.distanceToSquared(this.sun)>1e-8){
      this.shade.stamp(v,this.pads.feet,this.sun,ground);
      this.lastSite.copy(this.group.position);
      this.lastSun.copy(this.sun);
      this.yaw=this.group.rotation.y;
      this.groundSupplied=ground!==level;
    }
    const u=this.material.uniforms,serial=c.id??1,t=c.time??0;
    const active=v.flying||c.stage==='unloading';
    const pulse=active?max(0,cos(t*2*PI+serial))**8:.35;
    // Port and starboard navigation, carrier serial, a terminal-tank
    // sight tube and the switch from amber hoist travel to mint pickup.
    u.serial.value=serial;
    u.mode.value.set(v.thrust,sat((c.fuelKg??0)/60),pulse,v.flying?1:0);
    u.status.value.set(...lights[v.flying&&c.failed?'lost':c.stage],v.crush);
    const angle=this.rig.rotation.z;
    const {x,y,z}=this.sun;
    u.localSun.value.set(cos(angle)*x+sin(angle)*y,cos(angle)*y-sin(angle)*x,z);
    this.jet.visible=v.thrust>0;
    const plume=this.jet.material.uniforms;
    plume.intensity.value=v.thrust;
    plume.phase.value=t;
    plume.altitude.value=v.y+lip23[1]-(v.clear<4?ground(v.x+lip23[0],0):0);
  }
  dispose(){
    if(this.disposed)return;
    this.disposed=true;
    this.group.removeFromParent();
    this.group.traverse(m=>m.geometry?.dispose());
    this.material.dispose();this.jet.material.dispose();this.shade.mesh.material.dispose();
    this.rig.clear();this.carrier.clear();this.group.clear();
  }
}
