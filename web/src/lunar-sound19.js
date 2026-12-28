// A listener inside Zero-One during the planar leg. No air path to an
// outside camera. One source from the flight instrument's own noise buffer,
// no new audio context, assets, timers or simulation state. MIT.
const unit = n => Number.isFinite(n) ? Math.min(1, Math.max(0,n)) : 0;
const hidden = xr => globalThis.document?.hidden || xr?.exiting ||
  (xr?.active && (xr.menu || xr.review?.active ||
    xr.session?.visibilityState && xr.session.visibilityState!=='visible'));

// If the audio clock is suspended along with the frame pump, even the
// scheduled gate cannot run. Discard the old sound before waking again.
function observePause(ac,xr,stop) {
  const check=()=>{if(ac.state!=='running'||hidden(xr))stop();};
  const watches=[[ac,'statechange'],[xr?.session,'visibilitychange'],[globalThis.document,'visibilitychange']]
    .filter(([target])=>target?.addEventListener&&target.removeEventListener);
  for(const [target,name] of watches)target.addEventListener(name,check);
  return ()=>{for(const [target,name] of watches)target.removeEventListener(name,check);};
}

function cabin(engine) {
  const ac=engine.ac, source=ac.createBufferSource(), gate=ac.createGain();
  source.buffer=engine.noiseBuf;
  source.loop=true;
  gate.gain.value=0;
  // A few paths through the structure and the trapped cabin air. A change
  // of simulation speed never changes the resonances or stretches a strike.
  function band(hz,q,gain=0) {
    const filter=ac.createBiquadFilter(), level=ac.createGain();
    filter.type='bandpass';
    filter.frequency.value=hz;
    filter.Q.value=q;
    level.gain.value=gain;
    source.connect(filter);filter.connect(level);level.connect(gate);
    return {level:level.gain,hz:filter.frequency};
  }
  band(460,.8,.075);
  const seat=band(96,.83), pump=band(540,3.4), actuator=band(830,2);
  const valve=band(1470,1.35), joint=band(335,2), strut=band(104,1);
  function strike(path,t,peak,duration) {
    const p=path.level;
    p.cancelScheduledValues(t);
    p.setValueAtTime(0,t);
    p.linearRampToValueAtTime(peak,t+.004);
    p.exponentialRampToValueAtTime(.0001,t+duration);
    p.setValueAtTime(0,t+duration+.001);
  }
  gate.connect(engine.limiter);
  try { source.start(); } catch(error) { gate.disconnect(); throw error; }
  return {
    set(power,motion,contact) {
      const t=ac.currentTime;
      seat.level.setTargetAtTime(.94*Math.sqrt(power),t,.025);
      seat.hz.setTargetAtTime(84+48*power,t,.04);
      pump.level.setTargetAtTime(.24*Math.sqrt(power),t,.035);
      pump.hz.setTargetAtTime(380+520*power,t,.055);
      actuator.level.setTargetAtTime(.18*motion,t,.012);
      // Tracking loss may stop XR frames altogether. Fail silent even then.
      gate.gain.cancelScheduledValues(t);
      gate.gain.setTargetAtTime(1,t,.006);
      gate.gain.setTargetAtTime(0,t+(contact ? .18 : .135),.009);
    },
    valve(open) {
      const t=ac.currentTime+.002;
      strike(valve,t,open ? .54 : .42,open ? .085 : .053);
      strike(joint,t+(open ? .023 : .009),open ? .71 : .43,.102);
    },
    latch(down) { strike(joint,ac.currentTime+.003,down ? .89 : .61,.14); },
    contact(sink) { strike(strut,ac.currentTime+.003,1.1+1.55*unit(sink/2),.191); },
    close() {
      gate.disconnect();
      source.disconnect();
      source.stop();
    },
  };
}

