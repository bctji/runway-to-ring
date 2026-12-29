// A temporary mix for the occupied district. The game's instrument owns
// the user's volume, gesture, mute, limiter, ceiling and destination. MIT.
import {BlockField24} from './block-sound24-field.js';
import {blockSamples24} from './block-sound24-samples.js';
export {BlockField24,hearModel24} from './block-sound24-field.js';
export {blockSamples24} from './block-sound24-samples.js';

const {min,max,hypot}=Math;
const volume=m=>min(1,max(0,Number(m?.volume?.())||0));
const safely=fn=>{try{fn()}catch{/* A failed device cannot strand the visitor. */}};
const set=(p,x,t)=>{p.cancelScheduledValues(t);p.setValueAtTime(x,t);};
const aim=(p,x,t,tau=.026)=>p?.setTargetAtTime(x,t,tau);
const quiet=()=>({voices:{},hits:[]});
const craftGain=10**(-5/20); // CRAFT_DB in sound-engine.js, before the shared limiter

export class BlockSound24 {
  constructor(ctx) {
    this.ctx=ctx;
    this.field=new BlockField24();
    this.frame=quiet();
    this.loops=new Map();
    this.sources=new Set();
    this.buffers=new Map();
    this.arrival=null;
    this.routed=false;
    this.failed='';
  }

  open(engine) {
    const ac=engine.ac,t=ac.currentTime;
    this.engine=engine;
    this.startLevel=volume(this.ctx.sound);
    this.previous=[
      [engine.mixBus.gain,engine.mixBus.gain.value],
      [engine.ui.gain,engine.ui.gain.value],
      [engine.master.gain,engine.master.gain.value]
    ];
    const gate=this.gate=ac.createGain();
    gate.gain.value=0;
    gate.connect(engine.limiter);
    const ear=this.ear=ac.createGain();
    ear.gain.value=craftGain;
    ear.connect(gate);
    this.arrival=Object.freeze({engine,ac,ear,now:()=>ac.currentTime+.005});
    // The previous airframe and its alerts are elsewhere. Pass24 supplies
    // its already propagated voices directly to the district ear above.
    set(engine.mixBus.gain,0,t);
    set(engine.ui.gain,0,t);
    set(engine.master.gain,0,t);
    this.level=0;
  }

  buffer(kind) {
    let b=this.buffers.get(kind);
    if(b) return b;
    const ac=this.engine.ac,rate=min(ac.sampleRate,16000);
    const raw=blockSamples24(kind,rate);
    b=ac.createBuffer(1,raw.length,rate);
    b.getChannelData(0).set(raw);
    this.buffers.set(kind,b);
    return b;
  }

  create(v,loop) {
    const ac=this.engine.ac;
    const slot={nodes:[],kind:v.kind,loop};
    this.sources.add(slot);
    const make=node=>{slot.nodes.push(node);return node;};
    const src=slot.source=make(ac.createBufferSource());
    src.buffer=this.buffer(v.kind);
    src.loop=loop;
    const gain=make(ac.createGain());
    src.connect(gain);
    slot.level=gain.gain;
    slot.level.value=loop?0:v.gain;
    src.playbackRate.value=v.rate;
    let last=gain;
    if(ac.createBiquadFilter) {
      const filter=make(ac.createBiquadFilter());
      filter.type='lowpass';
      filter.Q.value=.61;
      slot.cutoff=filter.frequency;
      slot.cutoff.value=min(v.cutoff,ac.sampleRate*.44);
      last.connect(filter);last=filter;
    }
    if(ac.createStereoPanner) {
      const pan=make(ac.createStereoPanner());
      slot.pan=pan.pan;
      slot.pan.value=v.pan;
      last.connect(pan);last=pan;
    }
    last.connect(this.gate);
    src.onended=()=>this.drop(slot,false);
    slot.started=ac.currentTime+.005;
    src.start(slot.started);
    return slot;
  }

  drop(slot,stop=true) {
    if(!this.sources.delete(slot)) return;
    if(slot.source) {
      slot.source.onended=null;
      if(stop) safely(()=>slot.source.stop());
    }
    for(const n of slot.nodes) safely(()=>n.disconnect());
  }

  clear() {
    for(const s of this.sources) this.drop(s);
    this.loops.clear();
  }

