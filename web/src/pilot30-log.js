// Web 30. Store the exact submitted controls and mode changes. Rebuild all
// motion in the engine. No coordinate or throttle state is installed from
// this log. Stable controls take no space, even while the clock advances.
import {ticket27,Ledger27} from './registry27.js';
import {validStores29,name29,check29} from './branch29-record.js';
import {validPath29} from './branch29-walk.js';

export const pilotSlots30=Object.freeze([1,2,3].map(k=>'runway-to-ring.pilot.v30.'+k));
export const starts30=['near','prior','launch','orbit','rendezvous','shutter'];
export const modes30=['crew','autoland','approach','deck','hold','level','sas-off','sas-next',
  'sas0','sas1','sas2','sas3','sas4','sas5','guard','tv','hands','waveoff',
  'runL','runR','cutL','cutR','tieOpen','tieAuto'];
const channels=['pitch','roll','yaw','tx','ty','tz','throttle','gear','brake'];
const lower=[-1,-1,-1,-1,-1,-1,0,0,0];
const maxClock=270000, maxLog=610000, maxSize=720000;
const mark=0x1000;
const symbol=i=>String.fromCharCode(i+mark);
const packed=(s,i)=>s.charCodeAt(i)-mark;
const buffer=new DataView(new ArrayBuffer(8));
const tick=t=>Number.isSafeInteger(t)&&t>=0&&t<=4320000;
const valid=(x,i)=>Number.isFinite(x)&&x>=lower[i]&&x<=1&&(i!==7||x===0||x===1);
const mask=(1<<channels.length)-1;
const fixed=[0,1,-1,.5];
// Use 15 payload bits per code unit. Avoid quotes, escape sequences, and
// surrogate pairs. The short codes above include the neutral deck lever.
function number(x){
  const i=fixed.indexOf(x);
  if(i!==-1)return symbol(i);
  buffer.setFloat64(0,x,true);
  const a=buffer.getUint32(0,true),b=buffer.getUint32(4,true);
  return symbol((b>>>28)+4)+symbol((b>>>13)&32767)+symbol((b<<2|a>>>30)&32767)+symbol((a>>>15)&32767)+symbol(a&32767)
}
function readNumber(s,at){
  const lead=packed(s,at.pos++);
  if(lead<4)return fixed[lead];
  if(lead>=20||at.pos+4>s.length)return NaN;
  const hi=packed(s,at.pos++),m=packed(s,at.pos++),lo=packed(s,at.pos++),end=packed(s,at.pos++);
  buffer.setUint32(4,((lead-4)<<28)|(hi<<13)|(m>>>2),true);
  buffer.setUint32(0,(m<<30)|(lo<<15)|end,true);
  return buffer.getFloat64(0,true)
}
function header(dt,k){
  return (dt<32767?symbol(dt):symbol(32767)+symbol(dt>>>15)+symbol(dt&32767))+symbol(k)
}
const clamped=(n,i)=>Math.max(lower[i],Math.min(1,n))+0;
export const validHands30=h=>!!h&&channels.every((key,i)=>h[key]===undefined||
  (key==='gear'?typeof h.gear==='boolean'||valid(h.gear,i):valid(h[key],i)));
export const latch30=h=>({gear:!!h.gear,brake:h.brake,throttle:h.throttle});
function validLatch(x){
  return !!x&&Object.keys(x).length===3&&typeof x.gear==='boolean'&&
    valid(x.brake,8)&&valid(x.throttle,6)
}
export function validStart30(key,t,shot,events){
  if(!tick(t)||!tick(shot)||t>shot)return false;
  const age=shot-t;
  switch(key){
    case 'near':return !!t&&t%50===0&&age>=500&&age<550;
    case 'prior':return !!t&&t%500===0&&age>=30000&&age<30500;
    case 'shutter':return age===0;
    case 'launch':return t===0;
    case 'orbit':case 'rendezvous':return Array.isArray(events)&&events.some(e=>e?.tick===t&&e.kind===(key==='orbit'?'orbit':'atc-corridor'));
    default:return false
  }
}
export const copyHands30=h=>Object.fromEntries(channels.map((key,i)=>[key,i===7?!!h.gear:clamped(h[key]??0,i)]));
export class PilotLog30{
  constructor(){
    this.text='';this.last=0;this.values=[];
  }
  push(t,body){
    if(this.text.length+body.length>maxLog||!tick(t)||t>maxClock||t<this.last)return false;
    this.text+=body;this.last=t;return true
  }
  mode(t,id){
    const n=modes30.indexOf(id);
    return n>=0&&this.push(t,header(t-this.last,mask+1+n))
  }
  record(t,h){
    if(!tick(t)||t>=maxClock||t<this.last)return false;
    let flags=0,data='';
    for(let i=0;i<channels.length;i++){
      const x=i===7?+h.gear:h[channels[i]];
      if(!valid(x,i))return false;
      if(x!==this.values[i]){flags|=1<<i;data+=number(x)}
    }
    if(!flags)return true;
    if(!this.push(t,header(t-this.last,flags)+data))return false;
    for(let i=0;i<channels.length;i++)this.values[i]=i===7?+h.gear:h[channels[i]];
    return true
  }
  // A mode change can transfer the active lever. Force the first tick
  // after it to carry all nine observed channels, even when unchanged.
  clearHands(){this.values=[]}
}
export function decodeLog30(s,ticks,read=null){
  if(typeof s!=='string'||s.length>maxLog||!tick(ticks)||ticks>maxClock||
     /[^\u1000-\u8fff]/.test(s))return false;
  const at={pos:0};let t=0,full=false,lastControl=-1,order=0;
  const hands={};
  while(at.pos<s.length){
    let dt=packed(s,at.pos++);
    if(dt===32767){
      if(at.pos+2>s.length)return false;
      dt=packed(s,at.pos++)*32768+packed(s,at.pos++);
      if(dt<32767)return false
    }
    if(at.pos>=s.length)return false;
    const k=packed(s,at.pos++);
    t+=dt;
    if(t>ticks||!k||t===lastControl||!full&&dt!==0)return false;
    if(k>mask){
      const cmd=modes30[k-mask-1];
      if(!cmd||++order>80)return false;
      full=false;
      if(read)read(t,cmd,null)
    }else{
      if((!full&&k!==mask)||t===ticks)return false;
      for(let i=0;i<channels.length;i++)if(k&(1<<i)){
        const x=readNumber(s,at);
        if(!valid(x,i))return false;
        hands[channels[i]]=i===7?!!x:x
      }
      lastControl=t;order=0;full=true;
      if(read)read(t,null,{...hands})
    }
  }
  return (!ticks||lastControl>=0)&&(full||t===ticks)
}

