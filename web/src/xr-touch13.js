// Live seated arbitration. Ray interaction remains exclusive to the menu.
// The moving controller origin picks up the stick wherever the pilot grips.
// A fingertip action needs a fresh trigger and never commits on hover alone.
import {Rotor13} from './xr-switches13-rotor.js';
import {switchStates} from './quick07.js';
import {inSeat,pointing} from './xr-seat.js';
import {fingerTip11} from './xr-walk-hands11.js';
import {hit13,TOUCH13} from './xr-switches13-layout.js';
import {ACTION12} from './systems12.js';
import {sub,dot,length,unit} from './frames.js';

const sides=['left','right'];
export const LOOP13=Object.freeze([0,-.405,-.265]);
export const THROW13=.125;
const clamp=x=>Math.max(0,Math.min(1,x));
const word={crew:'AP',guard:'Guard',hands:'Law',gear:'Gear',brake:'Brakes',tv:'Vectoring',fd:'Director',tie:'Bus tie',
  cutL:'Left drive',cutR:'Right drive',coverL:'Left cover',coverR:'Right cover'};
function label(active,disabled=false,yes='ON',no='OFF',color='green'){
 return {value:active?yes:no,active:!!active,disabled:!!disabled,tone:active?color:'idle'};
}
export function status13(ctx,covers){
 const c=ctx.core,s=c.s,o=c.systems,h=ctx.input.hands,d=ctx.direct07,manual=!s.auto&&!d?.demo,
       guide=d?.active&&!d?.j?.finished&&!d?.j?.fail,locked=!manual||c.guard?.flying||ctx.cityGuard?.active;
 const current=switchStates(ctx);
 const out={};
 for(const id of ['crew','guard','hands','gear']){
   const t=current[id];out[id]={value:t.value,active:t.pressed,tone:t.tone,disabled:t.disabled};
 }
 if(guide)out.crew.value=d.demo?'DEMO':'HAND';
 out.fd=label(s.fdOn>.5,guide);
 out.tv=label(c.tv?.on>.5,!c.tv||guide||!manual,'ON','OFF','aqua');
 out.brake=label(h.brake>.5,locked);
 out.tie=o?{value:o.tieOpen?'OPEN':o.tie?'TIED':'AUTO',active:!o.tieOpen,tone:o.fault&12?'amber':o.tie?'green':'aqua',disabled:false}:label(false,true,'','N/A');
 for(const side of ['L','R']){
   const open=covers[side],cut=!!(o?.switches&ACTION12['cut'+side]);
   out['cover'+side]=label(open,!o,'OPEN','SHUT','amber');
   out['cut'+side]=o?label(cut,!open,'CUT','RUN','amber'):label(false,true,'','N/A');
   if(o&&!cut&&(o.fault&(side==='L'?16:32))){out['cut'+side].value='FAIL';out['cut'+side].tone='amber';}
 }
 // Switch caps have mechanical travel even when their own lamps are dark.
 if(o){
   for(const id of ['gear','brake','coverL','coverR','cutL','cutR','crew','guard','hands','tv','fd','tie']){
     const left=['gear','brake','coverL','coverR','cutL','cutR'].includes(id);
     const lit=o.displays?.[left?0:1]??true;
     out[id].lit=lit;
     if(!lit)out[id].tone='idle';
   }
 }
 return out;
}

export function pulse13(hand,strength=0.2,ms=20) {
 const pad=hand?.source?.gamepad;
 try{
   const actuator=pad?.hapticActuators?.[0]??pad?.vibrationActuator;
   const z=actuator?.pulse?actuator.pulse(clamp(strength),ms):
     actuator?.playEffect?.('dual-rumble',{duration:ms,startDelay:0,strongMagnitude:clamp(strength),weakMagnitude:clamp(strength*.55)});
   z?.catch?.(()=>{});
 }catch{} // The headset can deny vibration independently of tracking.
}

