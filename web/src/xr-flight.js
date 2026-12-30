import {t,onChange} from './i18n/index.js';
import {readLanguage20,languageHit20,replayEntry20} from './xr-language20.js';
import {pressPort17} from './port17.js';
import {interruptLunar19,lunarHit19,lunarLock19,pressLunar19,resumeLunar19} from './xr-lunar19.js';
// Browser edition. Keep the same 50 Hz flight, with a single pose and input sample
// per headset frame. A native layer lets us keep all the game's separate depth
// ranges. Three's automatic XR camera would replace their projections. MIT.
import * as THREE from 'three';
import {Touch13} from './xr-touch13.js';
import {updateWarning14,resetWarning14} from './xr-warning14.js';
import {Escape13} from './xr-escape13.js';
import { pressSystem12 } from './xr-systems12.js';
import { FootSession11 } from './xr-foot11.js';
import { XRPilot08, heldReason, hasTrim, pilotOwns, tracked } from './xr-pilot08.js';
import { XRReview09 } from './xr-review09.js';
import {readBox31,panel31} from './xr-box31.js';
import { reviewHit } from './xr-review-ui09.js';
import { XRConsole } from './xr-console.js';
import { VR_MENU, exitReason11, inSeat, seatOrigin, pointerHit, pointing, xrButtons, pressEdges, layerDepth, tileEnabled } from './xr-seat.js';

const VIEW_HOLD_MS = 550;
const springs = ['pitch','roll','yaw','tx','ty','tz'];
const releaseNote25='Release buttons and grips. Center both sticks.';
const word = (s) => String(s || '').replace(/\s+/g,' ').trim();
// A closing chord, even one below the gamepad's digital threshold, belongs
// to the old panel until both tracked controllers have returned to rest.
const released25=(hand,trigger=false)=>!!hand?.ray&&!hand.rawSqueeze&&!hand.squeeze&&
  !hand.primary&&!hand.secondary&&!hand.thumb&&(trigger||!hand.trigger)&&Math.hypot(...hand.axes)<=.14&&
  [0,1,3,4,5].every(i=>{
    const b=hand.source?.gamepad?.buttons?.[i];
    return b&&(b.value==null||Number.isFinite(b.value)&&b.value>=0&&b.value<=1)&&
      (trigger&&i===0||!b.pressed&&(b.value==null||b.value<=.08));
  });

export class XRFlight {
  constructor(ctx, hooks) {
    this.ctx=ctx;
    this.hooks=hooks;
    this.hands=new XRPilot08();
    this.foot=this.footUI=null;
    this.review=new XRReview09(ctx);
    this.touch=new Touch13();
    this.escape=new Escape13(ctx);
    this.newSeat();
    this.menu=true;
    this.keepFlight25=true;
    this.readCount=this.consumed=0;
    this.active=this.busy=false;
    this.left=this.right=this.session=null;
    this.eye=new THREE.PerspectiveCamera();
    this.hudEye=new THREE.PerspectiveCamera();
    this.blocked=new Set();
    this.frames=0;
    this.note='';
    this.slot=document.getElementById('xr-entry-slot');
    if(this.slot)onChange(()=>this.entryText());
    this.asked=new URLSearchParams(location.search).has('vr');
    this.detect();
    navigator.xr?.addEventListener?.('devicechange',()=>this.detect());
  }

  entryText(label=this.entryLabel,title=this.entryTitle){
    if(!this.button||!label)return;
    this.entryLabel=label;this.entryTitle=title;
    this.button.textContent=t(label,'xr');
    this.button.title=t(title,'xr');
  }

  async detect() {
    if(!this.slot || this.busy || this.active)return;
    let ok=false;
    try {ok=!!(window.isSecureContext && window.XRWebGLLayer && await navigator.xr?.isSessionSupported('immersive-vr'));} catch {}
    if(this.active||this.busy)return;
    if(!ok&&!this.asked){this.slot.replaceChildren();return;}
    const b=this.button=document.createElement('button');
    b.id='enter-vr'; b.type='button';
    b.setAttribute?.('data-i18n-skip',''); // This button owns its pending and retry captions.
    this.entryText(ok?'Enter VR':'VR unavailable',
      ok?'Fly, walk and use the EVA pack with two tracked controllers':'Use a headset browser with immersive WebXR over HTTPS');
    b.disabled=!ok;
    this.slot.replaceChildren(b);
    if(ok)b.addEventListener('click',e=>{e.stopPropagation();this.start();});
  }

