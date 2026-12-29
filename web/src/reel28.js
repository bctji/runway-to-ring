// The album keeps only observer data. A favorite has no flight controls,
// snapshot restore rights, cargo or ownership over a landing area.
import {decodeArrival} from './arrival-track.js';
import {gearFrames12,readGear12,gearWidth12} from './recorder12-systems.js';
import {closestPass} from './arrival-playback.js';
const safe=Number.isSafeInteger;
export const MAX_REEL28=9*1024*1024;

export function freeze28(clip){
  const m=clip?.motion;
  if(!m||!decodeArrival(clip))throw Error('invalid');
  const gear=gearFrames12(clip,m.first,m.last);
  const bytes=m.data.byteLength+(m.wash?.byteLength||0)+(gear?.byteLength||0);
  if(bytes>MAX_REEL28)throw Error('large');
  const {first,last,created,id,cause,title}=clip;
  const events=(clip.events||[]).filter(e=>['Parked','Touchdown'].includes(e.type)&&safe(e.tick))
    .map(({type,tick})=>({type,tick}));
  const copy={version:1,hz:50,id,cause,created,title,first,last,events,
    motion:{version:m.version,craft:m.craft,world:m.world,basis:m.basis,
      hz:m.hz,width:m.width,first:m.first,last:m.last,data:m.data.slice(),
      ...(m.wash instanceof Int16Array?{wash:m.wash.slice()}:{})}};
  return {v:1,bytes,clip:copy,gear};
}

export function thaw28(reel){
  const {clip,gear,bytes}=reel||{},m=clip?.motion;
  if(reel?.v!==1||!m||!safe(bytes)||bytes>MAX_REEL28||bytes<1||
    !(m.data instanceof Float32Array)||m.data.byteLength+(m.wash?.byteLength||0)+(gear?.byteLength||0)!==bytes||
    m.wash!=null&&(!(m.wash instanceof Int16Array)||m.wash.length!==12*(m.last-m.first+1))||
    gear!=null&&(!(gear instanceof Float64Array)||gear.length!==(m.last-m.first+1)*gearWidth12))return null;
  const data=gear?.slice();
  const read=data?tick=>{
    const t=Math.floor(tick+1e-7);
    return t>=m.first&&t<=m.last?readGear12(data,(t-m.first)*gearWidth12,t):null
  }:null;
  return decodeArrival(clip,read)
}

// A second, slow braking lap can be closer than the intended fast pass.
// Search only the observed supersonic samples for the sonic cue. Keep
// the complete source and sound history for either choice.
export function moment28(track,ear,mode='closest'){
  if(mode==='start')return 0;
  if(mode==='landing')return track.touch==null?null:Math.max(0,track.touch-16);
  const filtered=mode==='sonic'?{duration:track.duration,read(t){
    const q=track.read(t);
    return q?.inAir&&q.mach>=1?q:null
  }}:track;
  const point=closestPass(filtered,ear);
  return point==null?null:Math.max(0,point-9);
}

export class Cue28{
  constructor(){this.cancel()}
  cancel(){this.pending=null}
  arm(action,seconds=0,pool=false,wet=false){
    if(!['camera','screen'].includes(action)||!Number.isFinite(seconds)||seconds<0||seconds>120)return false;
    this.pending={action,left:seconds,pool,seenDry:!wet};return true
  }
  tick(dt,wet,paused){
    const q=this.pending;
    if(!q||paused||!Number.isFinite(dt)||dt<=0||dt>.5)return '';
    if(q.pool){
      if(!wet)q.seenDry=true;
      if(!q.seenDry||!wet)return '';
      q.pool=false;
    }
    q.left-=dt;
    if(q.left>1e-6)return '';
    this.cancel();return q.action
  }
}
