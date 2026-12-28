// Suit audio is a listener on the existing flight instrument. The two
// mechanical paths reach the helmet through the harness. Only the rush
// across the visor depends on the air outside. No separate audio clock or
// simulation, no samples to load, and no input or state writes. MIT.
const finite = x => Number.isFinite(x) ? x : 0;
const unit = x => Math.max(0, Math.min(1, finite(x)));

// A wind vector by itself is not an airspeed. Use velocity relative to
// the local moving gas, scaled by density at the actual helmet.
export function packLevels16(o) {
  const density = unit(o.pressure / 101325);
  const speed = Math.hypot(...[0,1,2].map(k => finite(o.v?.[k]) - finite(o.wind?.[k])));
  const load = o.line > 0 ? unit(o.tension / 3400) : 0;
  const motor = o.line > 0 && !o.snag ? unit(o.winchW / 4000) : 0;
  return {
    thrust: unit(o.thrust / 3200),
    rush: density > 0 ? unit((speed-1.5) / 38) * Math.sqrt(density) : 0,
    load, motor,
  };
}

function graph(engine) {
  const ac = engine.ac;
  const gate = ac.createGain(), noise = ac.createBufferSource(), motor = ac.createOscillator();
  gate.gain.value = 0;
  gate.connect(engine.around); // existing limiter, volume, warp and mute
  noise.buffer = engine.noiseBuf;
  noise.loop = true;
  motor.type = 'triangle';
  const nodes = [];
  function voice(source, kind, q) {
    const filter = ac.createBiquadFilter(), level = ac.createGain();
    filter.type = kind;
    filter.Q.value = q;
    level.gain.value = 0;
    source.connect(filter);
    filter.connect(level);
    level.connect(gate);
    return (hz, amount, t) => {
      filter.frequency.setTargetAtTime(Math.min(ac.sampleRate*.4, hz), t, .04);
      level.gain.setTargetAtTime(amount, t, amount > 0 ? .026 : .008);
    };
  }
  const drive = voice(noise, 'bandpass', .74);
  const wind = voice(noise, 'bandpass', .68);
  const reel = voice(motor, 'lowpass', .62);
  // A short filtered strike at the clasp, cable or soles. No repeating
  // event scheduler. Very short envelopes also share the fail-silent gate.
  function click(hz, volume, duration, offset=0) {
    const source = ac.createBufferSource(), filter = ac.createBiquadFilter(), gain = ac.createGain();
    source.buffer = engine.noiseBuf;
    filter.type = 'bandpass';
    filter.frequency.value = hz;
    filter.Q.value = 1.45;
    const t = ac.currentTime + .003 + offset;
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.linearRampToValueAtTime(volume,t+.002);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(gate);
    source.onended = () => { gain.disconnect(); };
    source.start(t,0,duration);
  }
  function close() {
    const now = ac.currentTime;
    gate.gain.cancelScheduledValues(now);
    gate.gain.setTargetAtTime(0,now,.004);
    noise.onended = () => gate.disconnect();
    for (const n of nodes) n.stop(now+.025);
  }
  try {
    for (const n of [noise, motor]) {
      n.start(ac.currentTime);
      nodes.push(n);
    }
  } catch (err) {
    gate.disconnect();
    for (const n of nodes) n.stop();
    throw err;
  }
  return {
    close,
    set(levels) {
      const {thrust, rush, load, motor: work} = levels, t = ac.currentTime;
      drive(90 + 90*thrust, .48*Math.sqrt(thrust), t);
      wind(570 + 1320*rush, .12*rush, t);
      motor.frequency.setTargetAtTime(180 + 87*work - 106*load,t,.026);
      reel(700, .021*Math.sqrt(work), t);
      gate.gain.cancelScheduledValues(t);
      gate.gain.setTargetAtTime(1,t,.007);
      // A stopped XR frame pump cannot strand a running motor sound.
      gate.gain.setTargetAtTime(0,t+.135,.012);
    },
    pulse(event, weight=1) {
      if (event === 'arm') { click(480,.32,.065); click(1880,.24,.042,.058); }
      if (event === 'hook') { click(1760,.54,.044); click(320,.48,.092,.018); }
      if (event === 'release') click(920,.28,.054);
      if (event === 'overload') click(1670,.67,.083);
      if (event === 'taut') click(270,.15+.39*weight,.074);
      if (event === 'snag') { click(820,.32,.05); click(620,.31,.045,.047); }
      if (event === 'boots') click(185,.29+.33*weight,.107);
      if (event === 'guard') click(2280,.3,.07);
    },
  };
}

export class EvaAudio16 {
  constructor() { this.armed = false; }
  stop(disarmed=false) {
    this.live?.close();
    this.live = null;
    this.last = null;
    this.engine = null;
    if (disarmed) this.armed = false;
  }
  update(ctx, engine, input, walk) {
    const suit = walk?.v?.eva, o = suit?.pack?.o;
    if (!o?.active || !walk.v.on) return this.stop(true);
    const xr = ctx.xr, t = walk.v.core?.o?.t;
    if (this.failed || o.failed || !engine?.around || !engine.noiseBuf || engine.ac?.state !== 'running' ||
        !Number.isFinite(t) || input.muted || !(input.volume > 0) || !(input.warp > 0 && input.warp <= 2) ||
        input.skipping || ctx.state?.held || ctx.replay?.playing || ctx.cinema?.playing ||
        xr?.menu || xr?.review?.active || xr?.exiting || xr?.foot?.mode === 'pause' ||
        (xr?.active && xr.session?.visibilityState && xr.session.visibilityState !== 'visible') ||
        globalThis.document?.hidden) return this.stop();
    if (this.engine !== engine || (this.last && (t < this.last.t || t-this.last.t > .3))) this.stop();
    if (this.last?.t === t) return; // both eyes share the same accepted step
    this.engine = engine;
    try {
      const channel = this.live ??= graph(engine);
      const levels = packLevels16(o);
      channel.set(levels);
      const next = { t, line: o.line>0, taut: levels.load > (this.last?.taut ? .06 : .20),
        snag: !!o.snag, grounded: !!o.grounded, guard: !!(o.guard || suit.blocked) };
      const prev = this.last;
      if (!this.armed) channel.pulse('arm');
      if (prev) {
        if (next.line !== prev.line) channel.pulse(next.line ? 'hook' : o.broken ? 'overload' : 'release');
        else if (next.line && next.taut && !prev.taut) channel.pulse('taut',levels.load);
        if (next.snag && !prev.snag) channel.pulse('snag');
        if (next.grounded && !prev.grounded) channel.pulse('boots',unit(o.impact/.7));
        if (next.guard && !prev.guard && !(t-this.guardAt < .65)) {
          this.guardAt = t;
          channel.pulse('guard');
        }
      }
      this.armed = true;
      this.last = next;
    } catch (err) {
      this.stop();
      this.failed = String(err.message || err);
      console.warn('Suit audio off',this.failed);
    }
  }
}