const handNear=p=>p&&Math.hypot(Math.max(0,Math.abs(p[0])-.052),p[1]-LOOP13[1],p[2]-LOOP13[2])<.067;
function lookingDown(xr){
 const t=xr.pose?.transform;if(!t||!xr.origin)return false;
 const head=inSeat(t,xr.origin);
 return dot(pointing(head.quat),unit(sub(LOOP13,head.pos)))>.895;
}
export class Touch13 {
 constructor(){
   this.covers={L:false,R:false};
   this.rotor=new Rotor13();
   this.reset();
 }
 reset(){
   this.rotor.reset();
   this.left=this.right=null;this.grab=null;this.hoverStart=null;
   this.covers.L=this.covers.R=false;
   this.frame={hover:{},pressed:{},reject:{},covers:this.covers,captured:{},tips:{},targets:{},
     labels:{},live:false,stick:[0,0],throttle:0,escapePoint:[...LOOP13],pull:0,armed:false,nearLoop:false};
 }
 cancel(xr){
   if(this.grab){
      const k=this.grab.side;
      xr?.blocked?.add(k);
      if(xr?.[k])xr[k].squeeze=false;
   }
   this.reset();
 }
 command(xr,id,side,now,direction='tap'){
   const ctx=xr.ctx,c=ctx.core,f=this.frame,was=status13(ctx,this.covers)[id];
   const sideId=id.at(-1);
   const cover=id.startsWith('cover'),cut=id.startsWith('cut');
   const gear=ctx.input.hands.gear;
   let ok=false,reason='';
   if(was.disabled){
      reason=!c.systems&&(cover||cut||id==='tie')?'B · Ship systems · Equip flight':
        cut?'Open the safety cover first':id==='gear'&&gear&&(c.s.onGround||c.deck?.onDeck)?'Weight on wheels':
        ctx.direct07?.active?'Exit guidance first':'Unavailable in this mode';
   }else if(cover){
      this.covers[sideId]=!this.covers[sideId];ok=true;
   }else if(cut&&now-(f.pressed['cover'+sideId]??-Infinity)<145){
      reason='Wait for the cover';
   }else if(cut||id==='tie'){
      const key=cut?(was.active?'run':'cut')+sideId:direction==='open'?'tieOpen':direction==='auto'?'tieAuto':c.systems.tieOpen?'tieAuto':'tieOpen';
      ok=ctx.pilotHost30?.running?ctx.pilotHost30.action(key):c.equipmentAction(key);
      if(cut)this.covers[sideId]=false;
      if(!ok)reason='Protection refused this request';
   }else{
      ctx.command(id==='fd'?'fd-toggle13':id);
      const next=status13(ctx,this.covers)[id];
      ok=next.active!==was.active||next.value!==was.value||(id==='gear'&&gear!==ctx.input.hands.gear);
      if(id==='crew'&&ok)xr.neutral();
   }
   f.pressed[id]=now;
   if(!ok)f.reject[id]=now;
   const current=status13(ctx,this.covers)[id];
   const value=id==='gear'?(ctx.input.hands.gear?'Down requested':'Up requested'):current.value;
   xr.message?.(word[id]+' · '+(ok?value:reason||'No change'),now);
   pulse13(xr[side],ok?.36:.13,ok?32:80);
   ctx.sound?.cue?.('strike',{strength:ok?.25:.10,hz:ok?1980:640});
   if(ok&&['gear','brake','coverL','coverR','tie','cutL','cutR'].includes(id))ctx.sound?.cue?.('thump',{from:195,to:112,seconds:.085,strength:.19});
   const tape=ctx.blackbox?.tape;
   if(tape?.recording?.()&&tape.count)tape.event?.('Cockpit',word[id]+' · '+(ok?value:reason||'Refused'));
   return ok;
 }
 // Position is sampled on XR time. A held grip can never turn into a handle
 // pull, even if the hand crosses the handle hundreds of times.
 read(xr,edges,now){
   const f=this.frame;
   f.nearLoop=false;f.armed=false;f.pull=0;
   const view=lookingDown(xr);
   let winner=null;
   const pair={};
   for(const side of sides) {
     const h=xr[side],prior=this[side],tip=fingerTip11(h);
     f.tips[side]=tip;f.targets[side]=null;f.hover[side]=null;
     const good=!!h&&!!prior&&prior.source===h.source;
     const near=!!(h&&view&&handNear(h.pos)&&!h.trigger&&!xr.blocked?.has(side));
     const ready=near&&!h?.rawSqueeze;
     const started=ready?(good&&prior.near?prior.since:now):null;
     const armed=started!=null&&now-started>=130;
     const captured=this.grab?.side===side;
     if(!this.grab&&good&&near&&prior.armed&&!prior.held&&h.squeeze){
       this.grab={side,at:h.pos.slice(),start:now,last:h.pos.slice(),stamp:now};
     }
     if(ready)f.nearLoop=true;
     if(armed){f.armed=true;if(!prior?.armed)pulse13(h,.17,36);}
     const hit=!this.grab&&h&&!h.rawSqueeze&&!h.squeeze&&!captured?hit13(tip):null;
     const distance=hit?.distance??Infinity;
     const nearKey=distance<=TOUCH13;
     if(hit){
        f.hover[side]=hit.id;
        if(nearKey){
          f.targets[side]=hit.point;
          if(prior?.key!==hit.id&&!edges[side]?.trigger)pulse13(h,.095,14);
          if(good && prior.hover===hit.id && edges[side]?.trigger && !prior.held && (!winner||distance<winner.distance)){
             winner={side,id:hit.id,distance};
          }
        }
     }
     pair[side]=h?{source:h.source,held:!!(h.squeeze||h.rawSqueeze),near:ready,since:started,armed,hover:hit?.id,key:nearKey?hit?.id:null}:null;
   }
   Object.assign(this,pair);
   if(this.grab)this.rotor.reset();
   const turning=this.rotor.side;
   if(turning){
     const choice=this.rotor.update(turning,xr[turning],hit13(f.tips[turning]),now);
     if(choice&&choice!=='cancel'){
       this.command(xr,'tie',turning,now,choice);
       return true;
     }
   }
   if(this.grab){
     const g=this.grab,h=xr[g.side];
     if(h)h.squeeze=false;
     const d=h?sub(h.pos,g.at):[0,0,0];
     const jump=!h||length(sub(h.pos,g.last))>.19||now-g.stamp>220;
     if(!h?.rawSqueeze||jump||d[1]<-.05||Math.hypot(d[0],d[2])>.115||now-g.start>3000){
       if(h?.rawSqueeze)xr.blocked.add(g.side);
       this.grab=null;
     }else{
       f.pull=clamp(d[1]/THROW13);f.armed=true;f.nearLoop=true;
       g.last=h.pos.slice();g.stamp=now;
       if(f.pull>=1&&now-g.start>=65){
         this.grab=null;
         xr.blocked.add(g.side);
         if(xr.escape.launch(xr,now))return true;
       }
     }
   }else if(winner){
     if(winner.id==='tie'&&xr.ctx?.core?.systems){
       if(!turning)this.rotor.start(winner.side,xr[winner.side],now);
     }else this.command(xr,winner.id,winner.side,now);
     return true;
   }
   return false;
 }
 presentation(ctx,xr) {
   const f=this.frame,h=ctx.input.hands;
   f.ejected=!!xr.escape?.active;
   f.live=!f.ejected;f.rotor=this.rotor.turn;
   f.labels=status13(ctx,this.covers);
   f.stick=[h.pitch,h.roll];f.throttle=h.throttle;
   f.escapePoint=[0,LOOP13[1]+THROW13*f.pull,LOOP13[2]];
   for(const k of sides)f.captured[k]=this.grab?.side===k?'escape':
     !f.ejected&&xr.user?.[k==='left'?'gripL':'gripR']?(k==='left'?'lever':'stick'):null;
   return f;
 }
}