export class LunarSound19 {
  constructor(ctx) { this.ctx=ctx; }
  silence() {
    this.live?.close();
    this.live=this.last=this.touch=null;
    if(this.engine&&this.level!==0) {
      this.engine.master.gain.setValueAtTime(0,this.engine.ac.currentTime);
      this.level=0;
    }
  }
  dispose() {
    this.unwatch?.();
    this.unwatch=null;
    this.silence();
    if(!this.engine)return;
    // The next native mix restores its own volume and UI from current
    // settings. Leave it quiet while the desktop / XR session is changing.
    this.engine.mixBus.gain.value=this.nativeLevel;
    this.engine.forget();
    this.engine=null;
  }
  // paused is sampled BEFORE Expedition19.update. Next pauses before it
  // seeks. A descent flown onto wheel support pauses just AFTER contact.
  update(m,nowSeconds,paused=false) {
    const {sound,xr}=this.ctx, engine=sound?.engine;
    if(!m?.owns||!engine?.ac||!engine.mixBus||!engine.limiter)return this.dispose();
    if(engine!==this.engine) {
      this.dispose();
      this.engine=engine;
      this.nativeLevel=engine.mixBus.gain.value;
      engine.mixBus.gain.value=0;
      engine.ui.gain.setValueAtTime(0,engine.ac.currentTime);
      this.unwatch=observePause(engine.ac,xr,()=>this.silence());
      this.level=null;
    }
    const r=m.result, ac=engine.ac, volume=unit(sound.volume());
    if(this.failed||!sound.on||!volume||ac.state!=='running'||!engine.noiseBuf||
       m.camera!=='cockpit'||m.lost||!r||r.done||!Number.isFinite(nowSeconds)||
       hidden(xr)||this.ctx.state?.held||this.ctx.cinema?.playing||this.ctx.replay?.playing)
      return this.silence();
    // Let just the final thud die out at automatic wheel support. Never
    // keep the rumble alive while paused or synthesize contact from a seek.
    if(paused||!m.running&&r.phase!=='surface') {
      if(this.touch===r&&ac.currentTime-this.touchAt<.22)return;
      return this.silence();
    }
    const t=r.phase==='window'?-m.wait:r.t;
    if(!Number.isFinite(t))return this.silence();
    const p=this.last, power=r.fuelRate>0?unit(r.throttle):0, gear=unit(r.gear);
    const events=r.events?.length||0;
    if(p&&p.flight===m.flight&&p.t===t)return;
    const wall=nowSeconds-p?.now, dt=t-p?.t;
    const continuous=p&&p.flight===m.flight&&wall>0&&wall<=.26&&dt>0&&
      dt<=wall*(m.rate||p.rate)+.00002&&events>=p.events&&events<=p.events+1;
    const event=continuous&&events===p.events+1?r.events.at(-1):null;
    const contact=event?.kind==='touchdown'&&p.phase==='descent'&&r.phase==='surface'&&
      event.t>p.t&&event.t<=t&&Number.isFinite(event.sink);
    if(!m.running&&!contact)return this.silence();
    try {
      const channel=this.live??=cabin(engine);
      if(this.level!==volume) {
        engine.master.gain.setTargetAtTime(volume,ac.currentTime,.009);
        this.level=volume;
      }
      const motion=continuous?unit(9*Math.abs(gear-p.gear)/dt):0;
      channel.set(power,motion,contact);
      if(continuous) {
        if(!!power!==!!p.power)channel.valve(power>0);
        if(p.gear>0&&p.gear<1&&(gear===0||gear===1))channel.latch(gear===1);
        if(contact) {
          channel.contact(event.sink);
          this.touch=r;this.touchAt=ac.currentTime;
        }
      }
      this.last={flight:m.flight,t,phase:r.phase,gear,power,events,now:nowSeconds,rate:m.rateNow()};
    } catch(error) {
      this.silence();
      this.failed=String(error.message||error);
      console.warn('Lunar audio off',this.failed);
    }
  }
}
