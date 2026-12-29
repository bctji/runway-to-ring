// Homestead One · Web 23. An inhabited version of the existing lunar kit.
// The host owns the site pose, walking inputs, sunlight and plant clock. MIT.
import * as T from 'three';
import {Batch23,material23,sides} from './quarters23-material.js';
import {hull23,plug23,leaf23,shadow23,glazing23} from './quarters23-hull.js';
import {fittings23,inventory23} from './quarters23-fittings.js';
import {screen23} from './quarters23-screen.js';
export {dimensions23,stations23,toSite23,fromSite23,walk23,transit23} from './quarters23-walk.js';

const clamp=x=>Math.min(1,Math.max(0,x||0));
export class Quarters23 {
  constructor(){
    this.group=new T.Group();
    this.group.name='Homestead One';
    this.material=material23();
    const add=(batch,name)=>{
      const mesh=batch.mesh(name,this.material);
      this.group.add(mesh);return mesh;
    };
    const structure=lab=>{
      const a=new Batch23();
      hull23(a,lab);fittings23(a,lab);
      return add(a,lab?'Annex · workroom':'Cabin · lock and living quarters');
    };
    this.cabin=structure(false);
    this.annex=structure(true);
    this.annex.visible=false;
    this.plug=add(plug23(),'Aft docking blind');
    this.leaves=[];
    for(const id of ['outer','inner'])for(const side of sides){
      const outer=id==='outer';
      const mesh=add(leaf23(outer?2.16:.96,side,outer),id+' hatch '+side);
      this.leaves.push({mesh,id,side});
    }
    const {batch,boundary,perKit,perModule}=inventory23();
    this.stores={mesh:add(batch,'Kit bay'),boundary,perKit,perModule};
    this.stores.mesh.geometry.setDrawRange(0,0);
    this.glass=glazing23(this.leaves,this.material.uniforms.lamp23);
    this.group.add(this.glass.mesh);
    this.screen=screen23();
    this.group.add(this.screen.mesh);
    this.screen.mesh.visible=false;
    this.shadows=[shadow23(false),shadow23(true)];
    this.shadow=this.shadows[0];
    this.primed=false;
    this.disposed=false;
  }
  update(h,dt=0,opts={}){
    if(this.disposed)return;
    this.group.visible=!!h;
    if(!h)return;
    this.annex.visible=!!h.expanded;
    this.plug.visible=!h.expanded;
    this.shadow=this.shadows[h.expanded?1:0];
    for(const {mesh,id,side} of this.leaves)mesh.position.z=side*.5*clamp(h[id]);
    this.glass.update(h.expanded);
    const {mesh,boundary,perKit,perModule}=this.stores;
    const kits=perKit*Math.min(7,Math.max(0,Math.floor(h.kits||0)));
    const modules=perModule*Math.min(3,Math.max(0,Math.floor(h.modules||0)));
    mesh.geometry.setDrawRange(boundary-kits,kits+modules);
    mesh.visible=kits+modules>0;
    this.screen.update(h,opts.lang);
    const u=this.material.uniforms;
    // Physical controls and readouts change immediately. Only the luminaire
    // response is eased. A fresh restore has no inherited visual history.
    const target=h.powered?(h.commissioned?1:.38):0;
    const gain=this.primed?1-Math.exp(-Math.max(0,dt)*9):1;
    u.lamp23.value+=(target-u.lamp23.value)*gain;
    u.safe23.value=h.safe?1:0;
    u.leak23.value=h.leak?1:0;
    u.switches23.value.set(h.pump?1:0,h.heat?1:0,h.isolated?0:1);
    const paused=h.obstructed||h.leak||h.isolated||!h.pump;
    u.assembly23.value.set(h.work==='expand'?clamp(h.workTime/10):0,paused?1:0);
    this.primed=true;
  }
  dispose(){
    if(this.disposed)return;
    this.disposed=true;
    this.group.removeFromParent();
    this.group.traverse(o=>o.geometry?.dispose());
    this.group.clear();
    for(const m of this.shadows)m.geometry.dispose();
    this.material.uniforms.weave23.value.dispose();
    this.material.dispose();
    this.glass.mesh.material.dispose();
    const m=this.screen.mesh.material;
    m.map?.dispose();
    m.dispose();
  }
}
