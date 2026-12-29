// An observer on the Ring uses the existing walk meshes, sky, shadows,
// train and two-eye renderer. There is deliberately no walking controller.
import * as T from 'three';
import {WALK,WHERE,WALK_OUT,WalkCore} from './walk-core.js';
import {WalkWorld} from './walk-world.js';
import {OpenStage} from './walk-open.js';
import {walkView11,drawWalk11} from './xr-walk-render11.js';
import {RE,add,dot,scale,sub,bodyAxes,heightOf,inSight,three,threeToEcef,unit} from './frames.js';
import {ringFrame,ringToSite,ringDirToSite,siteDirToRing} from './walk-math.js';
import {pose27} from './beacon27-geometry.js';
import {Motion} from './craft-motion.js';
import {parkedCraft26} from './fx-now.js';
import {sky} from './sky.js';
import {ringView} from './ring-view.js';
import {deckView} from './ring-deck-view.js';
import {between29,vector29,axes29,exact29} from './memory29-world-record.js';
import {WalkWarm29} from './memory29-world-scene.js';

const readWalk=a=>Object.fromEntries(WALK_OUT.map((k,i)=>[k,a[i]]));
const subjectFields=['t','gear','nozzle','throttle','turnX','turnY','turnZ','pushX','pushY','pushZ',
  'alpha','pressure','density','qbar','speed','jet','brake','steer'];
function subject(q,t){
  if(!q)return null;
  const {at,fwd,up,right}=q;
  return {at:[...at],fwd:[...fwd],up:[...up],right:[...right],onDeck:!!q.onDeck,
    values:subjectFields.map(k=>k==='t'?t:q[k]??0)}
}
function arrival(q){
  if(!q)return null;
  return {...q,...Object.fromEntries(subjectFields.map((k,i)=>[k,q.values[i]]))}
}
function validSubject(q){
  return q===null||exact29(q,['at','fwd','up','right','onDeck','values'])&&typeof q.onDeck==='boolean'&&
    vector29(q.at,3,2e6)&&axes29(q.fwd,q.up)&&axes29(q.fwd,q.right)&&axes29(q.up,q.right)&&
    vector29(q.values,subjectFields.length,1e9)&&between29(q.values[3],0,1.00001)
}
export function captureWalk29(ctx,{o,open}){
  const v=ctx.walk.v,watch=v.arrival;
  const anchor=v.eva?.active&&v.eva.pack?.o;
  return {data:WALK_OUT.map(k=>o[k]??0),open:!!open,arrival:subject(watch?.pose,watch?.clock?.time),
    line:anchor?.anchor?[...anchor.harness,...anchor.anchor]:null,
    exposure:ctx.renderer.toneMappingExposure}
}
export function validWalk29(q){
  return exact29(q,['data','open','arrival','line','exposure'])&&typeof q.open==='boolean'&&
    vector29(q.data,WALK_OUT.length,1e9)&&Object.values(WHERE).includes(q.data[1])&&
    validSubject(q.arrival)&&(q.line===null||vector29(q.line,6,1e5))&&between29(q.exposure,.01,25)
}

const vec=p=>new T.Vector3(...p);
function aim(cam,eye,fwd,up,fov,aspect,n,f){
  cam.position.fromArray(eye);cam.up.fromArray(up);
  cam.lookAt(vec(add(eye,fwd)));cam.fov=fov;cam.aspect=aspect;
  cam.near=n;cam.far=f;cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
}
function releaseObjects(root){
  const materials=new Set();
  root?.traverse(m=>{
    m.geometry?.dispose();
    if(m.material)materials.add(m.material)
  });
  for(const material of materials){material.map?.dispose();material.dispose()}
}
export function disposeWalkWorld29(world){
  // WalkWorld.dispose releases the shared shader set and its geometry.
  // The lobby plates, port display, ball and marker own private finishes.
  const owned=new Set([world.ball.material,world.mark.material]);
  world.lobby.traverse(o=>{if(o.material?.isMeshBasicMaterial&&o.material.map?.isCanvasTexture)owned.add(o.material)});
  world.dispose();
  for(const material of owned){material.map?.dispose();material.dispose()}
}
function tether(mesh,q){
  const a=vec(q.slice(0,3)),b=vec(q.slice(3)),d=b.clone().sub(a);
  mesh.scale.y=d.length();
  mesh.position.copy(a).lerp(b,.5);mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());
}