  async start(){
    if(this.active||this.busy)return;
    const preserve=this.overlay25,boxOpen=!!this.ctx.box31?.active;
    this.busy=true;
    this.button.disabled=true;
    this.entryText('Starting VR…');
    const {renderer}=this.ctx,gl=renderer.getContext();
    let session;
    try {
      // Request directly from the click. No XR prompt or claim on a device at startup.
      session=await navigator.xr.requestSession('immersive-vr');
      this.session=session;
      session.addEventListener('end',()=>this.finish(session),{once:true});
      if(gl.makeXRCompatible)await gl.makeXRCompatible();
      const ref=await session.requestReferenceSpace('local');
      if(this.session!==session)return;
      const layer=new XRWebGLLayer(session,gl,{alpha:false,antialias:false,depth:true,stencil:false,ignoreDepthValues:true,framebufferScaleFactor:.73});
      session.updateRenderState({baseLayer:layer,depthNear:.04,depthFar:1e8});
      this.layer=layer;
      this.space=ref;
      const target=this.target=new THREE.WebGLRenderTarget(layer.framebufferWidth,layer.framebufferHeight,{depthBuffer:true,stencilBuffer:false});
      target.isXRRenderTarget=true;
      target.texture.colorSpace=renderer.outputColorSpace;
      target.scissorTest=true;
      this.panel=new XRConsole();
      this.origin=null;
      this.newSeat();
      this.active=true;
      this.preferences14=null;
      this.frames=0;
      this.exiting=false;
      this.lastSource={};
      this.outcome=this.manual=this.trim=undefined;
      this.hooks.enter();
      // A headset request can resolve after the initiating panel has
      // changed. Neither side of that transition may commission a new ship.
      const keep=preserve||this.overlay25;
      if(!keep&&!boxOpen&&!this.ctx.box31?.active)this.ctx.front.leave();
      if(this.ctx.box31?.active||boxOpen){
        this.reset('');this.moonPage=false;
      }else if(keep){
        this.interrupt25();
        // The session can end before its first headset frame. Mark that
        // transition now so closing Copilot cannot restore desktop warp.
        if(this.ctx.advice25?.active)this.ctx.advice25.display?.();
      }else if(this.ctx.pilotHost30?.running||this.ctx.home24?.active||this.ctx.pilot22?.active||this.ctx.moon21?.active){
        this.reset('');this.moonPage=false;
      }else if(resumeLunar19(this.ctx.moon19)){
        this.moonPage=true;
        this.reset('Mission paused · B to return to the view.');
      }else{
        this.ctx.command('world-open');
        this.ctx.command('scene-deck');
        this.reset('B to fly · Free hand near a switch, then trigger. Grip anywhere to steer.');
      }
      ref.addEventListener('reset',()=>{if(this.session===session){this.origin=null;this.reset('Tracking reset. Look ahead and press Y.');}});
      session.addEventListener('visibilitychange',()=>{
        if(this.session===session && session.visibilityState!=='visible')this.reset('Paused. Choose Fly to continue.',true,'visibility');
      });
      session.addEventListener('inputsourceschange',e=>{
        if(this.session===session && Array.from(e.removed||[]).some(s=>s===this.left?.source||s===this.right?.source))
          this.reset('Controller disconnected. Check grips before resuming.');
      });
      const pump=(now,frame)=>{
        if(this.session!==session||this.exiting)return;
        try{
          session.requestAnimationFrame(pump);
          if(session.visibilityState && session.visibilityState!=='visible'){this.ctx.state.last=now;return;}
          const pose=frame.getViewerPose(ref);
          if(!pose?.views?.length||!tracked(pose.transform)||(this.overlay25||this.ctx.ferry27?.active||this.ctx.box31?.active)&&pose.emulatedPosition){
            this.reset('Head tracking interrupted. Choose Fly when ready.',true,'head');
            this.ctx.state.last=now;return;
          }
          if(!this.origin)this.origin=seatOrigin(pose.transform);
          this.pose=pose;
          this.viewFov=2*Math.atan(1/pose.views[0].projectionMatrix[5])*180/Math.PI;
          this.drawn=false;
          this.read(frame,now);
          if(this.exiting||this.session!==session)return;
          this.hooks.frame(now,true);
          this.ctx.sound?.headsetFrame?.(now);
          if(!this.drawn)this.draw(null,[],null,now,'Preparing the view…');
          this.frames++;
        }catch(error){
          console.error('VR frame',error);
          this.error='VR interrupted';
          this.end();
        }
      };
      session.requestAnimationFrame(pump);
    }catch(error){
      if(session){
        try {await session.end();}catch {}
        this.finish(session);
      }
      this.entryText(error?.name==='NotAllowedError'?'VR declined · Retry':'VR unavailable · Retry',
        'Check immersive VR permissions and the headset connection.');
    }finally{
      this.busy=false;this.button.disabled=false;
    }
  }

  neutral() {
    const {input,core}=this.ctx;
    this.hands.reset();
    this.user=null;
    input.held.clear();
    input.commands.length=0;
    input.pads.letGo();
    input.look.dragging=false;
    input.throttleHeld=input.throttleDrag=input.throttleOnScreen=false;
    input.throttleBy=null;
    const trim=hasTrim(core) && pilotOwns(this.ctx);
    for(const k of springs) {
      if(!trim || (k!=='pitch' && k!=='roll')) input.hands[k]=0;
    }
    this.blocked=new Set();
    for(const side of ['left','right']){
      // A freshly observed release counts on the very frame of a mode change.
      if(this[side]?.rawSqueeze!==false)this.blocked.add(side);
      if(this[side])this[side].squeeze=false;
    }
  }

  // Live camera preference belongs to one headset session. Menus, retry,
  // recentering and the independent black box player do not replace it.
  newSeat(){
    this.boxInput31=null;
    this.languagePage=this.languageRelease=false;
    this.release25=this.adviceClosed25=false;
    resetWarning14(this);
    this.touch?.cancel(this);
    this.wasAirborne=false;
    this.moonOwned=this.moonPage=false;
    this.liveView='cockpit';
    this.viewAxes=null;
    this.viewChangedAt=-Infinity;
    this.cancelViewPress();
  }

  cancelViewPress(){
    this.viewPress=null;
    this.viewHold=0;
  }

