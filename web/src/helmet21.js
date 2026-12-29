// Structure-borne suit and cabin audio. Tap only the existing player-selected audio device.
// A silent external observer in vacuum must never receive a passing engine. MIT.
// The pressure suit hears its own hardware. Only a connected cabin
// contributes ventilation, door motor and pressure equalization.
export function machinery23(h){
 if(!h||h.where==='outside')return {air:0,valve:0,motor:0,hz:90};
 const lock=h.where==='lock';
 const turning=h.powered&&h.pump&&!h.leak&&lock;
 const filling=turning&&h.cycleTime>=2&&h.cycleTime<4;
 const fan=h.powered&&h.pump;
 return {air:fan?(lock?.019:.032):0,
   valve:filling?.122:h.leak?Math.min(1,h.pressureKPa/70)*.043:0,
   motor:turning&&!filling?.048:fan?.012:0,
   hz:turning&&!filling?141+24*Math.sin(h.cycleTime*Math.PI):96+(h.heaterW||0)/115}
}
export class Helmet21{
 constructor(ctx){this.ctx=ctx}
 close(){
  if(!this.e)return;
  const {e}=this;
  // Device or node allocation can fail halfway through setup. Release the
  // two voices independently so that a broken sound device cannot strand a pilot.
  this.e=null;
  for(const source of [this.hiss,this.motor]){
   try{source?.stop()}catch{}
   try{source?.disconnect()}catch{}
  }
  try{this.root?.disconnect()}catch{}
  this.root=this.hiss=this.motor=null;
  try{e.master.gain.setValueAtTime(0,e.ac.currentTime)}catch{}
  try{e.mixBus.gain.value=this.previous;e.forget()}catch{}
 }
 mute(){
  if(!this.e||!this.root)return;
  const t=this.e.ac.currentTime;
  this.root.gain.cancelScheduledValues(t);
  this.root.gain.setValueAtTime(0,t)
 }
 open(e){
  this.e=e;const ac=e.ac;
  this.previous=e.mixBus.gain.value;e.mixBus.gain.value=0;
  e.ui?.gain.setValueAtTime(0,ac.currentTime);
  this.root=ac.createGain();this.root.gain.value=0;this.root.connect(e.limiter);
  const src=this.hiss=ac.createBufferSource();
  src.buffer=e.noiseBuf;src.loop=true;
  const motor=this.motor=ac.createOscillator();motor.type='sine';
  const band=(source,f,q)=>{
   const g=ac.createGain(),a=ac.createBiquadFilter();a.type='bandpass';a.frequency.value=f;a.Q.value=q;
   source.connect(a);a.connect(g);g.gain.value=0;g.connect(this.root);return g.gain
  };
  this.breath=band(src,890,1.05);this.step=band(src,133,.67);this.roll=band(motor,181,.68);
  this.vent=band(src,346,1.18);this.valve=band(src,1540,.81);
  src.start();motor.start();this.lastSteps=-1
 }
 update(s,playing,h){
  const m=this.ctx.sound,e=m?.engine;
  if(this.e&&this.e!==e)this.close();
  if(!e?.noiseBuf||this.failed)return;
  try{
    if(!this.e)this.open(e);
    if(!m.on||!playing||e.ac.state!=='running'||!(m.volume()>0)||document.hidden)return this.mute();
    const now=e.ac.currentTime;
    const ramp=(p,x,d=.03)=>p.setTargetAtTime(x,now,d);
    ramp(e.master.gain,m.volume());this.root.gain.cancelScheduledValues(now);
    ramp(this.root.gain,.78,.008);this.root.gain.setTargetAtTime(0,now+.16,.014);
    const speed=Math.hypot(s.vx,s.vz);
    ramp(this.breath,.023+.038*(.5+.5*Math.sin(s.elapsed*1.68))**2+.07*s.thrust,.075);
    const rover=s.mode==='rover',env=machinery23(h);
    ramp(this.vent,env.air,.13);ramp(this.valve,env.valve,.055);
    ramp(this.motor.frequency,rover?90+16*speed:env.hz);
    ramp(this.roll,rover?.008+.002*speed:env.motor);
    if(!rover&&s.grounded&&(!this.ground||(speed>.27&&s.elapsed-this.lastSteps>Math.max(.34,.86/speed)))){
      this.step.cancelScheduledValues(now);this.step.setValueAtTime(.39,now);ramp(this.step,0,.057);this.lastSteps=s.elapsed
    }
    this.ground=s.grounded;
  }catch{this.failed=true;this.close()}
 }
}
