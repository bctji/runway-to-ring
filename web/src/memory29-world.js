// Web 29 · observer only. A visit borrows the shared world and its camera.
// A photograph can select a drawing, never a native command or an occupant.
import {add,sub,dot,scale,cross,unit,length,heightOf,bodyAxes} from './frames.js';
import {ringFrame,ringToSite,ringDirToSite,siteDirToRing} from './walk-math.js';
import {axes29,between29,exact29,film29,history29,maxBytes29,readout29,
  validHistory29,validShot29,vector29} from './memory29-world-record.js';
import {traffic29,validTraffic29,WorldTraffic29} from './memory29-world-traffic.js';
import {captureWalk29,validWalk29,WalkView29} from './memory29-world-walk.js';
import {shutterPath29,walkAt29,walkHistory29} from './memory29-world-path.js';
import {Motion} from './craft-motion.js';
import {Track} from './fx-ribbons.js';
import {saveScene29,WorldEffects29} from './memory29-world-scene.js';

const ENU=([x,y,z])=>[x,-z,y];
const point=s=>[s.siteE,s.siteN,s.siteU];
const body=s=>bodyAxes([s.qw,s.qx,s.qy,s.qz]);
const onFoot=m=>['walk','train','eva'].includes(m.mode);
const header=['kind','v','mode','frame','t','eye','fwd','up','fov','follow','visible','dark',
  'gate','walk','traffic','shot','history'];
const blank=()=>{};

export function validWorld29(m){
  try{
    if(!exact29(m,header)||m.kind!=='world'||m.v!==1||!['flight','cockpit','feed','walk','train','eva'].includes(m.mode)||
       !['earth','ring'].includes(m.frame)||!between29(m.t,0,1e9)||!between29(m.fov,1,170)||
       ![m.visible,m.dark,m.follow,m.gate].every(v=>typeof v==='boolean')||
       !vector29(m.eye,3,1e8)||!axes29(m.fwd,m.up)||
       !(m.frame==='ring'?length(m.eye)<=18000:between29(heightOf(m.eye),-2000,1e8))||
       !(onFoot(m)?m.frame==='ring'&&!m.follow&&validWalk29(m.walk):m.walk===null)||
       !validTraffic29(m.traffic)||!!(m.traffic.line.trip||m.traffic.express)!==(m.mode==='train')||
       !validShot29(m.shot)||m.t!==m.shot.data[0]||!validHistory29(m.shot,m.history,onFoot(m)))return false;
    return JSON.stringify(m).length<=maxBytes29
  }catch{return false}
}

// Flight cameras are relative to ctx.cam, in east/up/south. The walk is
// already in absolute Ring coordinates. Preserve the render eye, including
// any real XR displacement and the final composed camera orientation.
export function captureWorld29(ctx,camera=ctx.camera,walk=null){
  try{
    if(ctx.world29||ctx.mem29?.viewer||ctx.service25?.active)return null;
    const s=ctx.core.s,F=ringFrame(s),e=camera.matrixWorld.elements;
    let eye=[e[12],e[13],e[14]],fwd=[-e[8],-e[9],-e[10]],up=[e[4],e[5],e[6]];
    let mode='walk',frame='ring',follow=false;
    if(!walk){
      eye=add(ctx.cam,ENU(eye));fwd=ENU(fwd);up=ENU(up);
      const view=ctx.VIEWS[ctx.state.view];
      mode=ctx.ferry27?.feed?'feed':!ctx.spot15&&view==='cockpit'?'cockpit':'flight';
      follow=!ctx.spot15&&length(sub(eye,point(s)))<800&&
        (mode==='cockpit'||mode==='feed'||view==='chase');
      if(length(sub(eye,F.centre))<=18000){
        eye=siteDirToRing(F,sub(eye,F.centre));
        fwd=siteDirToRing(F,fwd);up=siteDirToRing(F,up)
      }else frame='earth'
    }else if(ctx.walk?.v?.eva?.active)mode='eva';
    const traffic=traffic29(ctx,frame,eye,walk);
    if(walk&&(traffic.line.trip||traffic.express))mode='train';
    const m={v:1,kind:'world',frame,mode,t:s.t,eye,fwd,up,fov:camera.fov??walk?.fov,
      follow,visible:!!ctx.craft.group.visible,dark:!!ctx.game?.job?.dark,gate:!!ctx.ferry27?.gate,
      walk:walk?captureWalk29(ctx,walk):null,traffic,shot:readout29(ctx),history:null};
    try{m.history=history29(ctx,m,walk?walkHistory29(ctx,m):undefined)}
    catch{/* A missing tail still leaves the shutter. */}
    return validWorld29(m)?m:null
  }catch{return null}
}

