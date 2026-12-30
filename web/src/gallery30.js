// A branch screen deals in original IDs. Reordering, language changes,
// new titles and other tabs can never silently select a different flight.
import {w31} from './words31.js';
import {w30 as w,clock30} from './words30.js';
import {w29 as old,location29} from './words29.js';
import {words28 as album,shortTime28} from './words28.js';
import {w24} from './district24-words.js';
import {fit28,computer29} from './camera28.js';
import {locale} from './i18n/registry.js';
import {LIMIT28} from './shelf28.js';
import {verifiedPhoto29} from './memories29.js';

export async function recordedWall30(a,m){
 const original=m.wall&&a.photos.find(r=>r.id===m.wall);
 if(!original)return null;
 const mate=m.mate30&&a.photos.find(r=>r.id===m.mate30&&r.pair30?.source===original.id);
 const [first,second]=await Promise.all([a.loadPicture(original),mate?a.loadPicture(mate):null]);
 return {id:original.id,image:first.image,second:second?{id:second.id,image:second.image}:null}
}
export const tick30=t=>'T+'+clock30(t);
const key=(op,title=w(op)||old(op),info='',disabled=false,chosen=false)=>({id:'p30-'+op,title,info,disabled,chosen});
const raw=(id,title,info='',disabled=false)=>({id,title,info,disabled});
const blank=i=>raw('a28-preview-'+i,'','',true);
const rowTime=r=>shortTime28(r.seconds);
const lang=()=>locale()==='zh-Hans'?'zh-CN':locale();
const label=r=>new Date(r.created).toLocaleString(lang(),{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
const cycle=(i,delta,n)=>n>0?(i+delta+n)%n:0;
const source=(a,photo)=>a.photos.find(r=>r.id===photo);
export function photos30(a,row){
 if(!row)return null;
 const mounted=a.book?.duet30;
 const mate=mounted?.main===row.id&&a.book.walls.homestead===row.id&&a.book.walls.riviera===mounted.second?
   a.photos.find(q=>q.id===mounted.second&&q.pair30?.source===row.id):null;
 const other=row.pair30?row:mate||a.photos.find(q=>q.pair30?.source===row.id);
 if(!other)return null;
 const origin=source(a,other.pair30.source);
 if(!origin||other.stamp!==origin.stamp||origin.id===other.id)return null;
 return [origin,other]
}
export const type30=r=>r.kind==='film'?w('films'):r.pair30?w('myShot'):location29(r.memory)||album(r.view)||album(r.site);
const clock=r=>r.kind==='film'?rowTime(r):'T+'+rowTime(r);
export class Gallery30{
 constructor(c){
   this.c=c;this.a=c.home24.album;this.h=c.home24;this.m=c.mem29;
   this.images=new Map();this.shown='';this.waiting=new Set();this.revision=0;
   this.reset()
 }
 get b(){return this.c.ferry27.branch}
 get p(){return this.b.pilot}
 get row(){return this.m.row}
 get pairs(){return photos30(this.a,this.row)}
 get title(){return this.typed||w('pilot'+this.name)}
 get current(){return this.h.active&&this.h.paused&&this.h.tab==='pilot30'}
 reset(){
   this.page=this.issue=this.id=this.confirm='';this.name=this.choice=this.index=0;
   this.typed='';this.list=[];this.points=[];this.edit=false;this.pending=false;
   this.version=(this.version||0)+1
 }
 reason(reason){this.issue=reason||'invalid';return true}
 setPage(page){
   this.page=page;this.issue='';this.h.note='';this.h.tab='pilot30';
   this.confirm='';this.edit=false;this.version++;
   if(page==='pilots'){
     const id=this.list[this.index]?.id;
     this.list=this.p?.slots()||[];this.index=Math.max(0,this.list.findIndex(o=>o.id===id))
   }
   if(page==='pilot'){
     this.id=this.row?.id;this.points=this.p?.points(this.row)||[];
     this.choice=Math.max(0,this.points.findIndex(o=>o.key==='near'));
     const used=this.p?.slots().map(s=>s.name)||[];
     this.typed='';this.name=0;while(this.name<5&&used.includes(w('pilot'+this.name)))this.name++
   }
   if(page==='pair'){
     this.pairIds=this.pairs?.map(x=>x.id);
     this.pairs?.forEach(x=>this.image(x))
   }
   if(page==='timeline'){
     this.index=0;this.list=this.a.book.rows.slice().sort((a,b)=>b.created-a.created);
     this.list.slice(0,4).forEach(r=>this.image(r))
   }
 }
 image(r){
   if(!r||r.kind!=='photo')return;
   if(this.images.has(r.id))return this.images.get(r.id);
   if(this.a.card.id===r.id&&this.a.card.image){this.images.set(r.id,this.a.card.image);return this.a.card.image}
   if(this.waiting.has(r.id))return;
   this.waiting.add(r.id);
   this.a.loadPicture(r).then(item=>{
     if(source(this.a,item.id)){this.images.set(item.id,item.image);this.revision++}
   }).catch(()=>{this.issue='invalid'}).finally(()=>this.waiting.delete(r.id))
 }
 desktop(){
   const r=this.row,pair=photos30(this.a,r),rows=pair||this.a.photos.slice(0,2);
   const token=rows.map(x=>x.id+'-'+x.name).join('/')+'/'+this.revision;
   if(token===this.shown)return;
   this.shown=token;
   computer29.roll=rows.map((v,i)=>({image:this.image(v),name:v.name,id:v.id,role:pair?i?'pilot':'crew':null})).filter(q=>q.image);
 }
 refreshed(){
   for(const id of this.images.keys())if(!source(this.a,id))this.images.delete(id);
   if(computer29.roll?.some(q=>!source(this.a,q.id)))computer29.roll=null;
   this.shown=''
 }
 custom(name){
   if(!this.edit||!this.current)return;
   name=name.trim();
   if(!name||name.length>48||[...name].length>36||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(name)||
     this.p.slots().some(s=>s.name===name))return this.reason('badName');
   this.typed=name;this.issue='';this.edit=false
 }
 hasSource(id){
   return this.p?.slots()?.some(s=>s.photo===id&&s.status!=='invalid')
 }
 async launch(slot=null){
   const h=this.h,a=this.a,id=slot?.photo||this.id,version=this.version,serial=a.book.serial;
   if(this.pending||!h.paused||!this.current||!this.b.canStart||document.hidden)return this.reason('busy');
   const row=source(a,id);
   if(!row||row.memory?.kind!=='district'||!row.branch)return this.reason('lostSource');
   if(!slot&&a.photos.length>=LIMIT28.photo)return this.reason('room');
   if(!slot&&(!this.points[this.choice]||this.row?.id!==id))return this.reason('changed');
   this.pending=true;
   try{
     const [memory,card]=await Promise.all([a.library.memory(id),a.loadPicture(row)]);
     if(!this.current||this.version!==version||document.hidden||!this.b.canStart||a.book.serial!==serial)return;
     if(!verifiedPhoto29(row,memory)||memory.kind!=='district')return this.reason('invalid');
     const host=this.c.pilotHost30;
     const art=await recordedWall30(a,memory);
     if(!this.current||this.version!==version||document.hidden||!this.b.canStart||a.book.serial!==serial)return;
     host.prepare({row,memory,card,slot,art});
     const ok=slot?this.p.resume(slot.id,slot.serial):this.p.start(row,this.points[this.choice].key,this.title);
     if(!ok){host.abandon();return this.reason(this.p.issue)}
     host.alignClock()
   }catch(e){this.reason(e.message==='gone'?'lostSource':'invalid')}
   finally{this.pending=false}
 }
 select(row){
   if(!row||!this.a.book.rows.some(q=>q.id===row.id))return this.reason('changed');
   this.a.select[row.kind]=row.id;this.a.open(row.kind);
   if(row.kind==='photo'){
     this.a.preview();this.m.show('info')
   }else this.a.mark=row.peak>=1?'sonic':'closest';
   this.reset()
 }
 openPair(id){
   const row=source(this.a,id);
   if(!row||!this.h.active)return false;
   this.select(row);if(this.pairs)this.setPage('pair');
   return true
 }
 timeline(){
   if(this.b.active||this.h.area?.sleeping||this.h.area?.rc)return;
   if(this.h.area.pc){this.h.area.focus='walk';this.m.pc=true}
   this.h.interrupt();this.setPage('timeline')
 }
 command(id){
   const op=id.startsWith('p30-')?id.slice(4):'',m=this.m,h=this.h,a=this.a,v=m.viewer;
   if(this.pending){
     if(id==='resume'||op==='back'){this.pending=false;this.version++}
     else return true
   }
   if(!op){
     if(id==='a28-confirm'&&a.confirm&&this.hasSource(a.confirm)){a.confirm=null;this.alert='inUse';return true}
     if(this.alert)this.alert='';
     if(this.current&&id==='a28-enlarge')return true;
     if(v?.scene?.valid30&&v.controls30&&['resume','menu'].includes(id)){v.controls30=false;h.ui.reset();return true}
     return false
   }
   if(v){this.playback(op,v);return true}
   if(this.b.active||a.busy||m.pending)return true;
       if(op==='history31'){if(this.page==='timeline')this.h.ctx.box31?.open();return true}
    if(op==='timeline'){this.timeline();return true}
   if(!h.paused)return true;
   if(op==='back'){
     const previous=this.page;
     this.reset();
     if(previous==='pilot'||previous==='pair')m.show('info');
     else a.open('photo');
     return true
   }
   if(op==='pilots'){this.setPage('pilots');return true}
   if(op==='pilot'&&this.row?.memory?.kind==='district'&&this.p?.points(this.row).length){
     this.setPage('pilot');return true
   }
   if(op==='pair'&&this.pairs){this.setPage('pair');return true}
   if(op==='replay'){
     const alt=this.row?.pair30?this.row:this.pairs?.[1];
     if(alt){
       this.select(alt);m.begin(true)
     }
     return true
   }
   if(!this.current)return true;
   if(op==='pc'){
      if(m.pc){h.area.focus='pc';m.pc=false;h.resume()}
      return true
   }
   if(op==='cancel'){this.confirm='';this.edit=false;this.issue='';return true}
   if(this.page==='timeline'){
     const n=Math.ceil(this.list.length/6);
     if(op==='older'||op==='newer')this.index=cycle(this.index,op==='older'?1:-1,n);
     if(/^item[0-5]$/.test(op))this.select(this.list[6*this.index+Number(op.at(-1))]);
   }else if(this.page==='pilot'){
     if(op==='start')this.launch();
     if(op==='type')this.edit=true;
     if(op==='name'){this.typed='';this.name=(this.name+1)%6}
     if(op==='choice')this.choice=cycle(this.choice,1,this.points.length);
     if(op.startsWith('at-')){
       const j=this.points.findIndex(p=>p.key===op.slice(3));
       if(j>=0)this.choice=j
     }
   }else if(this.page==='pilots'){
     const q=this.list[this.index];if(!q)return true;
     if(op==='remove')this.confirm=q.id;
     if(op==='confirm'&&this.confirm===q.id){
       if(!this.p.remove(q.id,true,q.serial))return this.reason(this.p.issue);
       this.setPage('pilots')
     }
     if(op==='previous'||op==='next'){this.index=cycle(this.index,op==='next'?1:-1,this.list.length);this.issue=''}
     if(op==='resume')this.launch(q);
     if(op==='showRight')this.openPair(a.photos.find(r=>r.pair30?.slot===q.id)?.id);
     if(op==='showLeft')this.select(source(a,q.photo))
   }else if(this.page==='pair'){
     const pair=this.pairIds?.map(k=>source(a,k));
     if(!pair||!pair[0]||!pair[1])return this.reason('changed');
     if(op==='showLeft'||op==='showRight')this.select(pair[+(op==='showRight')]);
     if(op==='hang'||op==='diptych'){this.together=op==='diptych';this.confirm=pair[1].id}
     if(op==='confirm'&&this.confirm===pair[1].id){
       a.task(async()=>{
         try{
           if(await a.commit({op:'pair30',source:pair[0].id,id:pair[1].id,together:this.together},'printed')){
             this.confirm='';this.issue=this.together?'side':'hung'
           }
         }catch(e){this.reason(e.message==='changed'?'changed':'storage');throw e}
       })
     }
     if(op==='flip')this.flip=!this.flip
   }
   return true
 }
 playback(op,v){
   const s=v.scene;if(!s?.valid30||v.suspended)return;
   const m=this.m;
   if(op==='transport'){v.controls30=!v.controls30;v.playing=false;this.h.ui.reset();return}
   if(op==='leave'){m.leave();return}
   if(op==='close'){v.controls30=false;this.h.ui.reset();return}
   if(!v.then){v.holding=null;v.then=true;v.playing=false}
   const pick=(k,name,list)=>op===k?list[(list.indexOf(name)+1)%list.length]:op.slice(k.length+1);
   if(op==='speed')v.rate30=({1:.5,.5:.25,.25:1})[v.rate30||1];
   if(op==='source'||op.startsWith('source-'))s.compare30(pick('source',s.source30,['pilot','both','original']));
   if(op==='camera'||op.startsWith('camera-')){
     const list=['photo','pool','home','gateway','chase','cockpit'];
     const next=pick('camera',s.camera30,list);
     let i=list.indexOf(next);m.issue='';
     if(!s.angle30(next)){
       if(op==='camera'){for(let j=1;j<list.length;j++)if(s.angle30(list[(i+j)%list.length]))return}
       m.issue='unavailable'
     }
   }
   if(op==='prev'||op==='next'||op==='mark'||op==='again'){
      v.at=op==='again'?0:op==='mark'?s.mark:Math.min(s.duration,Math.max(0,v.at+(op==='prev'?-.02:.02)));
      v.playing=op==='again'&&s.duration>0
   }
   if(op==='play'){
     if(v.at>=s.duration)v.at=0;
     v.playing=!v.playing
   }
   if((op==='play'||op==='again')&&v.controls30){v.controls30=false;this.h.ui.reset()}
 }
 menu(f){
   const h=this.h,m=this.m,a=this.a,v=m.viewer,hd=f.hd,l=f.buttons,r=this.row;
   if(v?.scene?.valid30){
     const s=v.scene,rate=(v.rate30||1)+'×',cam=s.camera30||'photo',src=s.source30||'pilot';
     if(cam!=='photo')f.district=old(v.then?'then':'now')+'  /  '+w(cam);
     f.info=[w(cam),w(src==='pilot'?'alternate':src),rate,(v.at-s.mark).toFixed(2)+' s'].join('  ·  ');
     f.controls30=true;
     if(!f.note)f.help=hd?w('menuXR'):!v.then?f.help:src!=='pilot'&&!s.covered30?w('outside'):src==='both'?w('reference'):w('compareHint');
     if(v.controls30){
       f.paused=true;f.album=false;f.district=w('transport');f.heading=f.info;f.help=w('pauseHint');
       l.splice(0,l.length,key('close',w('continue')),key('play'),key('again'),key('speed',w('speed'),rate),key('leave',old('leave')));
       for(const k of ['pilot','both','original'])l.push(key('source-'+k,w(k==='pilot'?'alternate':k),'',false,src===k));
       for(const k of ['photo','pool','home','gateway','chase','cockpit'])l.push(key('camera-'+k,w(k),'',false,cam===k));
       l.push(key('prev','− 0.02 s'),key('mark'),key('next','+ 0.02 s'))
     }
     return f
   }
   if(v)return f;
   if(!h.paused){
     if(h.area.pc){this.desktop();f.help=w(hd?'helpXR':'pcHelp')+'   ·   '+f.help}
     return f
   }
   if(this.b?.active)return f;
   if(this.alert)f.note=w(this.alert);
   if(this.current){
     const full=this.a.photos.length>=LIMIT28.photo;
     const pc=this.page==='timeline'&&m.pc;
     f.trip=null;f.preview28=null;f.album=true;f.large28=false;f.edit28=null;
     f.district=w(this.page);f.heading=w('selection');f.help=old('protected');f.info=w('inProgress');
     f.note=this.pending?w('starting'):w(this.issue)||old(this.issue)||'';
     l.splice(1,l.length,pc?key('pc'):key('back',old('back')),key('timeline'),key('pilots'),raw('language',w24('language')));
     if(this.page==='pilot'){
       const point=this.points[this.choice];
       if(!point||this.id!==r?.id){f.note=old('changed');return f}
       f.heading=w('pilotHeading');f.info=w('clock')+'   '+tick30(r.branch.shot);
       f.help=full?w('room'):point.tick===r.branch.shot?w('exactHelp'):w('pilotBrief');
       if(this.edit&&!hd){f.edit28='pilot';f.heading=w('name')||old('name');return f}
       f.photoText=r.name+'   /   '+tick30(r.branch.shot);f.preview28=r.id;
       l.push(blank(0),blank(1),key('start',w('begin'),tick30(point.tick),this.pending||!this.b.canStart,true),blank(2),blank(3),
        key('name',old('name'),this.title,this.pending));
       for(const o of this.points.slice(0,6))l.push(key('at-'+o.key,w(o.key)||old(o.key),tick30(o.tick),this.pending,point.key===o.key));
       if(!hd)l[4]=key('type',w('custom')||old('custom'))
     }else if(this.page==='pilots'){
       const q=this.list[this.index];
       f.heading=q?q.name+'   /   '+(this.index+1)+' · '+this.list.length:w('empty');
       if(!q){f.help=w('pilotHint');return f}
       const shot=a.photos.find(r=>r.pair30?.slot===q.id),origin=source(a,q.photo);
       f.help=q.status==='invalid'?old('invalid'):q.status==='parked'?w('parked'):q.status==='crashed'?w('flightEnd'):w('inProgress');
       if(this.confirm){
         f.heading=w('slotDelete');l.push(key('cancel',old('cancel')),key('confirm',old('confirm'),q.name));return f
       }
       l.push(key('previous',old('previous'),'',this.list.length<2),
         key('resume',w('resume'),tick30(q.tick),q.status==='invalid'||!origin||this.pending||!this.b.canStart,true),
         key('next',old('next'),'',this.list.length<2),
         key('showLeft',w('showLeft'),origin?.name||'',!origin),
         key('showRight',w('showRight'),shot?.name||'',!shot),key('remove',old('remove'),q.name))
     }else if(this.page==='pair'){
       const pair=this.pairIds?.map(k=>source(a,k));
       if(!pair||!pair[0]||!pair[1]){f.note=old('changed');return f}
       f.pair30=this.pairIds;f.ver30=this.revision;f.flip30=this.flip;
       f.heading=w('paired')+'  ·  '+tick30(pair[1].pair30.tick);
       f.info=pair[1].name+'  ·  '+w(pair[1].pair30.framed?'framed':'miss');
       f.help=this.confirm?w(this.together?'side':'mountHelp'):w('holdSpot');
       for(let j=0;j<6;j++)l.push(blank(j));
       if(this.confirm)l.push(key('cancel',old('cancel')),key('confirm',w(this.together?'diptych':'hang'),'',a.busy,true));
       else l.push(key('showLeft',w('showLeft'),pair[0].name),key('replay',w('replay'),'',a.busy,true),key('showRight',w('showRight'),pair[1].name),
         key('flip'),key('hang',w('hang'),'',a.busy),key('diptych',w('diptych'),'',a.busy))
     }else if(this.page==='timeline'){
       const total=Math.max(1,Math.ceil(this.list.length/6));
       f.heading=this.list.length?w('timelineHelp'):w('noTimeline');
       f.info=(this.index+1)+' / '+total;f.help=w('title')+'  ·  '+f.info;
       const part=this.list.slice(this.index*6,this.index*6+6);
       f.ver30=this.revision;f.timeline30=part.map(r=>r.id);
       for(const [i,row]of part.entries()){
         this.image(row);
         l.push(key('item'+i,row.name,type30(row)+'  ·  '+clock(row),false,this.row?.id===row.id))
       }
       if(total>1)l.push(key('newer',old('previous')),key('older',old('next')));
               if(l.length<15)l.push(key('history31',w31('history')));
        l.push(raw('a28-film',w('films')),
         raw('m29-slots',old('slots')),raw('a28-photo',w('photos')))
     }
     return f
   }
   if(h.tab==='memory29'&&m.page==='info'&&r?.id===m.photoId){
      const piloted=r.pair30;
      if(m.points.length&&r.memory?.kind==='district'&&this.p?.points(r).length){
        const prev=l.find(k=>k.id==='m29-branch');if(prev)prev.title=w('visitor');
        l.splice(11,0,key('pilot',w('pilot'),w('cockpit'),m.pending||!this.b.canStart,true))
      }
      if(piloted)l.push(key('replay',w('replay'),w(r.pair30.framed?'framed':'miss'),m.pending,true));
      if(this.pairs)l.push(key('pair'));
      l.push(key('timeline'));if(l.length<17)l.push(key('pilots'))
   }else if(h.tab==='memory29'&&m.page==='slots'&&!m.ask)l.push(key('pilots'));
   else if(a.on&&!a.confirm&&!a.edit&&!a.large){
     if(a.page==='photo'){
       // Keep direct access to the visitor shelf. The photo tab, settings and
       // both shelves remain reachable within the 17 wrist targets.
       l[4]=raw('m29-slots',old('slots'),w('pilots'));
       if(r?.pair30)f.photoText=w('myShot')+'   /   '+clock(r);
       if(a.gated&&l.some(k=>k.id==='a28-preview'&&k.disabled))f.help=w('waitForTower')
     }
     if(l.length<17)l.push(key('timeline'))
   }else if(['settingsTab','dispatch27','observerTab'].includes(h.tab)&&l.length<17&&!h.area.rc&&!h.area.sleeping){
     l.push(key('timeline'))
   }
   return f
 }
}

export const tools30=['source','camera','speed','prev','next'];
export const buttons30='<div class="playback30" hidden>'+tools30.map(k=>'<button type="button" data-home24="p30-'+k+'"></button>').join('')+'</div>';
export function live30(e,h,f){
 const bar=e.querySelector('.playback30'),t=e.querySelector('.time30'),v=h.ctx.mem29?.viewer;
 bar.hidden=!f.controls30||v?.suspended||!v?.then;
 t.hidden=!h.area.pc||!!h.ctx.ferry27?.branch?.active;
 if(!t.hidden)t.textContent=w('timeline')+'   T';
 if(!bar.hidden){
   const s=v.scene;
   for(const [j,k] of tools30.entries()){
     const btn=bar.children[j];
     const text=k==='prev'?'− 0.02 s':k==='next'?'+ 0.02 s':k==='speed'?(v.rate30||1)+'×':
       k==='source'?w(s.source30==='pilot'?'alternate':s.source30):w(s.camera30);
     if(btn.textContent!==text){btn.textContent=text;btn.title=w(k)||w('frame')}
   }
 }
}
export function panel30(h,el,f){
 const box=el.closest('article'),g=h.ctx.gallery30;
 box.toggleAttribute('data-timeline30',!!f.timeline30);
 if(!g)return;
 if(f.pair30){
   const pair=document.createElement('div');pair.className='pair30';
   for(let i=0;i<2;i++){
     const j=f.flip30?1-i:i,r=source(g.a,f.pair30[j]),image=g.image(r);
     const pane=document.createElement('figure'),title=document.createElement('figcaption');
     const canvas=document.createElement('canvas');canvas.width=900;canvas.height=542;
     if(image)fit28(canvas.getContext('2d'),image,0,0,canvas.width,canvas.height);
     title.textContent=(j?w('myShot'):w('original'))+'   ·   '+(r?.name||'');
     pane.append(canvas,title);pair.append(pane)
   }
   el.prepend(pair)
 }
 if(f.timeline30){
   for(const [i,id] of f.timeline30.entries()){
     const r=g.a.book.rows.find(q=>q.id===id),node=el.querySelector('[data-home24="p30-item'+i+'"]');
     if(!r||!node)continue;
     const picture=document.createElement('div'),stamp=document.createElement('time');
     picture.className='mini30';
     const img=g.image(r);
     if(img){const cv=document.createElement('canvas');cv.width=420;cv.height=210;fit28(cv.getContext('2d'),img,0,0,420,210);picture.append(cv)}
     else if(r.kind==='film'){picture.textContent='▶  '+rowTime(r)}
     stamp.dateTime=new Date(r.created).toISOString();stamp.textContent=label(r);
     node.prepend(picture);node.append(stamp)
   }
 }
}
export function sheet30(ctx,f,g){
 if(!g)return;
 if(f.pair30){
   for(let i=0;i<2;i++){
     const j=f.flip30?1-i:i,img=g.image(source(g.a,f.pair30[j]));
     const x=40+i*692;
     ctx.fillStyle='#03111a';ctx.fillRect(x,307,673,260);
     if(img)fit28(ctx,img,x+2,309,668,218);
     ctx.fillStyle=j?'#9cead4':'#ffd190';ctx.font='600 25px "Segoe UI","Ring CJK",sans-serif';
     ctx.fillText(j?w('myShot'):w('original'),x+16,548)
   }
 }
}
export const style30=`
#district24 .playback30{position:fixed;bottom:76px;left:50%;transform:translateX(-50%);display:flex;gap:6px;flex-wrap:wrap;justify-content:center;max-width:90vw;width:max-content}
#district24 .playback30 button{background:#061b2be8;min-height:38px}
#district24 .playback30 button:first-child{color:#ffcf8e;border-color:#f2a951}
#district24 .playback30 button:nth-child(2){color:#a4f6dc}
#district24 .d24-panel article button[data-home24="p30-start"],#district24 .d24-panel article button[data-home24="p30-replay"]{color:#062535;background:#9cead4;border-color:#c3f9ea}
#district24 .d24-panel article button[data-home24="p30-start"] small,#district24 .d24-panel article button[data-home24="p30-replay"] small{color:#123849}
#district24 .d24-panel article [data-home24="p30-pilot"]{border-color:#ffbf6b;color:#ffd190}
#district24 .d24-panel article [data-home24="p30-confirm"]{border:1px solid #f3ab58;color:#ffcf8e}
#district24 .pair30{grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr;gap:8px}
#district24 .pair30 figure{padding:0;margin:0;border:1px solid #68acb7;border-radius:6px;overflow:hidden;background:#03111a}
#district24 .pair30 canvas{display:block;width:100%;max-height:32vh;object-fit:contain}
#district24 .pair30 figcaption{font-size:12px;color:#e7f6fe;text-align:center;padding:6px;overflow-wrap:anywhere}
#district24 .d24-panel article[data-timeline30]{background:#132a3bef;border:1px solid #6896ab;border-top:3px solid var(--foam)}
#district24 .d24-panel article[data-timeline30] main button[data-home24^="p30-item"]{display:flex;flex-direction:column;text-align:left;font-weight:700;border-radius:6px;overflow:hidden;padding:9px 10px;gap:3px}
#district24 .d24-panel article[data-timeline30] main button[data-home24^="p30-item"]:nth-last-child(5):first-child{grid-column:1 / span 1}
#district24 .d24-panel article[data-timeline30] main [data-home24="a28-film"]{grid-column-start:1}
#district24 .mini30{display:flex;justify-content:center;align-items:center;height:clamp(54px,11vh,106px);width:100%;background:#041420;color:#ffcf8a;font:600 15px Consolas,monospace;margin:0 0 3px}
#district24 .mini30 canvas{height:100%;max-width:100%;object-fit:contain}
#district24 .d24-panel article[data-timeline30] time{font-weight:400;font-size:11px;color:#bfdce9}
#district24 .d24-panel article[data-timeline30] small{display:block;margin:0;font-size:12px;color:#b1eedf}
@media(pointer:coarse),(max-width:720px){
 #district24 .playback30{bottom:155px;gap:3px}
 #district24 .playback30 button{min-height:31px;font-size:12px;padding:5px 8px}
 #district24 .pair30{grid-template-columns:1fr}
 #district24 .pair30 canvas{max-height:18vh}
}
`;
