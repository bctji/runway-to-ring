// A photograph carries a small set of observed positions in one autonomous
// journey. A live continuation must fly that route again. Never install a
// flight pose, clearance, fuel value or event history from a picture.
import {ticket27,stamp27,Ledger27} from './registry27.js';
import {START17,STORE17} from './surface17.js';
import {validPath29,path29 as pathForPhoto30} from './branch29-walk.js';
import {w29} from './words29.js';

const {abs,round}=Math;
const keys=['prior','near','launch'];
export const slots29=Object.freeze([1,2,3].map(n=>'runway-to-ring.branch.v29.'+n));
const id=s=>typeof s==='string'&&/^[a-z0-9-]{6,70}$/i.test(s);
const photoName=s=>typeof s==='string'&&s.length<=48&&s.trim()===s&&s.length&&
  [...s].length<=36&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(s);
export const name29=s=>typeof s==='string'&&photoName(s.trim())?s.trim():'';
const positive=n=>Number.isFinite(n)&&n>=0;
const tick=n=>Number.isSafeInteger(n)&&n>=0&&n<=4320000;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

// A cheap corruption check for the local JSON, including the photo linkage.
// The independent check of the flight is the physical reconstruction below.
export function check29(data){
  const s=JSON.stringify(data);
  let h=2166136261;
  for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);
  return h>>>0
}

const check=check29;
export function stores29(d){
  return {initial:d.initial,stock:d.stock,cargo:d.cargo,pumped:d.pumped,received:d.received,
    target:d.target,reservations:[...d.reservations],serials:{...d.freight?.fleet?.serials}}
}
export function validStores29(d){
  if(!d||d.initial!==START17||![d.stock,d.cargo,d.pumped,d.received].every(positive)||
    d.stock>STORE17+1e-5||d.cargo>30000.00001||![9000,14000,18000,24000,30000].includes(d.target)||
    !['tanker','cargo'].every(k=>Number.isSafeInteger(d.serials?.[k])&&d.serials[k]>=0&&d.serials[k]<1e7)||
    !Array.isArray(d.reservations)||d.reservations.length>64)return false;
  let cargo=0,received=0;
  const ids=new Set();
  for(const row of d.reservations){
    if(!Array.isArray(row)||row.length!==2)return false;
    const [key,q]=row;
    if(typeof key!=='string'||key.length>120||!positive(q)||ids.has(key))return false;
    if(key.startsWith('cargo/')&&q<=6000.00001)cargo+=q;
    else if(key.startsWith('tanker/')&&q<=16000.00001)received+=q;
    else return false;
    ids.add(key)
  }
  return abs(cargo-d.cargo)<1e-5&&abs(received-d.received)<1e-5&&
    abs(d.initial+received-d.pumped-d.stock)<1e-5
}

// This ledger lives only in the alternate world. Keep the original depot
// object and its reservations outside the replay, even after a long visit.
export function installStores29(d,x){
  const {stock,cargo,pumped,received,target}=x;
  Object.assign(d,{stock,cargo,pumped,received,target,reservations:new Map(x.reservations)})
}

// A second view of a parked regular journey must not present a manifest
// already accepted by its depot a second time. Record both boundaries.
export function account29(data,base,d){
  const final=stores29(d);
  if(!validStores29(final))return;
  data.account29={final,sum:check([data.id,data.state,base,final])};
  data.base29=base
}
export function validAccount29(x){
  const a=x.account29;
  return validStores29(x.base29)&&validStores29(a?.final)&&x.state.stock===a.final.stock&&
    a.sum===check([x.id,x.state,x.base29,a.final])
}

export function world29(f){
  const {core:c,traffic15:t}=f.ctx,a=t.station,d=c.depot17,freight=d.freight;
  // DFW surveillance can stop once the crew clears the departure. The
  // station's authoritative roster and grants continue on the flight clock.
  const b=f.d.tower;
  return {
    station:[a.tick,...a.flights.map(q=>[q.id,q.pad,q.age,q.grant,q.wait,q.escape])],
    tower:[b.tick,b.arrival,b.departed,b.runwayClear,b.protected,b.occupied,b.stable],
    freight:[freight.epoch,...freight.actors.map(q=>[q.id,q.phase,q.s,q.c,q.h,q.prop,q.delivered,q.manifest])],
    stores:stores29(d)
  }
}

export function verified29(f,x){
  return f.d.restored(x)&&same(stamp27(f.ctx.core),x.state)&&same(world29(f),x.world)
}
export function checkpoint29(f,data,path){
  return {...data,world:world29(f),path}
}

function validPoint(q,b){
  if(!q||!keys.includes(q.key)||!q.data?.world||q.data.id!==b.source||
     q.data.route!==b.route||q.data.engine!==b.engine||q.data.status!=='flying'||
     !validPath29(q.data.path)||q.data.path.foot)return false;
  const t=q.data.state?.tick,age=b.shot-t;
  if(!tick(t)||age<1||q.data.world.stores?.stock!==q.data.state.stock)return false;
  if(q.key==='prior'?(t<=0||age<30000||age>=30500||t%500):
     q.key==='near'?(t<=0||age<500||age>=550||t%50):t!==0)return false;
  return !!ticket27(JSON.stringify({...q.data,schema:27,serial:1}))
}
export function validBranch29(row){
  try{
    const b=row?.branch;
    if(row?.kind!=='photo'||!b||b.v!==29||!id(row.id)||row.id!==b.photo||!id(b.source)||row.stamp!==b.source||
       !tick(b.shot)||b.shot!==round(row.seconds*50)||abs(row.seconds-b.shot*.02)>1e-6||
       !Array.isArray(b.points)||b.points.length<1||b.points.length>3||
       !validStores29(b.base)||JSON.stringify(b).length>65536)return false;
    const {sum,...body}=b;
    return check(body)===sum&&new Set(b.points.map(p=>p.key)).size===b.points.length&&
      b.points.every(q=>validPoint(q,b))
  }catch{return false}
}

