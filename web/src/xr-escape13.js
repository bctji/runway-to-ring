// Independent sealed seat E-01. The flight core owns the motion of both
// objects. The UI accepts at most one physical release per occupied flight.
import {DT,SAS} from './core.js';
import {add,sub} from './frames.js';
import {pulse13} from './xr-touch13.js';
import {forecast14,resetWarning14} from './xr-warning14.js';

export const ESCAPE13=['Seated','Clearance','Free flight','Drogue','Main canopy','Landed','Impact'];
const CAUSE=['','Surface impact','Structure strike','Obstacle strike','Reserve exhausted','Thermal loss','Excess load','Airframe contact'];
export function cell13(core){
 const m=core?.m,addr=m?._oc_cell13?.();if(!addr)return null;
 const u=m.HEAPF64,n=addr/8, xyz=i=>[u[n+i],u[n+i+1],u[n+i+2]];
 const a={phase:u[n],cause:u[n+1],region:u[n+2],clear:!!u[n+3],age:u[n+4],
  eye:xyz(5),up:xyz(8),forward:xyz(11),local:xyz(14),
  height:u[n+17],vertical:u[n+18],speed:u[n+19],density:u[n+20],q:u[n+21],canopy:u[n+22],
  reserve:u[n+23],heat:u[n+24],impact:u[n+25],load:u[n+26],position:xyz(27),velocity:xyz(30),range:u[n+33]};
 a.terminal=a.phase>=5;
 a.status=a.cause?CAUSE[a.cause]:a.phase===2&&a.region===2?'Orbital coast':ESCAPE13[a.phase];
 return a;
}
export function cellClip13(ctx,a,b,seconds=null){
 // Sweep the pilot's own route through city geometry using two poses
 // expressed in the appropriate fixed frame at their original times.
 if(!a||!b||a.region!==b.region)return null;
 const city=ctx.cityGuard;
 const sweep=(w,p,q)=>{
   if(seconds===null)w?.senseCell?.(ctx.core,q);
   const end=seconds??0;
   return w?.cellSweep?w.cellSweep(p,q,.71,end-DT,end):w?.sweep?.(p,q,.71)??null;
 };
 if(b.region===1)return sweep(city?.world,a.local,b.local);
 if(b.region===0&&Math.min(a.height,b.height)<1600){
   const [e,n,z]=b.eye,dfw=city?.dfw;
   if(!dfw?.near?.({siteE:e,siteN:n,siteU:z,alt:b.height,tas:b.speed},1))return null;
   const world=dfw.ready();
   dfw.tracts?.prepare?.(a.eye,b.eye,1.5);
   return sweep(world,a.eye,b.eye);
 }
 return null;
}
const signature=a=>'E-01 · P1 · ECI m '+a.position.map(v=>v.toFixed(2)).join(' ')+' · m/s '+a.velocity.map(v=>v.toFixed(2)).join(' ');
export class Escape13 {
 constructor(ctx){this.ctx=ctx;this.clear();}
 clear(){
  this.recovery14=null;this.notice14='';this.advice14=null;this.walkTime14=0;
  this.retryId=null;this.wasEquipped=false;this.current=null;this.active=false;this.debt=0;this.finishAt=0;
  this.saved=false;this.history=[];this.terminal=false;this.peakBoost=0;this.peakSeen=false;
 }
 mark(kind,line){
  const {blackbox,core}=this.ctx,tape=blackbox?.tape;
  const entry={tick:Math.round(core.s.t/DT),type:kind,detail:line};
  if(this.current)Object.assign(entry,{age:this.current.age,region:this.current.region,height:this.current.height,
      speed:this.current.speed,vertical:this.current.vertical,density:this.current.density,range:this.current.range,
      phase:this.current.phase,clear:this.current.clear,position:this.current.position,velocity:this.current.velocity});
  this.history.push(entry);
  if(tape?.enabled&&!tape.sealed)tape.event(kind,line);
 }
 launch(xr,now){
  const ctx=this.ctx,{core:c,input,cityGuard:city}=ctx;
  if(this.active||!xr.active||xr.menu||xr.foot||xr.review?.active||ctx.moon19?.m?.owns||xr.liveView!=='cockpit'||
    c.s.crashed||city?.hit||ctx.state.held||ctx.state.whole===false)return false;
  const tape=ctx.blackbox?.tape;
  if(tape?.recording?.())tape.before(c);
  this.history=[];
  this.mark('Escape request','Pilot 1 · physical handle');
  // Re-evaluate at release. A hand can have reached the loop many ticks
  // earlier. A missing forecast still permits a deliberate pull.
  const a=this.advice14=forecast14(ctx);
  const at=a.level!=='limited'&&Number.isFinite(a.seconds)?' · '+a.seconds.toFixed(2)+' s':'';
  this.mark('Escape forecast',a.label+at+' · '+a.detail);
  if(a.level==='danger'||a.level==='caution')
    this.mark('Manual override','Pilot continued the pull · '+a.label);
  resetWarning14(xr);
  if(!c.m?._oc_escape13?.()){
    this.mark('Escape refused','Release path unavailable');
    xr.message('Escape unavailable · Check docking attachment',now);return false;
  }
  c.read();
  this.current=cell13(c);this.active=true;this.terminal=false;this.debt=0;
  this.mark('Separation',signature(this.current));
  if(tape?.enabled)tape.separatedAt13=Math.round(c.s.t/DT);
  if(ctx.cinema?.recorder)ctx.cinema.recorder.separatedAt13=c.s.t;
  this.wasEquipped=!!c.systems;
  this.retryId=ctx.equipment?.scenario?'reset':ctx.direct07?.active?(ctx.direct07.initial==='transfer'?'guide-orbit':'guide-start'):ctx.sonic?.active?'sonic':'reset';
  if(ctx.sonic?.active)ctx.sonic.stop(ctx);
  if(ctx.direct07?.active)ctx.direct07.leave(ctx);
  if(ctx.loopPractice)ctx.loopPractice.aborted=true;
  // A crew already in charge and independent collision protection may
  // continue. The pilot never controls the unoccupied craft.
  xr.cancelViewPress();xr.touch.cancel(xr);
  for(const side of ['left','right'])pulse13(xr[side],.74,120);
  xr.neutral();
  Object.assign(input.hands,{pitch:0,roll:0,yaw:0,tx:0,ty:0,tz:0,gear:!!c.s.gear,
      brake:+!!(c.s.onGround||c.deck?.onDeck),throttle:c.s.sas===SAS.deck?.5:0});
  this.abandoned={...input.hands};
  c.controls(this.abandoned);
  ctx.state.debt=0;ctx.state.view=0;
  ctx.sound?.cue?.('release');
  ctx.sound?.cue?.('thump',{from:112,to:36,seconds:.36,strength:.7});
  ctx.sound?.cue?.('hiss',{strength:.68,seconds:.73});
  xr.message('E-01 · Separated',now);
  return true;
 }
 pose(){
   const {eye,up,forward}=this.current;
   return {eye,target:add(eye,forward),up};
 }
 save(){
   const tape=this.ctx.blackbox?.tape;
   if(this.saved||!this.active||!tape?.enabled||!tape.count)return;
   this.saved=true;
   // A vehicle recorder can be sealed before the cell descends. Its final
   // flight tick remains intact. Preserve later pilot events in a separately
   // named bookmark without inventing any missing flight data.
   const clip=tape.snapshot('Bookmark');
   if(clip){
     clip.title='E-01 · '+this.current.status;
     clip.escape13={version:1,frame:'ECI',occupant:1,cell:1,forecast:this.advice14,events:this.history.map(e=>({...e}))};
     this.ctx.blackbox.add?.(clip);
   }
 }
 step(xr,dt,now){
   if(!this.active||this.terminal||xr.menu||!(dt>0))return;
   const ctx=this.ctx,{core:c,input,cityGuard:city}=ctx;
   this.debt=Math.min(this.debt+dt,.25);
   while(this.debt+1e-10>=DT&&!this.terminal){
     this.debt-=DT;
     const prior=this.current,oldTime=c.s.t;
     // Some coast and distant flight paths step directly from the last
     // latched controls. Remove the pilot demand on every physical tick.
     this.abandoned.throttle=c.s.sas===SAS.deck?.5:0;
     if(city?.centred)city.centred=false;
     c.controls(this.abandoned);
     if(!city?.hit&&!c.s.crashed&&city?.step)city.step(c,this.abandoned,1);
     if(city?.hit&&!c.s.crashed){
       c.m._oc_abandoned_hit13(c.s.ringRange<6200?1:0);c.read();
       ctx.blackbox?.tape?.impact?.(city.hit);
     }
     if(c.s.t===oldTime)c.step(1);
     let q=cell13(c);
     if(!q){this.clear();return;}
     const hit=cellClip13(ctx,prior,q);
     if(hit){
       c.m._oc_cell_blocked13(Math.max(0,Math.min(1,hit.fraction??0)),...(q.region===1?sub(q.local,prior.local):sub(q.eye,prior.eye)));
       q=cell13(c);
       this.current=q;
       this.mark('Obstacle contact',[hit.zone,hit.object,hit.id].filter(Boolean).join(' · ')||'Local geometry');
     }
     this.current=q;
     if(q.age<=.22+1e-8)this.peakBoost=Math.max(this.peakBoost,q.load);
     if(prior.age<.22&&q.age>=.22)
        this.mark('Boost complete',this.peakBoost.toFixed(1)+' g peak · '+q.vertical.toFixed(1)+' m/s vertical');
     if(!this.peakSeen&&q.region!==2&&prior.region===q.region&&prior.vertical>0&&q.vertical<=0&&!q.terminal){
        this.peakSeen=true;
        this.mark('Top of climb',q.height.toFixed(1)+' m above '+(q.region===1?'Ring floor':'ground'));
     }
     if(q.clear&&!prior.clear)this.mark('Clearance','Rescue cell clear of launch mount');
     if(q.phase!==prior.phase){
       this.mark('Rescue cell',q.status+' · '+q.height.toFixed(1)+' m · '+q.speed.toFixed(1)+(q.density>1e-6?' m/s through air':' m/s relative to rotating frame'));
       if(q.phase===3||q.phase===4){
         ctx.sound?.cue?.('hiss',{strength:.52,seconds:q.phase===3?.4:1.3});
         ctx.sound?.cue?.('thump',{strength:.42,seconds:.19});
         pulse13(xr.left,.25,48);pulse13(xr.right,.25,48);
       }
     }
     if(q.terminal){
       this.terminal=true;this.finishAt=now;
       const contact=q.phase===5||q.cause===1?' · '+q.impact.toFixed(1)+' m/s contact':'';
       this.mark('Pilot outcome',q.status+contact+' · Hull '+(c.s.crashed?'lost':'separate'));
       ctx.sound?.cue?.('thump',{strength:q.phase===5?.28:.72,seconds:.32});
       this.save();
     }
   }
 }
}
