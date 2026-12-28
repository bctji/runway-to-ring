// In-headset mode switch. Keep flight, walking, and seated film controls
// disjoint even across stale triggers, tracking loss and context changes.
import {seatOrigin} from './xr-seat.js';
import {XRStride11,walkGuide11,headYaw11} from './xr-stride11.js';
import {XRWalkPanel11,walkHit11,fingerTip11} from './xr-walk-panel11.js';
import {USE} from './walk-core.js';
import {LiftButton11} from './xr-lift11.js';
import {RF,wrapPi} from './walk-math.js';

export function walkLock11(xr){
  const hands=[xr.left,xr.right];
  if(hands.some(h=>!h))return 'Restore both controllers';
  if(hands.some(h=>h.rawSqueeze||h.squeeze))return 'Release the grips';
  if(hands.some(h=>h.axes.some(x=>!Number.isFinite(x)||Math.abs(x)>.14)))return 'Center both sticks';
  return '';
}

export class FootSession11 {
  constructor(xr,now){
    this.xr=xr;this.ctx=xr.ctx;
    this.v=xr.ctx.walk.v;
    this.stride=new XRStride11();
    this.ui=new XRWalkPanel11();
    this.lift=new LiftButton11(this.v.stage.scene);
    this.mode='walk';this.nav=true;this.turn='snap';
    this.v.look.pitch=0;this.v.down=null;this.v.lean=null;
    this.v.warp=1;this.v.debt=0;
    this.use=this.jump=false;
    this.v.pressed.clear();
    this.xr.origin=seatOrigin(xr.pose.transform);
    this.note='At the ladder · Left stick to walk';this.until=now+2800;
    this.listener=null;
  }
  message(s,now){this.note=s;this.until=now+2600;}
  interrupt(note){
    this.mode='pause';
    this.use=this.jump=false;
    this.drag=null;
    this.stride.reset();this.lift.ready=false;
    this.v.debt=0;
    this.v.arrival?.audio?.stop();
    this.note=note||'Paused';this.until=Infinity;
  }
  modeTo(mode,now,reason=''){
    const xr=this.xr;
    // Watch advances the world too. A tracking pause cannot be bypassed
    // by pressing X with a disconnected hand or a displaced stick.
    if((mode==='walk'||this.mode==='pause'&&mode==='watch')&&walkLock11(xr)){
      this.message(walkLock11(xr),now);return;
    }
    if(mode!=='walk' && this.mode==='walk'){
      // Place the panel where the person was looking. Preserve their
      // world heading when changing the tracking reference.
      this.v.look.heading=wrapPi(this.v.look.heading+headYaw11(xr));
      xr.origin=seatOrigin(xr.pose.transform);
    }
    this.mode=mode;this.use=this.jump=false;this.drag=null;
    this.stride.reset();this.lift.ready=false;
    xr.menu=mode==='pause';
    this.ctx.state.last=now;
    this.v.debt=0;
    if(xr.menu)this.v.arrival?.audio?.stop();
    this.message(reason,now);
  }
  model(now){
    const {xr,v,ctx}=this,w=v.arrival,c=w?.clock;
    const yaw=headYaw11(xr);
    let guide=walkGuide11(v,yaw);
    // Once at the rail, the interesting direction is the pad, not the
    // few centimetres to the center of the floor waypoint.
    const o=v.core.o;
    if(guide?.label!=='Pad 2 window')this.atRail=false;
    if(guide?.label==='Pad 2 window'&&(this.atRail||guide.range<.42)&&o.craft){
      this.atRail=true;
      const along=RF*wrapPi((o.craftS-o.s)/RF),across=o.craftC-o.c;
      guide={...guide,label:'Pad 2 below',bearing:wrapPi(Math.atan2(across,along)-v.look.heading-yaw)*180/Math.PI,range:Math.hypot(along,across,o.h)};
    }
    const tip=this.note&&now<this.until?this.note:'';
    const action=o.use===USE.screen?'Screen only':guide?.action||'';
    return {mode:this.mode,turn:this.turn,nav:this.nav,guide,action,
      lock:this.mode==='walk'?'':walkLock11(xr),
      title:guide?.label||'Ring promenade',hint:action?'A or trigger · '+action:'X · Watch my arrival',
      note:tip,audio:!!ctx.sound?.on,
      arrival:{valid:!!w?.ready,notice:w?.notice||'',title:c?.track?.title||'',items:w?.items||[],id:c?.track?.id??null,
        playing:!!c?.playing,paused:!!c?.paused,at:c?.time||0,duration:c?.duration||0,
        touch:c?.touchdown??null,bearing:w?.bearing??null,range:w?.range??null,lead:c?.lead,mode:c?.mode}};
  }
  act(id,fraction,now){
    const {xr,ctx,v}=this,w=v.arrival;
    if(id==='leave'){xr.end();return;}
    if(id==='center'){
      xr.origin=seatOrigin(xr.pose.transform);
      this.lift.ready=false;
      this.message('Centered',now);return;
    }
    if(id==='pause'||id==='resume'||id==='watch'){
      this.modeTo(id==='resume'?'walk':id,now);return;
    }
    if(id==='turn'){this.turn=this.turn==='snap'?'smooth':'snap';this.stride.reset();return;}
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
    if(R.secondary){this.modeTo(this.mode==='walk'?'pause':'walk',now);return;}
    if(L.secondary){this.act('center',null,now);return;}
    if(L.primary){this.modeTo(this.mode==='watch'?'walk':'watch',now);return;}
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
    if(R.trigger&&xr.right.hit?.id==='watch'){this.modeTo('watch',now);return;}
    if(R.thumb&&v.arrival?.clock.playing)this.act('play',null,now);
    if(L.thumb)this.jump=true;
    const touched=this.lift.contact(v.core.o,v.look.heading,xr.right&&fingerTip11(xr.right),now);
    if(R.primary||R.trigger||touched){
      if(v.core.o.use===USE.screen){
        this.message('Terminal available on screen · B for menu',now);return;
      }
      this.use=true;
      if(this.model(now).action)this.lift.heldUntil=now+220;
    }
  }
  controls(dt){
    const {v,xr}=this;
    const c=this.stride.controls(xr,v,this.mode==='walk'?dt:0,
      {turn:this.turn,use:this.use,jump:this.jump});
    if(dt>0){this.use=false;this.jump=false;}
    return c;
  }
  draw(now,view){
    this.listener={heading:this.v.look.heading+headYaw11(this.xr),
      axes:{fwd:view.fwd,right:view.right,up:view.lean}};
    this.lift.draw(this.v.core.o,!!this.ctx.walk.visit.trip,now);
    const model=this.model(now);
    this.snapshot=model;
    for(const h of [this.xr.left,this.xr.right])if(h)h.hit=walkHit11(h,model,this.xr);
    this.ui.draw(this.xr,model,now);
  }
  dispose(){
    this.v.look.pitch=0;
    this.v.debt=0;this.v.useHeld=false;this.v.usePulse=false;
    this.v.arrival?.audio?.stop();
    this.lift.dispose();
    this.ui.dispose();
  }
}
