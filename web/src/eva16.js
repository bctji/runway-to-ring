// One equipment controller for the native on-foot branch. Rendering the
// second eye or opening a menu never advances the pack. MIT.
import {EvaCore16} from './eva-core16.js';
import {EvaRoute16} from './eva-route16.js';
import {deckBody16,aim16,closest16,avoid16,post16,lineBlocked16,routes16,destination16,far16} from './eva-world16.js';
import {add,sub,length,unit,scale,dot,cross} from './frames.js';
import {spinward,outward,wrapPi,RF,inHall} from './walk-math.js';
import {WHERE} from './walk-core.js';
import {local,HALL} from './visit-plan.js';
import {DT} from './core.js';

const names=['Assisted','Sport','Direct'];
const angular=(o,dir)=>Math.atan2(dot(o.right,dir),dot(o.fwd,dir))*180/Math.PI;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function vacant(w){
 const v=local(w);
 return !inHall(w.s,w.c)&&!(Math.abs(v.x)<HALL.x+.6&&v.z>HALL.front-.5&&v.z<HALL.back+.5);
}
export class Suit16 {
 constructor(ctx,v,visit,transit,retry){
   this.ctx=ctx;this.v=v;this.visit=visit;this.transit=transit;this.retry=retry;
   this.pack=new EvaCore16(v.core);this.director=new EvaRoute16();
   this.protect=true;this.law=0;this.index=0;this.frame=0;this.tape=new Array(15000);
   this.reset();
 }
 get active(){return this.pack.o.active;}
 get available(){
   const v=this.v,w=v.core.o;
   return !!(v.on&&!v.ctx26?.ferry27?.gate&&!v.ctx26?.ferry27?.branch?.active&&!v.ctx26?.journey26?.busy&&!v.ctx26?.home24?.active&&!v.rescue14&&!v.earth14&&w.open&&w.where===WHERE.floor&&!w.aboard&&!this.transit?.active);
 }
 get canArm(){
   const v=this.v,w=v.core.o;
   return this.available&&!this.active&&!this.visit?.trip&&!v.readingOn&&!v.reading&&!v.down&&w.ground>.5&&!w.wading&&!w.climbing&&vacant(w);
 }
 reset(){
   this.pack.read();this.neutral();this.stop();this.index=0;this.frame=0;this.shot=null;this.pin=null;
   this.previous=null;this.notice='';this.noticeUntil=0;this.previewKey='';this.blocked=null;this.snag=false;
   this.tape.fill(null);this.saved=null;this.ctx.traffic15&&(this.ctx.traffic15.walker16=null);
 }
 stop(){this.locked=null;this.director.stop();this.guide=null;this.assist=false;}
 neutral(){this.cmd={};this.hit=null;this.edge={};}
 tell(text,seconds=3){this.notice=text;this.noticeUntil=this.ctx.core.s.t+seconds;return text;}
 target(){return this.locked??destination16(this.index,this.pack.o,this.v.core.o);}
 action(id){
   const {ctx,pack,v}=this,o=pack.o;
   if(!this.available)return 'Step onto the open Ring';
   if(id==='arm'){
     if(!this.canArm)return this.tell('Stand still on clear, dry ground');
     v.arrival?.stop();
     if(!pack.arm(v.look.heading,this.law))return this.tell('Clear the ladder or doorway and stop');
     this.neutral();this.stop();this.previous=null;this.shot=this.pin=null;
     this.v.warp=1;this.v.down=null;this.v.pressed.clear();this.v.wind=null;
     this.v.prev=this.v.cur={...v.core.o};if(this.index===0&&far16(pack.o))this.index=2;
     this.ctx.cityGuard.world.senseCell(ctx.core,pack.o.p);
     return this.tell('Armed · Ready for flight');
   }
   if(id==='retry'&&o.failed){
     this.saved=this.recording();const last=this.saved;this.retry();this.saved=last;
     return this.tell('New practice · pack replenished');
   }
   if(id==='law'){
     if(this.assist)this.stop();
     this.law=(this.law+1)%3;
     return this.tell(names[this.law]+' control');
   }
   if(id==='guard'){this.protect=!this.protect;return this.tell(this.protect?'Guard armed':'Guard off · contact active');}
   if(id==='prev'||id==='next'){
     if(this.assist)return this.tell('Disengage assist first');
     this.stop();this.index=(this.index+(id==='next'?1:-1)+routes16.length)%routes16.length;
     return this.tell(this.target().name);
   }
   if(!o.active)return this.tell('Arm the pack first');
   if(o.failed)return this.tell('Flight ended · Retry at ladder');
   if(id==='stow'){
     if(this.shot||o.line)return this.tell('Release line first');
     const heading=Math.atan2(o.fwd[1],dot(o.fwd,spinward(o.s/RF)));
     if(!pack.stow())return this.tell('Land upright and let the jets settle');
     this.stop();this.neutral();this.previous=null;this.pin=null;
     if(ctx.traffic15)ctx.traffic15.walker16=null;
     v.prev=v.cur={...v.core.o};v.look={heading,pitch:0};v.lean=null;v.pressed.clear();
     return this.tell('Pack stowed · walking');
   }
   if(id==='release'){
     this.shot=null;this.edge.bolt=null;this.edge.cut=true;
     return this.tell('Release on resume');
   }
   if(id==='assist'||id==='target'){
     if(this.assist||id==='target'&&this.director.active){
       this.stop();return this.tell('Your controls');
     }
     if(!o.grounded)return this.tell('Land and settle to start a route');
     if(this.shot||o.line)return this.tell('Release the line first');
     const d=this.target(),t=ctx.core.s.t;
     this.stop();
     if(!d.mode&&far16(o)!==far16(d))return this.tell('Choose Across for the far side');
     if(d.mode&&(Math.abs(o.c-d.c)>10||Math.abs(wrapPi((o.s-d.s)/RF+Math.PI)*RF)>10))return this.tell(far16(o)?'Hop to the far terrace first':'Hop to Launch terrace first');
     if(!this.director.start(o,d,t))return this.tell(this.director.reason||'Route unavailable');
     this.locked=d;this.guide=this.director.guide(o,t);this.assist=id==='assist';
     return this.tell((this.assist?'Auto · ':'Director · ')+d.name);
   }
   return '';
 }
 control(cmd={}){
   if(!this.active||this.pack.o.failed)return;
   this.cmd=cmd;
   this.hit=!this.pack.o.broken&&!this.pack.o.line&&!this.shot?aim16(this.pack.o,cmd.ray,this.ctx.cityGuard.world):null;
   if(cmd.cut){this.edge.cut=true;this.shot=null;this.edge.bolt=null;}
   if(cmd.fire&&!this.edge.cut&&!this.shot&&!this.pack.o.line){
     if(this.pack.o.broken)this.tell('Line broken · return for service');
     else if(this.hit&&!this.hit.blocked)this.edge.bolt=this.hit;
     else this.tell(this.hit?'Line blocked or beyond 35 m':'Aim at a gold anchor',1.4);
   }
 }
 // Isolated estimate. Opening a panel can never move or debit the active flight.
 estimate(o,dst){
   if(!o.active||!o.grounded||this.guide||o.failed||o.line||this.shot)return {};
   const key=[this.index,o.s,o.c,o.fuel,o.maxAccel,Math.floor(o.air),Math.round(o.charge*100)].join('/');
   if(key===this.previewKey)return this.preview;
   this.previewKey=key;
   if(!dst.mode&&far16(o)!==far16(dst))return this.preview={planNote:'Choose Across from a terrace',planBlocked:true};
   const q=new EvaRoute16(),ok=q.start(o,dst,this.ctx.core.s.t);
   let planNote=q.reason,planBlocked=!ok;
   if(dst.mode&&!ok&&q.reason.includes('terrace'))planNote=far16(o)?'Fly to Far terrace first':'Fly to Launch terrace first';
   if(ok){
     const est=q.estimate;
     let home='';
     if(dst.mode||far16(o)&&this.index===2){
       // Price the reverse leg with the same director and actual remaining
       // consumables. A canal visit includes a second hop to the terrace.
       const after={...o,v:[0,0,0]};
       const project=(leg,d)=>{
         after.p=d.p;after.s=d.s;after.c=d.c;
         after.air-=leg.eta;after.charge-=leg.chargeUsed;
         after.fuel-=leg.fuelKg;after.mass-=leg.fuelKg;
       };
       project(est,dst);
       const back=new EvaRoute16(),bank=this.index===2;
       let viable=true;
       if(bank){
         viable=back.start(after,routes16[6],0);
         if(viable)project(back.estimate,routes16[6]);
       }
       viable=viable&&back.start(after,destination16(5,after),0);
       home=viable?'Economy return possible':bank?'Spends return reserve':'One way on current reserves';
       planBlocked=!viable;
     }
     planNote=Math.ceil(est.eta)+' s  ·  '+est.fuelKg.toFixed(2)+' kg estimated  ·  '+est.arrivalKg.toFixed(2)+' kg left'+(home?'  ·  '+home:'');
   }
   return this.preview={planNote,planBlocked};
 }
 info(){
   const o=this.pack.o,v=this.v,w=v.core.o,t=this.ctx.core.s.t;
   const s=o.active?o.s:w.s,c=o.active?o.c:w.c,p=o.active?o.p:post16(s,c,w.h+1);
   const dst=this.target(),dir=sub(dst.p,p);
   const speed=length(o.v),velocity=-dot(o.v,outward(s/RF));
   const note=t<this.noticeUntil?this.notice:'';
   const aim=o.broken?'Line broken':o.line?o.snag?'Snag · pay out':'Tether secured':this.shot?'Hook in flight':this.hit?
     (this.hit.blocked?'Blocked':'Latch')+' · '+this.hit.range.toFixed(1)+' m':'';
   return {...this.estimate(o,dst),active:this.active,available:this.available,canArm:!!this.canArm,canTarget:!!(o.active&&!o.failed&&!o.line&&o.grounded),canStow:!!o.canStow&&!this.shot&&!o.line,
     grounded:o.grounded,failed:o.failed,law:names[this.law],protect:this.protect,guard:!!(o.guard||this.blocked),
     assist:this.assist,guided:this.director.active,route:dst.name,eta:this.guide?.eta??null,distance:length(dir),
     bearing:o.active?angular(o,dir):0,vertical:velocity,speed,height:o.active?o.h-1:w.h,
     fuel:o.fuel,air:o.air,charge:o.charge,pressure:o.pressure,heat:o.heat,thrust:o.thrust,
     line:o.line,snag:!!o.snag,tension:o.tension,aim,note,estimate:this.director.estimate,
     cue:o.failed?o.air<=0?'Suit air depleted':'Flight ended':this.blocked?'Guard · brake':o.guard?'Guard active':
         this.guide?.cue|| (o.line?'A · Cut line':o.grounded?'Ready · Lift or stow':o.h>=300?'Vacuum':'Free flight')};
 }
 step(){
   const {ctx,pack,v}=this,core=ctx.core,world=ctx.cityGuard.world,t=core.s.t,o=pack.o;
   if(!o.active||o.failed)return;
   const cmd={...this.cmd,law:this.law,protect:this.protect,cut:!!this.edge.cut,snag:this.snag};
   const input=Math.max(...['forward','side','lift','roll','pitch','yaw'].map(k=>Math.abs(cmd[k]||0)));
   if(this.assist&&(input>.18||cmd.brake||this.edge.bolt)){
     this.stop();this.tell('Your controls');
   }
   if(this.director.active){
     this.guide=this.director.guide(o,t);
     if(this.guide.failed||this.guide.done){
       const ok=this.guide.done,text=this.guide.cue;this.stop();this.tell(text);
       if(ok&&this.index===0)this.index=1;
       else if(ok&&[1,5].includes(this.index)){
          const home=far16(o)&&new EvaRoute16().start(o,destination16(5,o),t);
          this.index=far16(o)?(home?5:2):4;
          this.tell(far16(o)?home?'Economy home · side trips use reserve':'One way · stow to explore':o.fuel<2.4?'Stow and walk back to the ship':'Terrace reached',7);
       }else if(ok&&this.index===2)this.index=6;
       else if(ok&&this.index===6)this.index=5;
     }else if(this.assist){cmd.accel=this.guide.accel;cmd.align=this.guide.align;}
   }
   if(this.edge.bolt)this.shot={...this.edge.bolt,age:0};
   this.edge={};
   if(this.shot){
     const q=this.shot;
     const pos=age=>add(q.start,scale(sub(q.p,q.start),Math.min(1,age*65/q.range)));
     const last=pos(q.age);
     q.age+=DT;
     if(world.cellSweep(last,pos(q.age),.045)){
       this.shot=null;this.tell('Hook blocked');
     }else if(q.age>=q.range/65){
       if(length(sub(o.harness,q.p))<=35&&!world.cellSweep(o.harness,q.p,.045)){
         cmd.anchor=q.p;this.pin=q;this.tell('Latched · squeeze again to reel');
       }else this.tell('Hook missed');
       this.shot=null;
     }
   }
   if(cmd.cut)this.pin=null;
   this.blocked=this.protect?avoid16(o,world,pack,this.assist?this.director.plan:null,t):null;
   if(this.blocked){
     if(this.assist){this.stop();this.tell('Route blocked · braking');}
     cmd.brake=true;delete cmd.accel;delete cmd.align;
   }
   this.previous=o;
   if(o.h<130&&Math.abs(o.c)<510)v.land?.round(o.s,o.c);
   let b=pack.step(cmd);
   if(ctx.traffic15)ctx.traffic15.walker16=deckBody16(b);
   core.step(1);
   if(ctx.traffic15){
     ctx.traffic15.stationStep(core);
   }
   if(b.h<900&&Math.abs(b.c)<1200)world.senseCell(core,b.p);
   let hit=closest16(o,b,world);
   if(hit&&hit.fraction<=1){
     if(pack.block(hit.fraction*(b.hit?b.hitFraction:1))){
       b=pack.o;this.stop();this.tell('Contact · '+hit.object);
       if(ctx.traffic15)ctx.traffic15.walker16=deckBody16(b);
     }else hit=null;
   }
   this.snag=lineBlocked16(o,b,world);
   if(b.broken&&!o.broken)this.tell('Line released · overload');
   if(!b.anchor)this.pin=null;
   if(b.failed)this.stop();
   this.tape[this.frame++%this.tape.length]={tick:Math.round(core.s.t/DT),p:b.p,v:b.v,q:b.q,rate:b.omega,fraction:b.hitFraction,
     requested:[cmd.forward||0,cmd.side||0,cmd.lift||0,cmd.yaw||0,cmd.pitch||0,cmd.roll||0],jets:b.jets,thrust:b.thrust,
     propellant:b.fuel,gas:b.gas,pressure:b.pressure,suit:b.suitPa,charge:b.charge,heat:b.heat,
     anchor:b.anchor,line:b.line,tension:b.tension,guard:b.guard||!!this.blocked,hazard:this.blocked?.id,
     contact:hit?.object||b.hit||null,failed:b.failed};
 }
 recording(){const n=this.tape.length;return Array.from({length:Math.min(n,this.frame)},(_,k)=>this.tape[(Math.max(0,this.frame-n)+k)%n]);}
 pose(f){
   const a=this.previous||this.pack.o,b=this.pack.o;
   const lerp=(x,y)=>add(x,scale(sub(y,x),f));
   const fwd=unit(lerp(a.fwd,b.fwd)),right=unit(cross(fwd,lerp(a.up,b.up)));
   return {eye:lerp(a.eye,b.eye),fwd,lean:unit(cross(right,fwd)),right};
 }
}
