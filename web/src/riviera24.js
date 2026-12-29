// Riviera · an original hotel on the Ring at the shared site24-plan anchor.
// Inputs, accepted clock, camera, Ring, vehicles and sun belong to the host.
import {T,materials24,part24,finish24} from './riviera24-kit.js';
import {levels24,createRiviera24} from './riviera24-plan.js';
import {terrace24} from './riviera24-deck.js';
import {suiteScene24,lampPools24} from './riviera24-suite.js';
import {tower24,lobbyScene24,landing24,lift24} from './riviera24-tower.js';
import {water24} from './riviera24-water.js';
export {
  levels24,pool24,elevator24,stationsRiviera24,
  createRiviera24,restoreRiviera24,validRiviera24,stepRiviera24,
  walkRiviera24,eyeRiviera24,swimRiviera24,actRiviera24,nearRiviera24,rideRiviera24
} from './riviera24-plan.js';

export class Riviera24{
  constructor({compact=false,sunDirection=[-31,37,40]}={}){
    this.group=new T.Group();this.group.name='Riviera Hotel';
    const mats=materials24();
    this.rooms={};
    const shell=part24('tower');tower24(shell);
    this.group.add(finish24(shell,mats));
    this.suiteMats={...mats,solid:mats.solid.clone(),bright:mats.bright.clone(),metal:mats.metal.clone()};
    for(const [key,make] of Object.entries({roof:terrace24,suite:suiteScene24,lobby:lobbyScene24})){
      const layer=part24(key,levels24[key]);make(layer);landing24(layer,key);
      const room=finish24(layer,key==='suite'?this.suiteMats:mats,key,compact);
      this.rooms[key]=room;this.group.add(room);
      if(key==='suite')this.suiteFloor=room.children.find(m=>m.name.endsWith('/ floor')).material;
    }
    this.lamps=lampPools24(this.rooms.suite);
    this.lift=lift24(this.group,mats);
    this.water=water24(this.rooms.roof,{compact,sunDirection});
    this.disposed=false;
    this.update(createRiviera24(),0);
  }
  update(h,seconds=0,p=null){
    if(!h||this.disposed)return;
    this.lift(h);
    // Keep both endpoints until the closed cabin has completed the trip.
    for(const k of Object.keys(this.rooms))this.rooms[k].visible=k===h.level||k===h.target;
    const duty=h.lights?1-h.rest*h.rest*(3-2*h.rest):0;
    const {solid,bright,metal}=this.suiteMats;
    this.lamps.opacity=.594*duty;
    solid.color.setRGB(.606+.552*duty,.658+.396*duty,.777+.184*duty);
    this.suiteFloor.color.copy(solid.color);metal.color.copy(solid.color);
    bright.color.setRGB(.298+1.89*duty,.349+1.256*duty,.469+.496*duty);
    if(this.rooms.roof.visible)this.water.update(Number.isFinite(seconds)?seconds:0,p,h);
  }
  dispose(){
    if(this.disposed)return;
    this.disposed=true;
    const materials=new Set(),textures=new Set();
    this.group.traverse(m=>{
      m.geometry?.dispose();
      if(m.material)materials.add(m.material);
      if(m.material?.map)textures.add(m.material.map);
    });
    for(const m of materials)m.dispose();
    for(const t of textures)t.dispose();
    this.water.dispose();this.group.removeFromParent();this.group.clear();
    this.rooms={};this.water=this.lift=this.suiteMats=this.suiteFloor=this.lamps=null;
  }
}
