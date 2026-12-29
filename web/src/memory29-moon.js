// A protected observer. The renderer borrows the normal Moon, Earth and
// aircraft while the home view is away. No write path to a world or flight.
import * as T from 'three';
import {readMoon29,currentSite29,captureMoon29} from './memory29-moon-data.js';
import {observerLens29} from './memory29-moon-lens.js';
import {SurfaceView21} from './surface-view21.js';
import {LunarView19,siteSun21} from './lunar-view19.js';
import {atFilm21} from './descent21.js';
import {Station23} from './station23.js';
import {practice21} from './reference21.js';
import {moon19,RE,RM,RATE} from './lunar-dynamics19.js';

export {captureMoon29,validMoon29} from './memory29-moon-data.js';

const normal=new T.Vector3(0,1,0);
const {hypot,atan2,cos,sin,min,max}=Math;
const seconds=a=>a.film.length?max(0,-a.film[0][0]):0;

// Inside the lunar neighbourhood keep the same Moon-fixed radius and
// bearing as the rotating support law. A transfer observer farther away
// is stationary in the expedition's Earth-centred inertial frame.
function today(ctx,a){
  const m=ctx.moon19?.m,r=a.mission.result,live=m?.owns&&m.result;
  const clock=live?live.absoluteTime:ctx.core?.s?.t;
  if(!Number.isFinite(clock))return null;
  const elapsed=clock-r.absoluteTime;
  const {mx,my}=moon19({phase0:atan2(r.my,r.mx),t:elapsed});
  const attached=hypot(r.x-r.mx,r.y-r.my)<RM+6.5e7;
  const rotation=attached?RATE*elapsed:0,c=cos(rotation),s=sin(rotation);
  let {x,y}=r;
  if(attached){
    x=mx+c*(r.x-r.mx)-s*(r.y-r.my);
    y=my+s*(r.x-r.mx)+c*(r.y-r.my)
  }
  const moonAlt=hypot(x-mx,y-my)-RM,earthAlt=hypot(x,y)-RE;
  if(moonAlt<0||earthAlt<0)return null;
  const result={...r,x,y,mx,my,moonAlt,earthAlt,absoluteTime:clock,t:clock-r.epoch,
    phase:'observer',done:true,events:[],throttle:0,thrustHeading:null};
  return {mission:{...a.mission,camera:a.camera,result},rotation,vacant:true}
}

function terminal(a){
  if(!a.panel)return null;
  const d=practice21[a.site];
  return siteSun21(d,d.result)
}

function scene(a,data){
  const {world,pilot}=data;
  const station=new Station23(world);
  const mission=pilot?{...a.mission,result:{...a.mission.result,...a.panel}}:a.mission;
  return {station,mission,vacant:false,sun:terminal(a),camera:a.camera,film:a.film,pilot,seconds:a.seconds}
}

function present(ctx,a,space){
  if(space)return today(ctx,a);
  const active=ctx.pilot22;
  if(active?.active&&active.s.site===a.site){
    const frame=captureMoon29(ctx);
    if(frame?.scope===a.scope)return scene(frame,readMoon29(frame))
  }
  const current=currentSite29(ctx,a);
  if(!current)return null;
  const station=new Station23(current.world);
  // A saved outpost has no authority over the ship. Use its flight's
  // original sky frame, carried to today's game clock, when available.
  const sky=a.scope==='flight'&&!current.occupied?today(ctx,a):null;
  const mission=sky?.mission??current.mission;
  return {station,mission,vacant:!current.occupied,film:[]}
}

export function nowMoon29(ctx,a){
  try{
    const read=readMoon29(a);
    return !!read&&!!present(ctx,a,read.space)
  }catch{return false}
}

function sample(film,delta){
  if(!film.length)return null;
  if(film.length>1)return atFilm21(film,delta);
  const [,x,y,pitch,nozzle,throttle,gear,z,yaw,roll,gimbalPitch,gimbalYaw]=film[0];
  return {x,y,pitch,nozzle,throttle,gear,z,yaw,roll,gimbalPitch,gimbalYaw}
}

function surface(host,lens,delta,then){
  const {station,film,camera,pilot,vacant,sun}=host;
  const pose=sample(film,delta);
  const {s}=station;
  let mission=host.mission,ground;
  if(pilot){
    ground={...s,x:pose.x,y:pose.y,z:pose.z,yaw:pose.yaw,elapsed:host.seconds+delta,mode:'flight',grounded:false,thrust:0};
    const r=mission.result;
    mission={...mission,result:{...r,absoluteTime:r.absoluteTime+delta}}
  }else if(then){
    ground=station.location()
  }else{
    // The mesh follows the photograph, never a later driver's position.
    // In particular a 'boarded' save still has a complete visible site.
    const {x,y,z}=lens.eye;
    ground={...s,x,y,z,mode:'flight',grounded:false,thrust:0}
  }
  return {mission,station,observation29:{lens,ground,pose,camera,vacant,sun}}
}

export class MoonMemory29{
  constructor(ctx,memory){
    const read=readMoon29(memory);
    if(!read)throw Error('invalid');
    this.ctx=ctx;
    this.memory=structuredClone(memory);
    this.space=read.space;
    this.past=this.space?{mission:{...this.memory.mission,camera:this.memory.camera}}:scene(this.memory,read);
    this.mark=this.duration=seconds(this.memory);
    this.refresh()
  }
  refresh(){
    try{this.now=present(this.ctx,this.memory,this.space)}
    catch{this.now=null}
    this.available=!!this.now;
    // A yard plan is immutable and independent of the suit, rover and
    // freight. Matching foundations can retain their actual meshes across
    // a stereo toggle without sharing either world's equipment or ledger.
    const yard=this.past?.station?.yard,station=this.now?.station;
    if(yard&&station?.yard&&JSON.stringify(station.yard)===JSON.stringify(yard))station.yard=yard
  }
  draw(then,offset={},nowMs=0){
    if(this.disposed)return false;
    if(!then&&this.then!==false)this.refresh();
    const host=then?this.past:this.now;
    if(!host)return false;
    const {ctx}=this;
    const lens=observerLens29(this.memory.lens,offset,ctx.xr?.active,!this.memory.camera);
    const at=then&&Number.isFinite(offset.at)?max(0,min(this.mark,offset.at)):this.mark;
    // A single renderer owns the borrowed meshes throughout a comparison.
    // Acquire them only after the preceding district renderer has left.
    if(this.space){
      this.view??=new LunarView19(ctx);
      if(host.rotation)for(const v of [lens.eye,lens.up,lens.look])v.applyAxisAngle(normal,host.rotation);
      this.view.draw(host.mission,nowMs/1000,{lens,vacant:!!host.vacant})
    }else{
      this.view??=new SurfaceView21(ctx);
      if(this.then!==!!then){
        this.view.art.previous=null;
        const house=this.view.outpost.house;
        if(house)house.primed=false
      }
      const snapshot=surface(host,lens,at-this.mark,then);
      this.view.draw(snapshot,{},nowMs/1000)
    }
    this.then=!!then;
    return true
  }
  dispose(){
    if(this.disposed)return;
    this.disposed=true;
    this.view?.dispose();
    this.view=this.now=this.past=null
  }
}
