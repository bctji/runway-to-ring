// Web 29. Only the drawing channels from the committed aircraft observations
// enter the album. The sample layout comes from the same headers as Flight
// Film. No pointers, names supplied by users, input devices or native saves.
import {DT,OUT} from './core.js';
import {Film} from './cinema.js';
import {DECK_OUT} from './deck-hud.js';
import {AUTOLAND_OUT} from './autoland-hud.js';
import {DOCK_OUT} from './dock-hud.js';
import {RET_OUT} from './return-view.js';
import {RING_AIR_OUT} from './ring-air.js';
import {TV_OUT} from './tv-hud.js';
import {BOOM_OUT} from './boom-hud.js';
import {CRAFT_OUT} from './craft-motion.js';
import {SKY} from './sky-model.js';
import {SEA_OUT} from './sea-level.js';
import {SHIP_OUT} from './ship-shape.js';
import {RIG_OUT} from './rig-shape.js';
import {SHORE_OUT} from './shore-level.js';
import {gearWidth12,readGear12,writeGear12} from './recorder12-systems.js';
import {STRIDE17,packSurface17,unpackSurface17} from './surface-tape17.js';
import {dot,heightOf,length} from './frames.js';
import {ringFrame} from './walk-math.js';

const schema={s:[...OUT,'ringRoll','ringPitch'],deck:DECK_OUT,autoland:AUTOLAND_OUT,ret:RET_OUT,
  dock:DOCK_OUT,ringAir:RING_AIR_OUT,tv:TV_OUT,boom:BOOM_OUT,craft:CRAFT_OUT,sky:SKY,
  sea:SEA_OUT,ship:SHIP_OUT,rig:RIG_OUT,shore:SHORE_OUT,pilot:['pitch','roll','yaw','throttle']};
const parts=Object.entries(schema).map(([key,names])=>({key,names}));
const width=parts.reduce((n,p)=>n+p.names.length,0);
const keys=parts.flatMap(({key,names})=>names.map(n=>key+'.'+n));
const index=Object.fromEntries(keys.map((name,i)=>[name,i]));
const gap=.51, lead=6, eps=1e-6, maxMarks=60;
export const maxBytes29=192*1024;

export const between29=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
export const vector29=(p,n,limit=1e15)=>Array.isArray(p)&&p.length===n&&
  Object.keys(p).length===n&&p.every(x=>between29(x,-limit,limit));
export const exact29=(q,names)=>!!q&&typeof q==='object'&&!Array.isArray(q)&&
  Object.keys(q).length===names.length&&names.every(k=>Object.hasOwn(q,k));
export const normal29=v=>vector29(v,3,1.001)&&Math.abs(length(v)-1)<1e-4;
export const axes29=(a,b)=>normal29(a)&&normal29(b)&&Math.abs(dot(a,b))<1e-4;
const hasGear=g=>g&&vector29(g,gearWidth12)&&[0,4,8].every(i=>
  g.slice(i,i+3).every(x=>x>=0&&x<=1)&&Number.isInteger(g[i+3])&&g[i+3]>=0&&g[i+3]<=255);
const surface=g=>vector29(g,STRIDE17)&&!!unpackSurface17(new Float32Array(g));
const site=s=>[s.siteE,s.siteN,s.siteU];
function validSample(data){
  if(!vector29(data,width))return false;
  const s=Object.fromEntries(OUT.map((k,i)=>[k,data[i]])),r=ringFrame(s);
  const q=[s.qw,s.qx,s.qy,s.qz];
  return between29(s.t,0,1e9)&&Math.abs(Math.hypot(...q)-1)<1e-4&&
    axes29(r.x,r.y)&&normal29([s.sunE,s.sunN,s.sunU])&&
    between29(heightOf(r.centre),1e5,1e6)&&between29(heightOf(site(s)),-2000,1e8)&&
    between29(s.alt,-2000,1e8)&&between29(s.throttle,0,1.0001)&&
    between29(s.ringRange,0,2e8)&&between29(s.tas,0,1e6)&&
    between29(data[index['sky.jd']],2e6,3e6)&&[0,1].includes(data[index['ringAir.open']]);
}

// Use only fields owned by the current build. A record never selects a
// property on the live core, even if its contents were manually edited.
function readPose(c,h){
  const data=parts.flatMap(({key,names})=>{
    const block=key==='pilot'?h:c[key];
    return names.map(name=>block?.[name]??0)
  });
  const gear=[];
  if(c.systems?.schema===1)writeGear12(c.systems,gear,0,Math.round(c.s.t/DT));
  const ground=c.ground17?.zone?Array.from(packSurface17(c.ground17)):null;
  return {data,gear:hasGear(gear)?gear:null,ground:surface(ground)?ground:null}
}

export function readout29(ctx){
  const {core,input}=ctx;
  return readPose(core,input?.hands)
}

