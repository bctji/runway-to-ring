// Local flight data. No identity, network, restore commands or live state.
import {FlightTape08} from './flight-tape08.js';
import {decodeArrival,arrivalChannels} from './arrival-track.js';

const key='runway-to-ring.blackbox08';
const open=()=>new Promise((resolve,reject)=>{
 const request=globalThis.indexedDB.open('runway-to-ring.flight-data.08',1);
 request.onupgradeneeded=()=>{
   for(const name of ['catalog','clips'])request.result.createObjectStore(name,{keyPath:'id'});
 };
 request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>db.close();resolve(db);};
 request.onerror=()=>reject(request.error);
 request.onblocked=()=>reject(Error('Local archive unavailable'));
});
function read(db,store,id){
 return new Promise((resolve,reject)=>{
   const object=db.transaction(store,'readonly').objectStore(store);
   const q=id?object.get(id):object.getAll();
   q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);
 });
}
const order=(a,b)=>b.created.localeCompare(a.created)||b.id.localeCompare(a.id);
const group=h=>h.cause==='Bookmark'?'manual':h.cause==='Impact'?'loss':'parked';
export const limits08={loss:3,manual:2,parked:1};
const old=all=>{
 const count={loss:0,manual:0,parked:0};
 return all.sort(order).filter(h=>++count[group(h)]>limits08[group(h)]);
};
const meta=({id,flight,created,title,cause,first,last,hz,samples,movie,motion})=>({
 id,flight,created,title,cause,first,last,hz,
 bytes:samples.byteLength+(movie?.data.byteLength||0)+(motion?.data.byteLength||0),
 hasMotion:!!motion||(motion===undefined&&movie?.world===true)
});
function put(db,clip){
 // A single transaction across the header and sample stores. If quota is
 // exceeded, the previous data survives and the new clip remains in memory.
 return new Promise((resolve,reject)=>{
   const t=db.transaction(['clips','catalog'],'readwrite');
   t.oncomplete=()=>resolve();t.onabort=()=>reject(t.error);
   const all=t.objectStore('catalog'),data=t.objectStore('clips');
   all.put(meta(clip));data.put(clip);
   const q=all.getAll();
   q.onsuccess=()=>{for(const row of old(q.result)){all.delete(row.id);data.delete(row.id);}};
 });
}
function remove(db,id){
 return new Promise((resolve,reject)=>{
   const t=db.transaction(['clips','catalog'],'readwrite');
   t.oncomplete=()=>resolve();t.onabort=()=>reject(t.error);
   for(const name of ['clips','catalog'])t.objectStore(name).delete(id);
 });
}
function pref(){try{return localStorage.getItem(key);}catch{return null;}}
export class FlightStore08{
 constructor(ctx,{storage=open,mode=null}={}){
   this.pending=new Map();this.memory=new Map();this.rows=[];this.db=null;
   this.ctx=ctx;this.requests=Promise.resolve();this.note='Starting recorder';
   this.mode=mode==null?(pref()||'300'):String(mode);
   this.configure(['off','30','300'].includes(this.mode)?this.mode:'300',false);
   this.ready=Promise.resolve().then(()=>storage()).then(async db=>{
     this.db=db;
     await this.refresh();
     if(!this.pending.size)this.note=this.tape.enabled?'Recorder ready':'Recording off';
   }).catch(()=>{this.db=null;this.note='Session storage only · Export to keep';});
 }
 configure(mode,persist=true){
   if(!['off','30','300'].includes(mode))throw Error('Invalid recording mode');
   const prior=this.tape,seconds=mode==='300'?300:30;
   const tape=this.tape=new FlightTape08(this.ctx,clip=>this.add(clip),seconds);
   if(prior&&prior.enabled&&mode!=='off'&&prior.count){
     const b=prior.snapshot('Resize',seconds);
     tape.buf=new Float64Array(tape.capacity*b.fields.length);tape.buf.set(b.samples);
     tape.motion.resizeFrom(b.motion);
     tape.count=b.last-b.first+1;tape.last=b.last;tape.next=tape.count%tape.capacity;
     Object.assign(tape,{flight:prior.flight,label:prior.label,events:b.events,sealed:prior.sealed,parked:prior.parked,landing:prior.landing,submitted:prior.submitted,movie:prior.movie});
   }
   if(mode==='off')this.pinned=null;
   tape.enabled=mode!=='off';this.mode=mode;this.ctx.core.recorder=tape.enabled?tape:null;
   this.note=tape.enabled?'Recording · '+(seconds===30?'30 seconds':'5 minutes'):'Recording off';
   if(persist){try{localStorage.setItem(key,mode);}catch{}}
 }
 async refresh(){
   if(this.db)this.rows=await read(this.db,'catalog');
 }
 list(){
   const catalog=new Map(this.rows.map(h=>[h.id,{...h,storage:'Local'}]));
   for(const [id,clip] of this.memory)catalog.set(id,{...meta(clip),storage:'Session'});
   for(const [id,clip] of this.pending)catalog.set(id,{...meta(clip),storage:'Saving'});
   return [...catalog.values()].sort(order);
 }
 async get(id){
   const clip=this.pending.get(id)||this.memory.get(id)||(this.db&&await read(this.db,'clips',id));
   if(!clip||clip.version!==1||clip.hz!==50||!(clip.samples instanceof Float64Array)||!Array.isArray(clip.fields)||
     !clip.fields.length||(clip.last-clip.first+1)*clip.fields.length!==clip.samples.length)throw Error('Recording unavailable');
   return clip;
 }
 async forget(id){
   await this.ready;await this.requests;
   if(this.db&&this.rows.some(h=>h.id===id)){await remove(this.db,id);await this.refresh();}
   if(this.pinned?.track.id===id)this.pinned=null;
   this.memory.delete(id);this.note='Recording removed';
 }
 // Only the matching live flight supplies the immediate on-foot option.
 // A previous landing remains in the user's archive with its own ID.
 get arrival(){
   return this.tape.enabled&&this.pinned?.flight===this.tape.flight?this.pinned.track:null;
 }
 pinArrival(clip=null){
   const tape=this.tape;
   if(!tape.enabled)return null;
   const fallback=!clip;
   if(fallback){
     if(this.arrival&&(tape.parked||this.arrival.last===tape.last))return this.arrival;
     const {s,deck}=arrivalChannels(this.ctx.core);
     if(tape.parked||tape.sealed||!tape.landing||!deck?.onDeck||s.crashed||s.throttle!==0||
        Math.round(s.t*50)!==tape.last)return null;
     // A wheel contact just before egress can precede the parked archive
     // notification. Preserve only the motion. No extra save or game tick.
     clip={id:'arrival-'+tape.flight+'-'+tape.last,flight:tape.flight,
       version:1,hz:50,title:tape.label,cause:'Touchdown',created:new Date().toISOString(),
       first:tape.last-tape.count+1,last:tape.last,events:tape.events,
       motion:tape.motion.snapshot(tape.last-tape.count+1,tape.last)};
   }
   if(clip.flight!==tape.flight||(!fallback&&clip.cause!=='Parked'))return null;
   const track=decodeArrival(clip);
   if(!track||track.touch===null||!track.read(track.duration).onDeck)return null;
   this.pinned={flight:tape.flight,track};
   return track;
 }
 async arrivals(){
   await this.ready;
   const current=this.arrival,tracks=current?[current]:[],seen=new Set(tracks.map(t=>t.id));
   for(const h of this.list()){
     if(seen.has(h.id)||h.hasMotion===false)continue;
     // Read one archive entry at a time. Decoded tracks retain only the
     // compact motion data, never a copy of the entire telemetry archive.
     try{
       const track=decodeArrival(await this.get(h.id));
       if(track&&!seen.has(track.id)){tracks.push(track);seen.add(track.id);}
     }catch{} // A deleted or corrupt entry must not hide other recordings.
   }
   return tracks;
 }
 add(clip){
   if(clip.cause==='Parked')this.pinArrival(clip);
   if(this.pending.size>=3){this.note='Storage busy · Wait before marking again';return;}
   this.pending.set(clip.id,clip);this.note='Saving '+clip.cause.toLowerCase();
   this.requests=this.requests.then(async()=>{
     await this.ready;
     try{
       if(!this.db)throw Error('Storage unavailable');
       await put(this.db,clip);await this.refresh();this.note=clip.cause+' saved locally';
     }catch{
       this.memory.set(clip.id,clip);
       for(const h of old([...this.memory.values()].map(meta)))this.memory.delete(h.id);
       this.note='Session only · Export to keep';
     }finally{this.pending.delete(clip.id);}
   });
 }
 bookmark(){
   if(this.pending.size>=2)return 'Saving · try again shortly';
   const reply=this.tape.bookmark();
   return reply;
 }
 summary(){
   const {count,seconds}=this.tape.summary();
   return {count,seconds,clips:this.rows.length+this.memory.size+this.pending.size,note:this.note};
 }
}