  mix(frame,t) {
    if(frame.jump) this.clear();
    for(const [key,v] of Object.entries(frame.voices)) {
      let slot=this.loops.get(key);
      if(!slot || slot.kind!==v.kind) {
        if(slot) this.drop(slot);
        slot=this.create(v,true);
        this.loops.set(key,slot);
      }
      slot.off=null;
      aim(slot.level,v.gain,t,.018);
      aim(slot.pan,v.pan,t);
      aim(slot.cutoff,min(v.cutoff,this.engine.ac.sampleRate*.44),t,.044);
      aim(slot.source.playbackRate,v.rate,t,key==='rc'?.016:.039);
    }
    for(const [key,slot] of this.loops) {
      if(frame.voices[key]) continue;
      if(slot.off==null) {
        slot.off=t;
        aim(slot.level,0,t,.008);
      } else if(t-slot.off>.115) {
        this.drop(slot);
        this.loops.delete(key);
      }
    }
    for(const hit of frame.hits) {
      if(this.sources.size>=18) break;
      this.create(hit,false);
    }
  }

  mute() {
    if(this.gate) safely(()=>set(this.gate.gain,0,this.engine.ac.currentTime));
    this.clear();
    this.routed=false;
    this.frame=quiet();
    this.field.reset();
  }

  release() {
    this.mute();
    const e=this.engine;
    if(!e) return;
    this.arrival=null;
    safely(()=>this.ear?.disconnect());
    safely(()=>this.gate?.disconnect());
    this.ear=this.gate=null;
    this.buffers.clear();
    if(this.previous) {
      const sound=this.ctx?.sound;
      for(const [param,old] of this.previous) safely(()=>{
        // A user mute or volume reduction made during the visit wins.
        const reduced=volume(sound)<this.startLevel;
        const v=param===e.mixBus.gain?old:!sound?.on?0:reduced?min(old,volume(sound)):old;
        set(param,v,e.ac.currentTime);
      });
      safely(()=>e.forget?.());
    }
    this.previous=null;
    this.localFault=false;
    this.engine=null;
  }

  update(area,dt,opts={}) {
    const ctx=this.ctx,sound=ctx?.sound,e=sound?.engine;
    if(this.engine && this.engine!==e) this.release();
    if(!area || ctx?.home24?.active===false) {
      this.release();
      return this.frame;
    }
    if(!e?.ac || e.ac.state==='closed' || this.broken===e) {
      this.release();
      return this.frame;
    }
    try {
      if(!this.engine) {
        this.open(e);
        this.failed='';
        this.broken=null;
      }
      const t=e.ac.currentTime,level=volume(sound);
      const ear=opts.ear??area.view;
      const axis=opts.right;
      const valid=ear && [ear.x,ear.y,ear.z].every(Number.isFinite) &&
        (!axis || ([axis.x,axis.y,axis.z].every(Number.isFinite) && hypot(axis.x,axis.y,axis.z)>1e-6));
      const vacuum=!(ctx.core?.ringAir?.open??1) || (valid && area.world?.rho &&
        !(area.world.rho(5000-hypot(5000-ear.y,ear.z),ear.x)>0));
      if(!sound.on || !level || e.ac.state!=='running' || globalThis.document?.hidden ||
         opts.paused || !(dt>=0 && dt<=.25) || vacuum || !valid) {
        this.mute();
        this.level=-1;
        return this.frame;
      }
      // A 90 Hz headset often redraws between two 50 Hz simulation ticks.
      // No new emission arrived. Leave the existing voice and watchdog
      // untouched, rather than restarting a looping source from its attack.
      if(dt===0) return this.frame;
      if(this.level!==level) {
        e.master.gain.cancelScheduledValues(t);
        aim(e.master.gain,level,t,.014);
        this.level=level;
      }
      const root=this.gate.gain;
      root.cancelScheduledValues(t);
      aim(root,1,t,.007);
      // A missed frame cannot leave a propeller or a review hanging.
      aim(root,0,t+.176,.014);
      this.routed=true;
      this.frame=this.field.sample(area,dt,{...opts,ear});
      if(!this.localFault) try {
        this.mix(this.frame,t);
      } catch(error) {
        // Losing a sample allocation must neither free the old flight mix
        // nor break the arrival bus. Retry local voices on a new device.
        this.failed=String(error?.message??error);
        this.localFault=true;
        this.clear();
        this.buffers.clear();
      }
    } catch(error) {
      this.failed=String(error?.message??error);
      this.broken=e;
      this.release();
    }
    return this.frame;
  }
  dispose() {
    this.release();
    this.broken=null;
    this.ctx=null;
  }
}