function localToSite(m,s){
  if(m.frame==='earth')return {eye:m.eye,fwd:m.fwd,up:m.up};
  const F=ringFrame(s);
  return {eye:ringToSite(F,m.eye),fwd:ringDirToSite(F,m.fwd),up:ringDirToSite(F,m.up)}
}
function siteToLocal(m,s,p){
  if(m.frame==='earth')return p;
  const F=ringFrame(s);
  return {eye:siteDirToRing(F,sub(p.eye,F.centre)),fwd:siteDirToRing(F,p.fwd),up:siteDirToRing(F,p.up)}
}

// A short aircraft lead-in can follow the original chase mount. The new
// aircraft is never dragged there. At a given offset both views use this
// same local eye, even when the station has advanced along its orbit.
function follow(m,shot,s){
  const a=body(shot),b=body(s),cam=localToSite(m,shot);
  const turn=v=>add(scale(b.fwd,dot(v,a.fwd)),add(scale(b.right,dot(v,a.right)),scale(b.down,dot(v,a.down))));
  return siteToLocal(m,s,{eye:add(point(s),turn(sub(cam.eye,point(shot)))),fwd:turn(cam.fwd),up:turn(cam.up)})
}
export function lookWorld29(p,yaw=0,pitch=0){
  if(!Number.isFinite(yaw))yaw=0;
  pitch=Number.isFinite(pitch)?Math.max(-1.56,Math.min(1.56,pitch)):0;
  const right=unit(cross(p.fwd,p.up));
  const face=unit(add(scale(p.fwd,Math.cos(yaw)),scale(right,Math.sin(yaw))));
  const fwd=unit(add(scale(face,Math.cos(pitch)),scale(p.up,Math.sin(pitch))));
  const up=unit(add(scale(p.up,Math.cos(pitch)),scale(face,-Math.sin(pitch))));
  return {eye:p.eye.slice(),fwd,up}
}


// The desktop camera already includes the shutter's shake. Applying it a
// second time would break the common eye. Keep private trajectories too.
function effects(f,player){
  const fresh=tracks=>tracks.map(t=>new Track(t));
  const copy=Object.assign(Object.create(f),{ride:blank,motion:new Motion(),last:{t:null,compress:[0,0,0],shed:0,dust:0,wash:0},
    fire:new Track(f.fire),tips:fresh(f.tips),ropes:fresh(f.ropes),trails:fresh(f.trails),
    skin:[300,300,300],jolts:[],crash:null,shed13:null,flash:null,stood:null,went:null});
  player.releaseWreck=craft=>{
    if(!copy.crash)return;
    copy.crash.dispose(craft);
    copy.crash=null
  };
  return {name:f.name,update(ctx){
    if(f.tier!==ctx.quality)f.build(ctx);
    if(player.effects?.source!==f.parts){
      player.effects?.dispose();
      player.effects=new WorldEffects29(f,ctx);
      copy.parts=player.effects.parts;copy.panel=player.effects.panel
    }
    copy.update(ctx);f.eyeDepth=copy.eyeDepth
  }}
}
function scenery(ctx,p,features){
  if(!p.scenery){
    const views=ctx.cinema.views(features,p);
    p.scenery=views.map(f=>{
      if(f.name==='fx')return effects(f,p);
      if(f.name==='flightDeck'||f.name==='ringView'){
        const copy=Object.create(f);
        copy.init({core:p.core,ring:ctx.ring});
        return copy
      }
      return f
    })
  }
  return p.scenery
}
function player(ctx,film){
  const core=film.scratch(),m=ctx.core.m;
  core.m={_oc_shore_by:m._oc_shore_by,_oc_shore_at:m._oc_shore_at,_oc_sea_level_at:m._oc_sea_level_at};
  return {core,film,hidden:new Set()}
}

