// One shutter, three read-only world observers and an explicit hand-off to
// a verified autonomous save. A JPEG alone never authorizes a time jump.
import {onChange} from './i18n/registry.js';
import {w29 as w,location29} from './words29.js';
import {words28} from './words28.js';
import {flat28,leftEye28} from './camera28.js';
import {newId28,LIMIT28} from './shelf28.js';
import {inSeat} from './xr-seat.js';
import {DistrictView24} from './district24-view.js';
import {HomeTrail29,RoomMemory29,validHome29} from './memory29-district.js';
import {MoonMemory29,validMoon29,captureMoon29} from './memory29-moon.js';
import {WorldView29,validWorld29,captureWorld29} from './memory29-world.js';

let installed;
const moon=c=>!!(c.moon21?.active||c.pilot22?.active||c.moon19?.m?.owns);
const identity=c=>moon(c)?c.moon21?.active?'surface':c.pilot22?.active?'descent':'moon':c.walk?.v?.on?'walk':'flight';
const allowed=m=>m?.kind==='district'?validHome29(m):m?.kind==='moon'?validMoon29(m):validWorld29(m);
const stamp=(id,m)=>{
 // Bind the optional side record to this specific print, including poses.
 const str=id+JSON.stringify(m);let n=5381;
 for(let i=0;i<str.length;i++)n=Math.imul(33,n)^str.charCodeAt(i);
 return n>>>0
};
export function badge29(id,m){
 const {v,kind,frame,site,mode,view,scope}=m;
 const lead=kind==='world'?m.history?m.t-m.history.samples[0].values[0]:0:
   kind==='moon'?Math.max(0,-(m.film[0]?.[0]||0)):m.rows.at(-1).s.time-m.rows[0].s.time;
 return {v,kind,frame,site,mode,view,scope,lead,sum:stamp(id,m)}
}
export function verifiedPhoto29(row,m){
 try{
   const tag=row?.memory;
   return row.kind==='photo'&&tag?.v===1&&m?.v===1&&m.kind===tag.kind&&
     ['site','mode','frame','view','scope'].every(k=>tag[k]===m[k])&&allowed(m)&&tag.sum===stamp(row.id,m)
 }catch{return false}
}
export function earlyKeys29(e){
 const q=installed,h=q?.h,c=q?.ctx;
 if(!q||c.pilotHost30?.running||c.xr?.active||e.target?.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.nodeName)||
    e.ctrlKey||e.metaKey||e.altKey)return;
 const code=e.code,down=e.type==='keydown',v=q.viewer;
 if(v?.scene.valid30){
   const act={KeyV:'camera',KeyF:'source',KeyL:'speed',Comma:'prev',Period:'next'}[code];
   if(act){e.preventDefault();e.stopImmediatePropagation();if(down)h.act('p30-'+act);return}
 }
 const op=v?({KeyT:'toggle',KeyB:'leave',Escape:'leave',KeyG:'leave',KeyR:'restart',KeyH:'hide',Space:'play',Enter:'stay'})[code]:
   code==='F8'?'shutter':h.active&&h.area.pc&&!h.paused&&h.area.s.desktop.app==='album'&&code==='KeyG'?'pc':'';
 if(!op||op==='shutter'&&!h.active&&!q.eligible())return;
 e.preventDefault();e.stopImmediatePropagation();
 if(e.repeat)return;
 if(op==='toggle'){
   if(down){v.peekTime=performance.now();q.hold(true)}
   else if(performance.now()-v.peekTime>=340)q.hold(false);
   else v.holding=null;
   return
 }
 if(down){
   if(op==='shutter')q.take();
   else h.act(op==='hide'?op:'m29-'+op)
 }
}
export class Memories29{
 constructor(ctx){
   this.ctx=ctx;this.h=ctx.home24;this.trail=new HomeTrail29();
   this.resetPages();this.epoch=0;this.viewer=null;this.requested=null;this.staged=false
 }
 get b(){return this.ctx.ferry27?.branch}
 get a(){return this.h.album}
 get row(){return this.a.row('photo')}
 install(params){
   installed=this;
   const button=document.getElementById('memories-intro');
   button.onclick=()=>{
     if(this.h.active||this.ctx.walk?.v?.on||this.ctx.ferry27?.active)return;
     this.staged=true;
     if(!this.h.open('resume',true,null,true)){this.staged=false;return}
     this.h.through26=true;this.a.open('photo')
   };
   const shutter=this.button=document.createElement('button');
   shutter.type='button';shutter.id='shutter29';shutter.hidden=true;
   shutter.setAttribute('data-i18n-skip','');
   shutter.onclick=()=>{shutter.blur();this.take()};
   shutter.onpointerdown=e=>e.stopPropagation();
   document.body.append(shutter);
   const label=()=>{
     button.lastChild.textContent=w('title');button.hidden=false;
     shutter.title=shutter.ariaLabel=w('camera')+' · F8';
     shutter.innerHTML='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2 7h5l2-3h6l2 3h5v13H2Z"/><circle cx="12" cy="13" r="4"/></svg><span>F8</span>'
   };
   onChange(label);label();
   if(params.has('memories')&&[...params.keys()].every(k=>['memories','lang','vr','q','date','labels','res','world'].includes(k)))button.onclick()
 }
 entered(){this.requested=null;this.trail.clear();this.resetPages();this.epoch++}
 closed(){
   this.epoch++;this.staged=false;this.pending=false;this.pc=false;this.trail.clear();
   if(this.viewer)this.release()
 }
 resetPages(){
   this.page='';this.issue='';this.ask='';this.photoId='';this.points=[];this.list=[];this.slot=0;this.name=0;this.customName=null;this.editing=false;this.choice=0
 }
 eligible(){
   const c=this.ctx;
   return !this.viewer&&!this.h.active&&!this.b?.active&&!c.service25?.active&&!c.advice25?.active&&
    !c.cinema?.playing&&!c.xr?.review?.active&&!c.xr?.overlay25&&!c.port17?.d?.open&&!c.xr?.escape?.active&&
    !(identity(c)==='moon'&&(c.moon19.lab22||c.moon19.m.camera==='chart'))&&
    !document.hidden&&c.state.whole&&!c.state.held&&
    (moon(c)||c.walk?.v?.on||!c.front?.first&&!document.getElementById('help')?.classList.contains('shown'))
 }
 refresh(now){
   if(!this.button)return;
   if(this.requested&&(performance.now()-this.requested.time>1300||!this.eligible()))this.requested=null;
   const {ctx:c}=this;
   const hide=c.xr?.active||this.h.active||c.front?.bare||document.body.classList.contains('clear')||
    c.pilot22?.active&&c.pilot22.paused||c.moon21?.active&&c.moon21.paused||
    !this.eligible()||!!document.querySelector('dialog[open]');
   if(this.button.hidden!==hide)this.button.hidden=hide;
   if(hide)return;
   const show=performance.now()<this.a.until&&this.a.alert;
   const message=show?this.a.alert==='shot'&&this.row?.memory?w('saved'):words28(show):'F8';
   if(this.message!==message){this.button.lastChild.textContent=message;this.message=message}
 }
 controller(x){
   const l=x.left,r=x.right;
   // Reserve the *whole* index stroke, including partial analog pressure
   // before the digital edge. Never turn a shutter release into an EVA jet.
   const pressure=h=>h?.source?.gamepad?.buttons?.[0]?.value??0;
   const down=l?.trigger||pressure(l)>.08;
   const ready=l&&r&&l.ray&&r.ray&&x.origin&&x.pose&&x.session?.visibilityState==='visible'&&
     !x.exiting&&!x.pose.emulatedPosition&&!x.overlay25&&!x.menu&&!this.h.active&&this.eligible();
   if(l&&!down)this.latched=null;
   if(!ready||this.right!==r.source||this.owner!==identity(this.ctx)){
     this.awaitEdge=false;this.armed=false
   }
   if(l&&this.latched===l.source){
     if(this.awaitEdge&&l.trigger){this.awaitEdge=false;this.take()}
     l.photo29=true;l.trigger=false;return
   }
   if(!ready)return;
   const raised=l.pos[1]>inSeat(x.pose.transform,x.origin).pos[1]+.035;
   const clean=h=>!h.rawSqueeze&&!h.primary&&!h.secondary&&!h.thumb&&Math.hypot(...h.axes)<.16;
   const held=this.armed===l.source&&this.right===r.source&&clean(l)&&clean(r)&&!r.trigger;
   if(!down){this.armed=clean(l)&&clean(r)&&!r.trigger&&pressure(r)<=.08&&l.source;this.owner=identity(this.ctx);this.right=r.source;return}
   this.armed=false;
   if(held&&raised&&pressure(r)<=.08){
     this.latched=l.source;this.awaitEdge=!l.trigger;
     if(l.trigger)this.take();
     l.photo29=true;l.trigger=false
   }
 }
 take(){
   const a=this.a;
   if(this.h.active)return !this.viewer&&!this.h.paused&&a.shutter();
   if(!this.eligible()||this.requested||a.busy||a.opening)return false;
   if(a.photos.length>=LIMIT28.photo){a.flash('full');return false}
   this.requested={time:performance.now(),where:identity(this.ctx)};
   return true
 }
 captureHome(id,camera){
   try{
     if(this.ctx.ferry27?.feed)return captureWorld29(this.ctx,camera);
     const m=this.trail.capture(this.h,camera);
     return validHome29(m)?m:null
   }catch{return null}
 }
 label(m,id){return badge29(id,m)}
 expose(renderer,camera,walk=null,v=null,draw=null){
   const c=this.ctx,a=this.a,request=this.requested;this.requested=null;
   if(!request||request.where!==identity(c)||!this.eligible()||a.busy)return;
   const now=Date.now(),seconds=c.core.s.t,id=newId28();
   let memory;
   try{memory=moon(c)?captureMoon29(c):captureWorld29(c,camera,walk)}catch{}
   const tag=memory?badge29(id,memory):null;
   const name=(location29(tag)||w('album'))+' · '+String(a.book.serial+1).padStart(2,'0');
   a.task(async()=>{
     const blob=await (v?leftEye28(renderer,v,draw):flat28(renderer));
     // Web 28 keeps a two-room print index. Physical location is in the
     // independent observer record. A legacy reader can still hang the JPEG.
     const row={id,kind:'photo',created:now,seconds:memory?.kind==='moon'?memory.seconds:seconds,site:'riviera',name,view:tag?.mode||tag?.kind,
       eye:v?'left':'screen',bytes:blob.size,memory:tag};
     return a.commit({op:'add',id,row,data:blob,memory},'shot')
   })
 }
 show(page){
   this.issue='';this.page=page;this.ask='';this.editing=false;this.h.tab='memory29';this.h.note='';
   if(page==='slots'){
     const id=this.list[this.slot]?.id;
     this.list=this.b.slots();this.slot=Math.max(0,this.list.findIndex(r=>r.id===id))
   }
   if(page==='info'){
     this.points=this.b.points(this.row);this.photoId=this.row?.id;
     this.choice=0
   }
   if(page==='branch'){
     const used=this.b.slots().map(k=>k.name);
     this.customName=null;this.name=0;while(this.name<5&&used.includes(w('name'+this.name)))this.name++;
   }
 }
 get title(){return this.customName||w('name'+this.name)}
 custom(name){
   if(!this.editing||this.page!=='branch'||!this.h.paused||this.b.active)return;
   const clean=name.trim();
   if(!clean||[...clean].length>36||clean.length>48||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(clean)||
     this.b.slots().some(s=>s.name===clean)){this.issue='badName';return}
   this.issue='';this.customName=clean;this.editing=false
 }
 command(id){
   const h=this.h,b=this.b,v=this.viewer;
   const op=id.startsWith('m29-')?id.slice(4):'';
   if(v){
     if(['leave','enter','center','audio'].includes(id))return false;
     if(['menu','resume','a28-open'].includes(id)||op==='leave'){this.leave();return true}
     if(id==='hide'){h.hidden=!h.hidden;return true}
     if(v.suspended){if(op==='toggle'||op==='play'||op==='continue'){v.suspended=false;h.resume()}return true}
     if(op==='toggle')this.toggle();
     if(op==='play'&&v.then){
       if(v.at>=v.scene.duration)v.at=0;
       v.playing=!v.playing
     }
     if(op==='restart'||op==='mark'){
       v.holding=null;v.then=true;v.at=op==='mark'?v.scene.mark:0;v.playing=op==='restart'&&v.scene.duration>0
     }
     if(op==='stay'&&this.canStay()){
       if(v.scene.enter()){
         this.release();this.staged=this.pc=false;this.trail.clear();h.keep();h.resume()
       }else this.issue='blocked'
     }
     return true
   }
   if(!op){
     if(this.pending){if(id==='resume'){this.pending=false;this.epoch++}else return true}
     if(id==='resume'&&this.pc){if(h.area.home&&h.area.actions().includes('pc'))h.area.focus='pc';this.pc=false}
     if(id==='resume'||id==='hide'||id==='a28-take')this.staged=false;
     if(id.startsWith('a28-')&&h.tab==='memory29'&&id==='a28-enlarge'){
        this.a.open('photo');this.a.large=true;return true
     }
     return false
   }
   if(op==='pc'&&h.area.pc&&h.area.s.desktop.app==='album'&&!b.active){
     h.area.focus='walk';this.pc=true;this.a.open('photo');return true
   }
   if(!h.paused||this.pending||this.a.busy)return true;
   if(op==='original'&&b.active){
     if(!b.original())this.issue=b.issue;return true
   }
   if(op==='slots'){this.show('slots');return true}
   if(op==='back'){
     if(b.active)h.tab='dispatch27';
     else this.a.open('photo');
     this.resetPages();return true
   }
   if(this.page==='slots'&&h.tab==='memory29'){
     const s=this.list[this.slot];
     if(!s)return true;
     if(op==='previous'||op==='next')this.slot=(this.slot+this.list.length+(op==='previous'?-1:1))%this.list.length;
     if(op==='remove'&&b.active?.id!==s.id)this.ask=s.id;
     if(op==='cancel')this.ask='';
     if(op==='confirm'&&this.ask===s.id){
       if(!b.remove(s.id,true,s.serial))this.issue=b.issue;
       else this.show('slots')
     }
     if(op==='resume'&&!b.resume(s.id,s.serial))this.issue=b.issue;
     return true
   }
   if(b.active||this.a.blocked)return true;
   if(op==='film'){this.a.open('photo');this.a.revisit();return true}
   if(op==='open'){this.show('info');return true}
   if(h.tab!=='memory29'||this.row?.id!==this.photoId)return true;
   if(op==='visit'||op==='relive'){this.begin(op==='relive');return true}
   if(op==='branch'&&this.points.length)this.show('branch');
   if(this.page==='branch'){
     if(op==='choice')this.choice=(this.choice+1)%this.points.length;
     if(op==='type')this.editing=true;
     if(op==='cancel'){this.editing=false;this.issue=''}
     if(op==='name'){this.customName=null;this.name=(this.name+1)%6}
     if(op==='start'&&this.points.length&&!b.start(this.row,this.points[this.choice].key,this.title))this.issue=b.issue
   }
   return true
 }
 async begin(then){
   const row=this.row,h=this.h,c=this.ctx,epoch=++this.epoch;
   if(!row?.memory||this.pending)return;
   this.pending=true;this.issue='';let scene;
   const valid=()=>epoch===this.epoch&&h.active&&h.paused&&this.page==='info'&&
     h.tab==='memory29'&&this.row?.id===row.id&&!document.hidden&&!this.b.active;
   try{
     const m=await this.a.library.memory(row.id);
     if(!valid())return;
     if(!verifiedPhoto29(row,m))throw Error('invalid');
     if(m.kind==='district'){
       scene=new RoomMemory29(h,m);
       await scene.prepare(row)
     }else scene=m.kind==='moon'?new MoonMemory29(c,m):new WorldView29(c,m);
     if(!valid())return;
     if(!then&&scene.available===false)throw Error('unavailableNow');
     h.quiet();
     this.viewer={then,scene,row,kind:m.kind,at:then?0:scene.mark,playing:then&&scene.duration>0,
       yaw:0,pitch:0,suspended:false,priorHidden:h.hidden,dt:0};
     h.hidden=false;scene=null;h.resume()
   }catch(e){if(valid())this.issue=e.message==='unavailableNow'?'unavailableNow':'invalid'}
   finally{scene?.dispose();if(epoch===this.epoch)this.pending=false}
 }
 canStay(){const v=this.viewer;return v?.kind==='district'&&v.scene.stay30!==false&&!v.then&&!v.holding&&!this.ctx.ferry27?.gate&&
   !this.h.area.inLift&&!this.h.area.sleeping&&!v.scene.area.inLift&&!v.scene.area.sleeping}
 release(){
   const v=this.viewer;if(!v)return;
   this.viewer=null;this.h.hidden=v.priorHidden;this.h.ui?.reset();this.issue='';
   v.render?.dispose();v.scene.dispose();this.ctx.state.cut=true
 }
 leave(){
   this.release();this.h.paused=true;
   if(this.row?.id===this.photoId)this.show('info');else this.a.open('photo')
 }
 suspend(){
   this.requested=null;this.armed=this.awaitEdge=false;
   if(this.viewer){
     this.hold(false);this.viewer.controls30=false;this.viewer.suspended=true;this.viewer.playing=false;this.viewer.dt=0;
     this.h.hidden=false;this.viewer.scene.quiet?.()
   }
 }
 hold(down){
   const v=this.viewer;if(!v||v.suspended)return;
   if(down){
     if(v.holding)return;
     const prior={then:v.then,playing:v.playing};
     if(this.toggle())v.holding=prior
   }else if(v.holding){Object.assign(v,v.holding);v.holding=null;this.issue=''}
 }
 toggle(){
   const v=this.viewer;if(!v||v.suspended)return false;
   if(v.scene.canCompare&&!v.scene.canCompare(!v.then)){this.issue='blocked';return false}
   if(v.then&&v.scene.available===false){this.issue='unavailableNow';return false}
   v.holding=null;v.then=!v.then;v.playing=false;this.issue='';
   return true
 }
 advance(dt,input){
   const v=this.viewer;
   if(!v)return;
   v.dt=0;
   if(v.suspended||v.controls30||this.h.paused||input.paused)return;
   dt=Math.min(.12,Math.max(0,dt));v.dt=dt;
   if(v.then&&v.playing){
     v.at=Math.min(v.scene.duration,v.at+dt*(v.rate30||1));
     if(v.at>=v.scene.duration)v.playing=false
   }
   if(v.kind==='district'){
     if(input.snap||input.tilt||input.turn||input.look||input.forward||input.right)v.scene.move(dt,input,v.then)
   }else{
     v.yaw+=1.8*dt*(input.turn||0)+(input.snap||0);
     v.pitch=Math.max(-1.46,Math.min(1.46,v.pitch+1.4*dt*(input.look||0)+(input.tilt||0)))
   }
 }
 draw(now,drawFrame){
   const v=this.viewer,h=this.h;
   if(v.kind==='district'){
     v.render??=new DistrictView24(this.ctx);
     const host=v.scene.frame(v,v.suspended?0:v.dt);
     host.hidden=h.hidden;host.paused=false;
     const rail=this.ctx.ring.open.line26,service=rail?.service;
     try{
       if(v.then&&v.scene.traffic){
         const rec=host.record29;
         rec.fleet=v.scene.traffic.present(true,rec.clock.t);
         rec.fleet.ships=rec.ships
       }
       v.render.draw(host,h.lastInput,now/1000,h.details())
     }finally{if(rail)rail.service=service}
   }else{
     h.ui.draw(h,this.ctx.camera,now,h.details());
     if(v.kind==='moon'){
       if(!v.scene.draw(v.then,v,now)){
         v.then=true;v.playing=false;this.issue='unavailableNow';v.scene.draw(true,v,now)
       }
     }else v.scene.draw({...v,now},drawFrame)
   }
 }
}
