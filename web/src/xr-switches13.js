import {revision,style} from './i18n/index.js';
import {pointing} from './xr-seat.js';
// Edition 13. Presentation only. XR input owns all trigger, authority,
// cover and flight decisions. Draw once from its snapshot before both eyes. MIT.
import * as THREE from 'three';
import {BANKS13} from './xr-switches13-layout.js';
import {panel13} from './xr-switches13-mesh.js';
import {atlas13,focus13,paintStatic13,paintKey13,paintHeader13} from './xr-switches13-print.js';
import {gearLabel12} from './systems12.js';

export {BANKS13,SWITCHES13,HOVER13,TOUCH13,hit13} from './xr-switches13-layout.js';

const edge={
  hover:new THREE.Color(0x76eeff),pressed:new THREE.Color(0xfff8df),
  reject:new THREE.Color(0xff843e),idle:new THREE.Color(0x486074)
};
const clamp=u=>Math.max(0,Math.min(1,u));
const smooth=u=>u*u*(3-2*u);
const age=(t,now)=>Number.isFinite(t)&&t>=0&&t<=now?now-t:Infinity;

// Position is the received lever or cover position. Value and lamp are
// independent delivered indications. A denied input never latches a lamp.
export function indication13(id,ctx,frame){
  const label=frame.labels?.[id],equipment=ctx.core?.systems;
  let value=label?.value??'—',tone=label?.tone??'idle',active=!!label?.active;
  let closed=null;
  if(id.startsWith('cover')){
    active=!!frame.covers?.[id.at(-1)];
    if(!label){value=active?'OPEN':'SHUT';tone=active?'amber':'idle';}
  }
  if(id==='gear'&&equipment){
    active=!!equipment.gear;
    if(!label&&equipment.legs?.length===3){
      value=gearLabel12(equipment);
      tone=value==='LOCKED'?'green':value==='UP'?'idle':value==='MOVING'?'blue':'amber';
    }
  }
  if(id==='tie'){
    active=equipment?!equipment.tieOpen:null;
    closed=equipment?.tie??null;
  }
  if(label?.lit===false)return {value:'',tone:'idle',active,closed:null};
  return {value,tone,active,closed};
}

function mechanical(id,part,reading,now,travel,fresh,turn){
  const dest=reading.active==null ? .5 : +reading.active;
  if(fresh)part.to=part.from=part.at=dest;
  if(dest!==part.to){
    part.from=part.at;part.to=dest;part.start=now;
  }
  if(part.from!==dest){
    const duration=part.lid?190:140;
    const t=clamp((now-part.start)/duration);
    part.at=part.from+(dest-part.from)*smooth(t);
    if(t===1)part.at=part.from=dest;
  }
  // The pilot can feel out the other detent before crossing it. The
  // selected circuit and the contact lamp still come from the provider.
  if(id==='tie'&&reading.active!=null&&Number.isFinite(turn)&&turn){
    part.from=part.at=dest+((turn>0?0:1)-dest)*clamp(Math.abs(turn));
    part.start=now;
  }
  const {body,at}=part;
  if(id==='gear'||id==='brake'){
    body.rotation.x=(id==='gear'?1:-1)*(at*2-1)*.22;
  }else if(id==='tie'){
    body.rotation.z=(1-2*at)*.9;
  }else{
    body.position.z=28-6*travel;
    part.slide?.(at);
  }
}

// Pointing offers help only. The real switch still requires fingertip
// proximity, a fresh edge and all existing hardware interlocks.
export function rayFocus20(hand,bank){
  if(!hand?.ray||hand.rawSqueeze||hand.squeeze)return null;
  const {pos,quat}=hand.ray;
  if(!pos||!quat)return null;
  const v=pointing(quat),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const n=dot(v,bank.out);
  if(!(n<-.001))return null;
  const delta=pos.map((x,i)=>x-bank.origin[i]);
  const d=(.028-dot(delta,bank.out))/n;
  if(!(d>0&&d<1.4))return null;
  const x=dot(delta,bank.across)+d*dot(v,bank.across);
  const y=dot(delta,bank.up)+d*dot(v,bank.up);
  return bank.cells.find(c=>Math.abs(c.x-x)<.044&&Math.abs(c.y-y)<.037)?.id??null;
}

