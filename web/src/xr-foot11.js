import {readLanguage20} from './xr-language20.js';
import {w29} from './words29.js';
// In-headset mode switch. Keep flight, walking, and seated film controls
// disjoint even across stale triggers, tracking loss and context changes.
import {seatOrigin} from './xr-seat.js';
import {XRStride11,walkGuide11,headYaw11} from './xr-stride11.js';
import {XRWalkPanel11,walkHit11,fingerTip11} from './xr-walk-panel11.js';
import {USE} from './walk-core.js';
import {LiftButton11} from './xr-lift11.js';
import {RF,wrapPi} from './walk-math.js';
import {XRHop14} from './xr-hop14.js';
import {HopView14} from './xr-hop14-view.js';
import {XREva16,packLock16,packTracking16} from './xr-eva16.js';

export function walkLock11(xr){
  const hands=[xr.left,xr.right];
  if(hands.some(h=>!h))return 'Restore both controllers';
  if(hands.some(h=>h.rawSqueeze||h.squeeze))return 'Release the grips';
  if(hands.some(h=>!h.axes||h.axes.length!==2||!Number.isFinite(Math.hypot(...h.axes))||
    Math.hypot(...h.axes)>.14))return 'Center both sticks';
  return '';
}

export class FootSession11 {
  constructor(xr,now,v=xr.ctx.walk.v){
    this.xr=xr;this.ctx=xr.ctx;
    this.v=v;
    this.stride=new XRStride11();
    this.ui=new XRWalkPanel11();
    this.lift=v.earth14?null:new LiftButton11(v.stage.scene);
    this.aim=new XRHop14();
    this.pack=false;
    this.panelYaw=0;
    this.suit=new XREva16(xr.session??xr);
    this.marker=new HopView14(v.earth14?this.ui.scene:v.stage.scene);
    const prefs=xr.preferences14;
    this.basis=prefs?.basis==='body'?'body':'gaze';
    this.teleport=typeof v.step14==='function'&&prefs?.teleport!==false;
    this.mode='walk';this.nav=true;this.turn=prefs?.turn==='smooth'?'smooth':'snap';
    this.aim.wait=this.teleport&&!!xr.left?.trigger;
    this.v.look.pitch=0;this.v.down=null;this.v.lean=null;
    this.v.warp=1;this.v.debt=0;
    this.use=this.jump=false;
    this.v.pressed.clear();
    this.xr.origin=seatOrigin(xr.pose.transform);
    this.note=v.rescue14?'B · Rescue options':v.eva?.available?'B  ·  Pack flight':'Left stick to walk';this.until=now+2800;
    this.listener=null;
  }
  message(s,now){this.note=s;this.until=now+2600;}
  remember(){
    this.xr.preferences14={turn:this.turn,basis:this.basis,teleport:this.teleport};
  }
  clearInput(){
    this.use=this.jump=false;this.drag=null;
    this.suit.reset();
    this.v.eva?.neutral();
    this.stride.reset();
    if(this.lift)this.lift.ready=false;
    // The left trigger may itself have selected Resume or a recording.
    // Its first release belongs to the old context, even after a reset.
    if(this.aim){
      this.aim.reset();
      this.aim.wait=this.mode==='walk'&&this.teleport&&!!this.xr.left?.trigger;
    }
    this.marker?.draw(null);
    if(this.snapshot?.hop)this.snapshot={...this.snapshot,mode:this.mode,hop:null,aiming:false};
  }
  interrupt(note){
    this.mode='pause';
    this.pack=!!this.v.eva?.active;
    this.panelYaw=this.pack?headYaw11(this.xr):0;
    this.reference=null;
    this.clearInput();
    this.v.debt=0;
    this.v.arrival?.audio?.stop();
    this.xr.ctx?.ferry27?.beacon?.quiet();
    this.note=note||'Paused';this.until=Infinity;
  }
  modeTo(mode,now,reason=''){
    const xr=this.xr;
    const active=!!this.v.eva?.active;
    if(mode==='watch'&&!this.hasWatch())return;
    // Watch advances the world too. A tracking pause cannot be bypassed
    // by pressing X with a disconnected hand or a displaced stick.
    if((mode==='walk'||this.mode==='pause'&&mode==='watch')&&walkLock11(xr)){
      this.message(walkLock11(xr),now);return;
    }
    if(mode!=='walk' && this.mode==='walk'){
      // Place the panel where the person was looking. Preserve their
      // world heading when changing the tracking reference.
      this.reference={heading:this.v.look.heading,origin:xr.origin,active};
      // An active pack has a physical orientation. Put the paused sheet
      // at the viewer's current azimuth without jumping the outside world.
      if(active)this.panelYaw=headYaw11(xr);
      else{
        this.v.look.heading=wrapPi(this.v.look.heading+headYaw11(xr));
        xr.origin=seatOrigin(xr.pose.transform);
      }
    }else if(mode==='walk'&&this.reference){
      // Looking sideways to open a menu must not steer the next body step.
      if(this.basis==='body'||this.reference.active){
        if(!this.reference.active&&!active)this.v.look.heading=this.reference.heading;
        xr.origin=this.reference.origin;
      }
      this.reference=null;
    }
    if(mode!=='pause'||!active)this.panelYaw=0;
    this.mode=mode;this.pack=mode==='pause'&&active;this.clearInput();
    xr.menu=mode==='pause';
    this.ctx.state.last=now;
    this.v.debt=0;
    if(xr.menu)this.v.arrival?.audio?.stop();
    this.message(reason,now);
  }
  hasWatch(){
    const v=this.v;
    return !this.ctx?.ferry27?.gate&&!this.ctx?.ferry27?.branch?.active&&!this.ctx?.journey26?.busy&&!v.eva?.active&&!v.earth14&&(!v.rescue14||v.arrival?.clock?.duration>0);
  }
  packInfo(){
    const v=this.v,e=v.eva;
    return !v.earth14&&!v.rescue14&&(e?.active||e?.available)?e.info():null;
  }
  model(now){
    const {xr,v,ctx}=this,w=v.arrival,c=w?.clock;
    const eva=this.packInfo(),pack=!!eva&&(this.pack||!!eva.active);
    const pending=this.suit.pending?.id;
    const yaw=headYaw11(xr);
    let guide=eva?.active?null:v.earth14?v.guide14?.(yaw):walkGuide11(v,yaw);
    // Once at the rail, the interesting direction is the pad, not the
    // few centimetres to the center of the floor waypoint.
    const o=v.core.o;
    if(guide?.label!=='Pad 2 window')this.atRail=false;
    if(guide?.label==='Pad 2 window'&&(this.atRail||guide.range<.42)&&(v.rescue14||o.craft)){
      this.atRail=true;
      const target=v.rescue14||{s:o.craftS,c:o.craftC,h:0};
      const along=RF*wrapPi((target.s-o.s)/RF),across=target.c-o.c;
      guide={...guide,label:v.rescue14?'E-01 cell':'Pad 2 below',
        bearing:wrapPi(Math.atan2(across,along)-v.look.heading-yaw)*180/Math.PI,
        range:Math.hypot(along,across,o.h-(target.h||0))};
    }
    const freight=ctx.port17?.freight;
    const branch=ctx.ferry27?.branch?.active?.name;
    const delivery=(!branch&&!v.rescue14&&!v.earth14&&!eva?.active&&o.open&&o.craft)?freight?.visitor():null;
    if(delivery&&this.followFreight&&this.atRail&&!c?.playing){
      const a=RF*wrapPi((delivery.s-o.s)/RF),z=delivery.c-o.c;
      guide={...guide,label:delivery.stand+' · '+delivery.name,
        bearing:wrapPi(Math.atan2(z,a)-v.look.heading-yaw)*180/Math.PI,
        range:Math.hypot(a,z,o.h-delivery.h)};
    }
    const route26=this.mode==='walk'&&!this.aim?.busy&&!v.earth14?ctx.journey26?.guide(v,yaw):null;
    if(route26)guide=route26;
    const tip=this.note&&now<this.until?this.note:'';
    const action=eva?.active||v.earth14||this.aim?.busy?'':o.use===USE.screen?'Screen only':guide?.action||'';
    return {route26,branch,visit24:!!ctx.home24?.visitable,mode:this.mode,turn:this.turn,nav:this.nav,guide,action,delivery,
      eva,pack,pending,panelYaw:this.panelYaw,rolling:this.suit.rolling,waiting:!!eva?.active&&this.suit.neutral,
      grab:this.suit.layout.grab,stickRoll:this.suit.layout.stickRoll,
      grabbing:!!this.suit.origin,rollWait:this.suit.waitHorizontal,
      rescue:!!v.rescue14,earth:!!v.earth14,watch:this.hasWatch(),archive:!branch&&!v.earth14&&!!w,
      basis:this.basis,teleport:this.teleport&&!ctx.journey26?.busy,hop:this.aim?.target??null,aiming:!!this.aim?.busy,
      lock:pack&&(this.mode!=='walk'||this.suit.neutral)?packLock16(xr,!!pending||this.mode==='walk'):
        this.mode==='walk'?'':walkLock11(xr),
      title:guide?.label||(v.rescue14?'E-01 recovery':'Ring promenade'),
      hint:eva?.active?'B · Pack controls':action?'A or trigger · '+action:v.rescue14?'B · Rescue options':
        eva?'B · Pack flight':branch?'B · '+branch:'X · Watch my arrival',
      note:tip,audio:!!ctx.sound?.on,
      arrival:{valid:!!w?.ready,notice:w?.notice||'',title:c?.track?.title||'',items:w?.items||[],id:c?.track?.id??null,
        playing:!!c?.playing,paused:!!c?.paused,at:c?.time||0,duration:c?.duration||0,
        touch:c?.touchdown??null,bearing:w?.bearing??null,range:w?.range??null,lead:c?.lead,mode:c?.mode}};
  }
  // Keep simulation paused while acknowledging a menu selection. The
  // release belongs to that selection even when it came from the left
  // trigger, which normally starts teleport or lift.
  packRelease(now){
    const {xr,suit,v}=this,{id,owners}=suit.pending;
    if(!packTracking16(xr)||!suit.same(xr,owners)){
      this.interrupt('Tracking changed · Select again');
      xr.menu=true;
      return;
    }
    if(packLock16(xr,true))return;
    suit.pending=null;
    const before=this.packInfo();
    if(!before)return;
    if(id==='arm'&&this.reference&&this.basis==='body')v.look.heading=this.reference.heading;
    const note=id==='resume'||id==='release'?'':v.eva.action(id);
    const after=this.packInfo();
    if(id==='arm'&&!after?.active||id==='stow'&&after?.active||
      id==='assist'&&!after?.assist||after?.failed){
      this.message(note||after?.note||'Check pack status',now);
      return;
    }
    this.modeTo('walk',now,note);
    if(after?.active)suit.ready(xr,after);
    // modeTo clears every queued edge. Queue the cut only after handing
    // flight control back to the next accepted tick.
    if(id==='release'&&after?.active)this.message(v.eva.action('release'),now);
  }
  act(id,fraction,now){
    const {xr,ctx,v}=this,w=v.arrival;
    if(id==='leave'){this.clearInput();xr.end();return;}
    if(id==='finish'&&v.rescue14&&this.mode==='pause'){
      this.clearInput();v.finish14();return;
    }
    if(id==='center'){
      xr.origin=seatOrigin(xr.pose.transform);
      this.panelYaw=0;
      this.reference=null;
      this.clearInput();
      this.message('Centered',now);return;
    }
    if(this.mode==='pause'&&id==='pack'&&this.packInfo()){
      this.pack=true;this.message('',now);return;
    }
    if(this.mode==='pause'&&(this.pack||v.eva?.active)){
      if(id==='back'&&!v.eva?.active){this.pack=false;this.message('',now);return;}
      if(id==='sound'){ctx.sound?.mute?.(ctx.sound.on);return;}
      if(id==='grab'||id==='roll'){
        const layout=this.suit.layout;
        if(id==='grab'){
          layout.grab=!layout.grab;
          this.message(layout.grab?'Grab anywhere. Hold the left grip, move your hand, then release to reset.':
            'Left stick to move. Left trigger to rise, left grip to descend.',now);
        }else{
          layout.stickRoll=!layout.stickRoll;
          this.message(layout.stickRoll?'Hold the right grip and move the right stick sideways to roll.':
            'Hold the right grip and twist your wrist to roll.',now);
        }
        return;
      }
      if(['arm','stow','assist','retry','resume','release'].includes(id)){
        if(!packLock16(xr))this.suit.request(id,xr);
        return;
      }
      if(['law','guard','next','prev','target'].includes(id)){
        this.message(v.eva.action(id),now);
      }
      return;
    }
    if(id==='home24'&&this.mode==='pause'&&!walkLock11(xr)){ctx.home24?.open('resume');return}
    if(id==='original29'&&this.mode==='pause'&&!walkLock11(xr)){
      const branch=ctx.ferry27?.branch,id=branch?.active?.id;
      if(!id)return;
      this.clearInput();
      // Finish the current paused XR frame before relinquishing its walker.
      queueMicrotask(()=>{
        if(xr.foot===this&&this.mode==='pause'&&branch.active?.id===id&&!branch.original())
          this.message(w29(branch.issue),performance.now())
      });
      return
    }
    if(id==='delivery'&&!ctx.ferry27?.branch?.active&&this.mode==='pause'&&!v.eva?.active){
      const f=ctx.port17?.freight,a=f?.visitor();
      if(!a)return;
      if(a.next&&!f.offer(a.next,ctx.core.s.t))this.message('Waiting for a stand',now);
      else {this.followFreight=true;this.message((a.next?'Requested · ':'Track · ')+a.detail+' · B resumes',now);}
      return;
    }
    if(id==='pause'||id==='resume'||id==='watch'){
      this.modeTo(id==='resume'?'walk':id,now);return;
    }
    if(id==='turn'){
      this.turn=this.turn==='snap'?'smooth':'snap';
      this.stride.reset();this.remember();return;
    }
    if(id==='basis'){
      this.basis=this.basis==='body'?'gaze':'body';
      this.remember();
      this.message(this.basis==='body'?'Body heading · Look around while walking straight.':'Gaze · Walk where you look.',now);
      return;
    }
    if(id==='teleport'){
      this.clearInput();this.teleport=!this.teleport;
      this.remember();
      this.message(this.teleport?'Hold left trigger to aim. Release to move. A or grip cancels.':'Teleport off · Left stick to walk.',now);
      return;
    }
    if(id==='nav'){this.nav=!this.nav;return;}
    if(id==='sound'){ctx.sound?.mute?.(ctx.sound.on);return;}
    if(!w)return;
    const c=w.clock;
    if(id==='prev'||id==='next'){
      const i=w.items.findIndex(row=>row.id===c.track?.id),n=w.items.length;
      if(n)w.action('select',w.items[(i+n+(id==='next'?1:-1))%n].id);
      return;
    }
    if(id==='seek'){
      if(Number.isFinite(fraction))w.action('seek',fraction*c.duration);
      return;
    }
    if(id.startsWith('lead-'))w.action('arrival',+id.slice(5));
    else if(['stop','play','full','pass','again'].includes(id))w.action(id);
    if(c.playing&&!c.paused&&this.mode==='watch')this.modeTo('walk',now);
  }
  read(L,R,now){
    const {xr,v}=this;
    const model=this.model(now);
    for(const h of [xr.left,xr.right])if(h)h.hit=walkHit11(h,model,xr);
    if(this.suit.pending){
      if(R.secondary||L.secondary){
        this.suit.pending=null;this.message('Selection canceled',now);
      }else this.packRelease(now);
      return;
    }
    if(this.mode!=='walk'&&readLanguage20(xr,L,R,xr.left?.hit?.id,xr.right?.hit?.id))return;
    if(this.mode==='pause'&&model.pack&&R.secondary){
      if(!model.eva.failed)this.act('resume',null,now);
      return;
    }
    if(this.mode==='pause'&&model.pack&&R.primary&&model.eva.line>0&&!model.eva.failed){
      this.act('release',null,now);return;
    }
    if(R.secondary){this.modeTo(this.mode==='walk'?'pause':'walk',now);return;}
    if(L.secondary){this.act('center',null,now);return;}
    if(this.mode==='walk'&&model.eva?.active){
      const o=model.eva;
      if(!packTracking16(xr)||!this.suit.same(xr)){
        this.interrupt('Tracking interrupted · Select Resume when ready');
        xr.menu=true;return;
      }
      if(o.failed){this.modeTo('pause',now,o.note);return;}
      if(this.suit.neutral){
        if(R.primary&&o.line>0)v.eva.control({cut:true});
        else if(!packLock16(xr,true))this.suit.ready(xr,o);
        return;
      }
      v.eva.control(this.suit.sample(xr,R,o));
      return;
    }
    if(this.mode==='walk'&&this.ctx.journey26?.busy){
      if(L.primary)this.ctx.journey26.faster(v);
      return;
    }
    if(this.mode==='walk'&&this.teleport){
      const result=this.aim.read(xr,v,L,R,now);
      if(result!==null){
        this.use=this.jump=false;
        if(this.lift)this.lift.ready=false;
        if(result)this.message(result,now);
        return;
      }
    }
    if(!model.pack&&L.primary&&this.hasWatch()){this.modeTo(this.mode==='watch'?'walk':'watch',now);return;}
    const click=R.trigger?xr.right:L.trigger?xr.left:null;
    if(this.mode!=='walk'){
      if(R.primary&&this.mode==='watch'){this.modeTo('walk',now);return;}
      if(click){
        this.drag=click.hit?.id==='seek'?click.source:null;
        if(click.hit?.id)this.act(click.hit.id,click.hit.fraction,now);
      }else if(this.drag){
        const held=[xr.left,xr.right].find(h=>h?.source===this.drag&&h.trigger&&h.ray);
        if(!held)this.drag=null;
        else if(held.hit?.id==='seek')this.act('seek',held.hit.fraction,now);
      }
      return;
    }
    if(model.route26?.platform&&(R.primary||R.trigger)){
      this.ctx.journey26.choose(v,R.primary?0:1);return;
    }
    if(R.trigger&&xr.right?.hit?.id==='watch'){this.modeTo('watch',now);return;}
    if(R.thumb&&!v.earth14&&!v.arrival?.clock.playing&&this.ctx.journey26?.cycle(v))return;
    if(R.thumb&&v.arrival?.clock.playing)this.act('play',null,now);
    if(L.thumb)this.jump=true;
    if(v.earth14)return;
    const touched=this.lift.contact(v.core.o,v.look.heading,xr.right&&fingerTip11(xr.right),now);
    if(R.primary||R.trigger||touched){
      if(v.rescue14&&(v.core.o.use===USE.board||v.core.o.use===USE.hatch)){
        this.message('B · Rescue options',now);return;
      }
      if(v.core.o.use===USE.screen){
        this.message('Terminal available on screen · B for menu',now);return;
      }
      this.use=true;
      if(this.model(now).action)this.lift.heldUntil=now+220;
    }
  }
  controls(dt){
    const {v,xr}=this;
    const c=this.stride.controls(xr,v,this.mode==='walk'&&!v.eva?.active&&!this.aim?.busy?dt:0,
      {turn:this.turn,basis:this.basis,use:this.use,jump:this.jump});
    if(dt>0){this.use=false;this.jump=false;}
    return c;
  }
  draw(now,view){
    this.listener={heading:this.v.look.heading+headYaw11(this.xr),
      axes:{fwd:view.fwd,right:view.right,up:view.lean}};
    this.lift?.draw(this.v.core.o,!!this.ctx.walk.visit.trip,now);
    const model=this.model(now);
    if(model.eva?.active&&this.mode==='walk')this.suit.feedback(this.xr,model.eva);
    this.marker.draw(model.hop,this.v);
    this.snapshot=model;
    for(const h of [this.xr.left,this.xr.right])if(h)h.hit=walkHit11(h,model,this.xr);
    this.ui.draw(this.xr,model,now);
  }
  dispose(){
    this.clearInput();
    this.aim.reset();
    this.v.look.pitch=0;
    this.v.debt=0;this.v.useHeld=false;this.v.usePulse=false;
    this.v.arrival?.audio?.stop();
    this.xr.ctx?.ferry27?.beacon?.quiet();
    this.lift?.dispose();
    this.marker.dispose();
    this.ui.dispose();
  }
}
