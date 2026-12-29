// A single household may have one open ferry journal. Rebuild a saved
// journey from accepted simulation ticks, never by installing coordinates.
import {restoreVisit24} from './district24.js';
const SLOT='runway-to-ring.dispatch.v27';
const {abs,round}=Math;
const routes=['scenic','direct','sonic'];
export function identity27(){
  const key=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.floor(Math.random()*1e9).toString(36);
  return '01-'+key;
}
export function stamp27(c){
  return {tick:round(c.s.t*50),hash:c.hash(),prop:c.s.prop,
    phase:c.s.phase,gear:c.s.gear,auto:c.s.auto,guard:c.guard?.on,
    hull:c.m._oc_systems_hash?.()??0,stock:c.depot17?.stock??0}
}
export const matches27=(c,k)=>{
  const live=stamp27(c);
  return Object.keys(live).every(id=>Number.isFinite(k?.[id])&&
    (id==='prop'||id==='stock'?abs(live[id]-k[id])<.00001:live[id]===k[id]))
};
export function ticket27(text){
  if(!text||typeof text!=='string'||text.length>160000)return null;
  try{
    const a=JSON.parse(text);
    if(!a||a.schema!==27||!/^01-[a-z0-9-]{6,64}$/i.test(a.id)||
       !routes.includes(a.route)||!['wasm','js'].includes(a.engine)||
       !['flying','parked','ended','failed'].includes(a.status)||
       !Number.isSafeInteger(a.serial)||a.serial<1||a.serial>1e7||
       !Number.isSafeInteger(a.state?.tick)||a.state.tick<0||a.state.tick>4320000||
       !Number.isSafeInteger(a.state.hash)||typeof a.retain!=='boolean'||
       !Array.isArray(a.events)||a.events.length>180)return null;
    const visitor=restoreVisit24(a.visitor);
    if(!visitor)return null;
    let prev=0;
    for(const e of a.events){
      if(!Number.isSafeInteger(e.tick)||e.tick<prev||e.tick>a.state.tick||
        !/^[a-z0-9-]{1,32}$/.test(e.kind)||!Number.isFinite(e.prop))return null;
      prev=e.tick
    }
    const stamp=a.state;
    if(![stamp.prop,stamp.hull,stamp.gear,stamp.auto,stamp.guard,stamp.phase,stamp.stock].every(Number.isFinite))return null;
    return {...a,visitor}
  }catch{return null}
}
function primary27(text){
  const x=ticket27(text);
  return x?.meta?.v===29?null:x
}
export class Ledger27{
  constructor(storage=()=>globalThis.localStorage,key=SLOT,decode=primary27){
    this.storage=storage;this.key=key;this.decode=decode;this.read()
  }
  read(){
    this.text=this.saved=null;this.issue='';
    try{
      this.text=this.storage().getItem(this.key);
      this.saved=this.decode(this.text);
      if(this.text!==null&&!this.saved)this.issue='unreadable'
    }catch{this.issue='storage'}
    return this.saved;
  }
  current(){
    if(this.issue==='otherTab')return false;
    try{
      if(this.storage().getItem(this.key)!==this.text){
        this.issue='otherTab';return false
      }
    }catch{this.issue='storage'}
    return true
  }
  get open(){const t=this.saved;return t&&(t.status==='flying'||t.status==='parked')?t:null}
  // An already boarded visit must never reopen from an older checkpoint.
  // Retire our own last valid receipt even if the newest snapshot is invalid.
  retire(id,status='ended'){
    if(!this.open||this.open.id!==id||!['ended','failed'].includes(status))return false;
    const prior=this.open;
    if(this.write({...prior,status},true))return true;
    if(this.issue!=='storage')return false;
    try{
      const d=this.storage();
      if(d.getItem(this.key)!==this.text)return false;
      d.removeItem(this.key);this.read();
      return !this.open
    }catch{return false}
  }
  write(o,replace=false){
    if(this.issue&&!replace&&this.issue!=='checkpoint')return false;
    try{
      const d=this.storage();
      if(d.getItem(this.key)!==this.text){this.issue='otherTab';return false}
      if(this.open&&this.open.id!==o.id&&!replace)return false;
      const serial=this.saved?.id===o.id?this.saved.serial+1:1;
      const text=JSON.stringify({...o,serial,schema:27});
      const saved=this.decode(text);
      if(!saved){this.issue='checkpoint';return false}
      d.setItem(this.key,text);this.text=text;this.saved=saved;this.issue='';
      return true
    }catch{this.issue='storage';return false}
  }
}
