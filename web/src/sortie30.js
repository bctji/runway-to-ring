// Flight host for one alternate. The fixed-step kernel owns authority,
// journals and validation. The host supplies clocks and intentional input.
import {w30 as w,clock30} from './words30.js';
import {w29} from './words29.js';
import {Photographer30} from './photo30.js';
import {FlightPanel30} from './sortie30-panel.js';
import {locale,setLocale} from './i18n/registry.js';
import {pressEdges,seatOrigin} from './xr-seat.js';
import {pilotOwns,heldReason} from './xr-pilot08.js';

const modes=new Set(['crew','autoland','approach','deck','hold','sas-next','sas0','sas1','sas2','sas3','sas4','sas5',
 'guard','tv','hands','waveoff','cutL','cutR','runL','runR','tieOpen','tieAuto']);
const custom={Enter:'fly',Escape:'pause',Backspace:'pause',KeyH:'pause',KeyP:'pause',Home:'pause'};
const centered=h=>h&&h.ray&&h.axes?.every(n=>Number.isFinite(n)&&Math.abs(n)<.15)&&
  !h.rawSqueeze&&!h.squeeze&&!h.primary&&!h.secondary&&!h.trigger&&!h.thumb&&
  [0,1,3,4,5].every(i=>{const b=h.source?.gamepad?.buttons?.[i];return b&&!b.pressed&&!(b.value>.08)});
