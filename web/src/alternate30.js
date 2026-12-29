// The photographer owns measurements and a shutter. No flight stepping,
// no second pilot, no inventory access and no repeated operator commands.
import * as T from 'three';
import {frame24} from './district24-horizon.js';
import {DistrictView24} from './district24-view.js';
import {District24,restoreVisit24} from './district24.js';
import {validHome29} from './memory29-district.js';
import {traffic29,WorldTraffic29} from './memory29-world-traffic.js';
import {saveScene29} from './memory29-world-scene.js';
import {leftEye28,gallery28} from './camera28.js';
import {AircraftView30,shape30,profile30,validProfiles30} from './alternate30-body.js';
import {Motion} from './craft-motion.js';
import {DT} from './core.js';
import {Reel30,POST30,PRE30} from './alternate30-track.js';
import {shutterEye30,inFrame30} from './alternate30-render.js';

const {round,abs,hypot}=Math;
const step=n=>Number.isSafeInteger(n)&&n>=0;
const size=n=>Number.isInteger(n)&&n>=16&&n<=1800;
const name=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(x);
const copy=v=>structuredClone(v);
const current=c=>round(c.s.t/DT);
const dark=ctx=>!!ctx.game?.job?.dark;

function saveLight30(ctx,pose,motion){
 if(!pose)return null;
 const {s,systems}=ctx.core;
 return {pose,body:copy(shape30(ctx.core,pose,motion)),t:s.t,heat:motion.heat.slice(),
  core:{s:{...s},systems:systems?{bias:systems.bias,heat:systems.heat?.slice(),hurt:systems.hurt?.slice(),feed:systems.feed?.slice()}:null}}
}
// Use the real Homecoming skin, lights, thrust, mist, heat and reflection.
// Do not update the live tower or the deck's crew through its flight hook.
function stillBeacon(ctx,light){
 if(!light)return null;
 const actor=new AircraftView30(ctx);
 return {
    draw:(d,eye)=>actor.display(d,eye,light,{x:0,y:0,width:ctx.photoWidth30,height:ctx.photoHeight30}),
    dispose:()=>actor.dispose()
 }
}
export function render30(ctx,m,width,height,light,art){
 const {ring,renderer}=ctx;
 if(!ring?.open?.sites24||!ring.deck||!renderer||renderer.getContext().isContextLost())throw Error('unavailable');
 const site=ring.open.sites24,owner=site.area,rail=ring.open.line26,service=rail?.service;
 const c={...ctx,xr:{active:false},photoWidth30:width,photoHeight30:height,game:{job:{dark:m.alternate30.dark}}};
 const area=new District24(undefined,()=>null),row=m.rows.at(-1);
 area.s=restoreVisit24(row.s);
 const print=art===undefined?gallery28[m.site]:art;
 area.s.historyPrint29=m.wall&&print?.id===m.wall?
   {...print,second:print.second?.id===m.mate30?print.second:null}:null;
 const mount=shutterEye30(m,area,width,height);
 const target=renderer.getRenderTarget(),colour=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
 const keep=saveScene29(ctx);
 let view,traffic,beacon,pending;
 try{
   renderer.setClearColor(0x000000,1);
   view=new DistrictView24(c);
   traffic=new WorldTraffic29(c,m.traffic);
   const fleet=traffic.present(true,row.clock.t);
   fleet.ships=row.ships;
   const record29={clock:row.clock,ships:row.ships,fleet};
   beacon=stillBeacon(c,light);
   const shutter30={...mount,width,height,draw:draw=>{pending=leftEye28(renderer,{width,height},draw)}};
   view.draw({area,shutter30,lens29:m.lens,record29,beacon,pass:{playing:false},lastAdvance:0},{},row.clock.t,{});
   if(!pending)throw Error('capture');
   return pending
 }finally{
   try{beacon?.dispose();traffic?.dispose();view?.dispose()}
   finally{
     keep();if(rail)rail.service=service;
     site.area=owner;
     renderer.setRenderTarget(target);renderer.setClearColor(colour,alpha)
   }
 }
}

export class Alternate30{
 constructor(ctx,original,{id,source,shot,start,width,height}={}){
   if(!validHome29(original)||original.alternate30||!name(id)||!name(source)||source===id||
      !step(shot)||!step(start)||start>shot||abs(shot*DT-original.t)>1e-6||
      !size(width)||!size(height)||width*height>2152000)throw Error('invalid');
   this.ctx=ctx;this.original=copy(original);this.width=width;this.height=height;
   this.id=id;this.source=source;this.shot=shot;this.start=start;
   this.profiles=[];this.motion=new Motion();this.reel=new Reel30(shot);
   this.ready=false;this.framed=false;this.light=null;this.scene=null
 }
 get sampleCount(){return this.reel.count}
 get seconds(){return this.ready?(this.reel.last-this.shot)*DT:0}
 sample(){
   const {ctx,shot,reel}=this,c=ctx.core,tick=current(c);
   if(tick<shot-PRE30||tick>shot+POST30||tick===reel.last)return false;
   if(c.s.crashed)return false;
   if(!reel.take(ctx,tick))return false;
   if(reel.count===1)this.profiles=[];
   if(tick===shot||tick===reel.first||tick%50===0){
     const profile=profile30(c,tick);
     if(validProfiles30([profile],tick,tick))this.profiles.push(profile)
   }
   if(tick<shot){
     const p=reel.read(tick);
     if(p){
       const r=hypot(p.at[0],p.at[2]);
       p.height=5000-r;p.vertical=r>0?[-p.at[0]/r,0,-p.at[2]/r]:[0,0,-1];
       shape30(ctx.core,p,this.motion)
     }
     return false
   }
   if(tick!==shot||this.ready)return false;
   // The room receives the same clock, weather and observer remembered
   // by the original plate. Only actual pilot-side observations replace
   // the ship and local traffic. The source remains separately readable.
   const m=this.scene=copy(this.original),row=m.rows.at(-1),camera=new District24(undefined,()=>null);
   camera.s=restoreVisit24(row.s);
   const eye=shutterEye30(m,camera,this.width,this.height);
   this.framed=inFrame30(eye,reel.shutter);
   this.light=saveLight30(ctx,reel.shutter,this.motion);
   m.traffic=traffic29(ctx,'ring',frame24(m.site).ring(camera.view),null);
   if(ctx.traffic15?.enabled){
     const t=c.s.t,roster=ctx.traffic15;
     const actual=roster.rt===t?roster.ships:roster.station.preview(t,c.deck,c.s);
     row.ships=copy(actual)
   }
   const last=row.s.time;
   for(const r of m.rows)r.craft=copy(reel.read(shot+round((r.s.time-last)/DT)));
   m.event='alternate';
   this.ready=true;this.dark=dark(ctx);
   return true
 }
 finish(){
   if(!this.ready)return null;
   const m=copy(this.scene);
   m.alternate30={v:1,id:this.id,source:this.source,shot:this.shot,start:this.start,framed:this.framed,
     dark:this.dark,profiles:this.profiles.slice(),reference:this.original.rows.map(q=>copy(q.craft)),...this.reel.snapshot()};
   return m
 }
 async expose(){
   const memory=this.finish();
   if(!memory||!validHome29(memory))throw Error('invalid');
   const blob=await render30(this.ctx,memory,this.width,this.height,this.light,this.art);
   return {blob,memory,framed:this.framed}
 }
}
