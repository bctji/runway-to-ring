// Watch a recording in the world the walker is in now. The playback
// clock and listener are separate from flight, stepping and the archive.
import {unit,cross} from './frames.js';
import {ArrivalClock,distanceToStand,directionTo,CLEAR} from './arrival-playback.js';
import {ArrivalPanel} from './arrival-panel.js';
import {ArrivalSound} from './arrival-sound.js';
import {USE} from './walk-core.js';
import {inHall} from './walk-math.js';
import {local,HALL} from './visit-plan.js';

export class WatchArrival {
  constructor(ctx,v){
    this.ctx=ctx;this.v=v;
    this.clock=new ArrivalClock();
    this.audio=new ArrivalSound(ctx);
    this.panel=new ArrivalPanel((event,value)=>this.action(event,value));
    this.items=[];this.tracks=[];this.open=false;this.loading=true;
    this.lastNotice='';this.range=null;this.pose=null;this.visible=false;
    this.held=()=>{if(document.hidden&&this.clock.playing){
      this.clock.paused=true;this.audio.stop();this.clock.seek=true;
    }};
    document.addEventListener('visibilitychange',this.held);
    const first=ctx.blackbox?.arrival;
    if(first)this.setTracks([first]);
    this.load();
  }
  async load(){
    try{
      const found=await this.ctx.blackbox?.arrivals?.();
      if(!this.disposed && found?.length)this.setTracks(found);
    }catch{this.lastNotice='Local archive unavailable';}
    finally{this.loading=false;}
  }
  setTracks(tracks){
    this.tracks=tracks;
    this.items=tracks.map(({id,title,cause,duration,touch,legacy,created})=>({id,title,cause,duration,touch,legacy,created}));
    if(!this.clock.track)this.clock.select(tracks[0]);
  }
  get ready(){
    if(!this.clock.track)return false;
    return this.gap>=CLEAR && !this.v.down;
  }
  get notice(){
    if(!this.clock.track){
      if(this.loading)return 'Checking your flight recordings…';
      if(!this.ctx.blackbox?.tape?.enabled)return 'Recorder off. Enable it before your next flight.';
      return this.lastNotice||'Land on the strip or bookmark a Ring flight first.';
    }
    if(this.gap<CLEAR)return 'Walk '+Math.max(1,Math.ceil(CLEAR-this.gap))+' m farther from the ship.'+(this.ctx.hud?.touch?'':'  W to walk');
    if(this.clock.end)return 'Playback finished · Sound still arriving';
    return this.lastNotice;
  }
  action(name,value){
    if(this.disposed||!this.visible)return;
    const c=this.clock,wasPlaying=c.playing;
    this.lastNotice='';
    if(name==='open'){
      if(document.pointerLockElement)document.exitPointerLock();
      this.open=true;
    }else if(name==='fold')this.open=false;
    else if(name==='stop')this.stop();
    else if(name==='select'){
      const found=this.tracks.find(t=>t.id===value);
      if(found){this.stop();c.select(found);this.open=true;}
    }else if(!this.ready){
      this.open=true;
    }else if(name==='look'){
      // The only playback command which changes the walker's view.
      // A single bearing, never a forced pan or a camera lock.
      if(!c.playing)c.scrub(c.time);
      const shot=c.track.read(c.time);
      const target=shot&&directionTo(this.ear,shot.at,this.theta,this.v.look.heading);
      if(target && target.bearing!=null){
        this.v.look.heading=target.heading;this.v.look.pitch=target.pitch;
      }
    }else if(name==='full'){
      c.mode='full';c.lead=c.pass=null;c.cue(0);
    }else if(name==='pass'){
      if(!c.closest(this.ear))this.lastNotice='No airborne pass in this recording.';
    }else if(name==='arrival' && Number.isFinite(value))c.arrival(value);
    else if(name==='play')c.play();
    else if(name==='seek')c.scrub(value);
    else if(name==='again')c.cue(c.start);
    if(!wasPlaying&&c.playing&&!c.paused&&this.ctx.hud?.touch&&innerWidth<innerHeight)this.open=false;
    this.refresh();
  }
  stop(){
    this.clock.stop();this.audio.stop();
    this.pose=null;this.range=this.bearing=null;
  }
  refresh(){
    const c=this.clock;
    this.panel.update({visible:this.visible&&!this.ctx.xr?.active,open:this.open,playing:c.playing,paused:c.paused,
      valid:this.ready,notice:this.notice,title:c.track?.title||'',id:c.track?.id??null,items:this.items,
      at:c.time,duration:c.duration,touch:c.touchdown,mode:c.mode,lead:c.lead,
      bearing:this.bearing??null,range:this.range??null});
  }
  frame(o,view,open){
    const {v,ctx,clock:c}=this;
    this.ear=view.eye;this.theta=o.upTheta;
    this.gap=distanceToStand(o);
    const blocked=!!(v.readingOn||v.reading>0||ctx.atlas?.box?.open||document.querySelector(
      '#help.shown,#scenes.shown,#sticks.shown,dialog[open]')||document.body.matches('.first,.clear'));
    this.visible=!!(!ctx.ferry27?.gate&&!ctx.ferry27?.branch?.active&&!ctx.journey26?.busy&&!v.eva?.active&&v.on&&open&&!v.down&&(!blocked||ctx.xr?.foot));
    // The landing gear and ladder still belong to the live vehicle.
    // Show the original before a person can run into its hidden solids.
    if(c.playing && (!open || this.gap<CLEAR || o.use===USE.board || v.down))this.stop();
    this.changed=c.seek;
    if(c.playing){
      const dt=Number.isFinite(ctx.dt)&&!document.hidden?ctx.dt:0;
      c.step(dt);
      this.pose=c.pose;
      if(this.pose){
        const heading=ctx.xr?.foot ? Math.atan2(view.fwd[1],view.fwd[0]*Math.cos(o.upTheta)-view.fwd[2]*Math.sin(o.upTheta)) : v.look.heading;
        const q=directionTo(view.eye,this.pose.at,o.upTheta,heading);
        this.bearing=q.bearing;this.range=q.range;
      }else this.bearing=this.range=null;
      const at=local(o),inLobby=o.h<HALL.ceiling&&Math.abs(at.x)<HALL.x&&at.z>=HALL.front&&at.z<=HALL.back;
      this.audio.update({track:c.track,at:c.at,ear:view.eye,right:unit(cross(view.fwd,view.lean)),
        paused:c.paused||document.hidden||ctx.xr?.foot?.mode==='pause',dt,inside:!!(inLobby||inHall(o.s,o.c)||v.reading),seek:c.seek});
      c.seek=false;
      if(c.end && (!this.audio.pending||c.at-c.duration>95)){
        this.stop();this.lastNotice='Playback finished · Ship restored';
      }
    }
    this.refresh();
    return this.pose;
  }
  destroy(){
    this.disposed=true;
    this.stop();
    this.tracks=[];this.items=[];this.clock.select(null);
    document.removeEventListener('visibilitychange',this.held);
    this.panel.destroy();this.audio.dispose();
  }
}