export class Earlier29{
  constructor(base){
    this.base=base;
    this.samples=new Map();this.milestones=new Map()
  }
  // Keep ten-second checkpoints for ten minutes, plus the most recent
  // eleven seconds at one-second spacing and the actual release at 17C.
  observe(f,t,path){
    if(t%50||!this.base||!f.airborne||f.retired||f.rebuilding||!f.atSite)return;
    for(const k of this.samples.keys()){
      if(k&&(t-k>30500||k%500&&t-k>550))this.samples.delete(k)
    }
    const a=f.ctx.home24.area;
    if(a.rc||a.pc||a.sleeping||a.inLift)return;
    const data=f.d.snapshot(a.s);
    if(data&&data.state.tick===t)this.samples.set(t,structuredClone(checkpoint29(f,data,path)))
  }
  // The pilot can take control at a real orbital or terminal milestone.
  // Keep these observations out of the ordinary visitor start list.
  mark30(f,key,path){
    if(this.milestones.has(key)||!f.atSite||f.rebuilding||!f.airborne)return;
    const a=f.ctx.home24.area;
    if(a.rc||a.pc||a.inLift||a.sleeping)return;
    const event=key==='orbit'?'orbit':'atc-corridor';
    if(!f.d.events.some(e=>e.kind===event&&e.tick===f.d.tick))return;
    const data=f.d.snapshot(a.s);
    if(data)this.milestones.set(key,structuredClone(checkpoint29(f,data,path)))
  }
  photo(f,photo){
    const shot=round(f.time*50),d=f.d;
    const ticks=[Math.floor((shot-30000)/500)*500,Math.floor((shot-500)/50)*50,0];
    const points=[];
    for(const [i,key] of keys.entries()){
      const t=ticks[i],data=this.samples.get(t);
      if(data&&t<shot&&(key==='launch'||t>0))points.push({key,data})
    }
    if(!points.length)return null;
    const body={v:29,photo,source:d.id,shot,route:d.route,engine:d.engine,base:this.base,points};
    // Leave enough room for a Web 29 reader to validate the entire
    // original branch (64 KiB). A longer transcript drops extra points.
    const add=(key,data)=>{
      if(!data||data.state.tick>shot||!data.world)return;
      const next=[...(body.pilot30||[]),{key,data}];
      if(JSON.stringify({...body,pilot30:next}).length<65000)body.pilot30=next
    };
    add('shutter',checkpoint29(f,d.snapshot(f.ctx.home24.area.s),pathForPhoto30(f.ctx)));
    for(const [key,data] of this.milestones)add(key,data);
    const branch=structuredClone({...body,sum:check(body)});
    return validBranch29({kind:'photo',id:photo,stamp:d.id,seconds:f.time,branch})?branch:null
  }
}

// Preserve Web 27's single, compare-before-write journal. Each named
// continuation instead occupies its own key, with all fields written in one
// localStorage operation. A torn or foreign record is never a free slot.
function decode(text,key){
  const data=ticket27(text);
  if(!data)return null;
  const {meta:m,state:s,path,world:w}=data;
  if(!m||m.v!==29||m.slot!==slots29.indexOf(key)||!id(m.source)||!id(m.photo)||!name29(m.name)||!keys.includes(m.key)||
     m.source===data.id||!tick(m.shot)||!tick(m.at)||m.at>=m.shot||s.tick<m.at||
     !validStores29(m.base)||!validPath29(path)||!w||!validStores29(w.stores)||
     w.stores.stock!==s.stock||!!path.foot&&!data.away)return null;
  const {schema,serial,sum,...rest}=JSON.parse(text);
  return check([serial,rest])===sum?data:null
}
export class BranchLedger29 extends Ledger27{
  constructor(storage,key){
    if(!slots29.includes(key))throw Error('invalid');
    super(storage,key,text=>decode(text,key))
  }
  write(data){
    const {schema,serial,sum,...body}=data;
    const next=this.saved?.id===body.id?this.saved.serial+1:1;
    return super.write({...body,sum:check([next,body])})
  }
  slot(){
    const x=this.saved,m=x?.meta;
    if(!x&&this.issue==='unreadable'){
      // Keep damaged records visible and disabled until the owner confirms
      // removal of this exact revision. Never reuse their space implicitly.
      const serial=check(this.text);
      return {id:'invalid-'+slots29.indexOf(this.key)+'-'+serial,serial,name:w29('invalid'),tick:0,status:'invalid'}
    }
    return x?{id:x.id,serial:x.serial,name:m.name,photo:m.photo,tick:x.state.tick,route:x.route,status:x.status,
      source:m.source,at:m.at,shot:m.shot,key:m.key,away:!!x.away}:null
  }
}