// RecordedView and Flight Film both write the same drawing channels, in
// registration order. Read just a short tail, newest to oldest, without
// asking the recorder to force a sample, seal a flight or build an archive.
function* records(ctx){
  const tape=ctx.blackbox?.tape,movie=tape?.movie,now=ctx.core.s.t;
  if(movie?.count&&Math.abs(now-movie.last*DT)<=.05&&Math.abs(tape.last*DT-now)<=.05){
    const capacity=movie.buf.length/movie.width;
    const gear=tape.arrivalGear?.({first:tape.last-Math.min(tape.count-1,Math.round(lead/DT)),last:tape.last});
    for(let n=0;n<movie.count;n++){
      const i=(movie.next-1-n+capacity)%capacity;
      const data=movie.buf.subarray(i*movie.width,(i+1)*movie.width);
      yield {parts:movie.parts,data,gearAt:gear,surface:movie.surface?.subarray(i*STRIDE17,(i+1)*STRIDE17)}
    }
    return
  }
  const reel=ctx.cinema?.recorder;
  if(!reel?.size||Math.abs(reel.last?.t-now)>.15)return;
  for(let n=0;n<reel.size;n++){
    const mark=reel.recent[(reel.head-1-n+reel.window)%reel.window];
    yield {parts:reel.parts,data:mark.data,surface:mark.surface,gear:reel.gear}
  }
}

function remap(parts){
  const source=parts.flatMap(({key,names})=>names.map(name=>key+'.'+name));
  const offsets=keys.map(name=>source.indexOf(name));
  return offsets.includes(-1)?null:offsets
}

function trail(ctx,shot){
  const rows=[];
  let previous=shot.data[0],last=previous,map=null;
  const open=index['ringAir.open'];
  for(const item of records(ctx)){
    const t=item.data[0];
    if(!Number.isFinite(t)||t>previous+eps||previous-t>gap||shot.data[0]-t>lead+eps)break;
    previous=t;
    if(last-t<.12-eps)continue;
    map??=remap(item.parts);
    if(!map)break;
    const data=map.map(i=>item.data[i]);
    if(!validSample(data)||data[open]!==shot.data[open])break;
    const ground=item.surface?Array.from(item.surface):null;
    const gear=item.gear?Array.from(item.data.slice(-gearWidth12)):[];
    if(item.gearAt)writeGear12(item.gearAt(t/DT),gear,0,Math.round(t/DT));
    rows.push({data,ground:surface(ground)?ground:null,gear:hasGear(gear)?gear:null});
    last=t;
    if(rows.length===maxMarks)break
  }
  return rows.reverse()
}

// Store only changing columns, preserving doubles at every accepted sample.
// Thin the history before sacrificing the shutter. No gap or scene change
// earns an invented interval of flight.
export function history29(ctx,memory,rows=trail(ctx,memory.shot)){
  if(!rows.length)return null;
  const columns=memory.shot.data.map((v,i)=>rows.some(r=>r.data[i]!==v)?i:-1).filter(i=>i>=0);
  const samples=rows.map(({data,gear,ground,path})=>({values:columns.map(i=>data[i]),gear,ground,...(path?{path}:{})}));
  const budget=maxBytes29-JSON.stringify(memory).length;
  for(const skip of [1,2,3]){
    const chosen=samples.filter((_,i)=>i%skip===0);
    const history={columns,samples:chosen};
    if(JSON.stringify(history).length<=budget&&validHistory29(memory.shot,history,!!rows[0].path))return history
  }
  return null
}

function expand(shot,columns,row){
  const data=shot.data.slice();
  for(let i=0;i<columns.length;i++)data[columns[i]]=row.values[i];
  return {data,ground:row.ground,gear:row.gear}
}
const validExtras=row=>(row.gear===null||hasGear(row.gear))&&(row.ground===null||surface(row.ground));
export const validShot29=q=>exact29(q,['data','ground','gear'])&&validSample(q.data)&&validExtras(q);
export function validHistory29(shot,h,walking=false){
  if(h===null)return true;
  if(!exact29(h,['columns','samples']))return false;
  const {columns,samples}=h;
  if(!Array.isArray(columns)||columns.length>width||columns[0]!==0||
     !columns.every((v,i)=>Number.isInteger(v)&&v<width&&(!i||v>columns[i-1]))||
     !Array.isArray(samples)||!samples.length||samples.length>maxMarks)return false;
  let newer=shot.data[0];
  for(let i=samples.length-1;i>=0;i--){
    const row=samples[i];
    const fields=walking?['values','gear','ground','path']:['values','gear','ground'];
    if(!exact29(row,fields)||!vector29(row.values,columns.length)||!validExtras(row))return false;
    if(walking&&(!vector29(row.path,35,1e9)||length(row.path.slice(0,3))>18000||
      !axes29(row.path.slice(3,6),row.path.slice(6,9))||!between29(row.path[34],.01,25)))return false;
    const {data}=expand(shot,columns,row);
    if(!validSample(data)||data[index['ringAir.open']]!==shot.data[index['ringAir.open']]||
       data[0]>=newer-eps||newer-data[0]>gap||shot.data[0]-data[0]>lead+eps)return false;
    newer=data[0]
  }
  return true
}

export function film29(shot,history){
  const frames=history?history.samples.map(row=>expand(shot,history.columns,row)):[];
  frames.push(shot);
  const start=frames[0].data[0];
  const marks=frames.map(({data,ground,gear})=>({data,at:data[0]-start,t:data[0],
    surface:ground?new Float32Array(ground):null,gear}));
  return new Film(parts,marks,null,null,(tick,mark)=>mark.gear?readGear12(mark.gear,0,Math.round(tick)):null)
}