function decode30(text,key){
  if(!text||typeof text!=='string'||text.length>maxSize)return null;
  try{
    const {sum,...x}=JSON.parse(text);
    if(sum!==check29(x)||x.schema!==30||!Number.isSafeInteger(x.serial)||x.serial<1||x.serial>1e7)return null;
    const m=x.meta,seed=x.seed,j=x.flight;
    if(!m||m.v!==30||m.slot!==pilotSlots30.indexOf(key)||!starts30.includes(m.key)||
       !tick(m.at)||!tick(m.shot)||m.at>m.shot||!validStores29(m.base)||
       !name29(m.name)||m.name!==name29(m.name)||m.source===x.id||
       !/^01-[a-z0-9-]{6,64}$/i.test(m.source)||!/^[a-z0-9-]{6,70}$/i.test(m.photo)||
       !seed||seed.id!==x.id||seed.state?.tick!==m.at||seed.engine!==x.engine||
       seed.route!==x.route||seed.status!=='flying'||!seed.world||!validStores29(seed.world.stores)||
       !validPath29(seed.path)||seed.path.foot||!ticket27(JSON.stringify({...seed,schema:27,serial:1})))return null;
    if(!validStart30(m.key,m.at,m.shot,seed.events))return null;
    const trial=j?.guardTrial;
    if(trial&&(!tick(trial.from)||!tick(trial.target)||!tick(trial.at)||trial.from<m.at||
       trial.from>trial.at||trial.at>j.tick||trial.at>trial.target||trial.target!==j.previous?.tick||
       trial.armed!==true||typeof trial.wasArmed!=='boolean'))return null;
    if(j&&(!j.receipt||j.receipt.at!==m.at||j.receipt.status!==j.status||j.receipt.stamp?.tick!==j.tick||
       !validLatch(j.controls)||!tick(j.tick)||j.tick<m.at||!['flying','parked','crashed'].includes(j.status)||
       j.previous&&(!tick(j.previous.tick)||j.previous.attempt!==j.attempt-1||
        !Number.isFinite(j.previous.prop)||!Number.isFinite(j.previous.hash))||
       !Number.isSafeInteger(j.attempt)||j.attempt<1||j.attempt>1e7||!decodeLog30(j.text,j.tick-m.at)))return null;
    return {...x,state:seed.state,visitor:seed.visitor,path:seed.path,events:seed.events,
      world:seed.world,status:'flying',sum}
  }catch{return null}
}

export class PilotLedger30 extends Ledger27{
  constructor(storage,key){
    if(!pilotSlots30.includes(key))throw Error('invalid');
    super(storage,key,text=>decode30(text,key))
  }
  write(data){
    if(!this.current()||this.issue&&this.issue!=='storage'||this.saved&&this.saved.id!==data.id)return false;
    try{
      const {id,route,engine,seed,meta,flight}=data;
      const x={schema:30,serial:(this.saved?.serial||0)+1,id,route,engine,seed,meta,flight};
      const text=JSON.stringify({...x,sum:check29(x)});
      const saved=decode30(text,this.key);
      if(!saved){this.issue='checkpoint';return false}
      if(!this.current())return false;
      this.storage().setItem(this.key,text);
      this.text=text;this.saved=saved;this.issue='';
      return true
    }catch{this.issue='storage';return false}
  }
  slot(){
    const x=this.saved;
    if(!x){
      if(this.issue!=='unreadable')return null;
      const serial=check29(this.text);
      return {id:'invalid-'+pilotSlots30.indexOf(this.key)+'-'+serial,serial,status:'invalid',name:'',tick:0,pilot:true}
    }
    const {id,serial,meta:m,route,flight:j}=x;
    return {id,serial,route,name:m.name,photo:m.photo,source:m.source,key:m.key,at:m.at,shot:m.shot,pilot:true,
      status:j?.status||'flying',tick:j?.tick??m.at,attempt:j?.attempt||1}
  }
}
export const maxTicks30=maxClock;