  changeView(now){
    resetWarning14(this);
    if(this.escape.active)return;
    this.touch.cancel(this);
    this.cancelViewPress();
    this.liveView=this.liveView==='cockpit'?'chase':'cockpit';
    this.ctx.state.view=this.liveView==='chase'?0:1;
    this.viewAxes=null;
    this.viewChangedAt=now;
  }

  // This gesture uses elapsed XR timestamps so 72, 90 and 120 Hz all
  // feel alike. Only a fresh down edge arms it. After a switch the held
  // button has no further authority, including on release.
  cameraKey(down,now){
    if(down)this.viewPress=now;
    if(this.viewPress===null)return false;
    const elapsed=now-this.viewPress;
    if(elapsed>=VIEW_HOLD_MS){
      this.changeView(now);
    }else if(!this.left?.secondary){
      this.dispatch('center',now);
      return true;
    }else this.viewHold=elapsed/VIEW_HOLD_MS;
    return false;
  }

  get overlay25(){return !!(this.ctx.advice25?.active||this.ctx.service25?.active);}

  interrupt25(){
    const {advice25,service25,state}=this.ctx;
    if(service25?.active)service25.interrupt();
    if(advice25?.active)advice25.interrupt();
    this.cancelViewPress();this.touch.cancel(this);resetWarning14(this);
    this.neutral();this.left=this.right=null;this.lastRead=undefined;
    this.menu=this.release25=true;
    Object.assign(state,{warp:0,running:0,skipping:false,debt:0,last:performance.now()});
  }

  reset(note,interrupted=true,reason=''){
    this.boxInput31=null;
    if(this.ctx?.box31?.active&&interrupted)this.ctx.box31.interrupt();
    else if(this.ctx?.pilotHost30?.running&&interrupted)this.ctx.pilotHost30.interrupt();
    if(this.overlay25){this.interrupt25();return;}
    if(this.ctx?.home24?.active)this.ctx.home24.interrupt();
    if(this.ctx?.moon21?.active)this.ctx.moon21.interrupt();
    if(this.ctx?.pilot22?.active)this.ctx.pilot22.interrupt();
    this.languagePage=this.languageRelease=false;
    this.noteDevice='xr';
    this.recoveryReason=reason;
    const tracking=['visibility','head','gap','controllers'].includes(reason);
    if(interrupted)interruptLunar19(this.ctx.moon19);
    resetWarning14(this);
    this.touch.cancel(this);
    this.systemsPage=false;this.portPage=!!this.ctx?.port17?.freight?.remote;
    this.moonOwned=!!this.ctx.moon19?.m?.owns;
    this.moonPage=this.moonOwned||!!(this.moonPage&&!this.portPage&&!this.foot&&!this.escape.active&&
      !this.ctx.core.s.crashed&&!this.ctx.cityGuard?.hit&&!this.ctx.direct07?.active);
    if(this.foot)this.foot.interrupt(tracking?'Tracking paused · Resume walk when ready.':note);
    this.cancelViewPress();
    this.review.interrupt();
    this.neutral();
    this.left=this.right=null;
    this.blocked=new Set(['left','right']);
    this.lastRead=undefined;
    this.menu=true;
    this.note=this.moonPage&&tracking?'Paused · Check tracking, then press B to return to the view.':note;
    this.until=Infinity;
    Object.assign(this.ctx.state,{warp:0,skipping:false,debt:0,view:this.liveView==='chase'?0:1,last:performance.now()});
  }

  holdReason() {
    if(this.release25)return !this.left?.ray||!this.right?.ray?heldReason(null,null,true):releaseNote25;
    if(this.ctx.moon19?.m?.owns)return lunarLock19(this);
    if(this.escape.terminal)return this.escape.current.status+' · Choose Retry, Black box or a new flight.';
    if(!this.escape.active&&(this.ctx.core.s.crashed || this.ctx.cityGuard?.hit))return 'Flight ended. Select Retry or a new flight.';
    return heldReason(this.left,this.right,this.ctx.direct07?.active);
  }
  canFly(){return !this.holdReason();}

  message(text,now,device='xr'){
    this.noteDevice=device;
    this.note=word(text);
    this.until=this.menu?Infinity:now+2300;
  }

  disembark(now){
    if(!this.menu||this.review.active||this.foot)return;
    const ctx=this.ctx,reason=exitReason11(ctx)||heldReason(this.left,this.right,true);
    if(reason){this.message(reason,now);return;}
    this.cancelViewPress();
    this.neutral();
    ctx.command('walk');
    if(!ctx.walk.v.on){this.message('Wait for the aircraft to come to rest.',now);return;}
    this.outcome=null;
    this.wasAirborne=false;
    this.touch.cancel(this);
    this.panel?.feel13?.update(ctx,this,now,false);
    this.foot=new FootSession11(this,now);
    this.footUI=this.foot.ui;
    this.menu=false;
    Object.assign(ctx.state,{warp:1,debt:0,last:now,skipping:false});
  }

  joinWalk26(now){
    if(!this.active||!this.pose||!this.ctx.walk.v.on)return;
    const saved=this.origin;
    if(!this.foot)this.foot=new FootSession11(this,now);
    this.origin=saved||this.origin;
    this.footUI=this.foot.ui;
    this.foot.mode='walk';this.foot.reference=null;this.foot.clearInput();
    this.foot.stride.armed=Math.abs(this.right?.axes?.[0]||0)<.3;
    this.foot.note='';this.foot.until=0;this.menu=false;
    this.outcome=null;this.wasAirborne=false;
    this.touch.cancel(this);this.cancelViewPress();
    this.lastRead=now;
  }