const springs=['roll','pitch','yaw','tx','ty','tz'];
// Poll mapped desktop controls once without accepting a lever or button
// edge. A joystick moved during reconstruction needs a neutral handoff.
export function neutralPad30(i,list){
 const mapped=i.pads.read(list,0,null);
 i.pads.letGo();
 return [...springs,'rate','brake'].every(k=>mapped[k]==null||Number.isFinite(mapped[k])&&Math.abs(mapped[k])<=.02)
}
let owner;
export function pilotKey30(e){
 const q=owner;
 if(!q?.running||e.altKey||e.ctrlKey||e.metaKey||e.code==='Tab')return;
 if(e.target?.closest?.('#sortie30 button')&&(e.key==='Enter'||e.key===' '))return;
 // The pilot keeps ordinary key bindings. Modal flight tools and shortcuts
 // in the underlying title, home and Black Box never see this key.
 e.stopImmediatePropagation();
 if(q.c.xr.active)return;
 const down=e.type==='keydown',id=custom[e.code];
 if(id||q.p.paused&&e.code==='Space'){
   e.preventDefault();
   if(down&&!e.repeat)q.action(id==='pause'&&q.p.paused?'fly':id||'fly');
   return
 }
 if(q.p.paused){
   if(down&&!e.repeat&&e.code==='KeyV')q.action('view');
   if(!down)q.c.input.key(e,false);
   return
 }
 if(!e.repeat||q.c.input.held.has(e.key.length===1?e.key.toLowerCase():e.key))q.c.input.key(e,down)
}
export class PilotHost30{
 constructor(c){
   this.c=c;this.p=c.ferry27.branch.pilot;this.camera=null;this.pick=null;this.sync=0;this.keys=false;
   this.ui=new FlightPanel30(this);owner=this;
   const pause=()=>{if(this.running)this.interrupt()};
   window.addEventListener('blur',()=>{if(!this.c.xr.active)pause()});
   document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
   window.addEventListener('pagehide',pause)
 }
 get running(){return !!this.p?.ready&&!!this.p.active}
 prepare(setup){
   this.camera=new Photographer30(this.c,setup);
   this.preview=setup.card.image;this.pick=null;this.nextPair=null;this.note=''
 }
 alignClock(){
   const c=this.c;
   if(c.xr?.active&&Number.isFinite(c.now))c.state.last=c.now
 }
 abandon(){if(!this.p?.active)this.camera=this.preview=null}
 observe(p){this.camera?.sample(p)}
 ready(p){
   const c=this.c,x=c.xr;
   this.camera?.sample(p);
   this.resetHands();
   this.rate=1;this.just=true;this.armed=false;this.needPause=false;
   this.page=p.done||p.guardTrial?'results':'seat';this.note='';this.debt=0;this.busy=false;this.limit=false;
   this.airTime=p.tick;this.sync++;
   Object.assign(c.input.look,{az:0,el:.2,dist:70,dragging:false});
   c.spot15=c.focus15='';c.front.clear(false);
   if(x?.active){
     x.liveView='cockpit';x.menu=true;x.moonPage=x.languagePage=x.portPage=x.systemsPage=false;
     x.cancelViewPress();x.touch.cancel(x);x.reset('',false)
   }
   document.body.classList.remove('impact','controls-open','quiet');
   document.body.classList.add('pilot30');
   this.ui.enter()
 }
 left(p){
   this.ui.hide();this.debt=0;this.armed=false;
   this.resetHands();this.sync++;this.busy=false;
   if(this.c.xr?.active){this.c.xr.menu=false;this.c.xr.neutral()}
   document.body.classList.remove('pilot30','stop30','impact','clear')
 }
 resetHands(){
   const c=this.c,i=c.input;
   i.held.clear();i.commands.length=0;i.pads?.letGo?.();i.touch.active=false;i.touchYaw=0;
   i.look.dragging=false;i.throttleHeld=i.throttleDrag=i.throttleOnScreen=false;i.throttleBy=null;
   if(c.xr?.active)c.xr.neutral();
   for(const k of springs)i.hands[k]=0;
   i.throttleWas=i.hands.throttle;
   this.leftHand=this.rightHand=null;this.drawnAt=-1
 }
 interrupt(){
   if(!this.running)return;
   this.armed=false;this.needPause=false;this.debt=0;
   if(!this.p.paused)this.p.pause();
   this.c.state.warp=this.c.state.running=0;
   if(this.c.xr?.active)this.c.xr.menu=true;
   this.resetHands();
   if(!this.camera?.pending&&this.camera?.dirty)this.camera.save(this.p,true);
   this.ui.show()
 }
 // Handback can finish at the start of a frame or after an asynchronous
 // IndexedDB commit. Claim the requested pair only after the parent verifies.
 refresh(){
   const c=this.c,h=c.home24;
   if(this.nextPair&&!c.ferry27.branch.active&&!c.ferry27.rebuilding&&h.active&&h.paused&&!h.album.opening){
     const id=this.nextPair;this.nextPair=null;
     if(!c.ferry27.d?.failed&&!c.gallery30.openPair(id))h.album.open('photo')
   }
   if(!this.running)return;
   if(document.hidden&&!this.p.paused)this.interrupt()
 }
 play(){
   const p=this.p,c=this.c,x=c.xr;
   if(this.busy||p.done||!p.paused||this.page==='retry'||document.hidden)return;
   if(x.active&&(heldReason(x.left,x.right,true)||!x.left?.ray||!x.right?.ray)){
     this.note='neutral';return
   }
   if(!x.active){
     let pads=[];try{pads=navigator.getGamepads?.()||[]}catch{}
     if(!neutralPad30(c.input,pads)){this.note='neutral';return}
   }
   if(!p.play()){this.note=p.issue||'locked';return}
   this.resetHands();this.armed=false;this.note='';this.debt=0;this.just=true;this.page='seat';
   c.state.last=performance.now();this.alignClock();c.state.warp=this.rate;
   if(x.active){x.menu=false;x.cancelViewPress();x.touch.cancel(x)}
   this.ui.show()
 }
 async switch(action){
   const p=this.p,r=this.camera,rev=this.sync;
   if(this.busy||!p.active)return;
   this.busy=true;this.note='';this.ui.show();
   try{
     if(action!=='discard'&&!p.pause()){this.note=p.issue||'saveProblem';return}
     if(r?.pending)await r.pending;
     if(!this.running||rev!==this.sync)return;
     if(action!=='discard'&&(r?.dirty||r?.canExpose))await r.save(p,true);
     if(!this.running||rev!==this.sync)return;
     if(action==='retry'){
       if(!(this.withGuard?p.retryGuard(this.retry):p.retry(this.retry)))this.note=p.issue||'invalid';
       this.alignClock()
     }else{
       const compare=action==='compare';
       if(compare&&!r?.available){this.note=r?.error||'shotFail';return}
       this.nextPair=compare?r.alt.id:null;
       if(!p.original(compare,action==='discard')){this.nextPair=null;this.note=p.issue||'invalid'}
       if(!this.p.active)this.abandon();this.alignClock()
     }
   }finally{if(rev===this.sync)this.busy=false}
 }
 view(){
   const c=this.c,x=c.xr;
   const name=c.VIEWS[c.state.view]==='cockpit'?'chase':'cockpit';
   c.state.view=Math.max(0,c.VIEWS.indexOf(name));c.state.cut=true;
   if(x?.active){x.liveView=name;x.cancelViewPress();x.touch.cancel(x)}
 }
 action(id){
   if(!this.running||this.busy)return false;
   const c=this.c,p=this.p,h=c.input.hands,x=c.xr;
   this.note='';
   if(id==='pause'||id==='menu'){
     if(!p.paused){this.page=p.done?'results':'seat';this.interrupt()}
     return true
   }
   if(id==='view'||id==='live-view'){this.view();return true}
   if(id==='sound'){c.sound?.command?.('sound');return true}
   if(id==='language'){setLocale(({en:'zh-Hans','zh-Hans':'es',es:'en'})[locale()]);return true}
   if(id==='enter'){if(!x.active&&!x.busy&&p.paused)x.start();return true}
   if(id==='exit'){if(x.active)x.end();return true}
   if(id==='center'&&x?.pose){x.origin=seatOrigin(x.pose.transform);this.armed=false;return true}
   if(id==='fly'){if(p.paused)this.play();return true}
   if(['return','compare','discard'].includes(id)){
      if(id==='discard'&&this.page!=='discard'){this.page='discard';return true}
      this.switch(id);return true
   }
   if(['seat','results','recover','cancel'].includes(id)){this.page=id==='cancel'?'seat':id;return true}
   if(id.startsWith('retry-')||id.startsWith('armed-')){
     this.withGuard=id.startsWith('armed-');
     this.retry=id==='retry-guard'?'guard':Number(id.slice(6));
     this.page='retry';return true
   }
   if(id==='confirm'&&this.page==='retry'){this.switch('retry');return true}
   if(id==='savePhoto'&&this.camera&&!this.camera.pending){
     this.camera.error='';this.camera.save(p,true);return true
   }
   if(p.done)return false;
   if(id==='slower'||id==='faster'||id==='speed'){
     const speeds=[.25,.5,1,2,5,10];
     const j=speeds.indexOf(this.rate);
     this.rate=speeds[id==='speed'?(j+1)%speeds.length:Math.min(speeds.length-1,Math.max(0,j+(id==='faster'?1:-1)))];
     this.debt=0;return true
   }
   if(modes.has(id)){
     const ok=p.command(id);
     if(!ok)this.note=p.issue||'locked';
     if(x.active&&id==='crew')x.neutral();
     return ok
   }
   if(!pilotOwns(c))return false;
   if(p.repeat&&['gear','brake','cut','full'].includes(id))p.repeat=false;
   if(id==='gear')h.gear=!h.gear;
   else if(id==='brake')h.brake=h.brake?0:1;
   else if(id==='cut'||id==='full'){
     c.input.pads?.letGo?.();c.input.throttleBy=null;
     h.throttle=c.input.throttleWas=+(id==='full');
     if(x?.active){x.hands.lever=null;x.blocked.add('left')}
   }else return false;
   return true
 }
 // Called exactly once from XRFlight.read. Use the real seat ray and
 // switches. A tracking interruption always requires a new positive input.
 readXR(x,frame,now){
   const last=this.xrTime;this.xrTime=x.lastRead=now;
   x.sample(frame,true);
   const l=x.left,r=x.right,p=this.p;
   if(!l?.ray||!r?.ray||!x.pose||!x.origin||x.exiting||x.pose.emulatedPosition||
      x.session?.visibilityState!=='visible'||last!=null&&!p.paused&&(now<last||now-last>500)||
      this.leftHand&&this.leftHand.source!==l.source||this.rightHand&&this.rightHand.source!==r.source){
      this.interrupt();this.note='neutral';x.menu=true;return
   }
   x.menu=!!p.paused;
   const L=pressEdges(this.leftHand,l),R=pressEdges(this.rightHand,r);
   this.leftHand=l;this.rightHand=r;
   if(!this.armed){
     if(centered(l)&&centered(r)){this.armed=true;if(this.note==='neutral')this.note=''}
     return
   }
   const pick=id=>{
     this.armed=false;this.action(id)
   };
   if(R.secondary){pick(p.paused?'fly':'pause');return}
   if(p.paused){
     if(L.secondary){pick('center');return}
     const hit=R.trigger?r.hit:L.trigger?l.hit:null;
     if(hit){
       const button=this.ui.tiles().get(hit.index);
       if(button&&!button.disabled)pick(button.id)
     }
     return
   }
   if(L.secondary){this.action('view');return}
   if(!x.viewPress&&x.liveView==='cockpit'&&x.touch.read(x,{left:L,right:R},now))return;
   if(R.primary)this.action('crew');
   else if(L.primary)this.action('gear');
   else if(L.thumb)this.action('brake');
   else if(R.thumb)this.action('cut')
 }
 frame(dt,now,xr){
   const c=this.c,p=this.p,r=this.camera,s=c.state;
   c.now=now;
   const i=c.input;
   if(xr){
     c.xr.menu=!!p.paused;
     c.xr.poll(dt)
   }else if(!p.paused&&!p.review){
     const auto=!pilotOwns(c),lever=i.hands.throttle;
     for(const id of i.poll(dt)){
       if(id==='menu'||id==='help'||id==='reset')this.action('pause');
       else if(['gear','brake','crew','view','faster','slower','full','cut','sound'].includes(id)||modes.has(id))this.action(id);
       if(p.paused)break
     }
     if(auto&&!pilotOwns(c))i.hands.throttle=i.throttleWas=lever
   }else{i.commands.length=0;i.held.clear()}
   if(!this.running)return false;
   if(document.hidden&&!p.paused)this.interrupt();
   if(this.just){dt=0;this.just=false}

   if(!p.paused&&!p.done&&!this.busy){
     this.debt=Math.min(1.05,this.debt+Math.min(.1,dt)*this.rate);
     const start=performance.now();
     while(this.debt>=.02-1e-8&&!p.done&&!p.paused){
       if(!p.step(i.hands))break;
       this.debt=Math.max(0,this.debt-.02);
       if(p.tick===p.shot||p.guardTick===p.tick){
         this.rate=1;this.debt=0;break
       }
       if(performance.now()-start>(xr?8:20))break
     }
     if(p.paused||p.done){
       this.page=p.done?'results':'seat';
       this.interrupt()
     }
   }
   if(r&&!r.pending){
     if(r.canExpose||r.dirty&&(p.paused||p.done||r.recorder.sampleCount-r.frames>=500))r.save(p,p.paused||p.done)
   }
   c.dt=p.paused?0:dt;
   s.running=p.paused?0:this.rate;s.warp=s.running;s.skipping=false;
   s.debt=0;s.flier=c.core.s.auto;
   if(xr)c.xr.menu=p.paused;
   this.ui.paint(now);
   return true
 }
}
