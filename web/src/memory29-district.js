// A six-second, site-local record. A photograph can outlive the rolling
// flight tape. Nothing in this module can issue a flight or storage write.
import {District24,restoreVisit24} from './district24.js';
import {frame24} from './district24-horizon.js';
import {gallery28} from './camera28.js';
import {Pass24} from './pass24.js';
import {traffic29,validTraffic29,WorldTraffic29} from './memory29-world-traffic.js';
import {optics30} from './alternate30-render.js';
import {profile30,validProfiles30} from './alternate30-body.js';
import {Comparison30} from './alternate30-review.js';
import {decode30,validLens30} from './alternate30-track.js';
import {thaw28} from './reel28.js';

const {abs,min,max,hypot}=Math;
const keys=['t','ringE','ringN','ringU','ringRefE','ringRefN','ringRefU','ringAxE','ringAxN','ringAxU','sunE','sunN','sunU'];
const craftKeys=['at','velocity','right','up','fwd'],attrs=['throttle','gear','nozzle','speed','jet','density','sound','mach','alpha','pressure','qbar'];
const fleetKeys=['s','c','h','agl','heading','pitch','bank','gear','speed','nozzle','thrust','work'];
const real=n=>Number.isFinite(n)&&abs(n)<1e10;
const vec=q=>Array.isArray(q)&&q.length===3&&q.every(real);
const mix=(a,b,f)=>a+(b-a)*f;
const lerp=(a,b,f)=>a.map((x,i)=>mix(x,b[i],f));
const norm=a=>{const n=hypot(...a)||1;return a.map(v=>v/n)};
function sky(s){return Object.fromEntries(keys.map(k=>[k,s[k]]))}
const skyValid=s=>!!s&&keys.every(k=>real(s[k]))&&s.t>=0&&
 ['ringRef','ringAx','sun'].every(k=>abs(hypot(s[k+'E'],s[k+'N'],s[k+'U'])-1)<.02);
function ship(s){
 if(!s||!craftKeys.every(k=>vec(s[k]))||hypot(...s.at)>14500)return null;
 const o={onDeck:!!s.onDeck,inAir:!!s.inAir};
 for(const k of craftKeys)o[k]=s[k].slice();
 for(const k of attrs)o[k]=Number.isFinite(s[k])?s[k]:null;
 return o
}
const actorValid=q=>!!q&&Number.isSafeInteger(q.id)&&[31,8].includes(q.id)&&
 ['transfer','cargo'].includes(q.kind)&&typeof q.phase==='string'&&
 typeof q.callsign==='string'&&Number.isInteger(q.livery)&&fleetKeys.every(k=>real(q[k]));