  endWalk(now){
    this.foot?.dispose();
    this.foot=this.footUI=null;
    this.outcome=null;
    this.wasAirborne=false;
    this.origin=seatOrigin(this.pose.transform);
    this.reset('Back aboard · Choose Fly when ready.');
    this.ctx.state.last=now;
  }

  // The live vehicle recorder is complete. This observer walk starts
  // beside the point where the cell stopped in its own support frame.
  recoverySite14(){
    const e=this.escape,q=e.current;
    if(!e.active||!e.terminal||q?.phase!==5||!q.clear)return null;
    if(e.recovery14)return e.recovery14;
    let plan,reason='';
    if(q.region===1){
      if(!this.ctx.walk?.stepOut14||!this.ctx.core.ringAir?.open)reason='Open Ring ground required';
    }else if(q.region===0){
      plan=this.hooks.planEarth14?.(this.ctx,q);
      reason=plan?(plan.reason||''):'Earth surface unavailable';
    }else reason='No supporting ground here';
    return e.recovery14={plan,reason,available:!reason};
  }
  stepOut14(now){
    if(!this.menu||this.review.active||this.foot)return;
    const e=this.escape,site=this.recoverySite14();
    if(!site?.available)return;
    const lock=heldReason(this.left,this.right,true,'walk');
    if(lock){e.notice14=lock;return;}
    e.notice14='';
    const ctx=this.ctx,exit=()=>this.finishRecovery14(ctx.now??performance.now());
    let foot;
    if(e.current.region===1){
      if(!ctx.walk.stepOut14(e.current)){
        site.available=false;site.reason='No clear ground beside E-01 · Choose Black box or Retry';
        return;
      }
      ctx.walk.v.finish14=exit;
      foot=new FootSession11(this,now);
    }else{
      foot=new this.hooks.EarthSession14(this,now,site.plan,exit);
    }
    this.neutral();
    this.cancelViewPress();this.touch.cancel(this);
    this.foot=foot;this.footUI=foot.ui;
    this.menu=false;this.wasAirborne=false;
    Object.assign(ctx.state,{warp:1,debt:0,last:now,skipping:false});
  }
  finishRecovery14(now,closing=false){
    const foot=this.foot;
    if(!foot?.v?.rescue14)return;
    this.escape.walkTime14+=foot.v.core?.o?.t||0;
    foot.dispose();
    if(!foot.v.earth14&&this.ctx.walk?.v.on)this.ctx.walk.stop();
    this.foot=this.footUI=null;
    if(closing)return;
    if(this.pose?.transform)this.origin=seatOrigin(this.pose.transform);
    this.reset('E-01 · Walk ended');
    this.ctx.state.last=now;
  }

