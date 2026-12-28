// Scheduled guests only. The host places the group at the fuselage center
// with its +X forward, +Y starboard and +Z down. No clocks or flight writes.
// All geometry, colors and textures are original and procedural. MIT.
import * as THREE from 'three';
import { Batch15, DEG, clamp, dimensions15, fleetAnchors15, moveParts15 } from './fleet-view15-geometry.js';
import { airframe15, paint15 } from './fleet-view15-body.js';
import { equipment15 } from './fleet-view15-equipment.js';
import { shadeMap15, contactShade15, placeShade15, runningLights15, showLights15 } from './fleet-view15-lights.js';
export { FLEET_DIMENSIONS15, fleetAnchors15 } from './fleet-view15-geometry.js';

const shells=new Map(),shades=new Map();
// Shared geometry is immutable. Skin and cabin retain their buffers, and each
// flight owns the animated copy of its wheels and control surfaces.
function acquire(pool,key,create) {
  let entry=pool.get(key);
  if(!entry){entry=create();entry.users=0;pool.set(key,entry);}
  entry.users++;
  return entry;
}
function release(pool,key) {
  const entry=pool.get(key);
  if(--entry.users)return;
  entry.dispose();pool.delete(key);
}
function shell(kind,d,space,anchors,livery,detail) {
  const cfg={kind,d,space,anchors,livery,detail,palette:paint15(livery),
    moving:new Batch15(),skin:new Batch15(),lamps:new Batch15(),pivots:[]};
  airframe15(cfg);equipment15(cfg);
  const body=cfg.skin.geometry(),rest=cfg.moving.geometry();
  const windows=cfg.lamps.pos.length?cfg.lamps.geometry():null;
  return {body,rest,windows,joints:cfg.moving.parts,pivots:cfg.pivots,closedCount:cfg.closedCount,
    dispose(){body.dispose();rest.dispose();windows?.dispose();}};
}
function node(geometry,material,suffix) {
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='fleet15.'+suffix;
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}
function level(kind,d,space,anchors,livery,detail,enamel,warm) {
  const key=kind+'/'+livery+'/'+detail;
  const asset=acquire(shells,key,()=>shell(kind,d,space,anchors,livery,detail));
  const root=new THREE.Group(),skin=node(asset.body,enamel,'shell');
  const moving=node(asset.rest.clone(),enamel,'equipment');
  moving.geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(),Math.max(d.length,d.span));
  const cabin=asset.windows&&node(asset.windows,warm,'cabin');
  root.name='fleet15.lod'+detail;
  root.add(skin,moving);
  if(cabin){
    cabin.castShadow=cabin.receiveShadow=false;cabin.renderOrder=2;
    root.add(cabin);
  }
  const previous={};
  function pose(state){
    if(previous.fold===state.fold&&previous.flaps===state.flaps&&
        previous.spoilers===state.spoilers&&previous.nozzle===state.nozzle)return;
    moveParts15(moving,asset.rest,asset.joints,state);
    moving.geometry.setDrawRange(0,state.fold>=1?asset.closedCount:asset.rest.index.count);
    Object.assign(previous,state);
  }
  return {root,asset,cabin,pose,dispose(){moving.geometry.dispose();release(shells,key);}};
}

function colorIndex(value){return Number.isInteger(value)?((value%6)+6)%6:0;}
export function createFleetModel15(kind,livery=0) {
  const d=dimensions15(kind),space=kind==='transfer'||kind==='cargo',anchors=fleetAnchors15(kind);
  const group=new THREE.Group();
  group.name='fleet15.'+kind;
  let paint=colorIndex(livery),current=null,shade=null,disposed=false;
  const levels=[];
  const enamel=new THREE.MeshPhongMaterial({color:0xffffff,vertexColors:true,side:THREE.DoubleSide,
    shininess:38,specular:0x3a4147,emissive:0x030509});
  const warm=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,
    depthWrite:false,transparent:true,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1});
  warm.forceSinglePass=true;
  const lights=runningLights15(d,anchors,space);
  group.add(lights);
  const state={fold:0,flaps:0,spoilers:0,nozzle:0};
  const clearLevels=()=>{
    for(const entry of levels)if(entry){group.remove(entry.root);entry.dispose();}
    levels.length=0;current=null;
  };
  // Distance is measured once to the head or shared camera by the caller.
  // Using a single screen-size choice avoids different wings in each eye.
  function update(actor,night=0,t=0,distance=0) {
    if(disposed)return;
    const id=colorIndex(actor.livery??livery);
    if(id!==paint){clearLevels();paint=id;}
    const scaled=distance/Math.max(d.length,d.span);
    const detail=Math.min(actor.visualDetail??2,scaled<10?2:scaled<43?1:0);
    const next=levels[detail]??=level(kind,d,space,anchors,paint,detail,enamel,warm);
    if(next!==current){
      if(current)group.remove(current.root);
      current=next;group.add(current.root);
    }
    const gear=clamp(actor.gear??1),phase=actor.phase;
    const landing=phase==='flare'||phase==='rollout'||phase==='final';
    const flight=landing||phase==='climb'||phase==='go-around'||phase==='roll'||phase==='lineup';
    state.fold=1-gear;
    state.flaps=clamp(actor.flaps??(landing?.28+.72*gear:flight?.38*gear:0));
    state.spoilers=clamp(actor.spoilers??(phase==='rollout'?clamp((actor.speed-9)/26):0));
    state.nozzle=space?clamp((actor.nozzle??90*gear)/90):0;
    current.pose(state);
    warm.opacity=clamp(night)*.82;
    if(current.cabin)current.cabin.visible=warm.opacity>.02;
    showLights15(lights,actor,t,night,distance,flight,gear,anchors,state.nozzle*90*DEG,current.asset.pivots);
    if(!shade&&(actor.agl??actor.h??d.center)<d.center+d.span&&scaled<53) {
      const map=acquire(shades,kind,()=>shadeMap15(current.asset.body,d,anchors));
      shade=contactShade15(d,map);group.add(shade);
    }
    if(shade)placeShade15(shade,d,actor,night,distance);
    group.userData.detail=detail;group.userData.livery=paint;
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    clearLevels();
    if(shade){shade.geometry.dispose();shade.material.dispose();release(shades,kind);}
    lights.geometry.dispose();lights.material.map.dispose();lights.material.dispose();
    enamel.dispose();warm.dispose();group.clear();
  }
  return {group,update,dispose,anchors};
}
