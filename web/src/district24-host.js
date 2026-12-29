// A station visit retains the parked aircraft and the current private
// arrival archive. The flight code owns the clock, propellant and pad. MIT.
import {restraint} from './xr-walk-render11.js';
import {approach26} from './threshold26.js';
import {PLACE} from './walk-core.js';
import {seatOrigin,inSeat,pointing} from './xr-seat.js';
import {airAt} from './ring-air.js';
import {sound} from './sound.js';
import {locale,setLocale} from './i18n/registry.js';
import {District24,world24} from './district24.js';
import {frame24,coord24} from './district24-horizon.js';
import {ringView} from './ring-view.js';
import {Album28} from './album28.js';
import {Pass24} from './pass24.js';
import {BlockSound24} from './block-sound24.js';
import {w24} from './district24-words.js';
import {DistrictUI24} from './district24-ui.js';
import {tabs24} from './district24-controls.js';

const {sin,cos,min,max}=Math;
const fixed=.02;
const presets=new Set(['street','field','porch','lounge','study','bedroom','yard','roof','suite','pool','lobby','bed','stop','garage','kitchen','balcony','pc']);
const special=new Set(['menu','resume','leave','center','enter','audio','hide','settingsTab','language','exit','power','leaveDesk']);
export class Home24{
 constructor(ctx){
   this.ctx=ctx;this.active=false;this.paused=false;this.smooth=false;this.delay=0;this.track=0;
   this.album=new Album28(this);
 }
 get visitable(){
   const c=this.ctx,w=c.walk,x=c.xr,m=c.moon19?.m;
   if(this.active||c.journey26?.busy||c.moon21?.active||c.pilot22?.active||m?.owns||m?.staging||m?.fueling||c.port17?.d?.open||
     c.port17?.freight?.remote||x?.review?.active||x?.escape?.active||c.direct07?.active||c.s.crashed)return false;
   if(c.ferry27?.visiting)return true;
   if(w?.v?.on){
     const v=w.v;
     return !!(v.core?.o.open&&(v.core.o.craft||c.ferry27?.active)&&!v.rescue14&&!v.eva?.active&&!v.down&&(c.ferry27?.gate?!c.journey26?.busy&&!v.core.o.aboard&&v.core.o.ground&&v.core.o.where===2:w.ringLine?.canBoard(v)))
   }
   return !!(c.core.deck?.onDeck&&c.core.ringAir?.open&&!c.s.auto&&c.s.throttle<=.001);
 }
 open(where='resume',newVisit=false,entry26=null,remote=false){
   const c=this.ctx,w=c.walk,x=c.xr;
   if(this.active)return false;
   if(newVisit&&!this.visitable&&!w?.v?.on&&!c.moon19?.m?.owns&&!c.moon19?.m?.staging&&!c.moon19?.m?.fueling){
     if(!c.moon19?.fresh('free'))return false;
     // Only a new walk-through scenario installs the ordinary healthy
     // equipment profile. A real arrival retains its own hardware.
     if(where==='journey'&&!c.core.systems)c.core.equip(1);
   }
   if(!this.visitable&&!(remote&&c.ferry27?.active&&c.ferry27.d.failed))return false;
   const acrossHome=coord24('homestead').c;
   const area=entry26&&this.area||new District24(world24((height,across)=>airAt(c.core,Math.max(0,height),across+acrossHome).rho));
   c.ferry27?.branch?.bind(area);
   const existed=area===this.area||area.read();
   if(entry26&&!area.arrive26(entry26))return false;
   if(document.pointerLockElement)document.exitPointerLock();
   this.foot=!!w?.v?.on;
   this.oldWarp=c.state.warp;this.oldView=c.state.view;
   c.moon19.interrupt();c.moon19.show(false);c.port17.toggle(false);c.board15?.close();
   if(this.foot){
     const v=w.v;v.arrival?.stop();v.arrival?.panel?.update?.({visible:false});
     v.pressed?.clear?.();v.debt=0;v.wind=null;
     x?.foot?.interrupt('');v.core?.controls?.({fwd:0,right:0,heading:v.look.heading,pitch:v.look.pitch});
   }
   ringView.world(c);
   this.area=area;this.through26=!!entry26||where==='journey'||!!c.ferry27?.active;
   if(!entry26&&(where!=='resume'||!existed)){
     if(existed&&area.sleeping)area.command('bed');
     area.goto(where==='journey'?'foyer':presets.has(where)?where:'street',where==='journey'||remote)
   }
   if(where==='journey'&&!area.inLift&&!area.sleeping&&area.home)area.p.yaw=Math.PI+Math.atan2(5.64,18.92)-2*Math.PI;
   this.hidden=false;this.tab='homeTab';this.debt=0;this.note='';this.lastAdvance=0;
   this.active=true;this.paused=false;this.warm=4;
   this.audio=c.blockSound24=new BlockSound24(c);
   this.beacon=c.ferry27?.active?c.ferry27.beacon:null;
   c.mem29?.entered?.(this);c.gallery30?.reset();
   this.album.enter();this.pass=new Pass24(c);this.pass.load().catch(()=>{});
   this.ui=new DistrictUI24(this);this.lastSaved=false;
   c.state.warp=0;c.state.running=0;c.state.debt=0;c.input.held.clear();
   if(x?.active){x.menu=false;x.moonPage=x.portPage=x.systemsPage=x.languagePage=false;x.cancelViewPress();x.neutral()}
   c.journey26?.entered(this,entry26);
   if(where==='street'&&!existed)this.area.command('demo');
   this.keep();return true
 }
 keep(){
   if(this.ctx.mem29?.staged||this.ctx.mem29?.viewer)return false;
   if(this.active&&this.ctx.ferry27?.active){
     const f=this.ctx.ferry27;
     if(f.ready||f.rebuilding||f.retired)return false;
     f.keep();if(f.retired)return false
   }
   if(this.active){this.lastSaved=this.area.save();this.area.lastSave=this.area.s.time}
   return this.lastSaved
 }
 interrupt(){
   if(!this.active)return;
   const old=this.paused;this.paused=true;this.debt=0;this.ui?.reset();this.quiet();
   if(!old)this.keep()
 }
 quiet(){
   if(!this.area)return;
   this.ctx.mem29?.suspend?.();
   const {ear,right,frame}=this.observer();
   this.audio?.update(this.area,0,{ear,right,paused:true});
   this.beacon?.frame(0,{...this.observer(),paused:true});
   this.pass?.frame(0,{ear:frame.ring(ear),right:frame.vector(right),paused:true})
 }
 // Use exactly the outdoor head centre over the last steps, retaining
 // indoor head freedom at the desk, in the lift and in the water.
 shift26(pos){
   const k=approach26(this.area);
   return k?restraint(pos).map((n,i)=>(n-pos[i])*k):[0,0,0]
 }
 observer(){
   const a=this.area,v=a.view,x=this.ctx.xr,ear={x:v.x,y:v.y,z:v.z};
   let heading=v.yaw;
   if(x?.active&&x.origin&&x.pose?.transform){
     const pose=inSeat(x.pose.transform,x.origin),q=pointing(pose.quat);
     heading+=Math.atan2(q[0],-q[2]);
     const [u,h,w]=this.shift26(pose.pos).map((n,i)=>n+pose.pos[i]);
     ear.x+=u*cos(v.yaw)-w*sin(v.yaw);ear.y+=h;ear.z+=u*sin(v.yaw)+w*cos(v.yaw);
   }
   const right={x:cos(heading),y:0,z:sin(heading)};
   return {ear,right,heading,frame:frame24(a.s.location)}
 }
 resume(){
   // Only actual play may commit a fresh visit from the title's photo hub.
   if(this.ctx.mem29&&!this.ctx.mem29.viewer){this.ctx.mem29.staged=false;this.ctx.mem29.pc=false}
   this.paused=false;this.note='';this.ui.reset()
 }
 connect(){
   // Exit by the actual public stop. Keep the same plane and use the
   // standard dry-ground and ownership checks on every handoff.
   const {ctx:c,area:a}=this;
   if(a.sleeping||a.inLift||this.ctx.ferry27?.active)return false;
   const target=a.s.location,w=c.walk,x=c.xr;
   this.close();
   if(!w.v.on){
     if(x?.active){x.menu=true;x.disembark(performance.now())}
     else w.start(PLACE.craft)
   }
   if(!w.v.on){c.say?.(w24('noTrain'));return false}
   const v=w.v;v.down=null;
   const line=w.ringLine,result=line.board(v,target);
   if(!result?.ok){c.say?.(result?.message||w24('noTrain'));return false}
   if(x?.active&&x.foot)x.foot.modeTo('walk',performance.now());
   return true;
 }
 close(through=false){
   if(!this.active)return;
   const c=this.ctx,x=c.xr;
   this.album.leave();this.keep();this.ctx.mem29?.closed();this.beacon?.hide();this.beacon=null;this.active=false;this.pass.dispose();this.audio.dispose();
   if(c.blockSound24===this.audio)c.blockSound24=null;
   this.ui.dispose();this.ui=null;
   c.input.held.clear();c.input.commands.length=0;
   c.state.warp=this.oldWarp;c.state.view=this.oldView;c.state.debt=0;c.state.running=0;
   c.state.cut=true;c.state.last=performance.now();
   if(this.foot){c.walk.v.debt=0;c.walk.v.world?.jump?.();c.walk.gait?.reset()}
   if(!through&&x?.active){x.reset('',false);x.moonPage=false}
   c.journey26?.closed(this,through)
 }
 travel(place){
   const a=this.area;
   if(a.inLift||a.sleeping||!presets.has(place))return false;
   const where=['pool','roof','suite','bed','lobby'].includes(place)?'riviera':'homestead';
   if(where!==a.s.location)this.pass.stop();
   return a.goto(place)
 }
 cue(mode){
   const {ear,frame}=this.observer(),id=this.pass.items[this.track]?.id;
   const ok=this.pass.play({mode,location:this.area.s.location,ear:frame.ring(ear),id,delay:this.delay});
   if(!ok)this.note='noTrack';
   return ok
 }
 act(id){
   if(!this.active||!id)return;
   const a=this.area,c=this.ctx,x=c.xr,pass=this.pass;
   if(c.gallery30?.command(id))return;
   if(c.mem29?.command(id))return;
   if(this.album?.command(id))return;
   if(c.ferry27?.command(this,id))return;
   if(id==='menu'){this.tab=a.rc?'radioTab':a.pc?'settingsTab':'homeTab';this.interrupt();return}
   if(id==='resume'){this.resume();return}
   if(id==='exit'){this.close();return}
   if(id==='train'||id==='transit'){this.connect();return}
   if(id==='hide'){this.hidden=!this.hidden;this.resume();return}
   if(id==='center'){if(x?.pose)x.origin=seatOrigin(x.pose.transform);this.ui.reset();return}
   if(id==='enter'){this.interrupt();if(!x?.active&&!x?.busy)x?.start();return}
   if(id==='leave'){this.interrupt();x?.end();return}
   if(id==='audio'){sound.command('sound');return}
   if(id==='language'){setLocale(({en:'zh-Hans','zh-Hans':'es',es:'en'})[locale()]);return}
   if(id==='turn'){this.smooth=!this.smooth;return}
   if(tabs24.includes(id)){this.tab=id;this.note='';return}
   if(a.pc&&!special.has(id)&&!this.paused){a.command(id==='use'?'ok':id);return}
   if(id==='use'){
     id=a.actions()[0];if(!id)return this.act('menu')
   }
   if(id==='transit'){this.connect();return}
   if(id==='next'){this.track=(this.track+1)%max(1,pass.items.length);return}
   if(id==='delay'){this.delay=({0:10,10:30,30:60,60:0})[this.delay];return}
   if(id==='pause'){pass.pause();return}
   if(id==='end'){pass.stop();return}
   let ok;
   if(['show','local','original'].includes(id))ok=this.cue(id==='show'?'demo':id);
   else if(id.startsWith('go-'))ok=this.travel(id.slice(3));
   else ok=a.command(id);
   if(ok){this.keep();this.resume()}
   else if(!this.note)this.note='refuse'
 }
 advance(dt,now){
   this.lastAdvance=0;
   const c=this.ctx,x=c.xr,area=this.area;
   if(document.hidden||x?.active&&dt>.45){this.interrupt();return}
   if(this.warm>0){dt=0;this.warm--}
   const observer=c.mem29?.viewer;
   const input=this.ui.read(now);this.lastInput=input;
   if(!this.active||area!==this.area)return;
   if(observer||c.mem29?.viewer){
     if(observer&&observer===c.mem29.viewer)c.mem29.advance(dt,input);
     c.state.running=0;return
   }
   const hold=this.paused||input.paused;
   let exit=false;
   if(c.ferry27?.active){
     const f=c.ferry27;
     const exit=f.runArea(this,dt,input,hold);
     if(!this.active||area!==this.area)return;
     this.lastAdvance=f.lastDT;
     this.album.frame(this.lastAdvance,hold||f.rebuilding||f.speed>1||f.d.failed);
     const observe=this.observer(),paused=hold||f.rebuilding||f.speed>1||f.d.failed;
     this.audio.update(area,this.lastAdvance,{...observe,paused});
     if(this.beacon)this.beacon.frame(this.lastAdvance,{...observe,inside:area.sheltered,paused:paused||this.pass.playing});
     if(this.pass.playing)this.beacon?.hide();
     if(!paused)f.aim(this);
     if(this.pass.playing)this.pass.frame(this.lastAdvance,{ear:observe.frame.ring(observe.ear),right:observe.frame.vector(observe.right),inside:area.sheltered,paused});
     if(this.lastAdvance)c.mem29?.trail.sample(this);
     if(exit)c.journey26.exit(this,now);
     return
   }
   if(!hold){
     this.debt+=max(0,min(.1,dt));
     let n=0;
     while(this.debt+1e-9>=fixed&&n<5){
       area.step(fixed,input);
       input.snap=input.tilt=0;this.debt=max(0,this.debt-fixed);n++;
       if(c.journey26?.leaving(area,input)){exit=true;break}
     }
     if(n){
       const coupled=c.port17?.freight?.enabled;
       if(coupled)for(let i=0;i<n;i++)c.core.step(1);else c.core.step(n);
       c.traffic15?.stationStep(c.core);
       this.lastAdvance=n*fixed;
       if(area.s.time-area.lastSave>=6)this.keep()
     }
   }
   if(!this.lastAdvance&&!hold){c.state.running=1;return}
   if(this.lastAdvance)c.mem29?.trail.sample(this);
   this.album.frame(this.lastAdvance,hold);
   const {ear,right,frame}=this.observer();
   this.audio.update(area,this.lastAdvance,{ear,right,paused:hold});
   this.pass.frame(this.lastAdvance,{ear:frame.ring(ear),right:frame.vector(right),inside:area.sheltered,paused:hold});
   c.state.running=+!hold;
   if(exit)c.journey26.exit(this,now)
 }
 details(){return this.ui.fields()}
}