  dispatch(id,now){
    const ctx=this.ctx, d=ctx.direct07, c=ctx.core;
    const say=text=>this.message(text,now);
    if(id==='leave'){this.end();return;}
    if(this.overlay25||this.release25)return;
    if(this.foot)return;
    const lunar=ctx.moon19?.m?.owns;
    if(lunar&&!['panel','center','resume'].includes(id))return;
    let equipAgain=false;
    if(this.escape.active){
      if(id==='step-out'){this.stepOut14(now);return;}
      if(!['panel','center','resume','black-box','reset','guide-start','guide-orbit','sonic'].includes(id)&&!id.startsWith('scene-'))return;
      if(id==='reset'||id==='guide-start'||id==='guide-orbit'||id==='sonic'||id.startsWith('scene-')){
        if(id==='reset'){
          equipAgain=this.escape.wasEquipped;
          id=this.escape.retryId||'reset';
        }
        this.escape.save();this.escape.clear();this.liveView='cockpit';
      }
    }
    const op=ctx.port17?.freight;
    if(op?.remote){
      if(id==='step-out')return;
      if(['port17','black-box','systems12','live-view','sonic','guide-start','guide-orbit'].includes(id))op.leave();
    }
    if(id==='copilot25'){
      if(!tileEnabled(id,ctx,this))return;
      const l=this.left,r=this.right;
      if(!released25(l,l?.trigger)||!released25(r,r?.trigger)||l.trigger===r.trigger){
        // Declining the desk must leave a one-controller classic seat usable.
        say(!l?.ray||!r?.ray?heldReason(null,null,true):releaseNote25);
        this.until=now+2300;return;
      }
      if(ctx.advice25.open())this.release25=true;
      return;
    }
    if(id==='home24'){
      if(tileEnabled(id,ctx,this)&&!this.holdReason?.())ctx.home24.open('resume');
      return;
    }
    if(id==='moon19'){
      if(tileEnabled(id,ctx,this)){
        this.systemsPage=this.portPage=false;
        this.moonPage=true;this.note='';
      }
      return;
    }
    if(id==='port17'){
      if(tileEnabled(id,ctx,this)){this.systemsPage=false;this.portPage=!this.portPage;}
      return;
    }
    if(id==='systems12'){this.portPage=false;if(tileEnabled(id,ctx,this))this.systemsPage=!this.systemsPage;return;}
    if(id==='step-out'){this.disembark(now);return;}
    if(id==='panel'){this.reset(this.moonPage||lunar?'':'Paused. Aim and press an index trigger.',false);this.portPage=!!op?.remote;return;}
    if(id==='center'){
      this.origin=seatOrigin(this.pose.transform);
      this.reset(lunar?'Seat centered. Press B to return to the view.':'Seat centered. Release the grips, then choose Fly.',false);this.portPage=!!op?.remote;
      return;
    }
    if(id==='live-view'){
      if(!this.review.active && tileEnabled(id,ctx,this)){
        this.changeView(now);
        if(this.menu)say((this.liveView==='chase'?'Stabilized Chase':'Cockpit')+' · Hold Y in flight to switch.');
      }
      return;
    }
    if(id==='black-box'){
      this.cancelViewPress();
      if(this.menu)this.review.open();
      return;
    }
    if(id==='bookmark'){
      say(ctx.blackbox?.bookmark?.() || 'Recorder unavailable');
      return;
    }
    if(id==='resume' || id==='guide-go'){
      const reason=this.holdReason();
      if(reason){say(reason);return;}
      if(!lunar&&d?.active && d.ready)ctx.command('guide-go');
      if(!lunar&&d?.active && d.ready){say('Flight still on standby. Choose Retry.');return;}
      this.cancelViewPress();
      this.neutral();
      this.menu=false;this.systemsPage=false;this.portPage=false;
      Object.assign(ctx.state,{debt:0,warp:1,last:now});
      say(d?.demo?'Demo pilot flying · A to take over':'');
      return;
    }
    if(!tileEnabled(id,ctx,this)){
      say(id==='guide-arm'?'Wait for a mode prompt.':'Unavailable in this flight mode.');
      return;
    }
    if(id==='guide-arm' && (!d?.cue?.valid || d.cue.stale || d.cue.stage!==d.j.phase ||
        !d.cue.action || d.cue.action!==d.j.pending || d.cue.t!==c.s.t)){
      say('Wait for a fresh mode prompt.');return;
    }
    if(id==='gear' && c.s.gear && ctx.input.hands.gear && (c.s.onGround || c.deck?.onDeck)){
      say('Gear locked · weight on wheels');return;
    }
    if(id==='approach' && c.deck?.onDeck>.5)id='takeoff';
    const start=id==='guide-start'||id==='guide-orbit'||id==='sonic';
    const scene=id.startsWith('scene-');
    const message=document.getElementById('say');
    if(message)message.textContent='';
    if(start && ctx.cityGuard?.hit)ctx.command('reset');
    ctx.command(id);
    if(equipAgain&&!c.systems)ctx.equipment?.begin?.(1,'power','');
    if(start || scene || id==='reset'){
      // Retry never silently reinstates a previous demo. All starts wait
      // for a separate Fly gesture with the sticks and grips released.
      if(id==='reset' && d?.active && d.demo)ctx.command('guide-resume');
      this.outcome=null;
      this.wasAirborne=false;
      const label=d?.active ? d.initial==='launch'?'17C to Pad 2 · Hand flight':'Orbit to Pad 2 · Hand flight' :
        VR_MENU.find(row=>row[0]===id)?.[1] || 'Ready';
      this.reset(ctx.sonic?.active?'Mach pass · Fly, then slide the left grip forward. A takes control.':label+' · Choose Fly when ready.');
      return;
    }
    if(['crew','guide-watch','guide-resume','guide-end'].includes(id))this.neutral();
    if(id==='cut'){
      // An idle click while the left grip is still held must not make
      // the old rail send its previous value on the following frame.
      this.hands.lever=null;
      this.blocked.add('left');
      if(this.left)this.left.squeeze=false;
      ctx.input.throttleWas=ctx.input.hands.throttle;
    }
    if(id==='guide-watch')say(d.demo?'Demo selected · Fly starts it · A to take over':'Demo unavailable');
    else if(id==='guide-resume')say(d.demo?'Demo still active':'Your controls · release grips to pick up');
    else if(id==='guide-end')say(d.active?'Guide still active':'Guide closed · free flight');
    else this.message(message?.textContent||'',now,'desktop');
    ctx.state.debt=0;
    if(this.menu)ctx.state.warp=0;
  }

  // Exactly one grip and one target ray per observed hand. An overlay
  // interprets its own panel in seat space, never the old cockpit hit.
  sample(frame,seat){
    const v=seat&&this.review.active&&this.review.view();
    this.left=this.right=null;
    for(const source of frame.session.inputSources){
      const k=source.handedness;
      if(!['left','right'].includes(k)||!source.gripSpace||!source.gamepad||
         source.gamepad.connected===false||this[k])continue;
      const grip=frame.getPose(source.gripSpace,this.space);
      if(!tracked(grip?.transform)||grip.emulatedPosition)continue;
      const buttons=xrButtons(source.gamepad);
      if(!buttons.axes.every(Number.isFinite))continue;
      const t=source.targetRaySpace && frame.getPose(source.targetRaySpace,this.space);
      const ray=tracked(t?.transform) && !t.emulatedPosition && inSeat(t.transform,this.origin);
      const pointer=this.languagePage?pointerHit:this.moonPage&&this.menu?lunarHit19:pointerHit;
      const sample=this[k]={...inSeat(grip.transform,this.origin),...buttons,rawSqueeze:buttons.squeeze,
                            source,ray,hit:!seat||this.foot?null:ray && (v&&!this.languagePage?reviewHit(ray.pos,pointing(ray.quat),v):pointer(ray.pos,pointing(ray.quat)))};
      if(this.lastSource[k]!==source)this.blocked.add(k);
      this.lastSource[k]=source;
      if(!sample.squeeze)this.blocked.delete(k);
      if(this.blocked.has(k))sample.squeeze=false;
    }
    if(!this.ctx.box31?.active)this.ctx.mem29?.controller(this);
    return v;
  }

