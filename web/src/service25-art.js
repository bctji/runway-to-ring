// A renderer for the optional service branch, not a source of observations.
// Truth drives physical appearance only. Flight and work use host receipts.
// MIT.
import * as T from 'three';
import {enamel25} from './service25-art-kit.js';
import {SERVICE25,patch25} from './service25-art-tile.js';
import {lead25,tool25} from './service25-art-tools.js';
import {drone25} from './service25-art-drone.js';
export {SERVICE25,onHull25} from './service25-art-tile.js';
const limit=x=>Math.min(1,Math.max(0,Number(x)||0));
const done=(at,tick)=>Number.isFinite(at)&&at>0&&(!Number.isFinite(tick)||at<=tick);

export class ServiceArt25{
  constructor(){
    this.group=new T.Group();this.group.name='Pad 2 · exterior service';
    this.mount=new T.Group();this.mount.name='R-25';
    this.mount.position.fromArray(SERVICE25.centre);
    this.mount.position.addScaledVector(new T.Vector3(...SERVICE25.normal),SERVICE25.standoff);
    this.mount.rotation.y=SERVICE25.turn;
    const mat=this.material=enamel25();
    // This is the pilot's work surface. A late arrival after shader
    // warm-up must draw immediately, including on the first visor frame.
    mat.userData.must=true;
    const panel=this.panel=patch25(mat),lead=this.lead=lead25(mat),tool=this.tool=tool25(mat);
    this.mount.add(panel.support,...panel.plates,lead.plug,lead.wire,...tool.tools);
    this.drone=drone25(mat);
    this.group.add(this.mount,this.drone.root);
    this.group.visible=false;
    this.disposed=false;
  }
  update(view){
    if(this.disposed)return;
    const bits=view?.bits;
    this.group.visible=!!view&&!!(view.enabled??true)&&Number.isInteger(bits)&&bits>=0&&bits<=3;
    if(!this.group.visible)return;
    const {tick,light,drone,firstPerson,actor,elapsedMs,targetMs}=view;
    const clock=Number.isFinite(tick)?tick:0;
    const progress=targetMs>0?limit(elapsedMs/targetMs):0;
    const op=actor===2&&progress>0&&view.op>=2&&view.op<=4?view.op:0;
    this.panel.update(!!(bits&2),done(view.sealTick,tick));
    this.lead.update(!!(bits&1),done(view.calTick,tick),op===4?progress:0);
    this.tool.update(op,progress,this.lead.plug);
    this.drone.update(drone,clock,firstPerson);
    const live=drone&&!!(drone.powered??true);
    const u=this.material.uniforms;
    u.access25.value=limit(light);
    u.status25.value=live ? .59+.41*Math.max(0,Math.cos(clock*.094))**8 : 0;
    u.lamp25.value=live?limit(drone.lamp):0;
    u.tool25.value=op ? .84+.16*Math.sin(progress*55) : 0;
  }
  dispose(){
    if(this.disposed)return;
    this.disposed=true;
    this.group.removeFromParent();
    this.group.traverse(m=>m.geometry?.dispose());
    this.material.dispose();
    this.group.clear();
  }
}
