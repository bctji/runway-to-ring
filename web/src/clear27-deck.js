// Gateway passenger stop. The temporary rails belong to the walking
// deck. Their source is the live dispatch, never the recording or lens.
import * as T from 'three';
import {DECK_S} from './ring-land.js';
import {lineFrame26} from './line26-art.js';
import {path26} from './path26.js';
import {WALK} from './walk-core.js';

// Beyond both ends of the low approach. The public walk, the platform
// at c=63, both cars and the lift stay outside. The far side clears
// the existing stacks of equipment behind the blast fence.
const back=-51,from=-62,to=234,thickness=.22,height=1.39;
const front=path26('gateway')[0].c-WALK.radius-thickness/2;
const active=ctx=>!!(ctx?.ferry27?.gate&&ctx.walk?.v?.on&&!ctx.home24?.active);
const rail=(s,c,l,w)=>Object.freeze({kind:'gateway-stop',s:DECK_S+s,c,l,w,turn:0,h0:0,h1:height});
const rails=Object.freeze([
  rail((from+to)/2,front,to-from+thickness,thickness),
  rail((from+to)/2,back,to-from+thickness,thickness),
  rail(from,(front+back)/2,thickness,front-back),
  rail(to,(front+back)/2,thickness,front-back)
]);

export function withHold27(plan,ctx){
  if(!plan||!ctx?.ferry27)return plan;
  let closed=active(ctx);
  return {...plan,
    sync26(land){
      // An aircraft attachment may change the doors on this same tick.
      // Both changes need one tile refill before the next native stride.
      const changed=plan.sync26?.(land);
      const next=active(ctx);
      if(closed===next)return changed;
      closed=next;
      if(!changed)land?.invalidate18?.();
      return true;
    },
    solids(lo,hi){
      const at=plan.solids(lo,hi);
      if(!active(ctx)||lo>DECK_S+to+1||hi<DECK_S+from-1)return at;
      return at.concat(rails.filter(b=>b.s+b.l/2>=lo&&b.s-b.l/2<=hi));
    }
  };
}

// Two draws. Each short bay is tangent to the real curved floor. The
// upright posts, reflective bands and illuminated cap clear standing
// eye height, leaving the view through the gap in the existing fence.
function assemble(){
  const shell=[],lights=[];
  for(const b of rails){
    const across=b.w>b.l,n=Math.ceil(Math.max(b.l,b.w)/5),length=Math.max(b.l,b.w)/n;
    for(let i=0;i<n;i++){
      const at=(i+.5-n/2)*length,s=b.s+(across?0:at),c=b.c+(across?at:0);
      const basis=lineFrame26(s,c);
      if(across)basis.multiply(new T.Matrix4().makeRotationY(-Math.PI/2));
      const box=(batch,colour,x,y,z,w,h,d,lean=0)=>{
        const m=new T.Matrix4().makeRotationZ(lean).setPosition(x,y,z);
        batch.push([basis.clone().multiply(m.scale(new T.Vector3(w,h,d))),colour]);
      };
      const post=-length/2+.16;
      box(shell,0x22303a,post,.68,0,.13,1.36,.17);
      box(shell,0x49555d,post,.09,0,.31,.18,thickness);
      box(shell,0xffad23,post,1.11,0,.15,.18,.19);
      box(shell,0x435969,0,.44,0,length+.005,.082,.07);
      box(shell,0x192938,0,1.24,0,length+.005,.2,.095);
      box(lights,0xff4220,0,height-.03,0,length,.06,.11);
      box(lights,0xffcb64,post,1.27,0,.14,.14,.2);
      // Diagonal panels are densest on the path from the train. A broken
      // amber pattern and a continuous red one keep the edge legible at night.
      const taxi=!across&&c===front&&Math.abs(s-DECK_S)<20;
      const stripes=taxi?6:2;
      for(let j=0;j<stripes;j++)
        box(lights,0xffb423,length*((j+.55)/stripes-.5),1.24,0,.17,.14,.103,.46);
    }
  }
  const group=new T.Group();
  group.name='Gateway · arrival hold';
  const batch=(list,material)=>{
    const mesh=new T.InstancedMesh(new T.BoxGeometry(),material,list.length);
    const color=new T.Color();
    list.forEach(([m,tint],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,color.setHex(tint));});
    mesh.computeBoundingSphere();
    group.add(mesh);
    return mesh;
  };
  batch(shell,new T.MeshLambertMaterial());
  const lamps=batch(lights,new T.MeshBasicMaterial({toneMapped:false}));
  return {group,lamps};
}

export function holdLights27(stage,ctx){
  if(!active(ctx)){clearLights27(stage);return;}
  if(!stage.hold27){
    stage.hold27=assemble();
    stage.scene.add(stage.hold27.group);
  }
  const {group,lamps}=stage.hold27;
  lamps.material.color.setScalar(.86+.14*Math.cos(3.6*ctx.core.s.t));
  return group;
}

export function clearLights27(stage){
  if(!stage.hold27)return;
  const {group}=stage.hold27;
  group.removeFromParent();
  for(const mesh of group.children){
    mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();
  }
  group.clear();stage.hold27=null;
}
