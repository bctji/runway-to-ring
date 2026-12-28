import {WashTrack17} from './surface-tape17.js';
// A finite, read-only rendition of recorded motion for the open Ring.
// Positions and velocities are in walk-math's turning frame. The observer
// never owns a pilot command, game state, renderer or audio device. MIT.
import {DT,RING} from './core.js';
import {sub,scale,dot,length,bodyAxes} from './frames.js';
import {ringFrame,siteDirToRing} from './walk-math.js';
import {TIMES,CRAFT_OUT} from './craft-motion.js';
import {BOOM_OUT} from './boom-hud.js';
import {DECK_OUT} from './deck-hud.js';
import {RING_AIR_OUT} from './ring-air.js';
import {gearTrack12} from './recorder12-systems.js';

const HZ=Math.round(1/DT),MAX_TICKS=300*HZ,FIELD_COUNT=30;
const SIGNATURE='open-ring/'+RING.floor+'/'+RING.width+'/'+RING.spin;
const CRAFT='zero-one',BASIS='walk-ref-axis-cross';
const AERO=['turnX','turnY','turnZ','pushX','pushY','pushZ'];
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const valid=Number.isFinite;
const close=(a,b)=>Math.abs(a-b)<1e-5;
const optional=x=>valid(x)&&x>=0?x:NaN;
const toward=(x,to,d)=>x+clamp(to-x,-d,d);
const qAt=(a,k)=>[a[k+3],a[k+4],a[k+5],a[k+6]];
const dot4=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];
const normal=q=>{const m=Math.hypot(...q);return q.map(x=>x/m);};

// Convert the body columns (forward, right, down) to a body-to-Ring
// quaternion. Use the largest component near a half-turn.
function quaternion([a,d,g],[b,e,h],[c,f,i]){
  const candidate=[1+a+e+i,1+a-e-i,1-a+e-i,1-a-e+i];
  const k=candidate.indexOf(Math.max(...candidate)),v=candidate[k];
  return normal([
    [v,h-f,c-g,d-b],[h-f,v,b+d,g+c],
    [c-g,b+d,v,h+f],[d-b,g+c,h+f,v]
  ][k]);
}
function slerp(a,b,f){
  let d=dot4(a,b);
  if(d<0){b=b.map(x=>-x);d=-d;}
  const theta=Math.acos(Math.min(d,1)),small=theta<1e-4;
  const x=small?1-f:Math.sin((1-f)*theta)/Math.sin(theta);
  const y=small?f:Math.sin(f*theta)/Math.sin(theta);
  return normal(a.map((q,i)=>x*q+y*b[i]));
}

// Renderer-less clients may not subscribe to one or more readout blocks.
// Read the same exported arrays in place, without adding a subscription,
// stepping the physics or touching the original black box channel list.
function observedBlock(m,key,names){
  const reader='_oc_'+key+'_out';
  if(m?.[reader+'_len']?.()!==names.length)return null;
  const ptr=m[reader]?.()/8;
  if(!(ptr>0)||ptr+names.length>m.HEAPF64.length)return null;
  const result={};
  for(let i=0;i<names.length;i++)result[names[i]]=m.HEAPF64[ptr+i];
  return result;
}
export function arrivalChannels(c){
  if(!(c.s.ringRange<=75000)||c.deck&&c.ringAir&&c.craft&&c.boom)return c;
  const deck=c.deck||observedBlock(c.m,'deck',DECK_OUT);
  const ringAir=c.ringAir||observedBlock(c.m,'ring_air',RING_AIR_OUT);
  return {s:c.s,ground17:c.ground17,deck,ringAir,craft:c.craft||observedBlock(c.m,'craft',CRAFT_OUT),
    boom:c.boom||observedBlock(c.m,'boom',BOOM_OUT)};
}

