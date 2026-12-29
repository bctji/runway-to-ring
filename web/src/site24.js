// Shared homes at all ranges. The flight, walk and indoor depth pass share
// one property group, its state, geometry, textures and door transforms. MIT.
import * as T from 'three';
import {openLight} from './ring-light.js';
import {sites24,siteFrame24} from './site24-plan.js';
import {District24} from './district24.js';
import {Property24} from './property24.js';

function station(id){
  const {O,X,Y,Z}=siteFrame24(id);
  const basis=new T.Matrix3().set(X[0],Y[0],Z[0],X[1],Y[1],Z[1],X[2],Y[2],Z[2]);
  const anchor=new T.Vector3(...O);
  const root=new T.Group();
  root.name='ring.'+id+'.exterior';
  root.matrixAutoUpdate=false;
  root.matrix.setFromMatrix3(basis).setPosition(anchor);
  root.matrixWorldNeedsUpdate=true;
  root.visible=false;
  return {id,anchor,basis,root,detail:null,inverse:basis.clone().transpose()};
}

export class SiteViews24{
  constructor(tier,light=null){
    this.group=new T.Group();
    this.group.name='ring.visits';
    this.light=light??openLight();
    this.ownLight=!light;
    this.tier=tier;
    this.stations=Object.keys(sites24).map(station);
    this.group.add(...this.stations.map(s=>s.root));
    this.visitor=null;
    this.detailed=null;
    this.localEye=new T.Vector3();this.localSun=new T.Vector3()
  }
  borrow(id,parent,area,t,globe,dt,xr,observer){
    const s=this.stations.find(s=>s.id===id);
    if(this.visitor&&this.visitor!==id)this.returnVisit();
    this.area=area;
    this.visitor=id;
    this.detailed=id;
    s.root.visible=false;
    s.detail??=new Property24(id,!this.tier);
    s.detail.show(parent,area.s,t,globe.sun,globe.eclipse,true,dt,xr,observer||area.view,this.ppr);
    return s.detail
  }
  returnVisit(){
    if(!this.visitor)return;
    const site=this.stations.find(s=>s.id===this.visitor);
    if(site?.detail){
      site.root.add(site.detail.group);
      site.detail.group.visible=false
    }
    this.visitor=this.detailed=null;
    this.light.uVisit24?.value.set(0,0)
  }
  ownership26(eye){
    // NearTrees sorts ahead of the renderer. Establish site ownership
    // immediately, even on the first frame after returning the depth pass.
    const [house,hotel]=this.stations;
    const active=(s,max)=>+(this.visitor!==s.id&&Math.hypot(
      eye[0]-s.anchor.x,eye[1]-s.anchor.y,eye[2]-s.anchor.z)<max);
    this.light.uVisit24?.value.set(active(house,3600),active(hotel,5500));
  }
  refresh(eye,t){
    if(this.ownLight){
      this.light.uEye.value.copy(eye);
      this.light.uTime.value=t;
    }
    this.detailed=this.visitor;
    let court=0,hotel=0;
    for(const s of this.stations){
      const range=eye.distanceTo(s.anchor),home=s.id==='homestead';
      s.root.visible=s.id!==this.visitor&&range<(home?3600:5500);
      if(!s.root.visible)continue;
      if(home)court=1;else hotel=1;
      if(range<220)this.detailed=s.id;
      if(!this.area){this.area=new District24();this.area.read()}
      s.detail??=new Property24(s.id,!this.tier);
      const sun=this.localSun.copy(this.light.uSun.value).applyMatrix3(s.inverse).normalize();
      this.localEye.copy(eye).sub(s.anchor).applyMatrix3(s.inverse);
      s.detail.show(s.root,this.area.s,t,sun,this.light.uSunLight.value.x===0,false,0,false,this.localEye,this.ppr)
    }
    this.light.uVisit24.value.set(court,hotel)
  }
  dispose(){
    for(const s of this.stations){s.detail?.dispose();s.root.clear()}
    this.stations.length=0;this.group.removeFromParent();this.group.clear()
  }
}
