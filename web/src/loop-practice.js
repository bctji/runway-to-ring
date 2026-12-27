// Wait at the measured entry until the pilot acts. A held on-screen
// control is another pilot input. The exercise never sets a pose.
import { AUTO, SAS } from './core.js';
import { LoopReady09 } from './loop-ready09.js';
const deg=180/Math.PI;
const heading=d=>Math.atan2(d.vertical,-d.along)*deg;
const delta=(a,b)=>(a-b+540)%360-180;
export const RELEASE_DEGREES=338;
export class LoopPractice {
  constructor(core,repeat=false) {
    this.repeat=repeat;
    this.laps=0;this.released=0;
    this.ready=true;
    this.direction=heading(core.deck);
    this.path=0;
    this.inverted=this.back=this.up=this.down=false;
    this.end=0;
    this.aborted=false;
    this.at=core.s.t;
  }

  powerReady(h) { return h.throttle >= (this.repeat ? .95 : .99); }
  otherStart(h) { return h.pitch<-.25 || Math.abs(h.roll)>.35 || Math.abs(h.yaw)>.35; }

  // Called after each fresh poll of the user's controls, before core.controls.
  poll(ctx) {
    if(typeof document==='undefined'||(!this.ready&&!this.prompt?.press))return;
    if(!this.prompt&&this.ready&&!ctx.xr?.active)this.prompt=new LoopReady09(ctx,this);
    this.prompt?.poll();
  }
  suspend() { this.prompt?.suspend(); }
  dispose() { this.prompt?.dispose(); }

  // Wait for a definite input. Neutral joystick jitter cannot eat the entry.
  // Deliberately pushing or rolling instead also starts ordinary flight.
  waiting(ctx) {
    const h=ctx.input.hands;
    if(!this.ready)return false;
    if(!this.available(ctx)){this.aborted=true;this.ready=false;this.dispose();return false;}
    if(this.otherStart(h) || (h.pitch>=.95 && this.powerReady(h))){
      this.ready=false;
      this.prompt?.dismiss();
    }
    return this.ready;
  }

  available(ctx) {
    const {s,tv,guard,ringAir}=ctx.core;
    return !s.crashed && !ctx.cityGuard.hit && !ctx.cityGuard.active && !guard.flying &&
      s.auto===AUTO.off && s.sas!==SAS.deck && tv.hands===1 && !tv.on && !tv.flying && ringAir.inside>.5;
  }

  sample(ctx) {
    const {s,deck:d,ringAir:a}=ctx.core;
    if(this.ready||(!this.repeat&&this.end)||this.aborted||s.t===this.at)return;
    if(this.repeat&&!ctx.core.m._oc_loop_active()){this.aborted=true;this.released=s.t;return;}
    if(!this.available(ctx)||s.t<this.at||Math.hypot(d.vertical,d.along)<5 || d.height<0 || d.height>=300){
      this.aborted=true;return;
    }
    const next=heading(d);
    this.path+=delta(next,this.direction);
    this.direction=next;
    this.at=s.t;
    if(d.vertical>10)this.up=true;
    if(this.up && Math.cos(a.pitch/deg)*Math.cos(a.bank/deg)<-.65)this.inverted=true;
    if(this.up && d.along>10)this.back=true;
    if(this.back && d.vertical<-10)this.down=true;
    if(this.repeat && this.path>=360*(this.laps+1) && this.inverted && this.down && d.along<-15 && Math.abs(a.bank)<35 && Math.abs(d.vertical)<8){
      this.laps++;this.end=s.t;this.up=this.back=this.down=this.inverted=false;
    }
    if(!this.repeat && this.path>=360 && this.inverted && this.down && d.along<-25 && Math.abs(a.bank)<35 &&
       Math.abs(a.pitch)<35 && Math.abs(d.vertical)<5)this.end=s.t;
  }

  status(ctx) {
    const {s,deck:d,guard}=ctx.core;
    if(this.released && s.t-this.released<4 && this.available(ctx)){
      return {line:'FREE HANDS · '+this.laps+' LOOP'+(this.laps===1?'':'S')+' · YOUR CONTROLS',
        hint:'6 to brake in deck hold · Backspace to restart'};
    }
    if(this.aborted||!this.available(ctx))return null;
    if(this.repeat){
      if(this.ready)return {line:'LOOP TRAINING · PITCH + POWER ASSIST · GUARD '+(guard.on?'ON':'OFF'),
        hint:ctx.input.hands.throttle<.95?'Set full power · Z':'Hold S or pull fully back to begin'};
      return {line:'LOOPS  '+this.laps+'   ·   '+ Math.round(d.height)+' m   ·   '+Math.round(s.prop)+' kg',
        hint:s.prop<850?'Low fuel · Release then tap 6 to brake':this.end&&s.t-this.end<1.8?'Keep holding or release and tap 6 to brake':'Pitch + power assist · Keep holding to continue'};
    }
    if(this.ready)return {line:'RING LOOP   ·   FREE HANDS   ·   TV OFF   ·   GUARD '+(guard.on?'ON':'OFF'),
      hint:ctx.input.hands.throttle<.99?'Set full power to begin · Z':'Hold S or pull fully back to begin'};
    if(this.end)return s.t-this.end<4?{line:'LOOP COMPLETE   ·   360°',hint:'Ease power · Keep flying or press Backspace to retry'}:null;
    const path=Math.max(0,Math.min(359,Math.floor(this.path)));
    const released=ctx.input.hands.pitch<.2;
    const hint=this.path>=RELEASE_DEGREES && this.down ?
      (released?'Let the aircraft finish the turn':'Release now · Center the stick'):
      (released?'Pull fully back · Backspace to retry':'Keep holding · Release on cue');
    return {line:'RING LOOP   ·   '+path+'°   /   360°   ·   '+Math.round(d.height)+' m',hint};
  }
}