export class WorldView29{
  constructor(ctx,memory){
    if(!validWorld29(memory))throw Error('world memory');
    const m=this.memory=structuredClone(memory);
    this.ctx=ctx;
    this.then=player(ctx,film29(m.shot,m.history));
    this.snapshot={...this.then.film.read(this.mark,this.then.core).s};
    this.shutterPath=m.walk?shutterPath29(m):null;
    this.now=player(ctx,film29(readout29(ctx),null));
    this.now.film.read(0,this.now.core);
    this.traffic=new WorldTraffic29(ctx,m.traffic);
    this.present=new WorldTraffic29(ctx,traffic29(ctx,m.frame,m.eye,null),this.traffic.boosters);
    this.closed=false
  }
  get duration(){return this.then.film.duration}
  get mark(){return this.duration}

  draw({then=false,yaw=0,pitch=0,at=this.mark,now=this.ctx.now},drawFrame){
    if(this.closed)return false;
    const ctx=this.ctx,m=this.memory,p=then?this.then:this.now;
    // Opening the viewer can be requested while the previous district
    // still owns the aircraft. Save its mounts only after that loan ends.
    this.restore??=saveScene29(ctx);
    if(this.active!==p){
      this.active?.releaseWreck?.(ctx.craft);
      this.active?.effects?.hide();
      this.active=p
    }
    at=Number.isFinite(at)?Math.max(0,Math.min(this.mark,at)):this.mark;
    const old=this.then.film.read(at,this.then.core);
    const {core}=p,{s}=core,xr=!!ctx.xr?.active;
    const path=walkAt29(m,this.shutterPath,old.s.t,xr);
    const base=path??(m.follow&&at<this.mark&&!xr?follow(m,this.snapshot,old.s):m);
    const local=lookWorld29(base,yaw,pitch);
    const camera=localToSite({...local,frame:m.frame},s);
    const pose={eye:camera.eye,target:add(camera.eye,camera.fwd),up:camera.up};
    this.pose=pose;
    const cockpit=then&&m.mode==='cockpit'&&m.visible;
    p.near=xr ? .055 : cockpit ? .2 : onFoot(m) ? .05 : .5;
    p.groundEye=length(sub(point(old.s),camera.eye))<36000?point(old.s):camera.eye;
    p.visible=then?m.visible:length(sub(point(s),camera.eye))>1;
    // The scene belongs to the active world. Never ask ringView to rebuild
    // the live station or write to its air table while viewing a photograph.
    core.ringAir.open=ctx.ring.air?1:0;
    const rail=ctx.ring.open?.line26,service=rail?.service;
    const traffic=then?this.traffic:this.present;
    const fx=ctx.fx;
    const frame={...ctx,core,s,world29:p,now,dt:0,spot15:'',focus15:'',boomRings:[],flood:null,
      state:{...ctx.state,view:ctx.VIEWS.indexOf(cockpit?'cockpit':'from the Ring'),skipping:false,running:0},
      input:{hands:core.pilot},command:blank,say:blank,cut:blank,port17:null,
      ferry27:{active:m.mode==='feed',gate:then?m.gate:!!ctx.ferry27?.gate,camera:()=>pose},
      home24:{active:false},windshield:null,game:{job:{dark:then?m.dark:!!ctx.game?.job?.dark}},
      range:ctx.range&&Object.create(ctx.range),cinema:{playing:p,views:list=>scenery(ctx,p,list)}};
    try{
      frame.traffic15=traffic.present(then,s.t,path);
      if(this.traffic.car)this.traffic.car.group.visible=then;
      if(ctx.ring.open){ctx.ring.open.camera=ctx.camera;ctx.ring.open.walk26=null}
      if(ctx.ring.deck)ctx.ring.deck.camera=ctx.camera;
      ctx.camera.fov=xr?ctx.xr.viewFov:m.fov;
      ctx.camera.updateProjectionMatrix();
      if(onFoot(m)){
        this.walk??=new WalkView29(ctx,frame,m);
        const car=this.traffic.car?.group,stage=this.walk.v.stage?.scene;
        if(car&&stage&&car.parent!==stage)stage.add(car);
        this.walk.draw(frame,local,then,path)
      }else drawFrame(frame,now,xr,false,true);
      return true
    }finally{
      if(rail)rail.service=service;
      if(fx&&this.walk)fx.eyeDepth=false
    }
  }

  dispose(){
    if(this.closed)return;
    this.closed=true;
    try{
      this.active?.releaseWreck?.(this.ctx.craft);
      this.walk?.dispose();
      this.traffic.dispose();this.present.dispose();
      for(const p of [this.then,this.now]){
        p.effects?.dispose();
        for(const object of p.hidden)object.visible=true
      }
    }finally{this.restore?.()}
  }
}
