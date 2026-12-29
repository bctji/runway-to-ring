// Home on the Ring · Web 24. An original, walkable Brookhaven residence.
// Lifecycle and visual presentation only. The caller owns the observer,
// accepted clock, storage, household controls and computer application. MIT.
import * as T from 'three';
import {Mason24,paint24,setColour24} from './house24-mesh.js';
import {materials24} from './house24-light.js';
import {shell24} from './house24-shell.js';
import {structure24} from './house24-structure.js';
import {downstairs24} from './house24-living.js';
import {upstairs24,indicators24} from './house24-upstairs.js';
import {workshop24} from './house24-workshop.js';
import {doors24} from './house24-door.js';
import {display24} from './house24-computer.js';
import {createHouse24} from './house24-walk.js';
export {stations24,dimensions24,stair24,portals24,doorIds24} from './house24-plan.js';
export {walkHouse24,nearHouse24,actHouse24,createHouse24,restoreHouse24,
  stepHouse24,validFeet24,floorHouse24,smoothFloor24} from './house24-walk.js';
export {sweepHouse24} from './house24-air.js';
export {desktop24} from './house24-computer.js';

export class House24{
  constructor(){
    this.group=new T.Group();this.group.name='Brookhaven · 1999';
    this.materials=materials24();
    const b={rooms:new Mason24(),upper:new Mason24(),shop:new Mason24(),
      trim:new Mason24(),brick:new Mason24([2.56,2.25]),roof:new Mason24([3.25,3.25]),glass:new Mason24()};
    shell24(b);structure24(b);
    downstairs24(b.rooms);this.indicators=upstairs24(b.upper);workshop24(b);
    const add=(batch,name,id)=>{
      const m=batch.mesh(name,this.materials[id],id==='room');
      this.group.add(m);return m;
    };
    add(b.brick,'Brookhaven · red brick','brick');
    add(b.roof,'Brookhaven · gables','roof');
    add(b.trim,'Brookhaven · porch and joinery','exterior');
    add(b.rooms,'Brookhaven · ground floor','room');
    this.indicators.mesh=add(b.upper,'Brookhaven · upper floor','room');
    add(b.shop,'Brookhaven · workshop','room');
    add(b.glass,'Brookhaven · window glazing','glass');
    this.move=doors24(add);
    this.crt=display24();this.group.add(this.crt.mesh);
    this.paint=0;this.disposed=false;
    this.update(createHouse24());
  }
  update(h,dt=0,opts={}){
    if(this.disposed||!h)return;
    this.move(h);
    if(h.paint!==this.paint){
      const colour=paint24[h.paint]??paint24[0];
      for(const m of this.group.children){
        const ix=m.userData.paint;
        if(!ix)continue;
        const attr=m.geometry.attributes.color;
        for(const k of ix)setColour24(attr,k,colour);
        attr.needsUpdate=true;
      }
      this.paint=h.paint;
    }
    this.materials.lamps.value=h.lights?1:0;
    this.materials.day.value=Math.min(1,Math.max(0,opts.daylight??1));
    this.crt.mesh.visible=!!h.pc;
    indicators24(this.indicators,h,opts.time);
  }
  setScreen(textureOrNull){
    if(!this.disposed)this.crt.set(textureOrNull);
  }
  dispose(){
    if(this.disposed)return;
    this.disposed=true;
    this.group.removeFromParent();
    for(const m of this.group.children)m.geometry.dispose();
    this.group.clear();
    this.crt.dispose();this.materials.dispose();
  }
}