export class Switches13 {
  constructor(scene){
    const canvas=document.createElement('canvas');
    canvas.width=atlas13.width;canvas.height=atlas13.height;
    this.g=canvas.getContext('2d');
    paintStatic13(this.g);this.revision=revision();
    const map=this.map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    map.minFilter=THREE.LinearMipmapLinearFilter;map.anisotropy=4;
    this.material=new THREE.MeshBasicMaterial({map,vertexColors:true,toneMapped:false});
    const group=this.group=new THREE.Group();
    group.name='Seat avionics';group.visible=false;
    this.panels=BANKS13.map(bank=>panel13(group,bank,this.material));
    scene.add(group);
  }

  draw(ctx,xr,frame={},now=0){
    if(this.disposed)return;
    if(frame.live===false||frame.ejected||xr.menu||xr.review?.active||xr.liveView==='chase'||xr.foot){
      this.hide();return;
    }
    const fresh=!this.group.visible;
    this.group.visible=true;
    const changed=this.revision!==revision();
    if(changed){this.revision=revision();paintStatic13(this.g);}
    let upload=changed;
    for(const panel of this.panels){
      const {left,motion,lamps}=panel;
      const bank=BANKS13[left?0:1];
      const pointer=style()==='aviation'||frame.hover?.left||frame.hover?.right?null:
        rayFocus20(xr.right,bank)||rayFocus20(xr.left,bank);
      let dirty=false,kind='idle',word=left?'LANDING   /   DRIVE':'FLIGHT CONTROL';
      for(const id in motion){
        const part=motion[id],reading=indication13(id,ctx,frame);
        const {value,tone,closed}=reading;
        if(changed||part.value!==value||part.tone!==tone||part.closed!==closed){
          paintKey13(this.g,id,reading);
          part.value=value;part.tone=tone;part.closed=closed;upload=true;
        }
        const hover=frame.hover?.left===id||frame.hover?.right===id;
        const press=age(frame.pressed?.[id],now),deny=age(frame.reject?.[id],now);
        const rejected=deny<420&&deny<=press;
        const mode=rejected?'reject':press<155?'pressed':hover?'hover':'idle';
        if(part.mode!==mode){
          const c=edge[mode];
          for(let i=part.first;i<part.last;i++)lamps.setXYZ(i,c.r,c.g,c.b);
          part.mode=mode;dirty=true;
        }
        if(rejected||(hover||pointer===id)&&kind==='idle'){
          kind=rejected?'reject':'hover';
          word=focus13(id,value,rejected);
        }
        const push=press<155&&!rejected?1-smooth(clamp((press-32)/123)):0;
        mechanical(id,part,reading,now,push,fresh,frame.rotor);
      }
      if(left){
        // Each drive key rises out of its well only after the closing
        // edge has cleared it. During retraction the shutter passes over
        // the recessed button without crossing the fingertip plane.
        for(const side of ['L','R']){
          const up=smooth(clamp((motion['cover'+side].at-.805)/.05));
          motion['cut'+side].body.position.z-=12*(1-up);
        }
      }
      if(dirty)lamps.needsUpdate=true;
      if(changed||panel.word!==word||panel.kind!==kind){
        paintHeader13(this.g,left,word,kind);
        panel.word=word;panel.kind=kind;upload=true;
      }
    }
    if(upload)this.map.needsUpdate=true;
  }

  hide(){this.group.visible=false;}

  dispose(){
    if(this.disposed)return;
    this.disposed=true;
    this.hide();
    this.group.removeFromParent();
    this.group.traverse(o=>o.geometry?.dispose());
    this.material.dispose();
    this.map.dispose();
    this.group.clear();
  }
}