// Each sample is 30 floats (120 bytes). Subtract the large site positions in
// double precision BEFORE quantizing. No arc interpolation at the -pi/pi seam.
function observe(c,data,k,prev,dt){
  const {s,ringAir:air,deck,craft,boom}=c;
  if(!s||!deck||!(air?.open>.5))return false;
  const F=ringFrame(s);
  if(!close(length(F.x),1)||!close(length(F.y),1)||!close(dot(F.x,F.y),0))return false;
  const at=siteDirToRing(F,sub([s.siteE,s.siteN,s.siteU],F.centre));
  const [x,y,z]=at,r=Math.hypot(x,z);
  if(!(length(at)<=75000&&r>1))return false;
  const body=[s.qw,s.qx,s.qy,s.qz];
  if(!close(Math.hypot(...body),1))return false;
  const {fwd,right,down}=bodyAxes(body);
  const q=quaternion(siteDirToRing(F,fwd),siteDirToRing(F,right),siteDirToRing(F,down));
  // overOf() has already removed the hub velocity and station rotation.
  const {along,across,vertical,nozzle}=deck;
  const velocity=[(along*z-vertical*x)/r,across,(-along*x-vertical*z)/r];
  data.set(at,k);data.set(q,k+3);data.set(velocity,k+7);
  // Match the existing Motion travel times on the fixed clock, including
  // a partial deployment at a saved boundary. Do not sample a render frame.
  const fan=Math.sin(nozzle*Math.PI/180)>.05?1:0;
  data[k+10]=prev==null?s.gear:toward(data[prev+10],s.gear,dt/TIMES.gear);
  data[k+11]=prev==null?fan:toward(data[prev+11],fan,dt/TIMES.jet);
  data[k+12]=s.throttle;data[k+13]=nozzle;
  for(let i=0;i<6;i++)data[k+14+i]=craft?.[AERO[i]]??0;
  const airKnown=valid(air.inside),inside=airKnown&&air.inside>.5;
  data[k+20]=inside&&valid(air.airspeed)?air.airspeed:length(velocity);
  data[k+21]=inside?optional(boom?.mach??s.mach):NaN;
  data[k+22]=inside&&boom?.sound>0?boom.sound:NaN;
  data[k+23]=inside?optional(air.sigma):NaN;
  data[k+24]=(deck.onDeck>.5?1:0)|(airKnown?2:0)|(inside?4:0)|(craft?8:0);
  data[k+25]=valid(s.alpha)?s.alpha:NaN;
  data[k+26]=optional(craft?.brake);
  data[k+27]=valid(craft?.steer)?craft.steer:NaN;
  data[k+28]=inside?optional(air.qbar):NaN;
  data[k+29]=inside?optional(air.pressure):NaN;
  return check(data,k);
}
function check(data,k){
  for(let i=0;i<=20;i++)if(!valid(data[k+i]))return false;
  for(let i=21;i<24;i++){
    const x=data[k+i];
    if(!Number.isNaN(x)&&!(valid(x)&&x>=0))return false;
  }
  if(!(close(Math.hypot(...qAt(data,k)),1)&&Math.hypot(data[k],data[k+1],data[k+2])<=75001))return false;
  if(data[k+13]<0||data[k+13]>90.001||data[k+20]<0||data[k+20]>25000)return false;
  for(let i=10;i<13;i++)if(data[k+i]<0||data[k+i]>1)return false;
  for(let i=14;i<20;i++)if(Math.abs(data[k+i])>1.0001)return false;
  for(let i=25;i<30;i++){
    const x=data[k+i];
    if(!Number.isNaN(x)&&!valid(x))return false;
  }
  if(Math.abs(data[k+25])>181||data[k+26]<0||data[k+26]>1||Math.abs(data[k+27])>181||
    data[k+28]<0||data[k+29]<0)return false;
  const flags=data[k+24];
  return Number.isInteger(flags)&&flags>=0&&flags<=15&&(!(flags&4)||!!(flags&2));
}

function continuous(data,a,b,dt){
  if(Math.abs(dot4(qAt(data,a),qAt(data,b)))<.92)return false;
  let error=0;
  for(let i=0;i<3;i++){
    const v=data[a+i+7],u=data[b+i+7];
    const d=data[b+i]-data[a+i]-.5*dt*(v+u);
    error+=d*d;
  }
  // A deliberately generous bound for 20/40 ms of acceleration, snapping
  // tyres and float rounding. A scene cut is never treated as a swept path.
  return error<.35*.35;
}
function stamp(data,first,last){
  return {version:1,craft:CRAFT,world:SIGNATURE,basis:BASIS,hz:HZ,first,last,width:FIELD_COUNT,data};
}