  read(frame,now) {
    const d=this.ctx.direct07, c=this.ctx.core;
    this.readCount++;
    this.adviceClosed25=false;
    if(readBox31(this,frame,now))return;
    if(this.ctx.pilotHost30?.running){this.ctx.pilotHost30.readXR(this,frame,now);return}
    if(this.overlay25||this.release25){
      this.lastRead=now;
      this.sample(frame,false);
      if(this.overlay25){
        this.release25=true;
        const advice=this.ctx.advice25;
        if(advice?.active){
          advice.read(this,now);
          this.adviceClosed25=!advice.active;
        }
        // Service25.advance consumes the same fresh sample once.
      }else if(released25(this.left)&&released25(this.right))this.release25=false;
      return;
    }
    const field=this.ctx.home24?.active?this.ctx.home24:this.ctx.pilot22?.active?this.ctx.pilot22:this.ctx.moon21;
    const outside=field?.active;
    if(outside)this.menu=field.paused;
    const lunar=!!this.ctx.moon19?.m?.owns;
    if(lunar&&!this.moonOwned&&!outside){
      this.wasAirborne=false;this.outcome=null;
      this.reset('');return;
    }
    if(this.moonOwned&&!lunar){
      this.moonOwned=false;this.moonPage=!!this.ctx.moon19?.m?.staging;
      this.cancelViewPress();this.touch.cancel(this);this.neutral();
    }
    const review=this.review, elapsed=(now-this.lastRead)/1000;
    if((!this.menu || review.active || this.foot) && Number.isFinite(this.lastRead) && (now<this.lastRead || now-this.lastRead>500)){
      this.reset('Tracking gap. Check controllers, then choose Fly.',true,'gap');return;
    }
    this.lastRead=now;
    const result=d?.everDemo?'Demo used':d?.initial==='transfer'?'Orbit practice':'Hand flown';
    const offset=d?.j?.finished && Number.isFinite(c.deck?.tdOff)?' · '+c.deck.tdOff.toFixed(1)+' m from center':'';
    const outcome=lunar||outside?null:this.escape.active?(this.escape.terminal?this.escape.current.status+' · Black box or choose a flight':null):c.s.crashed || this.ctx.cityGuard?.hit ? 'Flight ended · Black box to replay, or choose Retry' :
      d?.active && d.j.finished ? 'Parked on Pad 2 · '+result+offset+' · Bookmark or choose a flight' :
      d?.active && d.j.fail ? d.j.fail+' · Retry or exit guide' : null;
    if(!lunar&&!outside&&!this.escape.active&&!this.foot&&!review.active&&c.deck&&!c.deck.onDeck)this.wasAirborne=true;
    if(!this.escape.active&&!this.foot&&!review.active&&this.wasAirborne&&c.deck?.onDeck&&!exitReason11(this.ctx)){
      this.wasAirborne=false;
      this.outcome=outcome;
      this.reset('Parked · Exit aircraft. B for Pack flight or X for your watch on foot.');
      return;
    }
    if(this.escape.terminal&&!this.foot)this.recoverySite14();
    const announce=!this.escape.terminal||now-this.escape.finishAt>1900;
    if(announce&&!this.foot&&!review.active && outcome && outcome!==this.outcome){
      this.outcome=outcome;
      this.reset(outcome);return;
    }
    if(announce)this.outcome=outcome;
    const oldL=this.left,oldR=this.right;
    const v=this.sample(frame,true);
    const changed=(a,b)=>a?.source!==b?.source;
    if(!this.menu && (changed(oldL,this.left)||changed(oldR,this.right)||
        ((d?.active||this.foot||lunar) && (!this.left||!this.right)))){
      this.reset('Controller tracking changed. Release grips, then choose Fly.',true,'controllers');
      return;
    }
    if(outside)return;
    const delta=(a,b)=>pressEdges(changed(a,b)?null:a,b);
    const L=delta(oldL,this.left),R=delta(oldR,this.right);
    if(now>this.until)this.note='';
    const settings=opening=>readLanguage20(this,L,R,languageHit20(this.left?.hit,this.languagePage,opening),
      languageHit20(this.right?.hit,this.languagePage,opening));
    if(lunar||(this.menu&&this.moonPage&&this.ctx.moon19?.m)){
      if((oldL&&(changed(oldL,this.left)||oldL.ray&&!this.left?.ray))||
         (oldR&&(changed(oldR,this.right)||oldR.ray&&!this.right?.ray))){
        this.reset('Tracking changed · Check both controllers.');return;
      }
      if(this.menu&&settings('lunar'))return;
      pressLunar19(this,L,R,now);return;
    }
    if(this.foot){
      if((oldL&&changed(oldL,this.left))||(oldR&&changed(oldR,this.right))){
        this.reset('Tracking changed · Center the sticks before walking.');return;
      }
      this.foot.read(L,R,now);
      return;
    }
    if(review.active){
      // A lost ray, a page in the background or a stale pressed button
      // cannot unpause a recording or operate the live plane.
      const signalLost=(prev,hand)=>prev && (changed(prev,hand)||prev.ray&&!hand?.ray);
      if(signalLost(oldL,this.left)||signalLost(oldR,this.right)){
        this.languagePage=this.languageRelease=false;
        review.interrupt();return;
      }
      if(settings(replayEntry20(v)))return;
      const command=review.read(this.left,this.right,L,R,Number.isFinite(elapsed)?elapsed:0);
      if(command==='history31'&&v.box31){
        const p=review.player,clip=review.selection31;
        const tick=p?Math.round((p.film.first+p.at)*50):null;
        review.close();this.menu=true;this.cancelViewPress();this.touch.cancel(this);
        this.ctx.box31.open(clip,tick);
      }else if(command==='seat'){
        review.close();
        this.reset(outcome||'Paused · Release grips, then choose Fly.');
      }else if(command==='center')this.dispatch('center',now);
      return;
    }
    // Only a fresh edge has authority. Select a demo from the panel, never
    // from an accidental A press while following the guide.
    if(this.menu&&settings('seat'))return;
    if(R.secondary){this.dispatch(this.menu?'resume':'panel',now);return;}
    if(this.menu){
      if(L.secondary){this.dispatch('center',now);return;}
      const tile=(R.trigger?this.right:L.trigger?this.left:null)?.hit?.index;
      if(this.portPage && tile>=3 && tile<=26)pressPort17(this.ctx,this,tile,now);
      else if(this.systemsPage && tile>=3 && tile<=26)pressSystem12(this.ctx,this,tile,now);
      else if(tile>=0)this.dispatch(VR_MENU[tile][0],now);
      return;
    }
    if(this.ctx.port17?.freight?.remote){
      if(L.secondary)this.dispatch('center',now);
      if(R.primary)this.ctx.port17.freight.select('auto');
      return;
    }
    if(this.escape.active){
      if(L.secondary)this.dispatch('center',now);
      return;
    }
    if(this.cameraKey(L.secondary,now))return;
    const shortcut=R.primary||L.primary||L.thumb||R.thumb;
    if(this.ctx.state.whole===false||this.ctx.state.held||this.viewPress!==null||shortcut){
      this.touch.cancel(this);resetWarning14(this);
    }else if(this.liveView==='cockpit'){
      if(this.touch.read(this,{left:L,right:R},now)){resetWarning14(this);return;}
      updateWarning14(this,now);
    }else resetWarning14(this);
    if(R.primary)this.dispatch(d?.active?(d.demo?'guide-resume':'guide-arm'):'crew',now);
    else if(L.primary)this.dispatch('gear',now);
    else if(L.thumb)this.dispatch('brake',now);
    else if(R.thumb)this.dispatch('cut',now);
  }

