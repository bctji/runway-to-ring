// Web 31 flight archive. A Black Box report stays a report. Only the
// matching, replayable journal in this browser can grant a pilot handoff.
import {capture31} from './checkpoint31.js';
import {Vault31} from './vault31.js';
import {Path31,tick31,SPAN31,uid31,checkPath31} from './path31.js';
import {recoverLegacy31} from './legacy31.js';
const label=(s)=>String(s||'Zero-One').trim().slice(0,130)||'Zero-One';
export function attach31(core){
 core.checkpoint31=capture31(core)
}
function pref31(){
 try{return localStorage.getItem('runway-to-ring.blackbox.extended31')!=='off'}catch{return true}
}

export class Archive31{
 constructor(c){
   this.c=c;this.vault=new Vault31();this.live=null;this.failed='';this.extended=pref31();
   this.queue=Promise.resolve();this.errors=new Map();
   if(!c.blackbox.tape.enabled)this.recording(false)
 }
 recording(on){
   const a=this.c.core;
   if(!on){
     this.live?.stop();this.live=null;this.failed='';
     a.checkpoint31?.stop();a.checkpoint31=null
   }else if(!a.checkpoint31)attach31(a)
 }
 toggle(){
   this.extended=!this.extended;
   try{localStorage.setItem('runway-to-ring.blackbox.extended31',this.extended?'on':'off')}catch{}
   return this.extended
 }
 sample(tape,a,h,first){
   if(!a.checkpoint31||this.c.ferry27?.branch?.active||a!==this.c.core)return;
   // Never let allocation, quota or version problems in the optional
   // flight history disable the rolling measurements or interrupt flight.
   try{
     const t=tape.last;
     if(first||!this.live||tape.flight!==this.live.flight||t!==this.live.last+1||t-this.live.first>SPAN31){
       if(!first&&!this.live&&this.failed)return;
       this.live?.stop();
       const path=this.live=new Path31(this.c,t);path.flight=tape.flight;
       path.title=label(tape.label);this.failed=''
     }
     if(this.live&&this.live.flight===tape.flight)this.live.commit(h);
     if(this.extended&&this.live&&t-this.live.first===SPAN31)this.store({id:uid31(),flight:tape.flight,first:this.live.first,last:t,cause:'Segment'})
   }catch(e){
     this.live?.stop();this.live=null;this.failed=a.checkpoint31?.issue==='start'?'offHelp':'checkpoint'
   }
 }
 seal(tape){if(this.live?.flight===tape.flight)this.live.crash(tape.last)}
 matches(h){return !!(!this.c.ferry27?.rebuilding&&h&&this.live&&h.flight===this.live.flight&&h.last===this.live.last&&
    tick31(this.c.core)===h.last&&this.c.blackbox.tape.enabled)}
 current(){
   const t=this.c.blackbox.tape;
   if(!t.count||!this.matches(t))return null;
   return {id:'live-'+t.flight+'-'+t.last,flight:t.flight,first:t.last-t.count+1,last:t.last,title:t.label,live:true,
     cause:t.sealed?'Impact':'Live'}
 }
 store(h){
   if(!this.matches(h))return;
   const path=this.live;
   let row;
   try{
     const packet=path.pack();
     if(!this.extended&&packet.first<h.first){
       // Keep the same operational interval as the visible window. The
       // hidden reconstruction prefix remains necessary to verify it.
       packet.data.window=Math.max(packet.first,h.first)
     }
     row={id:h.id,title:path.title,kind:'original',flight:h.flight,parent:null,fork:null,cause:h.cause,...packet};
     if(!checkPath31(row))throw Error('invalid')
   }catch{this.failed='checkpoint';return}
   this.queue=this.queue.then(async()=>{
     try{await this.vault.put(row);this.errors.delete(h.id)}
     catch(e){this.errors.set(h.id,e.code||'offline');this.failed=e.code||'offline'}
   })
 }
 async resolve(h){
   if(h.live&&this.matches(h)){
     const path=this.live;
     const packet=path.pack();
     if(!this.extended)packet.data.window=Math.max(packet.first,h.first);
     return {id:h.id,title:path.title,kind:'original',flight:h.flight,parent:null,fork:null,cause:h.cause,...packet}
   }
   await this.queue;
   const r=await this.vault.get(h.id);
   if(r)return r;
   if(h.live)throw Error('checkpoint');
   return null
 }
 async legacy(h,world,job){
   const a=world.core;
   const clip=h.samples?h:await this.c.blackbox.get(h.id);
   let history=null;
   attach31(a);
   try{
     const ok=await recoverLegacy31(clip,a,{
       start(core,hands){
         world.cityGuard.reset();history=new Path31(world,tick31(core));
         history.commit(hands)
       },
       beforeStep(core,hands){world.input.hands=hands},
       step(core,hands,info){
         if(core.s.ringRange<10500)world.traffic15.stationStep(core);
         else world.traffic15.airportStep(core.s.t,core.s);
         history.commit(hands);
         if(info?.impact)history.crash()
       },
       cancel:job.cancel,progress:n=>job.progress(n,clip.last)
     });
     if(!ok||!history||history.first!==clip.first||history.last!==clip.last)return null;
     const packet=history.pack();
     return {id:clip.id,title:label(clip.title),kind:'original',flight:clip.flight,parent:null,fork:null,
       cause:clip.cause,legacy:true,...packet}
   }finally{history?.stop();a.checkpoint31?.stop();a.checkpoint31=null}
 }
 async persist(row){
   if(row.serial)return row;
   const id=row.id||uid31();
   const prior=await this.vault.get(id);
   if(prior){
     if(prior.flight!==row.flight||prior.last!==row.last||prior.summary?.hash!==row.summary?.hash)throw Error('changed');
     return prior
   }
   return this.vault.put({...row,id})
 }
 async list(){
   await this.c.blackbox.ready;await this.queue;
   const saved=await this.vault.list(),seen=new Set(saved.map(q=>q.id));
   const older=this.c.blackbox.list().filter(q=>!seen.has(q.id)).map(x=>({...x,kind:'report'}));
   return [...saved,...older].sort((a,b)=>(b.updated||Date.parse(b.created)||0)-(a.updated||Date.parse(a.created)||0))
 }
}