function snapshot(h){
 const c=h.ctx,t=c.core.s.t,a=h.area;
 const fleet=c.traffic15;
 const ships=fleet?.enabled?fleet.rt===t?fleet.ships:fleet.station.preview(t,c.core.deck,c.core.s):[];
 return {clock:sky(c.core.s),s:structuredClone(a.s),ships:ships.filter(actorValid).map(s=>({...s})),
   craft:ship(h.pass?.playing?h.pass.pose:h.beacon?.pose)}
}
export class HomeTrail29{
 constructor(){this.clear()}
 clear(){this.rows=[];this.site=''}
 sample(h,shutter=false){
   const a=h.area,t=a.s.time,k=a.s.location+'/'+(a.home?'house':a.s.hotel.level),last=this.rows.at(-1);
   if(!Number.isFinite(t))return;
   if(k!==this.site||last&&(last.s.time>t||t-last.s.time>.55||hypot(last.s.p.x-a.p.x,last.s.p.z-a.p.z)>3)){
     this.clear();this.site=k
   }
   if(!shutter&&last&&this.rows.length&&t-last.s.time<.1199)return;
   const frame=snapshot(h);
   if(last&&t===last.s.time&&this.rows.length)this.rows.pop();
   this.rows.push(frame);
   while(this.rows[0].s.time<t-6.001||this.rows.length>53)this.rows.shift()
 }
 capture(h,camera=null){
   this.sample(h,true);
   const a=h.area,eye=camera?.matrixWorld?.elements;
   const lens=eye?{fov:camera.fov||75,optics30:optics30(camera),
     yaw:Math.atan2(-eye[8],eye[10]),pitch:Math.atan2(-eye[9],hypot(eye[8],eye[10]))}:null;
   const traffic=traffic29(h.ctx,'ring',frame24(a.s.location).ring(a.view),null);
   const tick=Math.round(h.ctx.core.s.t*50),profile=profile30(h.ctx.core,tick);
   return {v:1,kind:'district',lens,traffic,site:a.s.location,
     profile30:validProfiles30([profile],tick,tick)?profile:undefined,rows:this.rows.slice(),
     t:h.ctx.core.s.t,view:a.home?'house':a.s.hotel.level,
     wall:gallery28[a.s.location]?.id||null,mate30:gallery28[a.s.location]?.second?.id||null,
     event:h.pass.playing?'screen':h.ctx.ferry27?.airborne?'arrival':'visit'}
 }
}
export function validHome29(m){
 if(m?.v!==1||m.kind!=='district'||!['homestead','riviera'].includes(m.site)||
    !Array.isArray(m.rows)||m.rows.length<1||m.rows.length>53||!real(m.t))return false;
 if(m.profile30!==undefined&&!validProfiles30([m.profile30],Math.round(m.t*50),Math.round(m.t*50)))return false;
 if(!validLens30(m.lens)||m.alternate30&&!decode30(m))return false;
  if(m.traffic&&!validTraffic29(m.traffic)||m.lens&&(!real(m.lens.fov)||m.lens.fov<1||m.lens.fov>170||
    !real(m.lens.yaw)||abs(m.lens.yaw)>Math.PI||!real(m.lens.pitch)||abs(m.lens.pitch)>Math.PI/2))return false;
 let time=-1;
 for(const v of m.rows){
   if(!skyValid(v?.clock)||!restoreVisit24(v.s)||v.s.location!==m.site||
     !Array.isArray(v.ships)||v.ships.length>4||!v.ships.every(actorValid)||
     v.s.time<=time||v.craft&&!ship(v.craft))return false;
   time=v.s.time
 }
 return time-m.rows[0].s.time<=6.01&&m.rows.at(-1).clock.t===m.t
}
export function bracket29(rows,time){
 let lo=0,hi=rows.length-1;
 if(time<=rows[0].s.time)return [rows[0],rows[0],0];
 if(time>=rows[hi].s.time)return [rows[hi],rows[hi],0];
 while(hi-lo>1){const j=(lo+hi)>>1;if(rows[j].s.time<=time)lo=j;else hi=j}
 const a=rows[lo],b=rows[hi];
 return [a,b,(time-a.s.time)/(b.s.time-a.s.time)]
}
function interpolate(a,b,k,f){
 const r={...a};for(const id of k)if(real(a[id])&&real(b[id]))r[id]=mix(a[id],b[id],f);return r
}
function track(m,mark){
 const start=m.rows[0].s.time;
 return {id:'snapshot29',duration:mark,touch:null,read(t){
   const [a,b,k]=bracket29(m.rows,start+t);
   if(!a.craft||!b.craft)return k<.5?a.craft:b.craft;
   const q=interpolate(a.craft,b.craft,attrs,k);
   for(const key of craftKeys){
     const v=lerp(a.craft[key],b.craft[key],k);
     q[key]=key==='at'||key==='velocity'?v:norm(v)
   }
   return q
 }}
}
function stateAt(m,at){
 const [a,b,k]=bracket29(m.rows,m.rows[0].s.time+at);
 if(a===b)return a;
 const s={...a.s,time:mix(a.s.time,b.s.time,k)};
 s.model=interpolate(a.s.model,b.s.model,['x','y','z','prop','pitch','yaw','roll','wheel','rpm','time'],k);
 s.house={...a.s.house,travel:interpolate(a.s.house.travel,b.s.house.travel,Object.keys(a.s.house.travel),k)};
 const ships=a.ships.map(q=>{
    const r=b.ships.find(v=>v.id===q.id);
    return r&&abs(q.s-r.s)<300?interpolate(q,r,fleetKeys,k):q
 });
 return {s,ships,clock:interpolate(a.clock,b.clock,keys,k)}
}
function setAt(state,site,p,hotel){
 const copy=structuredClone(state);
 copy.location=site;copy.p={...p};
 if(site==='riviera'&&hotel){
   if(copy.hotel.level!==hotel.level||copy.hotel.target!==hotel.target)
     copy.hotel={...hotel,lights:copy.hotel.lights,asleep:false,rest:0};
 }
 return restoreVisit24(copy)
}
export function safeSpot29(state,m){
 const s=m.rows.at(-1).s,p=s.p;
 const pose=setAt(state,m.site,p,s.hotel);
 if(pose)return {state:pose,offset:0};
 // Try only a nearby legal floor position in the same room.
 for(const radius of [.25,.5,.75,1,1.5,2])for(let j=0;j<16;j++){
   const angle=j*Math.PI/8;
   const q=setAt(state,m.site,{...p,x:p.x+radius*Math.cos(angle),z:p.z+radius*Math.sin(angle)},s.hotel);
   if(q)return {state:q,offset:radius}
 }
 return null
}