  poll(dt) {
    const ctx=this.ctx,{state,core,input}=ctx;
    const box=ctx.box31;
    if(box?.active&&(panel31(box)||box.reviewing||!ctx.pilotHost30?.armed)){
      this.consumed=this.readCount;
      state.skipping=false;
      if(panel31(box)){state.warp=0;state.debt=0}
      input.commands.length=0;input.held.clear();
      return;
    }
    if(this.overlay25||this.release25){
      if(this.overlay25&&this.readCount===this.consumed)this.interrupt25();
      this.consumed=this.readCount;
      input.commands.length=0;
      input.held.clear();
      return;
    }
    if(this.readCount===this.consumed && !this.menu)this.reset('Waiting for fresh controller poses.');
    this.consumed=this.readCount;
    if(ctx.home24?.active||ctx.pilot22?.active||ctx.moon21?.active)return;
    state.view=this.escape.active||this.liveView==='chase'?0:1;
    state.skipping=false;
    state.warp=this.menu?0:1;
    if(this.menu)state.debt=0;
    input.commands.length=0;
    input.held.clear();
    if(ctx.moon19?.m?.owns||this.review.active||this.foot||this.escape.active)return;
    if(ctx.port17?.freight?.remote){
      state.view=0;
      if(this.menu)ctx.port17.freight.neutral();else ctx.port17.freight.hands(this);
      return;
    }
    const manual=pilotOwns(ctx),trim=hasTrim(core);
    if(manual!==this.manual||trim!==this.trim){
      // A rate stick is never carried into velocity trim or back into
      // deck hold. The pilot re-grips at neutral in the new reference.
      this.neutral();
      this.manual=manual;this.trim=trim;
    }
    const h=input.hands, enabled=manual&&!this.menu&&!ctx.direct07?.ready;
    const user=this.user=this.hands.update({left:this.left,right:this.right,dt,hand:h,trim,enabled});
    if(enabled)for(const k of springs)h[k]=user[k];
    if(user.throttleMoved){
      input.pads.letGo();
      input.throttleBy='xr';
      h.throttle=input.throttleWas=user.throttle;
    }
    input.throttleHeld=user.gripL;
  }