export class ArrivalHistory {
  constructor(capacity){this.capacity=capacity;this.reset();}
  reset(){this.next=this.count=0;this.last=-1;}
  take(c,tick){
    if(!(c.ringAir?.open>.5&&c.s.ringRange<=75000)){this.reset();return;}
    if(tick!==this.last+1)this.reset();
    this.data??=new Float32Array(this.capacity*FIELD_COUNT);
    const k=this.next*FIELD_COUNT;
    const prev=this.count?((this.next+this.capacity-1)%this.capacity)*FIELD_COUNT:null;
    if(!observe(c,this.data,k,prev,DT)){this.reset();return;}
    if(prev!=null&&!continuous(this.data,prev,k,DT)){
      // A native impact can replace the velocity with that of the wreck.
      // Keep the measured history up to, but not through, that discontinuity.
      if(c.s.crashed){this.count=Math.min(this.count,this.capacity-1);return;}
      this.count=0;
      observe(c,this.data,k,null,0);
    }
    if(c.ground17&&!this.wash17)this.wash17=new WashTrack17(this.capacity);
    this.wash17?.take(this.next,c.ground17);
    this.next=(this.next+1)%this.capacity;
    this.count=Math.min(this.capacity,this.count+1);this.last=tick;
  }
  snapshot(first,last){
    const n=Math.min(this.count,this.last-first+1);
    if(n<1||last<this.last||last-this.last>1)return null;
    const start=(this.next+this.capacity-n)%this.capacity;
    const cut=Math.min(this.capacity-start,n),data=new Float32Array(n*FIELD_COUNT);
    data.set(this.data.subarray(start*FIELD_COUNT,(start+cut)*FIELD_COUNT));
    if(n>cut)data.set(this.data.subarray(0,(n-cut)*FIELD_COUNT),cut*FIELD_COUNT);
    const snap=stamp(data,this.last-n+1,this.last);
    if(this.wash17)snap.wash=this.wash17.slice(start,n);
    return snap;
  }
  resizeFrom(motion){
    this.reset();
    if(!motion)return;
    this.count=motion.data.length/FIELD_COUNT;
    this.data=new Float32Array(this.capacity*FIELD_COUNT);
    this.data.set(motion.data);
    if(motion.wash instanceof Int16Array&&motion.wash.length===this.count*12){
      this.wash17=new WashTrack17(this.capacity);this.wash17.data.set(motion.wash);
    }else this.wash17=null;
    this.last=motion.last;this.next=this.count%this.capacity;
  }
}

// Older archives have a 25 Hz Movie, sometimes with a final 20 ms step.
// Resolve the channels by name. Layout additions since recording do not
// invalidate a complete old observation. A header-only report is unsuitable.
function legacyMotion(clip){
  const m=clip.movie;
  if(m?.world!==true || !(m.data instanceof Float64Array) ||
     !Number.isInteger(m.width) || m.width<1 || m.width>4096 ||
     m.data.length%m.width || m.data.length>751*m.width || !Array.isArray(m.parts))return null;
  const cols=[],parts=new Set(),c=Object.create(null);
  for(const part of m.parts){
    if(typeof part.key!=='string'||parts.has(part.key)||!Array.isArray(part.names))return null;
    parts.add(part.key);
    const block=c[part.key]=Object.create(null),seen=new Set();
    for(const name of part.names){
      if(typeof name!=='string'||seen.has(name)||cols.length>=m.width)return null;
      cols.push([block,name]);seen.add(name);
    }
  }
  if(cols.length!==m.width||!c.s||!c.deck||!c.ringAir)return null;
  const count=m.data.length/m.width,data=new Float32Array(count*FIELD_COUNT);
  let last,first;
  for(let i=0;i<count;i++){
    for(let j=0;j<m.width;j++){
      const [block,name]=cols[j];block[name]=m.data[i*m.width+j];
    }
    const tick=Math.round(c.s.t*HZ),k=i*FIELD_COUNT;
    if(!close(c.s.t*HZ,tick)||tick<clip.first||tick>clip.last)return null;
    if(!i)first=tick;
    const delta=i?tick-last:0;
    if(i&&delta!==2&&!(i===count-1&&delta===1))return null;
    if(!observe(c,data,k,i?k-FIELD_COUNT:null,delta*DT))return null;
    last=tick;
  }
  return last===clip.last?stamp(data,first,last):null;
}