export class RoomMemory29{
  constructor(h,m){
    if(!validHome29(m))throw Error('unavailable');
    this.home=h;this.ctx=h.ctx;this.m=m;
    this.mark=m.rows.at(-1).s.time-m.rows[0].s.time;this.duration=this.mark;
    const current=safeSpot29(h.area.s,m);
    this.available=!!current;
    this.offset=current?.offset||0;
    this.present=current?.state;
    this.area=new District24(h.area.world,()=>null);
    this.area.s=restoreVisit24(m.rows.at(-1).s);
    this.pos={...this.area.p};
    if(this.offset&&setAt(this.area.s,m.site,current.state.p,current.state.hotel))this.pos={...current.state.p};
    if(m.lens&&!this.ctx.xr?.active){
      this.pos.yaw=m.lens.yaw;this.pos.pitch=min(1.5,max(-1.5,m.lens.pitch))
    }
    this.area.s.p={...this.pos};
    this.traffic=m.traffic&&h.ctx.ring?new WorldTraffic29(h.ctx,m.traffic):null;
    this.presentCraft=ship(h.pass?.playing?h.pass.pose:h.beacon?.pose);
    this.past=new Pass24(h.ctx);this.silent={playing:false,pose:null};
    this.adapter=Object.create(h);
    Object.assign(this.adapter,{area:this.area,beacon:null,pass:this.silent,album:null,
      lastAdvance:0,lens29:m.lens,record29:null,paused:false});
    this.pilot30=m.alternate30?decode30(m):null;
    this.track=track(m,this.mark);this.base=0;this.last=null;
  }
  async prepare(photo){
    const h=this.home,m=this.m;
    if(m.wall&&gallery28[m.site]?.id===m.wall)this.art=gallery28[m.site];
    else if(m.wall){
      const row=h.album.photos.find(v=>v.id===m.wall);
      if(row)try{this.art=await h.album.loadPicture(row)}catch{}
    }
    if(this.art){
      const mate=h.album.photos.find(q=>q.id===m.mate30&&q.pair30?.source===m.wall);
      let second=null;
      if(mate)try{second=await h.album.loadPicture(mate)}catch{}
      this.art={...this.art,second}
    }
    const film=h.album.films.find(f=>photo.stamp&&f.actor===photo.stamp&&f.source===photo.stamp+'-park');
    let matched=null;
    if(film&&(m.event==='arrival'||this.pilot30)){
      try{
        const full=thaw28(await h.album.library.read(film.id)),at=photo.seconds-full.first*.02;
        if(full&&full.id===film.source&&at>=this.mark&&at<full.duration){
          matched=full;this.base=at-this.mark;this.track=full;
          this.duration=this.mark+min(5,full.duration-at);
        }
      }catch{} // The photograph still owns its own surroundings and observed poses.
    }
    if(this.pilot30){
      const rows=m.rows.map((row,i)=>({...row,craft:this.pilot30.reference[i]}));
      this.review30=new Comparison30(this,this.pilot30,track({rows},this.mark),matched);
      return this
    }
    if(this.mark>0&&m.rows.some(q=>q.craft)){
      const ear=frame24(m.site).ring(this.area.view);
      if(this.past.play({mode:'original',location:m.site,ear,favorite:this.track})){
        this.past.begin(this.base,false);this.hasTrack=true
      }
    }
    return this
  }
  get valid30(){return !!this.review30}
  get stay30(){return this.review30?.stay??true}
  get source30(){return this.review30?.mode}
  get covered30(){return this.review30?.covered??false}
  get camera30(){return this.review30?.view}
  get count30(){return this.pilot30?.count??0}
  compare30(mode){return this.review30?.select(mode)??false}
  angle30(view){return this.review30?.angle(view)??false}
  canCompare(then){
    if(!this.stay30)return true;
    const state=then?this.m.rows.at(-1).s:this.present;
    return !state||!!setAt(state,this.m.site,this.pos,state.hotel)
  }
  move(dt,input,then){
    if(this.review30?.turn(dt,input))return;
    const a=this.area,p={...this.pos};
    const frozen=a.s;
    const {historyPrint29,...walk}=a.s;
    a.s=structuredClone(walk);a.s.p={...p};
    if(!a.inLift&&!a.sleeping)a.step(min(dt,.1),input);
    const to=a.p;
    this.pos={...to};a.s=frozen;a.s.p=this.pos;
    // Only the observer moves. Historical doors, the computer, RC aircraft
    // and the elevator keep the state actually measured at that instant.
  }
  frame(v,dt){
    const {m,adapter,area,home}=this;
    const then=v.then,row=stateAt(m,v.at),s=then?row.s:this.present;
    if(this.review30)return this.review30.render(v,dt,row);
    if(!s)throw Error('unavailable');
    area.s={...s,p:{...this.pos}};
    if(then)area.s.historyPrint29=this.art||null;
    adapter.record29=then?{clock:row.clock,ships:row.ships,wall:this.art||null}:null;
    adapter.lastAdvance=dt;
    const {ear,right,frame}=adapter.observer();
    if(this.hasTrack){
      const stamp=this.base+v.at;
      const changed=this.last===null||this.last.then!==then||v.at<this.last.at;
      const seconds=max(0,stamp-this.past.at);
      if(changed&&then)this.past.begin(stamp,false);
      const hold=!then||changed||!seconds;
      this.past.frame(hold?0:seconds,{ear:frame.ring(ear),right:frame.vector(right),
        inside:area.sheltered,paused:hold});
      adapter.pass=then?this.past:this.silent;
      if(then&&!this.past.pose&&v.at>=this.mark)adapter.pass={playing:true,pose:this.track.read(min(stamp,this.track.duration)),at:v.at}
    }else adapter.pass=then&&row.craft?{playing:true,pose:row.craft,at:v.at}:this.silent;
    if(!then&&this.presentCraft)adapter.pass={playing:true,pose:this.presentCraft,at:this.ctx.core.s.t};
    this.last={at:v.at,then};
    home.audio?.update(area,dt,{ear,right,paused:v.suspended||!dt});
    return adapter
  }
  quiet(){this.past.audio?.silence();this.home.audio?.update(this.area,0,{...this.adapter.observer(),paused:true})}
  enter(){
    const h=this.home;
    if(!this.stay30||!this.present||h.area.inLift||h.area.sleeping||this.ctx.ferry27?.gate)return false;
    const s=setAt(h.area.s,this.m.site,this.pos,this.present.hotel);
    if(!s)return false;
    h.area.s=s;h.area.focus='walk';h.area.speed=0;
    h.album.stop();h.pass.stop();
    if(this.ctx.ferry27?.feed)this.ctx.ferry27.toggleFeed();
    return true
  }
  dispose(){
    this.quiet();this.past.dispose();this.traffic?.dispose();
    if(this.ctx.ring?.open?.sites24)this.ctx.ring.open.sites24.area=this.home.area
  }
}
