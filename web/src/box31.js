// Web 31. Review and manual flight temporarily borrow the display. They do
// not own the suspended world, the original flight tape or its automatic pilot.
import {Archive31} from './history31.js';
import {world31,releaseWorld31} from './world31.js';
import {pose31,clamp31,checkPath31,end31} from './path31.js';
import {Take31,rebuild31,trial31,breathe31} from './lab31.js';
import {Desk31} from './desk31.js';
import {view31} from './box31-view.js';
import {w31 as w,kind31,time31} from './words31.js';
import {Trace30} from './alternate30-render.js';
import {bodyAxes,three,scale,sub,add,unit,length} from './frames.js';
import {seatOrigin} from './xr-seat.js';

const arg=(o,keys)=>Object.fromEntries(keys.map(k=>[k,o[k]]));
let current;
export function key31(e){
 const b=current;
 if(!b?.active||e.altKey||e.metaKey||e.ctrlKey)return;
 const down=e.type==='keydown',k=e.code;
 const text=e.target?.closest?.('#history31 input,#history31 select');
 if(text&&k!=='Escape'&&(k==='Tab'||k==='Enter'||text.type!=='range'||!['ArrowLeft','ArrowRight'].includes(k)))return;
 if(e.target?.closest?.('#history31 button')&&['Space','Enter','Tab'].includes(k))return;
 if(b.flying&&!b.paused&&!b.reviewing&&!b.busy)return; // normal Web 30 flight input
 e.stopImmediatePropagation();
 if(k==='Tab')return;
 e.preventDefault();
 if(!down||b.c.xr.active||e.repeat&&!k.startsWith('Arrow'))return;
 if(k==='KeyH'&&b.flying){b.clean=!b.clean;b.ui.paint();return}
 if(k==='KeyR'&&b.flying){b.act('ghost');return}
 if(b.clean){b.clean=false;b.ui.paint();if(k==='Escape')return}
 if(k==='Escape'||k==='Backspace')b.act(b.flying&&!b.paused?'pause':'close');
 else if(k==='ArrowLeft'||k==='ArrowRight')b.act(k==='ArrowLeft'?'prevTick':'nextTick');
 else if(k==='KeyV')b.act('view');
 else if(k==='Enter'||k==='Space')b.act(b.flying?b.paused?'fly':'pause':'original')
}
const clean=s=>String(s||'').replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,44);
const known=new Set(['quota','changed','children','offline','checkpoint','engine','world','declined','terminal','locked','limit','invalid']);
export class Box31{
 constructor(c,bind){
   this.c=c;this.bind=bind;this.archive=new Archive31(c);this.ui=new Desk31(this);current=this;
   this.generation=0;this.nameIndex=0;this.showGhost=true;
   this.grouped=false;this.active=this.busy=false;this.row=this.reference=this.take=null;this.items=[];this.notice='';
   this.page='library';this.index=0;this.cursor=0;
   this.entry=document.getElementById('history-intro');
   if(this.entry){this.entry.hidden=false;this.entry.onclick=e=>{e.stopPropagation();this.open()}}
   const hide=()=>{if(this.flying&&!this.reviewing)this.save().catch(()=>{})};
   window.addEventListener('pagehide',hide);
   document.addEventListener('visibilitychange',()=>{if(document.hidden)hide()})
 }
 get flying(){return !!this.take}
 get paused(){return !this.take||this.take.paused}
 get reviewing(){return !!this.take?.review}
 get first(){return this.row?.data?.window??this.row?.first??0}
 get tick(){return this.take?.tick??this.cursor}
 view(){return view31(this)}
 async work(label,fn){
   if(this.busy)return;
   const ticket=++this.generation;
   this.busy=true;this.process=label;this.progress='';this.notice='';this.problem=null;
   const job={cancel:()=>this.aborted||ticket!==this.generation,
     progress:(t,end)=>{this.progress=time31(Math.max(t,0))+' / '+time31(end)}};
   this.aborted=false;this.ui.paint();
   try{await fn(job)}
   catch(e){
     const k=typeof e.code==='string'?e.code:e.message;
     if(!job.cancel()&&k!=='cancel'){this.notice=known.has(k)?k:'invalid';this.problem=String(e.stack||e).slice(0,540)}
   }finally{
     if(ticket===this.generation){this.busy=false;this.ui.paint()}
   }
 }
 async temp(){
   if(!this.sandbox)this.sandbox=await world31(this.c);
   return this.sandbox
 }
 async library(){
   this.items=await this.archive.list();this.sort();this.index=Math.min(this.index,Math.max(0,Math.ceil(this.items.length/4)-1));
   this.row=this.reference=null;this.page='library';this.name='';this.results=[]
 }
 sort(){
   this.items.sort((a,b)=>(b.updated||Date.parse(b.created)||0)-(a.updated||Date.parse(a.created)||0));
   this.depth=new Map();
   if(!this.grouped)return;
   const rows=this.items,list=[],known=new Set(rows.map(q=>q.id));
   const add=(row,d)=>{
     if(this.depth.has(row.id))return;
     this.depth.set(row.id,d);list.push(row);
     for(const item of rows)if(item.parent===row.id)add(item,d+1)
   };
   for(const r of rows)if(!known.has(r.parent))add(r,0);
   this.items=list
 }
 async open(clip=null,tick=null){
   const c=this.c;
   if(this.active||c.pilotHost30?.running||c.service25?.active||c.pilot22?.active||c.moon19?.m.owns||c.walk?.v?.on||c.xr?.escape?.active)return false;
   this.active=true;this.index=0;this.notice='';this.page='library';this.items=[];
   this.returnWarp=c.state.warp;this.pastSite=!!c.home24?.active;
   if(this.pastSite)c.home24.interrupt();
   c.input.held.clear();c.input.commands.length=0;c.input.pads?.letGo?.();
   if(c.xr?.active){c.xr.menu=true;c.xr.neutral();c.xr.cancelViewPress()}
   document.body.classList.add('history31');
   return this.work('history',async job=>{
     await this.library();
     if(clip&&!job.cancel()){
       if(clip.live)clip=this.archive.current()||clip;
       await this.select(clip,tick,job)
     }
   })
 }
 async select(h,at,job){
   let r=await this.archive.resolve(h);
   if(job.cancel())return;
   this.reference=null;
   if(!r){
     this.row=h;this.cursor=at??h.last;this.page='report';return
   }
   if(!checkPath31(r))throw Error('invalid');
   this.row=r;this.reference=r.parent?await this.archive.vault.get(r.parent):null;
   this.page='select';this.name='';this.results=[];this.nameIndex++;
   const finish=end31(r),start=this.first;
   const initial=r.data.impact!=null?finish-249:r.parent?start:finish-500;
   this.cursor=clamp31(Number.isInteger(at)?at:initial,start,r.last);
   if(r.legacy)this.notice='legacy'
 }
 close(){
   if(this.busy){this.aborted=true;return}
   if(this.flying){this.act('return');return}
   if(this.page!=='library'){this.act('back');return}
   const c=this.c;
   this.ui.hide();document.body.classList.remove('history31');
   c.input.held.clear();c.input.commands.length=0;c.input.pads?.letGo?.();
   c.state.last=performance.now();c.state.warp=c.xr?.active?0:this.returnWarp;
   if(c.xr?.active){c.xr.menu=true;c.xr.neutral()}
   this.sandbox?.core.checkpoint31?.stop();this.row=this.reference=null;this.active=false;
   if(this.pastSite)c.home24?.ui?.reset()
 }
 seek(t){
   if(this.busy||!Number.isFinite(t)||!this.row?.data)return;
   if(this.reviewing&&this.paused)this.detach();
   if(this.flying)return;
   this.cursor=clamp31(Math.round(t),this.first,this.row.last);this.page='select';this.notice='';
   this.ui.paint()
 }
 async begin(kind,job){
   const t=this.tick;
   if(this.reviewing){this.detach();this.page='select';this.cursor=t}
   if(this.flying||!this.row?.data||kind!=='review'&&t>end31(this.row))throw Error('terminal');
   const review=kind==='review';
   if(!review)this.row=await this.archive.persist(this.row);
   const r=this.row,world=await this.temp(),at=review&&t>=r.last?this.first:t;
   const session=await rebuild31(world,r,at,job);
   if(job.cancel())return;
   const title=clean(this.name)||kind31(kind)+' · '+time31(at);
   const p=new Take31(this,world,r,session,kind,title);
   this.reference=review?r.parent?await this.archive.vault.get(r.parent):null:r;
   if(job.cancel()){p.leave();return}
   this.process='preparing';this.progress='';
   document.body.classList.add('preparing31');
   try{
     this.showGhost=!!this.reference;this.attach(p);
     // The caller may have been looking at DFW when loading the Ring, or
     // vice versa. Grant the seat only after drawing this very aircraft.
     const started=performance.now();
     while(this.take===p&&this.painted<1){
       if(job.cancel()||performance.now()-started>150000){
         this.detach();this.page='select';throw Error(job.cancel()?'cancel':'world')
       }
       await new Promise(y=>setTimeout(y,24))
     }
     this.c.state.last=this.c.xr?.active?this.c.now:performance.now()
   }finally{document.body.classList.remove('preparing31')}
 }
 presented(){
   if(this.take&&this.c.core===this.take.core&&!this.c.state.held&&this.c.state.whole)this.painted++
 }
 attach(p){
   const c=this.c,i=c.input,x=c.xr,h=c.pilotHost30;
   const original=this.parent={core:c.core,cityGuard:c.cityGuard,traffic15:c.traffic15,
     host:arg(h,['p','camera','ui','preview','page','note','rate','nextPair','busy','sync']),
     state:arg(c.state,['view','warp','running','debt','flier','heading','skipping','cut']),
     hands:{...i.hands},look:{...i.look},liveView:x.liveView,first:c.front.first,
     spot:c.spot15,focus:c.focus15,impact:document.body.classList.contains('impact'),
     quiet:document.body.classList.contains('quiet'),clear:document.body.classList.contains('clear')};
   for(const pool of [original.traffic15.earthView,original.traffic15.ringView])pool.root.visible=false;
   original.traffic15.freight?.view?.hide();
   c.front.first=null;
   if(original.first)document.body.classList.remove('first');
   c.spot15=c.focus15='';
   this.take=p;this.clean=false;this.page='flight';this.bind(p.world);
   Object.assign(i.hands,p.hands);
   Object.assign(h,{p,ui:this.ui,preview:null,camera:null,nextPair:null});
   Object.assign(c.state,{warp:0,view:p.review?0:1,debt:0,flier:undefined,heading:null,skipping:false,cut:true,last:performance.now()});
   h.ready(p);p.world.input.hands=i.hands;
   c.cut?.();
   if(p.review&&x.active)x.liveView='chase';
   this.ghost=new Trace30(c.near,c.craft);
   this.painted=-1;this.savedTick=-1
 }
 detach(){
   if(!this.take)return;
   const c=this.c,h=c.pilotHost30,p=this.take,o=this.parent,x=c.xr;
   this.ghost?.dispose();this.ghost=null;
   h.left(p);p.leave();releaseWorld31(p.world);
   this.take=null;this.clean=false;this.bind(o);this.parent=null;
   Object.assign(h,o.host);Object.assign(c.input.hands,o.hands);Object.assign(c.input.look,o.look);
   c.input.throttleWas=o.hands.throttle;c.input.throttleBy=null;
   Object.assign(c.state,o.state,{last:performance.now()});
   c.front.first=o.first;if(o.first)document.body.classList.add('first');
   for(const k of ['clear','quiet','impact'])document.body.classList.toggle(k,o[k]);
   c.spot15=o.spot;c.focus15=o.focus;
   if(x.active){x.menu=true;x.liveView=o.liveView;x.neutral()}
   this.reference=null;c.cut?.();this.cursor=p.tick
 }
 async save(){
   const p=this.take;
   if(!p||p.review||!p.dirty)return;
   if(this.pending){await this.pending;if(!p.dirty||p!==this.take)return}
   const item=p.record();
   this.pending=this.archive.vault.put(item,p.serial);
   try{
     const q=await this.pending;
     if(this.take===p){
       this.savedTick=q.last;p.serial=q.serial;p.dirty=p.tick!==q.last;
       this.notice=this.archive.vault.temporary?'temporary':'saved'
     }
   }finally{this.pending=null}
 }
 interrupt(){
   if(!this.flying)return;
   this.c.pilotHost30.interrupt();this.ui.paint()
 }
 separation(){
   if(!this.flying||!this.showGhost)return null;
   const q=pose31(this.reference,this.tick),s=this.c.core.s;
   return q?Math.hypot(q.at[0]-s.siteE,q.at[1]-s.siteN,q.at[2]-s.siteU):null
 }
 // Deliberate, paused inspection only. Fit both positions in view even
 // with the overlay hidden so a toggle never changes the reference lens.
 framePair(pose,axes,P){
   if(!this.clean||!this.paused||!this.reference)return pose;
   const point=pose31(this.reference,this.tick);if(!point)return pose;
   const span=sub(point.at,P),gap=length(span);
   if(gap<.15||gap>1000)return pose;
   const target=add(P,scale(span,.5)),up=scale(axes.down,-1);
   const offset=unit(add(add(scale(axes.fwd,-.81),scale(axes.right,.70)),scale(up,.26)));
   return {eye:add(target,scale(offset,Math.max(58,gap*1.25+43))),target,up}
 }
 overlay(cam){
   const ghost=this.ghost;
   if(!ghost)return;
   const mesh=ghost.mesh;
   mesh.visible=false;
   const gap=this.separation();
   if(gap==null||gap<.12||gap>150000)return;
   const p=pose31(this.reference,this.tick),axes=bodyAxes(p.q),at=three(sub(p.at,cam));
   if(Math.hypot(...at)<5)return;
   ghost.placeSite31(at,three(axes.fwd),three(scale(axes.down,-1)),three(axes.right),p)
 }
 async trials(job){
   const r=this.row,end=r.data.impact??r.last,world=await this.temp();
   const samples=new Set([30,20,15,10,8,5,3,2,1].map(s=>Math.max(this.first,end-50*s)));
   if(this.cursor<end&&this.cursor>=end-1500)samples.add(this.cursor);
   this.results=[];this.page='trials';
   for(const t of samples){
     if(job.cancel()||t>=end)break;
     this.progress=time31(t);
     const trial=await trial31(world,r,t,job);
     this.results.push(trial);await breathe31()
   }
   // Refine the observed crossing and retain all results. Later starts
   // can be better or worse, so this is never a universal cutoff.
   const survives=q=>q.outcome!=='crashed'&&q.step>=end;
   for(let i=0;i<8&&!job.cancel()&&r.data.impact!=null;i++){
     this.results.sort((a,b)=>a.at-b.at);
     const left=this.results.findLast(survives),right=left&&this.results.find(x=>x.at>left.at&&!survives(x));
     if(!right||right.at-left.at<2)break;
     this.results.push(await trial31(world,r,Math.floor((left.at+right.at)/2),job))
   }
   this.results.sort((a,b)=>a.at-b.at);this.trialPage=0;
   if(job.cancel())this.page='select'
 }
 act(id,fraction){
   const c=this.c,h=c.pilotHost30,x=c.xr,p=this.take,r=this.row;
   if(!this.active)return;
   if(id==='cancel'||id==='close'&&this.busy){this.aborted=true;return}
   if(this.busy)return;
   if(id==='enter'){if(!x.active&&!x.busy)x.start();return}
   if(id==='center'&&x.pose){x.origin=seatOrigin(x.pose.transform);return}
   if(id==='close'){
     if(['controls','metrics','discard'].includes(this.page))this.page='flight';
     else if(this.page==='trials'||this.page==='remove')this.page=r?.data?'select':'library';
     else return this.close();
     return this.ui.paint()
   }
   if(id==='seek'||id==='prevTick'||id==='nextTick'){
     if(!r?.data)return;
     return this.seek(id==='seek'?this.first+(r.last-this.first)*fraction:this.tick+(id==='prevTick'?-1:1))
   }
   this.notice='';h.note='';if(id!=='ghost'&&id!=='view')this.clean=false;
   if(p){
     if(id==='return'||id==='discardOK'){
       return this.work('working',async()=>{
         try{if(id!=='discardOK')await this.save()}
         catch(e){this.page='discard';throw e}
         this.detach();this.index=0;await this.library()
       })
     }
     if(id==='pause'){this.interrupt();return}
     if(id==='fly'){
       if(p.done&&p.review)return this.work('busy',job=>this.begin('review',job));
       h.play();this.page='flight';return
     }
     if(id==='save')return this.work('working',()=>this.save());
     if(id==='retry'||id==='compare')return this.work('working',async job=>{
       if(p.review){this.detach();this.page='select';return}
       await this.save();
       const row=await this.archive.vault.get(p.id);this.detach();
       await this.select(row,id==='compare'?row.first:Math.max(row.first,row.last-250),job);
       if(id==='compare')await this.begin('review',job)
     });
     if(p.review&&id==='pilot')return this.work('busy',job=>this.begin('pilot',job));
     if(id==='ghost'){this.showGhost=!this.showGhost;this.ui.paint();return}
     if(['flight','controls','metrics'].includes(id)){this.page=id;return this.ui.paint()}
     if(id==='speed'||id==='view'||id==='live-view'){h.action(id);this.ui.paint();return}
     if(p.review)return;
     if(id==='return-flight'||id==='takeoff'||id==='dock'){if(!p.command(id))this.notice='declined'}
     else h.action(id);
     this.ui.paint();return
   }
   if(id==='cases'){this.trialPage=(this.trialPage+1)%Math.ceil(this.results.length/8);this.ui.paint();return}
   if(id==='practice'&&c.front.first&&!x.active&&!this.items.length&&this.page==='library'){
     this.close();c.command('scene-approach');return
   }
   if(id==='tree'){this.grouped=!this.grouped;this.index=0;this.sort();return this.ui.paint()}
   if(id==='back')return this.work('history',()=>this.library());
   if(id==='prev'||id==='next'){this.index=clamp31(this.index+(id==='next'?1:-1),0,Math.max(0,Math.ceil(this.items.length/4)-1));return this.ui.paint()}
   if(id==='duration'){this.archive.toggle();return this.ui.paint()}
   if(id==='live'||/^row\d$/.test(id)){
     const row=id==='live'?this.archive.current():this.items[this.index*4+(+id.slice(3))];
     if(row)return this.work('history',job=>this.select(row,null,job));
     return
   }
   if(!r)return;
   if(id==='read'&&!x.active&&this.page==='report'){
     const id=r.id;this.page='library';this.close();return c.boxPanel31.review31(id)
   }
   if(id==='recover')return this.work('busy',async job=>{
     // A pre-31 clip has no depot record. Use the commissioned baseline
     // regardless of any freight or fuel seen in an earlier practice take.
     const sandbox=await world31(this.c);let row;
     try{row=await this.archive.legacy(r,sandbox,job)}finally{releaseWorld31(sandbox)}
     if(job.cancel())return;
     if(!row){this.notice='oldNote';return}
     await this.select(await this.archive.persist(row),this.cursor,job);
     this.notice='legacy'
   });
   if(id==='remove'){this.page='remove';return this.ui.paint()}
   if(id==='confirm'&&this.page==='remove'){
     return this.work('working',async()=>{await this.archive.vault.remove(r.id,r.serial);await this.library()})
   }
   if(!r.data)return;
   if(id==='bookmark')return this.work('working',async()=>{this.row=await this.archive.persist(r);this.notice=this.archive.vault.temporary?'temporary':'saved'});
   if(['pilot','guard','crew','original'].includes(id))return this.work('busy',job=>this.begin(id==='original'?'review':id,job));
   if(id==='trials')return this.work('guardTrial',job=>this.trials(job));
   if(id==='previousEvent'||id==='nextEvent'){
     const list=r.data.events;
     return this.seek(id==='previousEvent'?list.findLast(q=>q.tick<this.tick)?.tick??this.first:
       list.find(q=>q.tick>this.tick)?.tick??r.last)
   }
   if(/^case\d+$/.test(id)&&this.results[+id.slice(4)])return this.seek(this.results[+id.slice(4)].at);
   if(id==='select'){this.page='select';this.ui.paint()}
 }
}
