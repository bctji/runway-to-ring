// Web Edition 15. Live flights are sampled in simulation time. A view may
// request a read-only picture between observations, never a new clearance. MIT.
import * as THREE from 'three';
import {AirportTraffic15} from './airport-traffic15.js';
import {createFleetModel15} from './fleet-view15.js';
import {axes15,visitHull15} from './traffic-hull15.js';
import {nearbyShuttles} from './shuttle-motion.js';
import {RF} from './ring-land.js';
import {StationTraffic15} from './station-traffic15.js';

const earthBasis=([e,n,u])=>new THREE.Vector3(e,u,-n);
function ringBasis(angle,[across,along,up]){
  return new THREE.Vector3(along*Math.cos(angle)-up*Math.sin(angle),across,
    -along*Math.sin(angle)-up*Math.cos(angle));
}
function pose(model,actor,ring){
  const axes=axes15(actor.heading,actor.pitch,actor.bank);
  const cols=ring?axes.map(v=>ringBasis(actor.s/RF,v)):axes.map(earthBasis);
  model.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(...cols));
}
class Pool {
  constructor(name){
    this.root=new THREE.Group();this.root.name=name;
    this.models=new Map();
  }
  start(parent) {
    if(this.root.parent!==parent)parent.add(this.root);
    this.root.visible=true;
    for(const m of this.models.values())m.group.visible=false;
  }
  place(actor,pos,night,t,distance,ring=false){
    let m=this.models.get(actor.id);
    if(!m){
      m=createFleetModel15(actor.kind,actor.livery);this.models.set(actor.id,m);
      this.root.add(m.group);m.group.name=actor.callsign;
    }
    m.group.visible=true;m.group.position.copy(pos);
    pose(m,actor,ring);
    m.update(actor,night,t,distance);
  }
}
const valid=t=>Number.isFinite(t)&&t>=0;
export class Traffic15 {
  constructor(enabled=true){
    this.enabled=enabled;this.station=new StationTraffic15();this.airport=new AirportTraffic15();
    this.earthView=new Pool('DFW traffic');this.ringView=new Pool('Station traffic');
    this.reset();
  }
  reset(){
    this.walker16=null;
    this.airport.reset();this.station?.reset();
    this.air=[];this.ships=[];this.et=this.rt=-1;
    this.earthView.root.visible=this.ringView.root.visible=false;
  }
  airportStep(t,s){
    if(this.et===t)return this.air;
    const before=this.air,dt=t-this.et;
    this.air=this.airport.sample(t,s);
    if(dt>0&&dt<=.05)for(let i=0;i<this.air.length;i++){
      const a=this.air[i],b=before[i];if(b?.id!==a.id)continue;
      a.ve=(a.e-b.e)/dt;a.vn=(a.n-b.n)/dt;a.vh=(a.h-b.h)/dt;
    }
    this.et=t;this.observed31?.(1,t);return this.air;
  }
  airportTracks=(x,y,z,t,reach,send,core)=>{
    if(!this.enabled||!valid(t)||!core)return;
    for(const a of this.airportStep(t,core.s)){
      if((a.e-x)**2+(a.n-y)**2+(a.h-z)**2>(reach+75)**2)continue;
      visitHull15(a,false,send);
    }
  };
  stationStep(core){
    const t=core.s.t;
    if(!this.station||!this.enabled||!valid(t)||t===this.rt)return this.ships;
    // Record the tower's decision for each member of the fixed roster
    // before this step changes its wait state. Never archive its closure.
    let held=0;
    if(this.observed31&&this.station.reserve27){
      const tick=Math.round(t*50);
      this.station.flights.forEach((q,i)=>{if(this.station.reserve27(q,tick))held|=4<<i})
    }
    this.ships=this.station.sample(t,core.deck,core.s,this.walker16);
    this.rt=t;this.observed31?.(2|(this.station.reserve27?held:0),t);return this.ships;
  }
  stationTracks=(s,c,h,t,reach,send,core)=>{
    nearbyShuttles(s,c,h,t,reach,(...args)=>send(...args,'shuttle'));
    if(!this.enabled)return;
    this.freight?.fleet.tracks(s,c,h,reach,send);
    const list=core?this.stationStep(core):this.ships;
    for(const a of list){
      const diff=a.s-s,da=Math.min(Math.abs(diff),Math.abs(Math.abs(diff)-2*Math.PI*RF));
      if((da*.8)**2+(a.c-c)**2+(a.h-h)**2>(reach+135)**2)continue;
      visitHull15(a,true,send);
    }
  };
  draw(ctx,daylight,film){
    const {s,airport,cam,near,ring}=ctx,t=s.t;
    this.earthView.root.visible=this.ringView.root.visible=false;
    this.freight?.view?.hide();
    if(!this.enabled||film||!valid(t))return;
    if(airport.group.visible&&Math.hypot(...cam)<36000){
      this.earthView.start(near);
      const air=this.et===t?this.air:this.airport.preview(t,s);
      if(this.et<0)this.air=air;
      const sag=airport.group.position.y+cam[2];
      for(const a of air){
        const h=a.h+(sag+a.agl-a.h)*Math.max(0,1-(a.agl-5)/35);
        const pos=new THREE.Vector3(a.e-cam[0],h-cam[2],cam[1]-a.n);
        const d=pos.length();if(d>24000)continue;
        this.earthView.place(a,pos,1-daylight,t,d);
      }
    }
    if(ring.group.visible&&s.ringRange<18000&&ctx.core.ringAir?.open>.5){
      const eye=ring.group.position.clone().negate().applyQuaternion(ring.group.quaternion.clone().invert());
      this.drawStation(ctx,ring.spin,eye.toArray());
    }
  }
  drawStation(ctx,scene,eye,historical=null,t=ctx.core.s.t){
    this.ringView.root.visible=false;
    if(!this.enabled||!this.station)return;
    const ships=historical??(this.rt===t?this.ships:this.station.preview(t,ctx.core.deck,ctx.core.s));
    if(!historical){
      if(this.rt<0)this.ships=ships;
      this.freight?.draw(ctx,scene,eye)
    }else this.freight?.view?.hide?.();
    this.ringView.start(scene);
    for(const a of ships){
      const r=RF-a.h,u=a.s/RF;
      const p=new THREE.Vector3(r*Math.sin(u),a.c,r*Math.cos(u));
      const d=Math.hypot(p.x-eye[0],p.y-eye[1],p.z-eye[2]);
      this.ringView.place(a,p,.35,t,d,true);
    }
  }
}