function playback(meta,data,step,gear,wash){
  const {first,last}=meta;
  const duration=(last-first)*DT;
  function read(seconds){
    if(!valid(seconds))return null;
    let tick=clamp(seconds,0,duration)*HZ;
    if(close(tick,Math.round(tick)))tick=Math.round(tick);
    const from=Math.min(Math.floor(tick/step),data.length/FIELD_COUNT-2);
    const a=from*FIELD_COUNT,b=a+FIELD_COUNT;
    const gap=Math.min(step,last-first-from*step);
    const u=clamp((tick-from*step)/gap,0,1),v=1-u,dt=gap*DT;
    const mix=i=>data[a+i]*v+data[b+i]*u;
    const field=i=>{
      const x=data[a+i],y=data[b+i];
      if(u===1)return valid(y)?y:null;
      if(!valid(x))return null;
      return valid(y)?x*v+y*u:x;
    };
    const at=[0,1,2].map(i=>(1+2*u)*v*v*data[a+i]+(1+2*v)*u*u*data[b+i]+
      dt*u*v*(v*data[a+i+7]-u*data[b+i+7]));
    const {fwd,right,down}=bodyAxes(slerp(qAt(data,a),qAt(data,b),u));
    const flags=data[(u===1?b:a)+24];
    const inAir=flags&2?!!(flags&4):null;
    let deck=!!(flags&1),alpha=field(25);
    // An older movie may straddle the 50 Hz touchdown event.
    if(step===2&&meta.touch!==null && !(data[a+24]&1) && data[b+24]&1 &&
       meta.touch>=from*step*DT && meta.touch<=(from*step+gap)*DT)
      deck=seconds>=meta.touch;
    if(valid(alpha)&&Math.abs(data[b+25]-data[a+25])>180 && u!==0&&u!==1){
      const delta=data[b+25]-data[a+25];
      const angle=data[a+25]+u*(delta-360*Math.sign(delta));
      alpha=angle-360*Math.round(angle/360);
    }
    const sample={at,fwd,right,up:scale(down,-1),velocity:[mix(7),mix(8),mix(9)],
      gear:mix(10),jet:mix(11),throttle:mix(12),nozzle:mix(13),
      speed:mix(20),mach:field(21),sound:field(22),density:field(23),
      alpha,brake:field(26),steer:field(27),qbar:field(28),pressure:field(29),
      inAir,onDeck:deck,controlsKnown:!!(flags&8)};
    for(let i=0;i<6;i++)sample[AERO[i]]=mix(14+i);
    // ArrivalClock leaves the playhead one microsecond short on End so
    // the final pose remains visible. Include the last discrete gear state.
    if(wash)sample.wash17=WashTrack17.unpack(wash,Math.round(tick));
    if(gear)sample.systems=gear(seconds===duration-1e-6?last:first+tick);
    return sample;
  }
  return Object.freeze({...meta,duration,hz:HZ/step,read});
}

function decode(clip,pinnedGear){
  if(clip?.version!==1||clip.hz!==HZ||!Number.isSafeInteger(clip.first)||
     !Number.isSafeInteger(clip.last)||clip.first<0||clip.last<=clip.first||
     clip.last-clip.first>MAX_TICKS||typeof clip.id!=='string'||!clip.id)return null;
  const legacy=!Object.hasOwn(clip,'motion');
  const motion=legacy?legacyMotion(clip):clip.motion;
  if(!motion||motion.version!==1||motion.craft!==CRAFT||motion.world!==SIGNATURE||
     motion.basis!==BASIS||motion.hz!==HZ||motion.width!==FIELD_COUNT)return null;
  const {first,last,data}=motion,step=legacy?2:1;
  if(!Number.isSafeInteger(first)||!Number.isSafeInteger(last)||first<clip.first||
     last>clip.last||last<=first||(last!==clip.last&&!(clip.cause==='Impact'&&last===clip.last-1))||
     !(data instanceof Float32Array)||data.length!==(Math.ceil((last-first)/step)+1)*FIELD_COUNT)return null;

  let airborne=false,touch=null,wasDeck=false;
  for(let k=0;k<data.length;k+=FIELD_COUNT){
    if(!check(data,k))return null;
    const tick=Math.min(last,first+k/FIELD_COUNT*step),flags=data[k+24];
    const onDeck=!!(flags&1),range=Math.hypot(data[k],data[k+1],data[k+2]);
    if(!onDeck && range<8000 && (flags&4 || Math.abs(data[k+1])<750) &&
       Math.hypot(data[k+7],data[k+8],data[k+9])>.25)airborne=true;
    const gap=k===data.length-FIELD_COUNT?(last-first)%step||step:step;
    if(k&&!continuous(data,k-FIELD_COUNT,k,gap*DT))return null;
    if(k&&onDeck&&!wasDeck){
      // Keep first wheel contact through a bounce. A different landing
      // after a completed stop has its own first contact.
      if(touch===null||clip.events?.some(e=>e.type==='Parked'&&e.tick>=first+touch*HZ&&e.tick<tick)){
        const event=clip.events?.find(e=>e.type==='Touchdown'&&Number.isSafeInteger(e.tick)&&e.tick>tick-gap&&e.tick<=tick);
        touch=((event?.tick??tick)-first)*DT;
      }
    }
    wasDeck=onDeck;
  }
  // A practice spawn already parked on the floor, a remote orbit, and an
  // Earth flight cannot supply an earlier Ring arrival.
  if(!airborne)return null;
  const {id,title,cause,created}=clip;
  if(![title,cause,created].every(x=>typeof x==='string'))return null;
  return playback({id,title,cause,created,first,last,touch,legacy},legacy?data:data.slice(),step,
    pinnedGear??gearTrack12(clip,first,last),
    motion.wash instanceof Int16Array&&motion.wash.length===12*(last-first+1)?motion.wash.slice():null);
}

export function decodeArrival(clip,pinnedGear=null){
  // A corrupt or incompatible optional track must not break access to the
  // other archive entries or the independent black box report.
  try{return decode(clip,pinnedGear);}catch{return null;}
}
