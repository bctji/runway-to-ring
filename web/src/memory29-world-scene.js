// Web 29. The district lends the aircraft, not a second model. Keep its
// material uniform objects and shared textures alive across that loan.
import {keepUniforms,Puffs} from './fx-puffs.js';
import {Ports} from './fx-ports.js';
import {Rubber17} from './rubber17.js';
import {PanelScreens} from './craft-panel.js';

function remember(changes,obj,names){
  if(!obj)return;
  for(const k of names){
    const own=Object.hasOwn(obj,k),value=obj[k];
    changes.push(()=>{if(own)obj[k]=value;else delete obj[k]});
    if(value?.isTexture)continue;
    if(value?.copy&&value.clone){
      const saved=value.clone();changes.push(()=>value.copy(saved))
    }else if(ArrayBuffer.isView(value)){
      const saved=value.slice();changes.push(()=>value.set(saved))
    }else if(Array.isArray(value))remember(changes,value,Object.keys(value))
  }
}
function uniforms(changes,table){
  for(const u of Object.values(table??{}))if(u&&Object.hasOwn(u,'value'))remember(changes,u,['value'])
}
function mount(changes,g,parent=true){
  if(!g?.position)return;
  const host=g.parent,p=g.position.clone(),q=g.quaternion.clone(),scale=g.scale.clone(),visible=g.visible;
  changes.push(()=>{
    if(parent&&host!==g.parent){g.removeFromParent();host?.add(g)}
    g.visible=visible;g.position.copy(p);g.quaternion.copy(q);g.scale.copy(scale);
    g.updateWorldMatrix(true,true)
  })
}
function handles(rubber){
  return [rubber?.deck,rubber?.earth,rubber?.ripples].map(p=>p?.mesh).filter(Boolean)
}

export function saveScene29(ctx){
  const {camera,renderer,ring,craft,traffic15,fx,earth}=ctx,open=ring.open,deck=ring.deck;
  const changes=[];
  for(const g of [ring.group,craft.group,traffic15?.earthView?.root,traffic15?.ringView?.root,
    traffic15?.freight?.view?.group])mount(changes,g);
  mount(changes,craft.contact,false);
  remember(changes,craft,['flow','reach']);
  remember(changes,craft.glass,['visible']);
  for(const lamp of craft.lamps??[])remember(changes,lamp,['p','colour','size']);
  for(const mat of craft.materials??[])if(mat.isMeshStandardMaterial)
    remember(changes,mat,['envMapRotation','envMapIntensity']);
  for(const table of [craft.uniforms,craft.shared,craft.contact?.material?.uniforms,keepUniforms,
    ring.shared,open?.light,open?.ground?.craft,deck?.strike,deck?.deck])uniforms(changes,table);
  // An XR resolution change can legitimately replace the depth texture.
  // Keep the new target, restoring the pass flags and geometric uniforms.
  const u=fx?.depth?.uniforms;
  if(u)for(const key of ['uClear','uCraftOn','uPicture','uCraftRange','uOrigin'])remember(changes,u[key],['value']);
  remember(changes,earth,['moon','time','ratio','adapt','gain','viewportHeight','up']);
  for(const key of ['uGain','uEarthC','uAlt','uSun','uToEcef','uDay','uSunSeen','uSunE','uCamFwd'])
    remember(changes,earth?.uniforms?.[key],['value']);
  remember(changes,ring,['daylight','sunLocal']);
  const scene=ring.scene;
  changes.push(()=>{ring.scene=scene});
  const cam=open?.camera,deckCamera=deck?.camera,walker=open?.walk26,axes=ctx.xr?.viewAxes;
  changes.push(()=>{
    if(ctx.xr)ctx.xr.viewAxes=axes;
    if(ring.open===open&&open){open.camera=cam;open.walk26=walker}
    if(ring.deck===deck&&deck)deck.camera=deckCamera
  });
  remember(changes,open?.sites24,['ppr']);
  remember(changes,deck,['night']);
  for(const g of [deck?.walks,deck?.walksShade])remember(changes,g,['visible']);
  remember(changes,fx,['eyeDepth']);
  const parts=fx?.parts;
  if(parts){
    for(const part of Object.values(parts))remember(changes,part?.mesh,['visible']);
    for(const mesh of [parts.smoke?.mesh,parts.spray?.mesh,parts.ports?.mesh,
      ...handles(parts.rubber17),...handles(parts.rubber17?.replay)]){
      if(mesh){remember(changes,mesh,['visible']);mesh.visible=false}
    }
  }
  const old=camera.clone(),state=craft.state&&{...craft.state},eye=ctx.pipeline.eye;
  remember(changes,renderer,['toneMappingExposure']);
  remember(changes,renderer.shadowMap,['autoUpdate']);
  let done=false;
  return ()=>{
    if(done)return;done=true;
    if(state){
      for(const key of Object.keys(craft.state))if(!Object.hasOwn(state,key))delete craft.state[key];
      craft.move(state)
    }
    for(const undo of changes)undo();
    const aspect=camera.aspect;
    camera.copy(old);camera.aspect=aspect;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
    ctx.pipeline.eye=eye
  }
}

// Remove only unfinished shader work owned by this observer. Unwatching a
// scene stops future scans. Already queued draws can otherwise revive a
// disposed material or keep a private scene attached to a real Ring mesh.
function forget(warmer,owned,meshes=null){
  if(!warmer)return;
  for(const key of ['queue','waiting','wanted']){
    const jobs=warmer[key];
    if(Array.isArray(jobs))warmer[key]=jobs.filter(w=>!owned?.has(w.scene)&&!meshes?.has(w.thing))
  }
}

export class WalkWarm29{
  constructor(warmer){this.warmer=warmer;this.owned=new Set()}
  whole(roots){return this.warmer.whole(roots)}
  watch(scene,camera){
    if(!scene)return;
    this.owned.add(scene);this.warmer.watch(scene,camera)
  }
  unwatch(scene){this.warmer.unwatch(scene)}
  also(asides){
    for(const [root] of asides)this.owned.add(root);
    this.warmer.also(asides)
  }
  dispose(){
    const w=this.warmer;
    for(const root of this.owned){
      w.unwatch(root);
      root.traverse(o=>w.known?.get(o)?.delete(root))
    }
    forget(w,this.owned);
    this.owned.clear()
  }
}

// Only transient buffers with their own clocks need separate storage.
// The skin, glass, lights and geometry are still the live renderer's.
export class WorldEffects29{
  constructor(f,ctx){
    this.source=f.parts;this.warmer=ctx.warmer;
    const plain=ctx.quality.craft.detail===0;
    this.panel=f.panel?new PanelScreens(f.panel.canvas.width):null;
    const smoke=new Puffs(f.parts.smoke.most,plain),spray=new Puffs(f.parts.spray.most,plain);
    const ports=new Ports(),rubber17=new Rubber17(ctx,true);
    this.private=[smoke,spray,ports,rubber17];
    this.meshes=new Set([smoke.mesh,spray.mesh,ports.mesh,...handles(rubber17)]);
    ctx.near.add(smoke.mesh);ctx.ring.spin.add(spray.mesh);f.group.add(ports.mesh);
    this.parts={...f.parts,smoke,spray,ports,rubber17}
  }
  hide(){for(const mesh of this.meshes)mesh.visible=false}
  dispose(){
    forget(this.warmer,null,this.meshes);
    this.panel?.dispose();for(const part of this.private)part.dispose()
  }
}