export class WalkView29{
  constructor(host,frame,memory){
    this.host=host;this.memory=memory;
    // Read the physical building plan. No native walk is reset or entered.
    const boxes=new WalkCore(host.core.m).boxes();
    const cam=new T.PerspectiveCamera(),world=new WalkWorld(boxes,frame);
    world.camera=cam;
    if(frame.ahead&&host.warmer)this.warm=new WalkWarm29(host.warmer);
    this.v={world,cam,stage:memory.walk.open?new OpenStage(boxes):null,
      core:{o:readWalk(memory.walk.data)},eva:{active:memory.mode==='eva'},on:true,
      play:{scene:new T.Scene()},toEcef:threeToEcef(host.START.lat,host.START.lon)};
    if(memory.mode==='eva'){
      this.line=new T.Mesh(new T.CylinderGeometry(.013,.013,1,8),
        new T.MeshBasicMaterial({color:0xffbf42,toneMapped:false}));
      this.line.name='EVA · tether';
      this.v.play.scene.add(this.line)
    }
    this.camera=new T.PerspectiveCamera();
    this.motion=new Motion()
  }
  draw(ctx,local,then,path){
    const m=this.memory,v=this.v,{world,cam,stage}=v;
    const {renderer,craft,ring,core,s}=ctx,active=ctx.xr?.active;
    const open=m.walk.open,o={...v.core.o,...path?.o},F=ringFrame(s);
    if(!then){o.t=s.t;o.ball=0}
    v.arrival=null;
    if(this.line){
      const anchor=path?path.line:m.walk.line;
      this.line.visible=!!(then&&anchor);
      if(this.line.visible)tether(this.line,anchor)
    }
    if(ctx.ahead&&ctx.state.whole)ctx.warmer.step(ctx.now);
    const xr=active?Object.assign(Object.create(ctx.xr),{footUI:{scene:this.host.home24?.ui?.group}}):ctx.xr;
    const base={F0:F,F,eye:local.eye,fwd:local.fwd,lean:local.up};
    const view=active?walkView11(xr,base):base;
    const {eye,fwd,lean}=view,aspect=view.aspect||ctx.camera.aspect,fov=view.fov||m.fov;
    const eyeSite=ringToSite(F,eye),sunSite=[s.sunE,s.sunN,s.sunU],sun=siteDirToRing(F,sunSite);
    const lit=inSight(add(eyeSite,scale(sunSite,2e7)),eyeSite,0),toEarth=unit(sub([0,0,-RE],eyeSite));
    const earth=siteDirToRing(F,toEarth),litPart=.5*(1-dot(sunSite,toEarth));
    const camera=this.camera,rel=p=>three(sub(p,eyeSite)),alt=heightOf(eyeSite);
    const enclosed=o.where===WHERE.hub||o.where===WHERE.lift&&o.liftR<WALK.lobby+1;
    Object.assign(ctx,{walk:{v},xr,camera,cam:eyeSite,rel,alt,sunSite,
      up:unit(add(eyeSite,[0,0,RE])),P:[s.siteE,s.siteN,s.siteU],axes:bodyAxes([s.qw,s.qx,s.qy,s.qz])});
    world.ctx=ctx;world.setQuality(ctx.quality);
    if(this.warm){
      ctx.warmer=this.warm;
      if(world.hasNear()&&!this.warm.owned.has(world.scene))this.warm.watch(world.scene,cam)
    }
    world.setLight({sun,lit,earth,litPart,t:s.t});
    if(ring.open){
      ring.open.walk26=m.mode==='walk'?o:null;
      ring.open.sites24.ppr=active?920:renderer.domElement.height/(2*Math.tan(fov*Math.PI/360))
    }
    // The observed car/door positions are held. This delta merely settles
    // visual door slides on first draw. It has no path to a simulation step.
    world.update(o,this.ready?0:1,eye,s.t);this.ready=true;
    aim(camera,[0,0,0],three(ringDirToSite(F,fwd)),three(ringDirToSite(F,lean)),fov,aspect,1e4,1e8);
    aim(cam,eye,fwd,lean,fov,aspect,.05,16000);
    const near=open&&world.open?world:null;
    if(open){
      // A flying ship and a previous-arrival observation share a single
      // visual hull. Only a parked aircraft can have the hatch and ladder.
      const q=pose27(core);
      const replay=then&&arrival(m.walk.arrival);
      const parked=q?.onDeck&&(then?o.craft>.5:true);
      if(parked){
        o.craft=1;
        if(!then){o.craftS=core.deck.s;o.craftC=core.deck.c;o.craftTurn=core.deck.heading*Math.PI/180}
        parkedCraft26({...ctx,fx:{motion:this.motion}})
      }else o.craft=0;
      const flying=q&&!parked&&Math.hypot(...sub(q.at,eye))<15000&&(!then||m.visible);
      const pose=replay||(flying?{...q,systems:core.systems,alpha:s.alpha,brake:core.craft.brake,steer:core.craft.steer}:null);
      if(pose)v.arrival={pose,clock:{time:pose.t},changed:this.last!==then};
      this.last=then;
      stage.place(ctx,view,{sun,lit,litPart,earth,o,world:near})
    }
    for(const feature of ctx.cinema.views([ringView,deckView,sky],ctx.world29))feature.update(ctx);
    if(v.arrival&&!active)stage.arrival.before(renderer,cam);
    const previous=renderer.shadowMap.autoUpdate;
    try{
      world.before(renderer,cam);
      renderer.toneMappingExposure=then?(path?.exposure??m.walk.exposure):(world.exposure??1.4);
      if(active){
        drawWalk11(ctx,v,view,{open,near,enclosed,observed:v.arrival?.pose,o,sunSite,alt,rel,now:ctx.now});
        this.host.xr.drawn=xr.drawn;
        return
      }
      ctx.pipeline.eye=null;
      ctx.pipeline.render(()=>{
        ctx.earth.update(camera,renderer.domElement.height,rel([0,0,-RE]),alt,three(sunSite),v.toEcef);
        const hidden=[ring.group,craft.group].filter(g=>g.visible&&g.parent===ctx.far);
        for(const g of hidden)g.visible=false;
        try{renderer.render(ctx.far,camera)}finally{for(const g of hidden)g.visible=true}
        for(const [from,to] of [[40,16000],[.05,40.5]]){
          renderer.clearDepth();cam.near=from;cam.far=to;cam.updateProjectionMatrix();
          renderer.render(world.scene,cam);
          if(!open)continue;
          stage.render(renderer,cam,from===40);
          renderer.render(v.play.scene,cam)
        }
      })
    }finally{
      renderer.shadowMap.autoUpdate=previous;
      while(world.left.length)world.left.pop().visible=true;
      world.near?.giveBack();world.low?.giveBack()
    }
  }
  dispose(){
    const {world,stage}=this.v;
    this.warm?.dispose();
    if(stage){
      stage.leave(this.host);stage.yard.dispose();
      stage.sun.shadow?.dispose();releaseObjects(stage.ladder);
      stage.shade.dispose()
    }
    releaseObjects(this.line);
    if(this.host.ring.group.parent===world.scene)this.host.ring.group.removeFromParent();
    disposeWalkWorld29(world)
  }
}
