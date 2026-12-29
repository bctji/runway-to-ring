// Open Ring. A small tangent patch fades into the actual scale and
// curvature of the wheel. All sky vectors are from the station clock. MIT.
import * as T from 'three';
import {RING} from './core.js';
import {ringFrame,ringDirToSite,ringToSite,siteDirToRing} from './walk-math.js';
import {sites24,siteFrame24} from './site24-plan.js';
import {add,scale,dot,RE,unit,sub,inSight} from './frames.js';
import {asInFlight} from './ground-light.js';
const R=RING.floor;
export const coord24=location=>sites24[location];
export function frame24(location){
 const {O,X,Y,Z}=siteFrame24(location,R);
 const vector=q=>add(scale(X,q.x),add(scale(Y,q.y),scale(Z,q.z)));
 const local=p=>[dot(X,p),dot(Y,p),dot(Z,p)];
 return {location,O,X,Y,Z,ring:q=>add(O,vector(q)),vector,local,point:p=>local(sub(p,O))}
}
export function sky24(s,frame,eye){
 const f=ringFrame(s),q=ringToSite(f,frame.ring(eye)),toEarth=sub([0,0,-RE],q);
 const sun=[s.sunE,s.sunN,s.sunU];
 const vec=p=>new T.Vector3(...frame.local(siteDirToRing(f,p)));
 const basis={radial:ringDirToSite(f,frame.X),normal:ringDirToSite(f,frame.Y),prograde:ringDirToSite(f,scale(frame.Z,-1))};
 return {window:{basis},started:s.t,absoluteTime:s.t,earth:vec(toEarth),sun:vec(unit(sun)),
    eclipse:!inSight(add(q,scale(sun,2e7)),q,0)}
}
// A local camera looking through the flight Ring's own meshes. The
// caller keeps its house and actor coordinates in the tangent frame.
export function placement24(frame,eye){
 return {origin:frame.point([0,0,0]).map((n,i)=>n-eye.getComponent(i)),
   axis:frame.local([0,1,0]),ref:frame.local([1,0,0])}
}

export class DistrictRing24{
 constructor(ctx){
   this.ctx=ctx;
   const {ring}=ctx,g=ring.group;
   this.saved={parent:g.parent,visible:g.visible,p:g.position.clone(),q:g.quaternion.clone(),
     scale:g.scale.clone(),scene:ring.scene,camera:ring.open?.camera,deckCamera:ring.deck?.camera};
   const scene=this.scene=new T.Scene();
   scene.name='District · flight Ring';
   this.key=new T.DirectionalLight(0xffffff,3.2);
   scene.add(this.key,this.key.target,new T.HemisphereLight(0x8fb4e8,0x4a4436,.6));
   asInFlight(scene,this.key);
   ctx.walk?.v?.world?.near?.giveBack();
   ctx.walk?.v?.world?.low?.giveBack();
   scene.add(g);g.visible=true;g.scale.setScalar(1)
 }
 place(frame,eye,camera,globe,moment=null){
   const {ring,renderer,quality,core}=this.ctx;
   const {origin,axis,ref}=placement24(frame,eye),sun=globe.sun;
   const earth=new T.Vector3(...frame.vector(globe.earth)).normalize();
   const daylight=globe.eclipse?0:1,t=moment?.clock?.t??core.s.t;
   this.key.position.copy(sun);this.key.intensity=daylight*3.2;
   this.scene.userData.shadows(quality.shadowMap>0);
   // Just one OpenRing and RingCity. The virtual flyby has no physical
   // pad occupancy, floodlights or authority over the live vehicle.
   ring.scene={earth,t,craft:null,dim:this.ctx.game?.job?.dark ? .3 : 1};
   ring.update(origin,axis,ref,t,sun.toArray(),daylight,renderer.getPixelRatio());
   if(moment?.fleet)moment.fleet.drawStation(this.ctx,ring.spin,frame.ring(eye),null,t);
   else this.ctx.traffic15?.drawStation(this.ctx,ring.spin,frame.ring(eye),moment?.ships);
   ring.open.camera=camera;
   if(ring.open.sites24&&ring.open.sites24.visitor!==frame.location){
     ring.open.sites24.returnVisit?.();
     ring.open.sites24.visitor=frame.location
   }
   ring.deck.camera=camera;
   ring.deck.update({sun:ring.sunLocal,earth,daylight,t});
   if(ring.deck.pass&&!ring.deck.plates)ring.deck.before(renderer);
 }
 dispose(){
   const {ring}=this.ctx,g=ring.group,s=this.saved;
   if(g.parent===this.scene){
     g.removeFromParent();s.parent?.add(g);g.visible=s.visible;
     g.position.copy(s.p);g.quaternion.copy(s.q);g.scale.copy(s.scale);
     if(ring.open)ring.open.camera=s.camera;
     ring.open?.paths26?.returnVisit();ring.open?.line26?.returnVisit();
     if(ring.open?.sites24){
       ring.open.sites24.returnVisit?.();ring.open.sites24.visitor=null
     }
     if(ring.deck)ring.deck.camera=s.deckCamera;
     ring.scene=s.scene
   }
 }
}
