// Homestead One. Accepted lunar excursion time powers everything in the
// settlement. No render, preview, storage call or closed tab advances it. MIT.
import {create21,action21,step21,context21,closeEnough21} from './moon21.js';
import {BOOT,CAR,KIT,barrier,distance,height21,occupy23,clamp} from './moon21-world.js';
import {act23,can23,create23,snapshot23,step23,limits23} from './hab23.js';
import {contact23} from './hab23-freight.js';
import {yard23,clear23,pad23,solids23} from './yard23.js';
import {dimensions23 as D,stations23,toSite23,walk23,transit23} from './quarters23-walk.js';
import {words23} from './cabin-ui23-words.js';
import {locale} from './i18n/registry.js';
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const IDLE={vx:0,vy:0,vz:0,stride:0,heldJump:false,thrust:0,grounded:true};
const nextStations=['console','window','storage','bunk','module','lab','lock'];
function socket(h){
 return {room:Math.max(0,h.batteryWh-limits23.reserveWh-.01),used:0,
   watts:h.powered?Math.max(0,h.solarW-h.loadW):0}
}
function debit(h,outlet){
 h.batteryWh-=outlet.used;h.ledger.servedWh+=outlet.used
}
const airlock=({x,z,yaw})=>({x,z,yaw});
const receiptId=h=>[h.cargo.id,h.cargo.stage,h.work,h.expanded].join(':');
const standing=s=>s.mode==='walk'&&s.grounded&&Math.abs(s.y-height21(s.x,s.z,s.site))<.04;
const names={
 console:['Cabin console','舱内控制台','Consola'],bunk:['Bunk','卧铺','Litera'],storage:['Parts locker','备件柜','Repuestos'],
 window:['Observation port','观察窗','Ventana'],lock:['Inner hatch','内舱门','Puerta interior'],
 module:['Annex passage','附舱通道','Paso al anexo'],lab:['Field lab','研究舱','Laboratorio'],
 lander:['Cargo lander','货运着陆器','Módulo de carga'],outside:['Outer hatch','外舱门','Puerta exterior'],
 lockHelp:['Wait for pressure equalization','等待气压平衡','Espera a que se iguale la presión'],
};
const label=id=>names[id]?.[({es:2,'zh-Hans':1})[locale()]||0]||'';
function clearPath(s,door){
 const n=Math.ceil(distance(s,door)/.08);
 for(let i=1;i<=n;i++){
   const x=s.x+(door.x-s.x)*i/n,z=s.z+(door.z-s.z)*i/n;
   if(barrier(s,x,z,BOOT)!==-Infinity)return false
 }
 return true
}
function approach(h,yard){
 const p=pad23(yard,h.cargo);
 return p&&{x:p.x-2.6*Math.cos(p.yaw),z:p.z-2.6*Math.sin(p.yaw),yaw:p.yaw}
}
function footing(s,y){
 Object.assign(s,IDLE,{mode:'walk',...y})
}
// Dedicated rehearsal. Perform the same loading, survey and construction
// actions a visitor can do by hand. Never give this start to an expedition.
export function workshop23(site){
 const s=create21(site);
 const run=(n,input={})=>{for(let k=0;k<n;k++)step21(s,input,.1)};
 const use=(...ids)=>{for(const id of ids)if(!action21(s,'use')||id!==s.note)throw Error('Survey step '+id)};
 s.yaw=wrap(s.yaw-5*Math.PI/6);run(33,{forward:1});run(7);
 use('cache','deploy','drive');
 run(68,{forward:1});run(42,{brake:true});
 use('park','sample','science','solar','beacon','habitat');
 const d=yard23(s).door;
 s.yaw=Math.atan2(d.z-s.z,d.x-s.x);
 return {s,h:create23({site}),feet:null}
}
export class Station23{
 constructor(record){
   this.w=record;this.index=-1;this.reset();this.install()
 }
 flightObstacles(){
   const {s}=this;
   const objects=s.builds.map(b=>({...b,...KIT[b.id]}));
   if(s.rover)objects.push({...s.rover,r:CAR,h:1.35});
   const solids=this.obstacles?.filter(p=>!p.reserved)||[];
   return [...objects,...solids].map(p=>({x:p.x,z:p.z,r:p.r,top:p.y+p.h}))
 }
 get h(){return this.w.h}
 get s(){return this.w.s}
 get occupied(){return !!this.h&&this.h.where!=='outside'}
 reset(){
   this.pending='';this.panel=false;this.preview=null
 }
 install(){
   const s=this.s;
   this.shell=s.builds.find(v=>v.id==='habitat');
   if(!this.shell)return;
   this.yard=yard23(s);this.w.h??=create23({site:s.site});
   this.refresh()
 }
 refresh(){
   const {s,h,yard}=this;
   this.obstacles=solids23(yard,h);
   if(['queued','flight'].includes(h.cargo.stage)){
     const p=pad23(yard,{...h.cargo,...contact23(h.cargo)});
     if(p)this.obstacles.push({...p,r:2.05,h:0,reserved:true});
   }
   occupy23(s,this.obstacles);
   this.stamp=receiptId(h)
 }
 facts(){
   const {s,h,yard}=this;
   if(!h)return null;
   const f=clear23(s,yard,h),indoor=h.where==='inside',walk=standing(s);
   const nearDoor=indoor?this.w.feet.x>=-.63:
     h.where==='outside'&&walk&&f.door&&distance(s,yard.door)<3.7&&clearPath(s,yard.door);
   const delivery=approach(h,yard);
   const nearCargo=h.where==='outside'&&walk&&!!delivery&&distance(s,delivery)<=2.2;
   return {...f,nearDoor,nearCargo,delivery}
 }
 allow(id,f=this.facts()){
   const {s,h}=this;
   if(!h||!f||s.mode==='boarded')return false;
   if(['open','back','close'].includes(id))return true;
   if(id==='shift')return !!this.predict();
   if(id==='next')return h.where==='inside';
   if(id==='enter'||id==='commission'){
     if(!f.nearDoor||h.where!=='outside'||s.limit-s.elapsed<12||s.oxygen<.02||s.power<.02)return false
   }
   if(id==='exit'&&(!f.nearDoor||!f.door))return false;
   if(['claim','unload'].includes(id)&&!f.nearCargo)return false;
   if(id==='repair'&&h.where==='outside'&&!f.nearDoor)return false;
   if(id==='dispatch'&&s.limit-s.elapsed<40)return false;
   if(id==='leak'||id==='fail'){if(!this.practice)return false}
   if(id==='fail'&&can23(h,id)){
     const copy=snapshot23(h);act23(copy,'fail');
     const p=pad23(this.yard,{...copy.cargo,...contact23(copy.cargo)});
     if(!p||s.rover&&distance(p,s.rover)<3.85||!this.occupied&&distance(p,s)<2.5)return false
   }
   const clear=id==='dispatch'?f.dispatch:id==='expand'?f.annex:true;
   return can23(h,id,{clear})
 }
 // Compute the exact accepted minute on disposable stores. The player must
 // be stationary, inside a stable cabin with both hatches shut and no work
 // pending. No fast-forward over an approach, a fault or the final minute.
 predict(){
   const {s,h}=this;
   if(!this.panel||h.where!=='inside'||!h.safe||!h.powered||!h.pump||
      h.work!=='idle'||h.cycle!=='idle'||h.leak||s.limit-s.elapsed<=125||
      s.power<.12||s.oxygen<.12||s.heat>.85||['flight','queued','unloading'].includes(h.cargo.stage))return null;
   if(this.preview)return this.preview;
   const p=snapshot23(h),person={...s,rover:s.rover?{...s.rover}:null};
   for(let i=0;i<600;i++){
     const charge=socket(p);
     step23(p,.1);step21(person,{brake:true},.1,1,charge);debit(p,charge);
     if(!p.safe||!p.powered||!p.pump)return null;
   }
   if(p.ledger.breathSeconds-h.ledger.breathSeconds<59.99999)return null;
   const oxygen=v=>v.tank.o2+v.air.o2+v.chamber.o2+v.annex.o2;
   return this.preview={batteryWhDelta:p.batteryWh-h.batteryWh,
     oxygenKgDelta:oxygen(p)-oxygen(h),remaining:s.limit-s.elapsed-60}
 }
 shift(){
   const x=this.predict();if(!x)return false;
   // Reuse the same rate and the same integrators as the live frame loop.
   const end=this.s.elapsed+60;
   while(this.s.elapsed<end-1e-8&&this.s.mode!=='boarded')this.advance({},Math.min(.1,end-this.s.elapsed));
   this.preview=null;return true
 }
 station(id,desk){
   const h=this.h;
   if(id==='next'){
     this.index=(this.index+1)%nextStations.length;
     if(!h.expanded&&nextStations[this.index]==='lab')this.index++;
     id=nextStations[this.index]
   }
   const p=stations23[id];
   this.w.feet=airlock(p);this.at=id;
   if(desk){desk.lookYaw=0;desk.pitch=p.pitch}
 }
 goOutside(){
   const y=this.yard.door;this.w.feet=null;this.at=null;
   if(this.s.mode!=='boarded')footing(this.s,y);
   this.index=-1
 }
 location(){
   const {w,s,h}=this;
   if(!this.occupied)return s;
   const a=h.where==='lock'?transit23(h):w.feet;
   const p=toSite23(this.shell,a);
   // At an inclined threshold blend the actual height of the bottom step.
   if(a.y<0)p.y+=(this.yard.door.y-this.shell.y)*(-a.y/D.floor);
   return {...s,...p,yaw:wrap(p.yaw)}
 }
 command(id,desk){
   const {s,h}=this;
   if(this.pending!==id)this.pending='';
   if(!h||!this.allow(id)){this.pending='';return false}
   if(id==='open'){this.panel=true;return true}
   if(id==='close'||id==='back'){this.reset();return true}
   if(!this.panel&&!['claim','unload'].includes(id))return false;
   const warn=['escape','dispatch','leak','fail'].includes(id)||id==='trip'&&!h.tripped;
   if(warn&&!this.pending){this.pending=id;return false}
   this.pending='';this.preview=null;
   if(id==='next'){this.station(id,desk);this.panel=false;return true}
   if(id==='shift')return this.shift();
   const f=this.facts();
   if(!act23(h,id,{clear:id==='dispatch'?f.dispatch:id==='expand'?f.annex:true}))return false;
   if(id==='enter'||id==='exit'){
     footing(s,this.yard.door);
     this.w.feet=airlock(transit23(h));this.index=-1;this.at=null;
     if(desk){desk.lookYaw=0;desk.pitch=-.09}
   }
   if(id==='escape')this.goOutside();
   if(id==='fail'||this.stamp!==receiptId(h))this.refresh();
   if(['enter','exit','escape','commission','expand','unload','claim','dispatch'].includes(id))this.panel=false;
   return true
 }
 move(input,dt){
   const {feet:p,h}=this.w;
   const f=clamp(input.forward||0,-1,1),r=clamp(input.right||0,-1,1);
   const amount=input.brake?0:.94*dt/Math.max(1,Math.hypot(f,r));
   const turn=1.65*dt*clamp(input.turn||0,-1,1)+(Number.isFinite(input.snap)?input.snap:0);
   p.yaw=wrap(p.yaw+turn);
   const a=Math.cos(p.yaw),b=Math.sin(p.yaw);
   const end=walk23(p,amount*(a*f-b*r),amount*(b*f+a*r),h);
   if(turn||Math.hypot(end.x-p.x,end.z-p.z)>.00001)this.at=null;
   Object.assign(p,end)
 }
 advance(input,dt){
   const {s,h,w}=this;
   if(!h){
     if(Number.isFinite(input.snap)&&s.mode!=='rover')s.yaw=wrap(s.yaw+input.snap);
     step21(s,input,dt);return
   }
   this.preview=null;
   const indoor=this.occupied,loc=h.where,pre=s.elapsed;
   const elapsed=clamp(dt,0,Math.min(.1,s.limit-s.elapsed));
   if(!indoor&&Number.isFinite(input.snap)&&s.mode!=='rover')s.yaw=wrap(s.yaw+input.snap);
   if(loc==='inside')this.move(input,elapsed);
   const charge=socket(h);
   if(!indoor){
     step21(s,input,elapsed,0,charge);
     debit(h,charge)
   }
   // The plant needs the accepted suit interval. Indoors the suit has no
   // walking acceleration and the plant supplies oxygen only while safe.
   const active=h.work==='expand'||h.cargo.stage==='flight'||h.cargo.stage==='queued';
   const clear=active?this.facts():null;
   const before=h.ledger.breathSeconds;
   const credit=indoor?elapsed:s.elapsed-pre;
   step23(h,credit,{expansionClear:clear?.annex,landingClear:clear?.landing});
   if(indoor&&elapsed>0){
     step21(s,{brake:true},elapsed,clamp((h.ledger.breathSeconds-before)/elapsed,0,1),charge);
     debit(h,charge)
   }
   if(loc==='lock'){
     if(h.where==='outside')this.goOutside();
     else w.feet=airlock(transit23(h))
   }
   if(s.mode==='boarded'&&this.occupied){act23(h,'escape');this.goOutside()}
   if(this.stamp!==receiptId(h)){
     this.refresh();
     if(h.cargo.blocked&&h.cargo.stage==='lost'&&!this.occupied&&s.mode!=='boarded'){
       // Retrieval is the existing emergency service. Do not drop the
       // pilot into the newly recorded obstruction or grant the freight.
       const p=pad23(this.yard,h.cargo);
       if(p&&distance(p,s)<2.05+BOOT)action21(s,'recover')
     }
   }
 }
 extras(paused){
   const {s,h,yard}=this;
   if(!h)return {};
   const f=this.facts(),t=words23(locale()),p=h.cargo,preview=paused&&this.predict();
   const next=['landed','delivered','unloading'].includes(p.stage);
   const item=context21(s),priority=['rover','sample','cache','board'].includes(item)&&closeEnough21(s,item);
   const need=s.limit-s.elapsed<90||s.oxygen<.13||s.power<.13||s.heat>.9;
   const hint=next&&f.nearCargo&&!priority&&p.stage!=='unloading'?(p.stage==='landed'?'unload':'claim'):'';
   const indoor=this.occupied,showDoor=!need&&(!s.revisit||next)&&!indoor&&s.mode!=='rover';
   const target=indoor?toSite23(this.shell,stations23[this.at]||stations23.lock):showDoor?next?f.delivery:yard.door:null;
   return {hab:h,panel23:this.panel,confirm23:this.pending,allow23:id=>this.allow(id,f),
     nearDoor:f.nearDoor,nearCargo:f.nearCargo,dispatchOK:f.dispatch,expansionOK:f.annex,landedClear:f.landing,
     canShift23:!!preview,shift23:preview||undefined,target23:target,
     targetName23:indoor?label(this.at||'lock'):showDoor?label(next?'lander':'outside'):'',
     action23:hint?t[hint]:'',command23:hint,
     status23:!paused&&h.where==='lock'&&!h.powered?t.tripped:''}
 }
}
