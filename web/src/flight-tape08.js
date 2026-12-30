// Web 08. A rolling observation history, isolated from Flight Film and the vehicle.
import {DT,AUTO,RING} from './core.js';
import {RecordedView08} from './recorded-view08.js';
import {ArrivalHistory,arrivalChannels} from './arrival-track.js';
import {systemsFields12,systemsHeader12,systemsEvents12,writeSystems12,gearTrack12,hasSystems12} from './recorder12-systems.js';
const HZ=Math.round(1/DT), OWNERS=['Pilot','Crew','Demo','Flight guard','City guard','Airport guard','Cruise','Level assist','Uncrewed'];
const PHASES=['Flight','Ascent','Transfer','Intercept','Ring turn','Pad 2','Parked','Training','Cruise','Mach pass'];
const FRAMES=['Earth','Orbit','Ring'];
const stages={launch:1,transfer:2,intercept:3,sweep:4,final:5,parked:6};
const modes=['clear','roll','pull','stand','flare','ease','glide','brake','avoid','hover'];
const channels=['pitch','roll','yaw','throttle','tx','ty','tz'];
const columns=['Pitch','Roll','Yaw','Lever','X','Y','Z'];
export const fields08=[
  'tick','time','owner','phase','frame','x','y','z','pitch','roll','heading','alt','height','speed','vs','g','fuel',
  'drive','demand','thrust','rcs','guard','taken','saves','gear','brake','crash','clearance','arc','across','nozzle',
  'sas','auto','form','device',...['p','a','d'].flatMap(k=>columns.map(c=>k+c)),
  'fuelBefore','available','action','hopeless','jetX','jetY','jetZ','torqueX','torqueY','torqueZ',
  'qw','qx','qy','qz','ringE','ringN','ringU','mach','airSpeed','orbitSpeed','deckHeight','ground','onDeck',
  'goal','pad','gearRequest','brakeRequest','guardMargin','guardTime','sweepError','flightPhase','view',
  'upBasis','gravityUp','aeroUp','jetsUp','mainUp','wheelsUp','netUp','wantRollNm','wantPitchNm','wantYawNm','maxRollNm','maxPitchNm','maxYawNm','sound','localMach','crossings','inRingAir','airK','ringDensityRatio','ringPressurePa','dynamicPressurePa','ringAirSpeed'
];
const fields12=[...fields08,...systemsFields12],index=Object.fromEntries(fields08.map((k,i)=>[k,i]));
// Frequent equipment transitions must not displace a touchdown, handback
// or a damage event. All underlying numerical rows survive marker rollover.
const frequent12=new Set(['Power','Display','Sensor','Gear command','Gear limit','Gear travel','Gear lock','Limit','Switch']);
const value=x=>Number.isFinite(x)?x:NaN;
const stamp=()=>new Date().toISOString();
let sequence=0;
const id=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+(++sequence)+'-'+Math.random().toString(36).slice(2);
const tickOf=c=>Math.round(c.s.t*HZ);
const isImpact=c=>!!(c.s.crashed||c.deck?.tdVerdict===2);
const signs=['off','engaged'];
const list=(buf,i,h)=>{for(const k of channels)buf[i++]=value(h?.[k]);return i;};
export function expand08(bin){
  const {samples,movie,motion,...clip}=bin;
  const rows=[];
  for(let pos=0;pos<samples.length;pos+=bin.fields.length)
    rows.push(Array.from(samples.subarray(pos,pos+bin.fields.length),v=>Number.isFinite(v)?v:null));
  return {...clip,rows};
}
export function jsonLines08(clip){
  const {rows,events,motion,movie,systems,...header}=clip;
  if(hasSystems12(clip))header.systems=systemsHeader12(systems.trimmedThrough);
  let line=0;
  const parts=[JSON.stringify({kind:'header',...header})+'\n'];
  const tick=header.fields.indexOf('tick');
  for(const values of rows){
    parts.push(JSON.stringify({kind:'tick',values})+'\n');
    while(line<events.length&&events[line].tick<=values[tick])parts.push(JSON.stringify({kind:'event',...events[line++]})+'\n');
  }
  return parts.join('');
}
export class FlightTape08{
 constructor(ctx,save,seconds=300){
   this.ctx=ctx;this.save=save;this.enabled=true;
   this.capacity=1+Math.round(HZ*Math.max(1,Math.min(300,seconds)));
   this.motion=new ArrivalHistory(this.capacity);
   this.buf=null;this.note='Ready';this.restart();
 }
 restart(){
   this.count=this.next=0;this.sealed=false;this.last=-1;this.separatedAt13=null;
   this.fields=fields08;
   this.trimmedThrough=-1;
   this.movie?.reset();this.motion.reset();
   this.events=[];this.eventStart=0;this.flight=id();this.submitted={};this.landing=false;this.parked=false;
   this.label='';
 }
 recording(){
   const c=this.ctx;
   return this.enabled&&!this.sealed&&!c.front?.first&&!c.cinema?.playing&&!c.replay?.playing&&(!c.walk?.v?.on||c.ferry27?.airborne)&&!c.autoland?.film?.on;
 }
 input(h){
   // Capture exactly the inputs given to the flight core, including any
   // obstacle correction. The player's separate channel is sampled below.
   for(const k of channels)this.submitted[k]=h[k]??0;
   this.submitted.gear=!!h.gear;this.submitted.brake=h.brake||0;
 }
 event(type,detail){
   if(!this.count)return;
   this.events.push({tick:this.last,type,detail:String(detail).slice(0,170)});
   if(this.events.length<=4096)return;
   if(this.fields===fields12){
     let trim=this.events.length-this.eventStart-3072;
     this.events=this.events.slice(this.eventStart).filter(e=>{
       if(trim<=0||!frequent12.has(e.type))return true;
       this.trimmedThrough=Math.max(this.trimmedThrough,e.tick);trim--;return false;
     });
     if(trim>0)this.trimmedThrough=Math.max(this.trimmedThrough,this.events[trim-1].tick);
   }
   this.events=this.events.slice(-3072);this.eventStart=0;
 }
 before(c){
   if(this.count&&(tickOf(c)!==this.last||(this.fields===fields12)!==(c.systems?.schema===1)))this.restart();
   if(!this.count)this.write(c,true);
 }
 after(c){
   if(this.sealed||tickOf(c)===this.last)return;
   if(this.count&&tickOf(c)!==this.last+1)this.restart();
   this.write(c,!this.count);
   if(isImpact(c))this.impact();
 }
 write(c,initial){
   if(initial){
     this.fields=c.systems?.schema===1?fields12:fields08;
     const size=this.capacity*this.fields.length;
     if(this.buf?.length!==size)this.buf=new Float64Array(size);
   }
   const width=this.fields.length;
   const local=arrivalChannels(c),{deck:d,ringAir:air}=local;
   const {s,guard}=c,C=this.ctx,city=C.cityGuard,route=C.direct07;
   const ts=tickOf(c),frame=d&&s.ringRange<8000&&(air?.inside||d.onDeck||s.sas===5||Math.abs(d.c)<RING.width/2&&d.height>=0&&d.height<RING.floor-RING.hub)?2:s.alt>=58000?1:0;
   const rel=frame===2,travel=rel?Math.hypot(d.along,d.across,d.vertical):frame===1?s.vorb:s.tas;
   const buf=this.buf,n=this.next*width,old=((this.next+this.capacity-1)%this.capacity)*width;
   const m=c.m,ptr=m._oc_flight_sample?.()/8,u=m.HEAPF64,has=!initial&&ptr>0&&u[ptr]===ts;
   const front=!!(has?u[ptr+11]:guard?.flying),back=!!city?.active;
   const autopilot=has?u[ptr+14]:s.auto,crew=autopilot!==AUTO.off;
   const demo=route?.active&&route.demo;
   const actor=front?3:back?(city.message?.startsWith('Airport')?5:4):C.cruise?.active?6:C.sonic?.active?7:C.ferry27?.airborne?8:crew?1:demo?2:C.xr?.escape?.active?8:0;
   const intervention=actor>=3&&actor<=5;
   const stage=route?.active?stages[route.j?.phase]??0:C.cruise?.active?8:C.sonic?.active?9:C.loopPractice||C.padGuide?.active?7:d?.onDeck?6:s.auto===7?5:0;
   const h=C.ferry27?.airborne?this.submitted:C.input?.hands||this.submitted, request=C.ferry27?.airborne||demo||C.cruise?.active||crew||C.xr?.escape?.active?null:h;
   if((C.cinema?.panel||C.recordVisuals)&&c.blocks){
     this.movie??=new RecordedView08(c);
     this.movie.take(c,h,ts);
   }
   // Capture independently of render cadence and the shorter movie.
   this.motion.take(local,ts);
   const command=initial||front||crew?null:this.submitted;
   const a=route?.active&&!route.j?.fail?(route.j.last??route.cue):C.padGuide?.active?C.padGuide.out:null;
   const aim=a?.aim&&Math.abs(a.t-s.t)<DT*1.6?a.aim:null;
   const device=C.xr?.active?1:C.input?.pads?.devices?.length?2:0;
   let k=n;
   buf[k++]=ts;buf[k++]=s.t;buf[k++]=actor;buf[k++]=stage;buf[k++]=frame;
   buf[k++]=s.siteE;buf[k++]=s.siteN;buf[k++]=s.siteU;
   buf[k++]=rel?air?.pitch??s.pitch:s.pitch;buf[k++]=rel?air?.bank??s.roll:s.roll;buf[k++]=rel?d.heading:s.hdg;
   buf[k++]=s.alt;buf[k++]=rel?d.height:s.alt;buf[k++]=travel;buf[k++]=rel?d.vertical:s.vs;buf[k++]=s.g;buf[k++]=s.prop;
   buf[k++]=s.throttle;buf[k++]=has?u[ptr+1]:NaN;buf[k++]=has?u[ptr+2]:NaN;buf[k++]=has?u[ptr+3]:NaN;
   buf[k++]=value(guard?.on);buf[k++]=+intervention;buf[k++]=value(guard?.saves);buf[k++]=s.gear;
   buf[k++]=command?.brake??NaN;buf[k++]=+isImpact(c);buf[k++]=value(city?.clearance);
   buf[k++]=value(d?.sectorS);buf[k++]=value(d?.c);buf[k++]=value(d?.nozzle);
   buf[k++]=s.sas;buf[k++]=autopilot;buf[k++]=has?u[ptr+15]:m._oc_form_active?.()||0;buf[k++]=device;
   k=list(buf,k,request);k=list(buf,k,command);k=list(buf,k,aim);
   buf[k++]=has?u[ptr+10]:NaN;buf[k++]=has?u[ptr+16]:NaN;buf[k++]=has?u[ptr+12]:value(guard?.doing);
   buf[k++]=has?u[ptr+13]:value(guard?.hopeless);
   for(let i=4;i<=9;i++)buf[k++]=has?u[ptr+i]:NaN;
   buf[k++]=s.qw;buf[k++]=s.qx;buf[k++]=s.qy;buf[k++]=s.qz;
   buf[k++]=s.ringE;buf[k++]=s.ringN;buf[k++]=s.ringU;
   buf[k++]=s.mach;buf[k++]=s.tas;buf[k++]=s.vorb;buf[k++]=value(d?.height);
   buf[k++]=s.onGround;buf[k++]=value(d?.onDeck);buf[k++]=value(c.fdo?.goal);buf[k++]=d&&d.pad>=0?d.pad+1:NaN;
   buf[k++]=request?+!!request.gear:NaN;buf[k++]=value(request?.brake);buf[k++]=value(guard?.keep);
   buf[k++]=value(guard?.left);buf[k++]=value(a?.err);buf[k++]=s.phase;buf[k++]=value(C.state?.view);
   for(let i=17;i<30;i++)buf[k++]=has?u[ptr+i]:NaN;
   const localAir=!!air?.inside||s.alt<90000;
   buf[k++]=localAir?value(c.boom?.sound):NaN;buf[k++]=localAir?value(c.boom?.mach):NaN;
   buf[k++]=value(c.boom?.crossings);buf[k++]=+!!air?.inside;
   buf[k++]=localAir?value(c.boom?.temp):NaN;
   buf[k++]=air?.inside?air.sigma:NaN;buf[k++]=air?.inside?air.pressure:NaN;
   buf[k++]=s.qbar;buf[k++]=air?.inside?air.airspeed:NaN;
   if(k!==n+fields08.length)throw Error('Flight data layout mismatch');
   if(this.fields===fields12)writeSystems12(c.systems,buf,k,ts);
   this.last=ts;this.next=(this.next+1)%this.capacity;this.count=Math.min(this.capacity,this.count+1);
   if(initial){
     if(C.ferry27?.airborne)this.flight=C.ferry27.d.id;
     this.label=C.ferry27?.airborne?'Zero-One · 17C → Gateway':route?.active?(route.initial==='transfer'?'Orbit practice':'DFW to Pad 2'):C.cruise?.active?'Ring cruise':C.sonic?.active?'Mach 1 pass':!s.prop?'Dry tank':C.loopPractice?'Loop practice':C.padGuide?.active?'Pad 2 practice':rel?'Ring flight':frame===1?'Orbital flight':'Earth flight';
     this.event('Start',this.label+' · '+OWNERS[actor]);
   }else{
     // Missing on both ticks is unchanged, including unsubscribed blocks.
     const change=key=>!Object.is(buf[old+index[key]],buf[n+index[key]]);
     if(change('owner')){
       const prev=buf[old+index.owner],was=buf[old+index.taken];
       const reason=front?modes[buf[n+index.action]]:city?.message?.replace(/^(City|Airport) guard · /,'');
       if(was&&!intervention)this.event('Handback',OWNERS[prev]+' → '+OWNERS[actor]);
       else if(intervention)this.event('Takeover',OWNERS[actor]+(reason?' · '+reason:''));
       else this.event('Authority',OWNERS[prev]+' → '+OWNERS[actor]);
     }
     if(change('guard')&&guard)this.event('Guard','Protection '+signs[+!!guard.on]);
     if(change('hopeless')&&buf[n+index.hopeless]>0)this.event('Recovery','Guard reports no viable recovery');
     if(front&&!change('owner')&&change('action'))this.event('Response','Flight guard · '+(modes[buf[n+index.action]]||'change'));
     if(air?.inside&&buf[old+index.inRingAir]&&c.boom?.crossUp&&c.boom.crossings>buf[old+index.crossings])
       this.event('Mach 1','Ring air · '+c.boom.crossTas.toFixed(1)+' m/s · '+d.height.toFixed(1)+' m above floor');
     if(this.fields===fields08&&change('gear'))this.event('Gear',s.gear?'Gear down':'Gear up');
     if(change('phase')||change('form')||change('sas'))this.event('Mode',PHASES[stage]+' · '+(buf[n+index.form]===1?'relative velocity':buf[n+index.form]===2?'rolling frame':s.sas===5?'deck hold':Number.isFinite(s.sas)?'hold '+s.sas:'hold unknown'));
     if(change('frame'))this.event('Reference',FRAMES[frame]);
     if(!s.onGround&&buf[old+index.ground])this.event('Liftoff','Wheels clear');
     if(!s.crashed&&((s.onGround&&!buf[old+index.ground])||(d?.onDeck&&!buf[old+index.onDeck]))){
       this.landing=true;this.parked=false;
       this.event('Touchdown',d?.onDeck?'Pad '+(d.tdPad+1)+' · '+d.tdSink.toFixed(2)+' m/s sink · '+d.tdOff.toFixed(2)+' m from center':'Wheels on ground');
     }
     if(!d?.onDeck&&!s.onGround)this.landing=false;
   }
   C.box31?.archive?.sample(this,c,h||this.submitted,initial);
   c.depot17?.observe(this,ts);
   if(this.fields===fields12)systemsEvents12(this,buf,k,initial?null:old+fields08.length);
   if(s.prop<=0&&(initial||buf[old+index.fuel]>0))this.event('Dry tank','No main propellant');
   if(!initial&&this.landing&&!this.parked&&!s.crashed&&s.throttle===0&&travel<.28&&(s.onGround||d?.onDeck)){
     this.parked=true;this.event('Parked','Drive stopped · '+(d?.onDeck?'Pad '+(d.tdPad+1):'Runway'));
     this.store('Parked');
   }
   while(this.eventStart<this.events.length&&this.events[this.eventStart].tick<ts-this.count+1)this.eventStart++;
 }
 impact(hit){
   if(this.sealed||!this.count||!this.enabled)return;
   // Capture the odd final tick now. A later export may be requested
   // hundreds of ticks later from the still-flying rescue cell.
   this.movie?.take(this.ctx.core,this.ctx.input.hands,this.last,true);
   this.ctx.box31?.archive?.seal(this);
   this.sealed=true;const row=(this.next+this.capacity-1)%this.capacity*this.fields.length;
   this.buf[row+index.crash]=1;
   const target=[hit?.object,hit?.id,hit?.zone].filter(Boolean).join(' · ');
   this.event('Impact',target||'Flight core reported a crash');
   this.store('Impact');
 }
 arrivalGear(motion){
   if(!motion||this.fields!==fields12)return null;
   const origin=(this.next+this.capacity-this.count)%this.capacity;
   return gearTrack12({fields:this.fields,samples:this.buf,systems:systemsHeader12(),
     first:this.last-this.count+1,last:this.last},motion.first,motion.last,origin);
 }
 snapshot(cause='Review',seconds=300){
   const count=Math.min(this.count,1+Math.round(seconds*HZ));if(!count)return null;
   const width=this.fields.length;
   const first=this.last-count+1,from=(this.next+this.capacity-count)%this.capacity;
   const samples=new Float64Array(width*count);
   const end=Math.min(from+count,this.capacity);
   samples.set(this.buf.subarray(from*width,end*width));
   if(from+count>this.capacity)samples.set(this.buf.subarray(0,this.next*width),(end-from)*width);
   return {id:id(),flight:this.flight,version:1,title:this.label,cause,created:stamp(),hz:HZ,first,last:this.last,
     frames:[...FRAMES],phases:[...PHASES],owners:[...OWNERS],fields:[...this.fields],
     ...(this.separatedAt13!=null?{separatedAt13:this.separatedAt13}:{}),
     ...(this.fields===fields12?{systems:systemsHeader12(this.trimmedThrough>=first?this.trimmedThrough:null)}:{}),
     motion:this.motion.snapshot(first,this.last),
     movie:this.movie?.snapshot(this.ctx.core,this.ctx.input.hands,this.last),
     samples,events:this.events.slice(this.eventStart).filter(e=>e.tick>=first).map(e=>({...e}))};
 }
 resizeFrom(prior,seconds){
   const b=prior.snapshot('Resize',seconds);
   this.fields=b.systems?fields12:fields08;
   this.trimmedThrough=b.systems?.trimmedThrough??-1;
   this.buf=new Float64Array(this.capacity*this.fields.length);this.buf.set(b.samples);
   this.motion.resizeFrom(b.motion);
   this.count=b.last-b.first+1;this.last=b.last;this.next=this.count%this.capacity;
   Object.assign(this,{separatedAt13:prior.separatedAt13,flight:prior.flight,label:prior.label,events:b.events,sealed:prior.sealed,
     parked:prior.parked,landing:prior.landing,submitted:prior.submitted,movie:prior.movie});
 }
 store(cause){
   if(!this.count||!this.enabled||this.ctx.ferry27?.branch?.active)return;
   const clip=this.snapshot(cause);
   const ferry=this.ctx.ferry27;
   if(ferry?.active&&cause==='Parked')clip.id=ferry.d.id+'-park';
   if(ferry?.rebuilding){
     if(cause==='Parked')ferry.recoveredFilm=clip;
   }else if(this.save)this.save(clip);
   return clip;
 }
 bookmark(){
   if(!this.enabled)return 'Recorder off';
   if(!this.count)return 'Fly first to record a clip';
   if(this.sealed)return 'Impact already captured';
   this.event('Bookmark','Pilot mark');this.store('Bookmark');return 'Bookmark captured';
 }
 summary(){return {count:this.count,seconds:Math.max(0,(this.count-1)/HZ),clips:0,note:this.note};}
}
