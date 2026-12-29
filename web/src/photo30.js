// A negative and its second exposure have independent IDs. A committed
// shutter is immutable. Continuing a flight extends only the replay track.
import {Alternate30} from './alternate30.js';
import {badge29} from './memories29.js';
import {newId28, LIMIT28} from './shelf28.js';
import {validHome29} from './memory29-district.js';

export const findShot30=(book,slot,attempt)=>book.rows.find(r=>r.kind==='photo'&&
 r.pair30?.slot===slot&&r.pair30.attempt===attempt);
export class Photographer30{
 constructor(ctx,setup,Recorder=Alternate30){
   this.c=ctx;this.a=ctx.home24.album;this.source=setup.row;
   this.art=setup.art;this.memory=setup.memory;this.w=setup.card.image.naturalWidth;this.h=setup.card.image.naturalHeight;
   this.Recorder=Recorder;this.recorder=null;this.slot=null;this.started=false;this.error='';
   this.pending=null;this.last=0;this.frames=0;this.alt=null;this.saved=false
 }
 create(p){
   const slot=this.slot=p.active.id,attempt=this.attempt=p.attempt;
   const kept=this.alt=findShot30(this.a.book,slot,attempt);
   this.saved=!!kept;this.error='';this.last=0;this.frames=kept?.pair30?.count||0;
   this.recorder=new this.Recorder(this.c,this.memory,{source:this.source.id,id:kept?.id||newId28(),
     shot:this.source.branch.shot,start:p.at,width:this.w,height:this.h});
   this.recorder.art=this.art;
 }
 sample(p){
   if(!p.active)return;
   if(this.slot!==p.active.id||this.attempt!==p.attempt){
     this.slot=p.active.id;this.attempt=p.attempt;this.recorder=null;
     this.alt=null;this.error='';this.last=this.frames=0;this.saved=false
   }
   if(p.tick<this.source.branch.shot-310)return;
   try{
     if(!this.recorder)this.create(p);
     this.recorder.sample()
   }catch{this.error='invalid'}
 }
 get canExpose(){return !!this.recorder?.ready&&!this.alt&&!this.error&&!this.pending}
 get available(){return this.alt?.id&&this.a.photos.some(q=>q.id===this.alt.id)}
 get inFrame(){return this.alt?.pair30.framed}
 get dirty(){return !!this.alt&&!!this.recorder?.ready&&this.recorder.sampleCount>this.frames}
 async save(p,force=false){
   if(this.pending)return this.pending;
   const a=this.a,r=this.recorder;
   if(!r?.ready||this.error||this.alt&&!this.dirty)return this.saved;
   if(!force&&this.alt&&r.sampleCount-this.frames<500)return this.saved;
   const slot=this.slot,attempt=this.attempt,src=this.source;
   if(!p.active||p.active.id!==slot||p.attempt!==attempt)return false;
   const snapshot=r.sampleCount,c=p.tick,shutter=src.branch.shot;
   // The ordinary visit and the photograph live in different stores.
   // Check ownership again inside the album transaction, after encoding.
   const owner=()=>p.active?.id===slot&&p.attempt===attempt&&p.ready&&!p.rebuilding&&
     p.savedAt>=c&&p.owns()&&p.active.photo===src.id;
   const link={owner,source:src.id,signature:src.branch.sum,stamp:src.stamp,tick:shutter};
   const job=async()=>{
      if(!a.photos.some(x=>x.id===src.id&&x.branch?.sum===src.branch?.sum))throw Error('changed');
      const kept=findShot30(a.book,slot,attempt);
      if(!kept&&a.photos.length>=LIMIT28.photo)throw Error('room');
      if(!kept&&this.alt)throw Error('changed');
      if(a.busy)throw Error('busy');
      if(p.savedAt<c&&!p.save())throw Error(p.issue||'storage');
      if(!owner())throw Error('changed');
      if(!kept){
        const {blob,memory,framed}=await r.expose();
        if(!owner())throw Error('changed');
        if(!blob?.size||!validHome29(memory)||memory?.alternate30?.source!==src.id)throw Error('invalid');
        const id=r.id,name=(p.active?.name||src.name).slice(0,38)+' · '+attempt;
        const row={id,kind:'photo',name,created:Date.now(),site:src.site,view:'alternate',seconds:src.seconds,eye:src.eye,
          stamp:src.stamp,bytes:blob.size,memory:badge29(id,memory),
          pair30:{v:1,slot,source:src.id,tick:shutter,attempt,framed:!!framed,count:snapshot}};
        await a.commit({op:'add',id,row,data:blob,memory,link},'shot');
        this.alt=row
      }else{
        if(r.id!==kept.id)throw Error('changed');
        const memory=r.finish();
        if(!validHome29(memory)||memory.alternate30?.source!==src.id)throw Error('invalid');
        await a.library.change({op:'place30',id:kept.id,slot,source:src.id,memory,link,
          badge:badge29(kept.id,memory),count:snapshot});
        a.channel?.postMessage(1);
        this.alt=kept
      }
      this.saved=true;this.frames=snapshot;this.last=c;this.error='';
      return true
   };
   this.pending=job().catch(async e=>{
     if(e.message==='changed')await a.refresh();
     this.error=['room','invalid','changed','busy'].includes(e.message)?e.message:'shotFail';
     return false
   });
   try{return await this.pending}finally{this.pending=null}
 }
}
