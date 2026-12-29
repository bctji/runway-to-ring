// A walker's drawn eye can differ from the native cylinder (gait, lift,
// train, tethered EVA, headset). Keep six seconds of these observations.
// Sampling never calls a simulation, traffic preview, audio or storage.
import {add,sub,length,unit,scale} from './frames.js';
import {RING} from './core.js';
import {between} from './eye.js';
import {CIRCUIT,delta} from './districts.js';
import {line26} from './line26.js';
import {WALK_OUT} from './walk-core.js';
import {turnAboutAxis} from './walk-math.js';
import {readout29} from './memory29-world-record.js';

const windows=new WeakMap();
const fields=['t','s','c','h','speed','liftR','carR0','carR1','carR2','carR3','carR4','carR5',
  'ball','ballX','ballY','ballZ'];
const zeros=[0,0,0,0,0,0];
function path(eye,fwd,up,o,car,line,exposure){
  return [...eye,...fwd,...up,...fields.map(k=>o[k]??0),car?.[0]??0,car?.[1]?1:0,
    line?1:0,...(line||zeros),exposure]
}

export function sampleWalk29(ctx,camera,{o,open}){
  try{
    const v=ctx.walk?.v;
    if(!ctx.mem29||!v?.on||ctx.service25?.active||ctx.mem29.viewer||v.arrival?.pose||v.rescue14){
      windows.delete(ctx);return
    }
    const t=ctx.core.s.t,ride=line26.trip||ctx.walk.ringLine?.trip,pack=!!v.eva?.active;
    let saved=windows.get(ctx);
    const change=!saved||saved.ride!==ride||saved.pack!==pack||saved.open!==open||
      saved.start!==v.core||saved.zone!==o.where||saved.xr!==!!ctx.xr?.active;
    let last=change?null:saved.rows.at(-1);
    const gap=last?t-last.data[0]:0;
    if(last&&gap>=0&&gap<.16-1e-6)return;
    const e=camera.matrixWorld.elements,eye=[e[12],e[13],e[14]];
    // No interpolation across a station transfer, a reset or an
    // accelerated jump in which the intervening eyes were never seen.
    if(change||gap<0||gap>.51||last&&length(sub(eye,last.path))>2+gap*(ride?135:pack?230:18)){
      saved={ride,pack,open,start:v.core,zone:o.where,xr:!!ctx.xr?.active,rows:[]};windows.set(ctx,saved)
    }
    const tether=pack&&v.eva.pack?.o;
    const line=tether?.anchor?[...tether.harness,...tether.anchor]:null;
    const car=line26.trip?[line26.trip.duration-line26.pose.remaining,line26.trip.held]:null;
    const row=readout29(ctx);
    row.path=path(eye,[-e[8],-e[9],-e[10]],[e[4],e[5],e[6]],o,car,line,ctx.renderer.toneMappingExposure);
    saved.rows.push(row);
    while(saved.rows.length>40||saved.rows[0].data[0]<t-6.001)saved.rows.shift()
  }catch{windows.delete(ctx)}
}
export function walkHistory29(ctx,m){
  const saved=windows.get(ctx);
  if(!saved||saved.ride!==(line26.trip||ctx.walk.ringLine?.trip)||saved.open!==m.walk.open||
     saved.pack!==(m.mode==='eva')||m.walk.arrival)return [];
  return saved.rows.filter(row=>m.t-row.data[0]>1e-6&&m.t-row.data[0]<=6.000001)
}

export function shutterPath29(m){
  const {data,line,exposure}=m.walk;
  const o=Object.fromEntries(WALK_OUT.map((k,i)=>[k,data[i]]));
  return path(m.eye,m.fwd,m.up,o,m.traffic.line.trip?.slice(2),line,exposure)
}
const look=p=>({eye:p.slice(0,3),target:add(p,p.slice(3,6)),up:p.slice(6,9)});
export function walkAt29(m,last,t,xr){
  const rows=m.history?.samples;
  if(!rows?.length||!last||t>=m.t-1e-7)return null;
  let i=0;
  while(i+1<rows.length&&rows[i+1].values[0]<=t)i++;
  const a=rows[i],b=rows[i+1],A=a.path,B=b?.path??last;
  const u=Math.max(0,Math.min(1,(t-a.values[0])/((b?.values[0]??m.t)-a.values[0])));
  const mix=i=>A[i]+(B[i]-A[i])*u;
  const q=between(look(A),look(B),u);
  q.fwd=unit(sub(q.target,q.eye));
  const o=Object.fromEntries(fields.map((k,j)=>[k,mix(9+j)]));
  o.ball=A[21];o.s=(A[10]+u*delta(B[10],A[10])+CIRCUIT)%CIRCUIT;
  if(m.mode==='train'){
    const angle=delta(B[10],A[10])/RING.floor;
    q.eye=turnAboutAxis(add(scale(A,1-u),scale(turnAboutAxis(B,-angle),u)),angle*u)
  }
  // The rider gets the local horizon of the car. Never replay another
  // viewer's headset movements over their own real head tracking.
  if(xr){
    const angle=Math.atan2(q.eye[0],q.eye[2])-Math.atan2(m.eye[0],m.eye[2]);
    q.fwd=turnAboutAxis(m.fwd,angle);q.up=turnAboutAxis(m.up,angle)
  }
  return {...q,o,ride:mix(25),held:!!A[26],line:A[27]?(B[27]?zeros.map((_,j)=>mix(28+j)):A.slice(28,34)):null,
    exposure:mix(34)}
}