  draw(far,slices,camera,now,waiting='') {
    const {renderer}=this.ctx, {layer,target,panel}=this;
    let eye=this.eye;
    const old=renderer.getRenderTarget();
    const render=(scene,n,f)=>{
      eye.near=n;eye.far=f;
      layerDepth(eye.projectionMatrix.elements,n,f);
      eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
      renderer.render(scene,eye);
    };
    const {advice25,service25}=this.ctx;
    const overlay=advice25?.active?advice25:service25?.active&&service25.ui;
    const history=!!this.ctx.box31?.active;
    const earthFoot=!history&&!overlay&&this.foot?.v.earth14&&this.foot;
    const suit=history?null:overlay||(this.ctx.home24?.active?this.ctx.home24.ui:this.ctx.pilot22?.active?this.ctx.pilot22.ui:this.ctx.moon21?.active&&this.ctx.moon21.ui);
    if(!earthFoot&&!suit)panel.draw(this.ctx,this,now,waiting);
    const ring=this.ctx.ring?.open;
    const shift=!history&&far&&this.origin&&!this.ctx.mem29?.viewer&&this.ctx.home24?.active&&this.ctx.home24.shift26?.(inSeat(this.pose.transform,this.origin).pos);
    const scenePos=pos=>shift?pos.map((n,i)=>n+shift[i]):pos;
    try {
      if(far&&ring?.stereoCenter26&&this.origin&&camera){
        ring.stereoCenter26.fromArray(scenePos(inSeat(this.pose.transform,this.origin).pos)).applyQuaternion(camera.quaternion);
        ring.stereo26=true;
      }
      renderer.setRenderTargetFramebuffer(target,layer.framebuffer);
      for(const view of this.pose.views){
        const v=layer.getViewport(view);
        if(!v)continue;
        target.viewport.set(v.x,v.y,v.width,v.height);
        target.scissor.copy(target.viewport);
        renderer.setRenderTarget(target);
        renderer.clear(true,true,false);
        eye=this.eye;
        const local=earthFoot?earthFoot.local14(view):inSeat(view.transform,this.origin);
        eye.projectionMatrix.fromArray(view.projectionMatrix);
        eye.fov=2*Math.atan(1/eye.projectionMatrix.elements[5])*180/Math.PI;
        eye.aspect=v.width/v.height;
        if(far){
          eye.position.fromArray(scenePos(local.pos)).applyQuaternion(camera.quaternion);
          eye.quaternion.fromArray(local.quat).premultiply(camera.quaternion);
          this.ctx.earth.viewportHeight=v.height;
          eye.updateMatrixWorld(true);
          // Depth for ray-marched jets must use this exact eye, pose,
          // asymmetric lens and viewport. The second eye reuses the
          // first eye's target only after the first has finished drawing.
          const {fx,craft}=this.ctx;
          if(fx?.eyeDepth)fx.depth.draw(renderer,craft,eye,v.width,v.height,v);
          if(this.ctx.ring.open)this.ctx.ring.open.camera=eye;
          const renderWorld=()=>{
            render(far,1e4,1e8);
            for(const slice of slices){
              renderer.clearDepth();
              render(slice.scene,slice.near,slice.far);
            }
          };
          renderWorld();
          const home=this.ctx.home24;
          if(view.eye!=='right'&&home?.active&&home.album?.request&&suit===home.ui)
            home.album.expose(renderer,v,renderWorld,eye);
          else if(view.eye!=='right'&&this.ctx.mem29?.requested&&!home?.active)
            this.ctx.mem29.expose(renderer,eye,null,v,renderWorld);
        }
        // An instrument fixed to the seat, never stuck to the face.
        eye=this.hudEye;eye.projectionMatrix.fromArray(view.projectionMatrix);
        eye.position.fromArray(local.pos);eye.quaternion.fromArray(local.quat);
        renderer.clearDepth();
        render(suit?suit.group:earthFoot?earthFoot.ui.scene:panel.scene,.022,9);
      }
      this.drawn=true;
    }finally{if(ring)ring.stereo26=false;renderer.setRenderTarget(old);}
  }

  end(){
    const session=this.session;
    if(!session||this.exiting)return;
    this.exiting=true;
    if(this.overlay25)this.interrupt25();
    if(this.ctx.box31?.active)this.ctx.box31.interrupt();
    session.end().catch(()=>{this.finish(session);});
  }
  finish(session){
    if(this.session!==session)return;
    this.session=null;
    const keep=this.overlay25||this.ctx.box31?.active;
    if(this.ctx.box31?.active)this.ctx.box31.interrupt();
    else if(keep)this.interrupt25();
    else{
      interruptLunar19(this.ctx.moon19);
      this.ctx.port17?.freight?.leave();
    }
    this.finishRecovery14(performance.now(),true);
    this.foot?.dispose();
    this.foot=this.footUI=null;
    this.escape.save();
    this.review.close();
    this.newSeat();
    if(this.ctx.ring.open?.camera===this.eye)this.ctx.ring.open.camera=this.ctx.camera;
    const started=this.active;
    this.active=false;this.exiting=false;
    this.entryText('Enter VR','Fly, walk and use the EVA pack with two tracked controllers');
    this.panel?.dispose();
    // XR owns the framebuffer. Never ask Three to free it.
    if(this.target)this.ctx.renderer.properties.remove(this.target);
    this.panel=this.target=this.layer=this.pose=this.space=null;
    this.left=this.right=null;
    this.lastSource={};
    if(started){
      this.neutral();
      const ctx=this.ctx,d=ctx.direct07;
      this.menu=true;
      Object.assign(ctx.state,{warp:0,debt:0,skipping:false});
      if(!keep)ctx.state.view=1;
      // Carry only a deliberate manual velocity setting across to the
      // paused desktop. The normal desktop trim policy then owns pickup.
      if(d?.active && pilotOwns(ctx) && hasTrim(ctx.core)){
        d.pilot.release();
        d.pilot.trim={...ctx.input.hands,clock:{},rollKey:true,pitchKey:true,throttleKey:true};
        d.pilot.last={...ctx.input.hands};
      }
      this.hooks.exit(this.error);
      this.error='';
    }
  }
}
