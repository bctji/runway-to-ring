import {locale} from './i18n/index.js';
// Controller-only black box. The browser owns the saved clips, the live
// aircraft owns its state. No path from a recording to flight controls. MIT.
import { recordedFilm08 } from './recorded-view08.js';
import { SPEEDS } from './cinema.js';
import { reviewCamera09, angles09 } from './xr-review-camera09.js';

const pageSize=6;
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
function when(created) {
  const d=new Date(created);
  return Number.isFinite(+d)?d.toLocaleString(locale(),{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'}):'Saved here';
}

// Reduce the 50 Hz data to the portion with motion samples. Do not retain
// the entire five-minute archive while two eye buffers are resident.
function meter(clip,film) {
  const map=Object.fromEntries(clip.fields.map((k,i)=>[k,i]));
  const n=clip.fields.length, first=Math.round(film.first*clip.hz);
  const data=clip.samples.slice((first-clip.first)*n);
  return at=>{
    const base=n*clamp(Math.round(at*clip.hz),0,clip.last-first);
    const read=key=>data[base+map[key]];
    const speed=read('speed'),h=read('height'),drive=read('drive');
    if(![speed,h,drive].every(Number.isFinite))return '';
    const alt=Math.abs(h)>=10000?(h/1000).toFixed(1)+' km':Math.round(h)+' m';
    const status=read('crash')?'  ·  IMPACT':read('taken')?'  ·  GUARD':'';
    return Math.round(speed)+' m/s  ·  '+alt+(read('frame')===2?' FLOOR':' ALT')+'  ·  '+Math.round(drive*100)+'% PWR'+status;
  };
}

export class XRReview09 {
  constructor(ctx) {
    this.ctx=ctx;
    this.ticket=0;
    this.close();
  }
  get active(){return this.mode!=='off';}
  release(){
    if(this.player)this.ctx.cinema.restore(this.ctx,this.player);
    this.player=this.mount=this.meter=this.selection31=null;
  }
  close(){
    ++this.ticket;
    this.release();
    this.mode='off';this.rows=[];this.page=0;this.selected=-1;
    this.heldRay=this.hover=null;
    this.controls=true;this.notice='';this.stickReady=false;
  }
  view(){
    const p=this.player, start=this.page*pageSize;
    for(const item of this.rows){
      if(item.created&&item.language!==locale()){
        item.when=when(item.created);item.language=locale();
      }
    }
    return {mode:this.mode,box31:!!this.ctx.box31?.open&&!this.ctx.xr?.escape?.active&&(!p||!!this.selection31),items:this.rows.slice(start,start+pageSize),page:this.page,more:this.rows.length>pageSize,
      selected:this.selected,title:p?this.title:'',reading:p?this.meter(p.at):'',notice:this.notice,hover:this.hover,
      controls:this.controls,at:p?.at||0,duration:p?.film.duration||0,rate:p?.rate||1,
      angle:p?angles09[p.angle-1]:'Chase',paused:p?.paused??true};
  }
  async open(){
    this.close();
    this.mode='list';
    const ticket=this.ticket, store=this.ctx.blackbox;
    if(!store){this.notice='Recorder unavailable in this flight.';return;}
    this.notice='Reading local recordings…';
    try{
      // Pending saves are already readable. Never stall a fresh impact on
      // a database transaction. Refresh older entries just on entry.
      await store.ready;
      if(ticket!==this.ticket)return;
      await store.refresh().catch(()=>{});
      if(ticket!==this.ticket)return;
      const tape=store.tape, all=store.list();
      const matching=h=>h.flight===tape.flight && h.last===tape.last;
      const current=all.find(matching);
      const hasLive=tape.enabled && tape.count>1 && !!tape.movie;
      const savedCell=all.some(h=>(h.rescue13||h.title?.startsWith('E-01 ·'))&&matching(h));
      const rows=all.filter(h=>savedCell||!hasLive||!matching(h));
      if(hasLive&&!savedCell)rows.unshift({title:tape.label,cause:tape.sealed?'Impact':current?.cause||'Current',
        first:tape.last-tape.count+1,last:tape.last,hz:50,live:true});
      this.rows=rows.map(h=>({id:h.id,live:!!h.live,title:h.title||'Flight',cause:h.cause,
        duration:clamp((h.last-h.first)/h.hz,0,30),when:h.live?'Just now':when(h.created),language:locale(),created:h.live?null:h.created,available:h.last>h.first}));
      this.notice=tape.enabled?(this.rows.length?'':'Fly first to record a clip. Impacts save automatically.'):'Recording is off. Enable it in the desktop Black box.';
    }catch{if(ticket===this.ticket)this.notice='Unable to read local recordings.';}
  }
  async select(i){
    const row=this.rows[this.page*pageSize+i];
    if(this.mode!=='list'||!row?.available)return;
    const ticket=++this.ticket;
    this.notice='Preparing 3D replay…';
    try{
      const c=this.ctx, db=c.blackbox;
      const clip=row.live?db.tape.snapshot(row.cause,30):await db.get(row.id);
      if(ticket!==this.ticket)return;
      const film=recordedFilm08(clip,c.core);
      if(!film || !film.duration){
        row.available=false;
        this.notice=clip?.movie?.world!==undefined && clip.movie.world!==!!c.core.ringAir?.open ?
          'Recorded in another world. Review it on screen in that world.' : 'No compatible 3D samples. The desktop log may still be available.';
        return;
      }
      const mount=reviewCamera09(film), reading=meter(clip,film);
      const p=this.player=c.cinema.prepare(c,film);
      p.start=0;p.angle=1;p.seek(0);p.paused=true;
      this.mount=mount;this.meter=reading;
      this.selection31={id:row.id,live:row.live,flight:clip.flight,first:clip.first,last:clip.last,cause:row.cause,title:row.title};
      this.title=row.cause+'  ·  '+row.title;
      this.selected=i;this.controls=true;this.notice='';this.hover=this.heldRay=null;
      this.stickReady=false;
      this.mode='film';
    }catch{
      if(ticket!==this.ticket)return;
      this.release();this.notice='Recording unavailable. Choose another or return to your seat.';
    }
  }
  interrupt(){
    this.hover=this.heldRay=null;
    this.stickReady=false;
    if(this.player){
      this.player.paused=true;this.controls=true;
      this.notice='Paused  ·  A to play when ready';
    }
  }
  act(id,fraction){
    const p=this.player;
    if(!p){
      if(id==='more'&&this.rows.length>pageSize){
        ++this.ticket;this.page=this.page?0:1;this.selected=-1;this.notice='';this.hover=null;
      }else if(/^clip-[0-5]$/.test(id))this.select(Number(id.slice(5)));
      return;
    }
    this.notice='';
    if(id==='clips'){
      this.release();this.mode='list';this.hover=this.heldRay=null;
    }else if(id==='play')p.toggle();
    else if(id==='restart'){p.seek(0);p.paused=true;}
    else if(id==='seek' && Number.isFinite(fraction)){p.paused=true;p.seek(fraction*p.film.duration);}
    else if(id==='angle')p.angle=p.angle%angles09.length+1;
    else if(id==='controls')this.controls=!this.controls;
    else if(id==='slower'||id==='faster')p.rate=SPEEDS[clamp(SPEEDS.indexOf(p.rate)+(id==='faster'?1:-1),0,SPEEDS.length-1)];
  }
  read(left,right,L,R,dt){
    const clicked=R.trigger?right:L.trigger?left:null;
    this.hover=clicked?.hit?.id||right?.hit?.id||left?.hit?.id||null;
    if(R.secondary||clicked?.hit?.id==='seat')return 'seat';
    if(L.secondary)return 'center';
    if(clicked?.hit?.id==='history31')return 'history31';
    if(clicked)this.heldRay=clicked.hit?.id==='seek'?clicked.source:null;
    const dragging=this.heldRay && [left,right].find(h=>h?.source===this.heldRay && h.trigger);
    if(!dragging?.ray)this.heldRay=null;
    const x=left?.axes[0]||0;
    if(!left)this.stickReady=false;
    else if(Math.abs(x)<.18)this.stickReady=true;
    if(clicked?.hit?.id)this.act(clicked.hit.id,clicked.hit.fraction);
    else if(R.primary)this.act('play');
    else if(L.primary)this.act('angle');
    else if(R.thumb)this.act('controls');
    else if(dragging?.hit?.id==='seek'){
      this.hover='seek';this.act('seek',dragging.hit.fraction);
    }else if(this.player && this.stickReady && Math.abs(x)>.22){
      // Fine near the center, up to ~8 s per second at full deflection.
      const step=Math.sign(x)*Math.pow((Math.min(1,Math.abs(x))-.22)/.78,2)*8*clamp(dt,0,.1);
      this.notice='';this.player.paused=true;
      this.player.seek(this.player.at+step);
    }
  }
}
