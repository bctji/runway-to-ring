// Each visit borrows the device's album. The camera is a reader of a
// completed game frame. Playback never has a flight state to install.
import {onChange} from './i18n/registry.js';
import {words28 as w,shortTime28} from './words28.js';
import {Shelf28,rooms28,newId28,LIMIT28} from './shelf28.js';
import {computer29,gallery28,image28,flat28,leftEye28} from './camera28.js';
import {Cue28,freeze28,thaw28,moment28} from './reel28.js';
import {frame24} from './district24-horizon.js';
import {site24,local24,restoreVisit24} from './district24.js';

const next=(list,key,d=1)=>list[(list.indexOf(key)+list.length+d)%list.length];
const safe=s=>s.trim().replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\s+/g,' ');
const nameOf=(kind,number)=>w('name'+(kind==='film'?number%8:(number+1)%8))+' · '+String(number+1).padStart(2,'0');
export class Album28{
  constructor(h,box){
    this.h=h;this.ctx=h.ctx;this.library=box||new Shelf28();
    this.cue=new Cue28();this.select={film:'',photo:''};this.source=0;
    this.generation=0;this.imageSeq=0;this.wallSeq=0;
    this.page='photo';this.title=0;this.mark='closest';this.path='original';
    this.alert='';this.until=0;this.busy=false;
    this.opening=true;this.current=null;this.request=null;this.error='';
    this.card={};this.lens=false;this.msg='';
    if(typeof window!=='undefined'){
      if(typeof BroadcastChannel!=='undefined'){
        try{
          this.channel=new BroadcastChannel('RunwayToRing-album28');
          this.channel.onmessage=()=>{this.refresh()}
        }catch{}
      }
      this.refresh()
    }
  }
  install(params){
    const b=document.getElementById('album-intro');
    const enter=()=>{
      if(this.ctx.ferry27?.active||this.h.active||this.ctx.walk?.v?.on)return false;
      if(!this.h.open('pool',true,null,true))return false;
      this.h.through26=true;
      this.h.area.p.pitch=.39;this.h.area.p.yaw=-.39;
      if(!params.has('vr'))this.open();
      return true
    };
    if(b){
      const label=()=>b.lastChild.textContent=w('album');
      onChange(label);label();b.hidden=false;b.onclick=enter
    }
    if(params.has('album')&&![...params.keys()].some(k=>!['album','lang','vr','q','res','date','labels'].includes(k)))enter()
  }
  get book(){return this.library.book}
  get gated(){return !!this.ctx.ferry27?.gate}
  get blocked(){
    const f=this.ctx.ferry27,a=this.h.area;
    return !this.h.active||!!this.ctx.mem29?.viewer||!!this.ctx.ferry27?.branch?.active||!!(a?.pc||a?.rc||a?.sleeping||f?.active&&(f.rebuilding||f.d?.failed))
  }
  get on(){return this.h.active&&this.h.paused&&this.h.tab==='album28'}
  get showing(){return !!(this.current&&this.current===this.h.pass?.track&&this.h.pass.playing)}
  get films(){return this.book.rows.filter(x=>x.kind==='film')}
  get photos(){return this.book.rows.filter(x=>x.kind==='photo')}
  row(kind){return this.book.rows.find(r=>r.kind===kind&&r.id===this.select[kind])||this.book.rows.find(r=>r.kind===kind)}
  get sourceRow(){
    const t=this.h.pass?.items||[];
    return t.length?t[this.source%t.length]:null
  }
  get wet(){return !!(this.h.area?.swimming>.22)}
  get room(){return this.h.area.home?'homestead':'riviera'}
  get remaining(){return this.cue.pending}
  get linkedFilm(){
    const p=this.row('photo');
    if(p?.view!=='pool'||!p.stamp||!p.pose||!this.photos.some(q=>q.id===p.id))return null;
    return this.films.find(r=>r.actor===p.stamp&&r.source===p.stamp+'-park'&&
      Number.isSafeInteger(r.first)&&Number.isSafeInteger(r.last)&&
      p.seconds*50>=r.first&&p.seconds*50<r.last)||null
  }
  get nearby(){
    const a=this.h.area;
    if(!a||!a.sheltered||a.pc||a.rc||this.ctx.ferry27?.feed)return null;
    const wall=this.book.walls[this.room];
    if(!wall||(!a.home&&a.s.hotel.level!=='suite'))return null;
    const q=a.home?local24(a.p):a.p;
    if(a.home&&q.y>1.5)return null;
    const dx=(a.home?-5.946:4.81)-q.x,dz=(a.home?-4.44:7.56)-q.z;
    const d=Math.hypot(dx,dz);
    return d<4.7&&Math.sin(q.yaw)*dx-Math.cos(q.yaw)*dz>.80*d?wall:null
  }
  flash(key,ms=2600){
    this.alert=key;this.until=performance.now()+ms
  }
  message(){
    if(performance.now()<this.until)return w(this.alert)||w('error');
    const q=this.remaining;
    if(q)return q.pool?w(q.seenDry?'armed':'dry'):w(q.action==='screen'?'queued':'take')+'  '+Math.ceil(q.left)+' s';
    if(this.showing){
      const pass=this.h.pass;
      const t=this.centre-pass.at;
      return w('history')+'  ·  '+w(this.pathLive)+'  ·  '+(pass.paused?'Ⅱ ':t>0&&t<30?'−'+t.toFixed(1)+' s':shortTime28(pass.at))
    }
    return ''
  }
  async refresh(){
    try{
      await this.library.list();this.error='';this.ctx.gallery30?.refreshed();
      const film=this.row('film');
      if(film&&this.select.film!==film.id){
        this.select.film=film.id;this.mark=film.peak>=1?'sonic':'closest'
      }
      if(this.waiting&&!this.films.some(r=>r.id===this.waiting.id))this.stop();
      await Promise.all([this.walls(),this.preview()])
    }catch(e){this.error=w(e.message)?e.message:'offline'}
    finally{this.opening=false}
  }
  async loadPicture(row){
    const data=await this.library.read(row.id);
    if(data?.size!==row.bytes)throw Error('invalid');
    const image=await image28(data);
    return {id:row.id,image,blob:data}
  }
  async preview(){
    const row=this.row('photo'),seq=++this.imageSeq;
    if(this.card.id===row?.id)return;
    this.card={};computer29.item=null;
    if(!row)return;
    try{
      const item=rooms28.map(k=>gallery28[k]).find(p=>p?.id===row.id)||await this.loadPicture(row);
      if(seq===this.imageSeq)this.card=computer29.item=item
    }catch{if(seq===this.imageSeq)this.flash('invalid')}
  }
  async walls(){
    const seq=++this.wallSeq,book=this.book;
    for(const key of rooms28)if(gallery28[key]?.id!==book.walls[key])gallery28[key]=null;
    for(const key of rooms28){
      const row=book.rows.find(q=>q.id===book.walls[key]);
      const pair=book.duet30;
      const second=key==='homestead'&&row&&pair?.main===row.id&&pair.second===book.walls.riviera&&
        book.rows.find(v=>v.id===pair.second&&v.pair30?.source===row.id);
      if(!row||row.id===gallery28[key]?.id&&gallery28[key]?.second?.id===(second?.id||undefined))continue;
      try{
        const data=row.id===this.card.id?this.card:await this.loadPicture(row);
        const mate=second?(second.id===this.card.id?this.card:await this.loadPicture(second)):null;
        if(seq!==this.wallSeq)return;
        gallery28[key]={id:data.id,image:data.image,blob:data.blob,second:mate?{id:mate.id,image:mate.image}:null}
      }catch{if(seq===this.wallSeq)this.flash('invalid')}
    }
  }
  enter(){
    this.generation++;this.source=0;
    this.edit=null;this.request=null;this.current=null;this.cue.cancel();this.lens=false;
    this.refresh()
  }
  leave(){
    this.generation++;this.request=null;this.cue.cancel();this.current=null;
    this.lens=false;this.edit=this.waiting=null;this.alert='';this.until=0
  }
  open(page=this.photos.length?'photo':this.films.length?'film':'photo'){
    if(this.blocked)return;
    this.page=page;this.confirm=null;this.edit=null;this.large=false;
    this.h.interrupt();this.h.tab='album28';this.h.note='';
    if(page==='photo')this.preview();
    if(page==='archive')this.h.pass.load().catch(()=>this.flash('invalid'))
  }
  async task(fn){
    if(this.busy)return false;
    this.busy=true;
    try{return await fn()}
    catch(e){
      if(e.message==='changed')await this.refresh();
      this.flash(w(e.message)?e.message:e.name==='QuotaExceededError'?'space':'error',4000);
      return false
    }finally{this.busy=false}
  }
  async commit(cmd,notice){
    await this.library.change(cmd);
    if(cmd.op==='add')this.select[cmd.row.kind]=cmd.row.id;
    this.ctx.mem29?.updated?.(cmd);this.ctx.gallery30?.refreshed();
    if(cmd.op==='remove'&&this.waiting?.id===cmd.id)this.stop();
    if(cmd.op==='remove'&&this.films.length&&this.select.film===cmd.id){
      this.select.film=this.films[0].id;this.mark=this.films[0].peak>=1?'sonic':'closest'
    }
    this.channel?.postMessage(1);
    await Promise.all([this.preview(),this.walls()]);
    this.flash(notice);return true
  }
  shutter(){
    if(this.blocked||this.busy||this.request)return false;
    if(this.photos.length>=LIMIT28.photo){this.flash('full');return false}
    this.request={visit:this.generation};
    if(this.h.paused)this.h.resume();
    return true
  }
  expose(renderer,v,draw,eyeCamera=null){
    const req=this.request;
    if(!req||req.visit!==this.generation)return;
    this.request=null;
    if(this.blocked||this.h.paused||document.hidden)return;
    const {h,ctx}=this;
    const view=ctx.ferry27?.feed?'live':h.pass.playing?h.pass.mode==='demo'?'demo':'show':
      this.wet?'pool':h.area.sheltered?'room':this.room;
    const id=newId28(),site=this.room,seconds=ctx.core.s.t,created=Date.now();
    const name=nameOf('photo',this.book.serial);
    const time=h.pass.playing?h.pass.sourceTime:null;
    const pose=view==='pool'?{...h.area.p}:null;
    const eye=v?'left':'screen';
    const stamp=ctx.ferry27?.active?ctx.ferry27.d.id:null;
    const memory=ctx.mem29?.captureHome(id,eyeCamera);
    const branch=ctx.ferry27?.branch?.capture(id);
    this.task(async()=>{
      const blob=await (v?leftEye28(renderer,v,draw):flat28(renderer));
      const row={kind:'photo',id,created,site,name,seconds,time,eye,view,stamp,pose,bytes:blob.size};
      if(branch)row.branch=branch;
      if(memory)row.memory=ctx.mem29.label(memory,id);
      return this.commit({op:'add',id,row,data:blob,memory},'shot')
    })
  }
  async pin(){
    if(this.gated||!this.on)return false;
    const src=this.sourceRow,h=this.h,where=this.room,epoch=this.generation;
    if(!src){this.flash('noTape');return false}
    if(this.films.length>=LIMIT28.film){this.flash('full');return false}
    const saved=this.films.find(t=>t.source===src.id);
    if(saved){this.select.film=saved.id;this.page='film';this.flash('duplicate');return true}
    return this.task(async()=>{
      const clip=await this.ctx.blackbox.get(src.id);
      if(clip.id!==src.id||clip.motion?.first!==src.first&&src.first!=null)throw Error('invalid');
      const data=freeze28(clip),id=newId28(),first=clip.motion.first;
      const name=nameOf('film',this.book.serial);
      const row={id,kind:'film',site:where,created:Date.now(),name,source:clip.id,seconds:(clip.motion.last-first)/50,
        bytes:data.bytes,touch:src.touch,peak:0,first,last:clip.motion.last,actor:clip.flight};
      for(let k=0;k<clip.motion.data.length;k+=30){
        const a=clip.motion.data;
        if(a[k+24]&4&&Number.isFinite(a[k+21]))row.peak=Math.max(row.peak,a[k+21])
      }
      await this.commit({op:'add',id,row,data},'stored');
      if(this.generation===epoch&&h.paused&&this.page==='archive'){
        this.mark=row.peak>=1?'sonic':'closest';this.path='original';
        this.page='film'
      }
      return true
    })
  }
  stop(){
    if(this.showing)this.h.pass.stop();
    this.current=null;this.waiting=null;this.lens=false;this.cue.cancel()
  }
  async revisit(){
    const h=this.h,a=h.area,p=this.row('photo'),f=this.linkedFilm,visit=this.generation;
    if(!f||this.gated||!this.on||this.blocked||a.inLift)return false;
    return this.task(async()=>{
      const data=await this.library.read(f.id),src=thaw28(data);
      if(!src||src.id!==p.stamp+'-park'||src.first!==f.first||src.last!==f.last)throw Error('invalid');
      const t=p.seconds-src.first*.02;
      if(!(t>=0&&t<src.duration)||!src.read(t))throw Error('invalid');
      if(visit!==this.generation||!this.on||this.blocked||this.gated||document.hidden||
         this.row('photo')?.id!==p.id||this.linkedFilm?.id!==f.id||this.page!=='photo')return false;
      const old=structuredClone(a.s);
      if(!a.goto('pool'))throw Error('missing');
      a.s.p={...p.pose};
      if(!restoreVisit24(a.s)||!this.wet){a.s=old;throw Error('invalid')}
      if(this.ctx.ferry27?.feed)this.ctx.ferry27.toggleFeed();
      this.stop();h.pass.stop();
      this.waiting={id:f.id,src,path:'original',mark:'photo',moment:t};
      if(!this.run()){a.s=old;return false}
      this.select.film=f.id;this.path='original';this.mark=f.peak>=1?'sonic':'closest';
      this.until=0;h.keep();h.resume();return true
    })
  }
  async schedule(when){
    if(this.gated||this.blocked||!this.on)return false;
    const f=this.row('film'),gen=this.generation;
    if(!f)return false;
    const path=this.path,mark=this.mark;
    return this.task(async()=>{
      const src=thaw28(await this.library.read(f.id));
      if(!src||src.id!==f.source)throw Error('invalid');
      if(gen!==this.generation||!this.on||!this.h.paused||this.gated||document.hidden||
        this.row('film')?.id!==f.id||this.page!=='film')return false;
      if(this.ctx.ferry27?.feed)this.ctx.ferry27.toggleFeed();
      this.stop();this.h.pass.stop();
      this.waiting={id:f.id,src,path,mark,where:this.room};
      this.until=0;
      if(when==='play'){
        if(!this.run())return false
      }else this.cue.arm('screen',when==='delay'?10:2,when==='swim',this.wet);
      this.h.resume();return true
    })
  }
  run(){
    const h=this.h,q=this.waiting;
    if(!q||this.gated||this.blocked||!this.films.some(x=>x.id===q.id))return false;
    const {ear,frame}=h.observer(),listener=frame.ring(ear);
    if(!h.pass.play({mode:q.path,location:this.room,ear:listener,favorite:q.src})){
      this.flash('missing');this.stop();return false
    }
    const p=h.pass,mark=q.path==='local'?'closest':q.mark;
    const at=mark==='photo'?Math.max(0,q.moment-6):moment28(p.track,listener,mark);
    if(at==null){p.stop();this.stop();this.flash('missing');return false}
    p.begin(at,false);
    this.centre=mark==='photo'?q.moment:mark==='landing'?p.track.touch:mark==='sonic'?at+9:p.pass??at;
    this.current=p.track;this.pathLive=q.path;
    return true
  }
  frame(dt,paused){
    if(this.remaining&&!this.blocked&&!this.gated&&this.h.pass.playing&&this.remaining.action==='screen')this.stop();
    const action=this.cue.tick(dt,this.wet,paused||this.blocked||document.hidden);
    if(action==='camera')this.shutter();
    if(action==='screen'&&!this.run())this.flash('missing');
    if(!this.showing)this.lens=false;
    if(this.ctx.xr?.active)this.lens=false;
    const a=this.h.area,input=this.h.lastInput;
    if(this.lens&&input&&(input.snap||input.tilt||input.turn||input.look||input.forward||input.right))this.lens=false;
    if(this.lens&&!paused&&this.h.pass.pose&&!a.sheltered&&!this.h.pass.paused){
      const p=a.p,v=a.view,[x,y,z]=frame24(this.room).point(this.h.pass.pose.at);
      const dx=x-v.x,dy=y-v.y,dz=z-v.z,dyaw=Math.atan2(dx,-dz)-p.yaw;
      const d=Math.min(.26,2.35*dt),turn=angle=>Math.min(d,Math.max(-d,angle));
      p.yaw+=turn(Math.atan2(Math.sin(dyaw),Math.cos(dyaw)));
      p.yaw=Math.atan2(Math.sin(p.yaw),Math.cos(p.yaw));
      p.pitch=Math.max(-1.43,Math.min(1.47,p.pitch+turn(Math.atan2(dy,Math.hypot(dx,dz))-p.pitch)))
    }
  }
  visitFrame(){
    const h=this.h,id=this.row('photo')?.id,room=rooms28.find(r=>this.book.walls[r]===id);
    if(!room||this.gated||h.area.inLift||h.area.sleeping)return;
    const a=h.area,where=room==='homestead'?'lounge':'suite';
    const prior=structuredClone(a.s);
    if(!a.goto(where))return;
    const pos=a.home?site24({x:-4.34,y:.325,z:-2.09,yaw:Math.atan2(-1.606,2.35),pitch:.06}):
        {x:4.81,y:57.6,z:4.66,yaw:Math.PI,pitch:.204};
    a.s.p=pos;
    if(!restoreVisit24(a.s)){a.s=prior;this.flash('missing');return}
    if(this.ctx.ferry27?.feed)this.ctx.ferry27.toggleFeed();
    h.pass.stop();this.stop();h.keep();h.resume()
  }
  async rename(title){
    const item=this.row(this.page);
    if(!item||this.busy)return false;
    const name=safe(title);
    if(!name||[...name].length>36||name.length>48){this.flash('badName');return false}
    this.edit=null;
    return this.task(()=>this.commit({op:'rename',id:item.id,name},'saved'))
  }
  command(id){
    const h=this.h;
    if(this.showing&&id==='follow27'&&!this.ctx.xr?.active){this.lens=!this.lens;return true}
    if(id==='menu'&&this.showing){this.open('film');return true}
    if(!id.startsWith('a28-')){
      if(['camera27','show','original','local'].includes(id)&&this.showing)this.stop();
      if(['show','local','original'].includes(id)&&this.remaining)this.stop();
      if(id==='resume')this.edit=this.confirm=null;
      return false
    }
    if(this.blocked)return true;
    if(id==='a28-open')this.ctx.mem29?.resetPages();
    const op=id.slice(4),kind=this.page==='film'?'film':'photo',current=this.row(kind);
    if(op==='open'){
      if(this.showing||this.remaining?.action==='screen')this.open('film');
      else if(this.nearby){
        this.select.photo=this.nearby;this.open('photo')
      }else this.open();
      return true
    }
    if(op==='shutterDelay'&&!h.paused){
      if(!this.busy&&!this.remaining)this.cue.arm('camera',3);
      return true
    }
    if(op==='take'){if(this.remaining?.action==='camera')this.cue.cancel();this.shutter();return true}
    if(op==='pause'&&this.showing){h.pass.pause();if(this.on)h.resume();return true}
    if(op==='stop'||op==='dismiss'){this.stop();return true}
    if(op==='track'){if(this.showing&&!this.ctx.xr?.active)this.lens=!this.lens;return true}
    if(!this.on||this.busy)return true;
    this.until=0;
    if(['photo','film','archive'].includes(op)){this.open(op);return true}
    if(op==='return'){h.tab='settingsTab';this.edit=this.confirm=null;return true}
    if(op==='timer'){this.cue.arm('camera',3);h.resume();return true}
    if(op==='demo'){this.stop();h.act('show');return true}
    if(op==='new'){h.act('new27');return true}
    if(op==='choose'){this.source=(this.source+1)%Math.max(1,h.pass.items.length);return true}
    if(op==='pin'){this.pin();return true}
    if(op==='confirm'&&this.confirm){
      const removal=this.confirm;this.confirm=null;
      if(removal===current?.id){
        this.task(()=>this.commit({op:'remove',id:removal},'gone'))
      }
      return true
    }
    if(op==='cancel'){this.confirm=this.edit=null;return true}
    if(!current)return true;
    const {id:key}=current;
    if(op==='revisit'&&kind==='photo'){this.revisit();return true}
    if(op==='erase'){this.confirm=key;return true}
    if(op==='earlier'||op==='later'){
      const ids=this.book.rows.filter(x=>x.kind===kind).map(x=>x.id);
      this.select[kind]=next(ids,key,op==='earlier'?-1:1);
      if(kind==='photo')this.preview();
      else this.mark=this.row('film').peak>=1?'sonic':'closest';
      return true
    }
    if(op==='cycle'){this.title=(this.title+1)%8;this.rename(w('name'+this.title));return true}
    if(op==='enlarge'||op==='shrink'){this.large=op==='enlarge';return true}
    if(op==='another'){this.shutter();return true}
    if(op==='title'){this.edit=key;return true}
    if(kind==='photo'){
      if(op==='home'||op==='hotel'||op==='unhang'){
        const room=op==='home'?'homestead':'riviera';
        this.task(()=>this.commit({op:op==='unhang'?'unhang':'hang',room,id:key},op==='unhang'?'saved':'printed'))
      }
      if(op==='preview')this.visitFrame();
      if(op==='export'&&this.card?.id===key&&!this.ctx.xr?.active){
        const url=URL.createObjectURL(this.card.blob),a=document.createElement('a');
        a.download='Runway-to-Ring-'+key+'.jpg';a.href=url;a.click();
        setTimeout(()=>URL.revokeObjectURL(url),30000)
      }
    }else{
      if(op==='mode')this.path=this.path==='original'?'local':'original';
      if(op==='mark')this.mark=next(['closest',...(current.peak>=1?['sonic']:[]),...(current.touch!=null?['landing']:[]),'start'],this.mark);
      if(['play','delay','swim'].includes(op))this.schedule(op)
    }
    return true
  }
}
