// Web 07 flight audit. Read recorded motion only. No flight code or binaries are loaded.
// node.exe analyze07.mjs join3.json route2.json
// Additional filenames are optional comparisons. --stdout leaves the report unchanged.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const folder = fileURLToPath(new URL('.', import.meta.url));
const DT=.02, W=.0443, R=5000, D=180/Math.PI;
const EARTH=7.2921159e-5, LAT=32.91569901/D; // frames.js and core.js, 17C.
const names=['launch','transfer','intercept','sweep','final','parked'];
const sub=(a,b)=>a.map((v,i)=>v-b[i]), add=(a,b)=>a.map((v,i)=>v+b[i]);
const times=(a,x)=>a.map(v=>v*x), norm=a=>Math.hypot(...a);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const fix=(n,d=3)=>Number.isFinite(n)?n.toFixed(d).replace(/^-0(?=\.0+$|$)/,'0'):'—';
const at=n=>fix(n,2), tick=t=>Math.round(t/DT);
const order=(a,key,dir=1)=>a.reduce((m,x)=>Number.isFinite(x[key])&&(!m||dir*(x[key]-m[key])>0)?x:m,null);
const max=(a,key)=>order(a,key)?.[key],min=(a,key)=>order(a,key,-1)?.[key];
const star=(a,key,d=3)=>{const x=order(a,key);return x?fix(x[key],d)+' @ '+at(x.t):'—';};
const hash=x=>createHash('sha256').update(x).digest('hex');
const opt=process.argv.slice(2),inputs=opt.filter(s=>s!=='--stdout');
if (!inputs.length) inputs.push('join3.json','route2.json');

// q is body to site. Site rotates about the terrestrial pole. Apply Earth's
// rotation over an interval BEFORE comparing body frames. Use a shortest-arc
// quaternion logarithm, so q and -q represent the same attitude.
const prod=([w,x,y,z],[a,b,c,d])=>[w*a-x*b-y*c-z*d,w*b+x*a+y*d-z*c,w*c-x*d+y*a+z*b,w*d+x*c-y*b+z*a];
function rotation(a,b,dt,terrestrial=true) {
  const s=terrestrial?.5*EARTH*dt:0;
  const advance=[Math.cos(s),0,Math.cos(LAT)*Math.sin(s),Math.sin(LAT)*Math.sin(s)];
  const q=prod([a[0],-a[1],-a[2],-a[3]],prod(advance,b));
  const v=q.slice(1),l=norm(v);
  const angle=2*Math.atan2(l,Math.abs(q[0]))*D;
  return times(v,(q[0]<0?-1:1)*angle/Math.max(l,1e-30));
}
function samples(rows,dense=false){
  const out=[];
  for(const [i,r] of rows.entries()){
    assert(Array.isArray(r)&&r.length>=(dense?18:17),'Incomplete telemetry row '+i);
    const [t,stage,x,y,z,vx,vy,vz]=r;
    assert(names.includes(stage)&&r.slice(0,dense?15:13).every((n,j)=>j===1||Number.isFinite(n)),'Invalid row '+i);
    assert(Math.abs(t/DT-tick(t))<1e-6,'Off-clock row '+i);
    const p=[x,y,z],v=[vx,vy,vz],rho=Math.hypot(x,z);
    const theta=Math.atan2(x,z),h=R-rho,arc=R*wrap(theta-W*t-Math.PI/6);
    const hd=-(x*vx+z*vz)/rho,along=(z*vx-x*vz)/rho-W*rho;
    const a={t,k:tick(t),stage,p,v,rho,h,theta,arc,hd,along,closing:-along,
      c:y,vc:vy,range:norm(p),speed:norm(v),deck:Math.hypot(vx-W*z,vy,vz+W*x)};
    if(dense){
      a.q=r.slice(8,12);a.qError=Math.abs(norm(a.q)-1);
      a.input=r.slice(12,18);a.lever=r[14];a.stick=r[12];a.brake=r[17];
    }else{
      Object.assign(a,{fuel:r[8],nozzle:r[12],auto:r[13],guard:r[14],saves:r[15],takes:r[16],
        arcError:Math.abs(R*wrap((arc-r[9])/R)),hError:Math.abs(h-r[10]),offsetError:Math.abs(y-r[11])});
    }
    if(i){
      const b=out[i-1],ticks=a.k-b.k,dt=ticks*DT;
      assert(ticks>0 && (!dense || ticks===1),'Nonmonotonic time or missing 50 Hz point at '+t);
      const pos=sub(a.p,b.p),vel=sub(v,b.v);
      a.dt=dt;a.dp=norm(pos);a.dv=norm(vel);
      a.a=times(vel,1/dt);a.acc=norm(a.a);
      a.defect=norm(sub(pos,times(add(v,b.v),.5*dt)));
      a.chord=norm(pos);a.angle=wrap(theta-b.theta);
      a.turn=D*Math.atan2(norm(cross(b.v,v)),dot(b.v,v))/dt;
      if(b.a)a.jerk=norm(sub(a.a,b.a))*2/(a.dt+b.dt);
      if(dense) {
        a.rot=times(rotation(b.q,a.q,dt),1/dt);a.spin=norm(a.rot);a.dq=a.spin*dt;
        a.pitchRate=a.rot[1];a.siteSpin=norm(rotation(b.q,a.q,dt,false))/dt;
        if(b.rot)a.angular=norm(sub(a.rot,b.rot))/dt;
      }else{
        a.nozzleRate=Math.abs(a.nozzle-b.nozzle)/dt;
        a.flow=(b.fuel-a.fuel)/dt;
      }
    }
    out.push(a);
  }
  return out;
}

// Algebraic checks only, no flight integration. Make sure a deliberate
// impulse, displacement mismatch or quaternion jump would actually register.
function checkMath(){
  const fixture = Array.from({length:9},(_,i)=>{
    const t=DT*i,theta=35*t/D/2,undo=-EARTH*t/2;
    const site=[Math.cos(undo),0,Math.cos(LAT)*Math.sin(undo),Math.sin(LAT)*Math.sin(undo)];
    const q=times(prod(site,[Math.cos(theta),0,Math.sin(theta),0]),i%2?-1:1);
    return [t,'sweep',3000+8*t+1.5*t*t,-15000+40*t,100-2*t*t,8+3*t,40,-4*t,...q,0,0,.5,0,0,0];
  });
  const base=samples(fixture,true);
  for(const r of base.slice(1)){
    assert(Math.abs(r.acc-5)<1e-9 && r.defect<1e-9);
    assert(Math.abs(r.pitchRate-35)<1e-8 && Math.abs(r.spin-35)<1e-8);
  }
  assert(max(base,'jerk')<1e-8);
  const jumps=fixture.map(a=>a.slice());
  jumps[4][2]+=.25;
  jumps[4][6]+=1;
  jumps[4].splice(8,4,...prod(jumps[4].slice(8,12),[Math.cos(.1),Math.sin(.1),0,0]));
  const bad=samples(jumps,true);
  assert(bad[4].defect>.249 && bad[4].dv>.99 && bad[4].dq>11 && bad[5].jerk>4900);
  assert.throws(()=>samples([...fixture.slice(0,3),...fixture.slice(4)],true),/missing 50 Hz/);
}
checkMath();
if (opt.includes('--self-test')) {
  console.log('PASS · known acceleration and pitch, quaternion sign changes, injected position, velocity and attitude jumps, missing tick');
  process.exit(0);
}

function read(name) {
  const buffer=readFileSync(resolve(name));
  const f=JSON.parse(buffer.toString('utf8').replace(/^\uFEFF/,''));
  assert(f.rows?.length>2,'No usable rows');
  const r=samples(f.rows),s=f.summary||{},byTick=new Map(r.map(x=>[x.k,x]));
  const gates=[];
  let duplicate=0,matched=0,pDist=0,vDist=0,bracketMissing=0;
  const merged=new Map();
  const seam=x=>x.stage;
  for(let i=1;i<r.length;i++) {
    if(seam(r[i-1])===seam(r[i]))continue;
    assert(names.indexOf(r[i].stage)>names.indexOf(r[i-1].stage),'Reversed route stage');
    const label=r[i].stage,t=r[i].t;
    const window=f.joins?.find(j=>j.stage===label && tick(j.t)===r[i].k);
    const dense=window?samples(window.rows,true):null;
    const ix=dense?dense.findIndex(x=>x.k===r[i].k):i;
    const source=dense||r;
    assert(ix>0 && source[ix].stage===label && source[ix-1].stage===r[i-1].stage,'Bad gate bracket '+label);
    if(!dense)bracketMissing++;
    const gate=source[ix],left=source[ix-1],right=source[ix+1];
    const transition=s.transitions?.find(y=>y.phase===label);
    if(transition) {
      assert.equal(tick(transition.t),gate.k,'Transition timestamp differs at '+label);
      assert(Math.abs(transition.range-gate.range)<.00002 && Math.abs(transition.h-gate.h)<.00002 &&
        Math.abs(transition.c-gate.c)<.00002 && Math.abs(transition.fuel-r[i].fuel)<.00002,
        'Transition record differs from measured state at '+label);
    }
    for(const x of dense||[]) {
      const match=byTick.get(x.k);
      if(match){
        assert.equal(match.stage,x.stage);
        pDist=Math.max(pDist,norm(sub(match.p,x.p)));
        vDist=Math.max(vDist,norm(sub(match.v,x.v)));matched++;
      }
      const old=merged.get(x.k);
      if(old){
        assert.equal(x.stage,old.stage);
        assert.deepEqual([x.p,x.v,x.q,x.input],[old.p,old.v,old.q,old.input]);duplicate++;
      }
      merged.set(x.k,x);
    }
    gates.push({label,t,ix,dense,gate,left,right});
  }
  if(f.joins?.length)assert.equal(gates.filter(g=>g.dense).length,f.joins.length,'Unmatched join record');
  assert(Math.max(pDist,vDist)<Math.sqrt(3)*.0000051,'Dense and rounded trajectories disagree');
  // Independent frame check. Roundoff is at most half a printed unit on
  // each input. Near the axis the angular error grows inversely with radius.
  const eps=.00000501;
  for (const x of r) {
    if(!['intercept','sweep','final','parked'].includes(x.stage))continue;
    assert(x.hError<(1+Math.SQRT2)*eps && x.offsetError<2*eps,'Height or axial readout mismatch at '+x.t);
    if(x.rho>1)assert(x.arcError<eps+R*Math.asin(Math.SQRT2*eps/x.rho),'Pad phase mismatch at '+x.t);
  }
  const sweep=r.filter(x=>x.stage==='sweep');
  const final=r.filter(x=>x.stage==='final');
  const local=r.filter(x=>['intercept','sweep','final','parked'].includes(x.stage));
  const turn=gates.find(g=>g.label==='sweep'),join=gates.find(g=>g.label==='final');
  const paused=gates.find(g=>g.label==='parked');
  const fast=join?.dense?.filter(x=>x.t>=join.t-DT/2);
  const seg=turn&&join?r.filter(x=>x.t>turn.t && x.t<=join.t):[];
  const angle=seg.reduce((s,x)=>s+x.angle,0);
  const chord=seg.reduce((s,x)=>s+x.chord,0);
  const low=final.find(x=>x.h<=3.05);
  const far=final.filter(x=>!low||x.t<low.t);
  const late=r.filter(x=>low&&x.t>=low.t);
  const rises=[];
  for(const x of far)x.magnitude=Math.abs(x.along);
  for(let i=1;i<far.length;i++){
    const prev=far[i-1];
    if(far[i].magnitude<=prev.magnitude)continue;
    let end=i;
    while(end+1<far.length&&far[end+1].magnitude>far[end].magnitude)end++;
    const delta=far[end].magnitude-prev.magnitude;
    if(delta>1)rises.push({a:prev,b:far[end],delta});
    i=end;
  }
  const dense=[...merged.values()];
  const post=fast?.slice(1);
  return {name:basename(name),sha:hash(buffer),rowSHA:hash(JSON.stringify(f.rows)),
    s,r,gates,dense,local,sweep,final,turn,join,fast,post,angle,chord,paused,low,far,late,rises,
    matched,duplicate,pDist,vDist,bracketMissing};
}
const runs=inputs.map(read);
const run=runs[0],{s,r,gates,local,sweep,turn,join,fast,post,dense,final,low,late,far,rises}=run;
const L=[],line=value=>L.push(value??''),note=value=>{line(value);line();};
const table=(header,body)=>{
  const cells=values=>line('| '+values.join(' | ')+' |');
  cells(header);cells(header.map(()=>'---'));body.forEach(cells);line();
};
const label=g=>g.left.stage+' → '+g.label;
const duo=(a,b,k,d=3)=>fix(a?.[k],d)+' / '+fix(b?.[k],d);
const xyz=(v,d=3)=>v.map(x=>fix(x,d)).join(', ');
const lead=join?.gate,attPeak=post&&order(post,'spin');
const turning=sweep.length && join && turn;
const landed=s=>s.finished&&s.deck===1&&s.verdict===1;
const ok=s.finished&&s.phase==='parked'&&s.deck===1&&s.verdict===1&&s.pad===2&&!s.crash;
const manual=r.every(x=>x.auto===0&&x.guard===1&&!x.saves&&!x.takes)&&s.interventions===0&&!s.saves&&!s.takes;
const moving=turning&&min(sweep,'speed')>15&&s.minSpeed>15&&s.slow===0;
const stamp=run.name;
note('# Web 07 flight measurements · 17C to Pad 2');
note('The primary log is **'+stamp+'**. The software pilot used '+(s.keys?'the keyboard path':'stick and lever requests')+' with '+fix(s.delay,2)+' s response delay and '+fix(s.lead,2)+' s cue lead. This is an analysis of recorded motion. It does not establish human handling or camera comfort.');
if(turning) {
  note((moving?'**The ship stayed in motion through the turn.** ':'**Check the sweep speed before accepting this flight.** ')+
    'The slowest recorded sweep sample was '+fix(min(sweep,'speed'))+' m/s relative to the hub. The simulator reports a 50 Hz minimum of '+fix(s.minSpeed,5)+' m/s. The nearest sweep sample was '+fix(min(sweep,'range')/1000,3)+' km from the hub center.');
}
if(attPeak)note('**Deck hold and pitch response.** At '+at(join.t)+' s the ship entered deck hold at '+fix(lead.speed,2)+' m/s relative to the hub. The incoming and outgoing 20 ms attitude changes were '+duo(lead,join.right,'dq',4)+'°. The largest body rate in the following '+fix(post.at(-1).t-join.t,2)+' s was '+fix(attPeak.spin,2)+'°/s at +'+fix(attPeak.t-join.t,2)+' s. The vector jerk across the switch was '+fix(join.right.jerk,2)+' m/s³.'+(attPeak===post.at(-1)?' The largest rate is on the last observed tick. It may continue rising beyond this window.':''));
else note('**Attitude coverage is limited.** This log contains no 50 Hz attitude window at final entry. Its sweep maximum alone cannot resolve the handoff.');
note('## Flight records');
table(['File','Rows','Dense ticks¹','End time (s)','Flight hash','Compared to primary rows'],runs.map(x=>[x.name,x.r.length,x.dense.length,at(x.r.at(-1).t),x.s.hash??'—',x===run?'Primary':x.rowSHA===run.rowSHA?'Identical':'Different recording']));
note('¹ Dense ticks count distinct sample times after removing overlapping windows. '+run.duplicate+' repeated ticks in overlapping primary windows were checked for agreement. '+run.matched+' dense observations also match a rounded timestamp'+(run.matched?', with maximum position and velocity differences of '+run.pDist.toExponential(2)+' m and '+run.vDist.toExponential(2)+' m/s.':'.'));
note((manual?'The logged flight stayed under pilot control with the guard armed. ':'**Check control ownership.** ')+
  'The primary rows contain '+r.filter(x=>x.auto!==0).length+' crew samples and '+r.filter(x=>x.guard!==1).length+' samples with the guard off. The harness counted '+(s.interventions??'unrecorded')+' active recovery ticks, '+(s.saves??'unrecorded')+' guard saves and '+(s.takes??'unrecorded')+' city takeovers. The guard flag in each row records arming. The active recovery count comes separately from the 50 Hz harness.');
if(runs.length>1)table(['File','Sweep minimum¹ (m/s)','Final gate jerk² (m/s³)','Peak body rate after join² (°/s)','Largest later gain in along-deck speed (m/s)','Pad','Sink (m/s)'],runs.map(x=>[x.name,fix(x.s.minSpeed),x.post?.length?fix(x.join.right.jerk):'—',x.post?fix(max(x.post,'spin')):'—',x.final.length?fix(max(x.rises,'delta')??0):'—',landed(x.s)?x.s.pad:'—',landed(x.s)?fix(x.s.sink):'—']));
if(runs.length>1)note('¹ The sweep minimum comes from each run’s 50 Hz summary. ² Handoff measurements in these columns require a 50 Hz window. Speed gains below the reporting threshold are counted as zero. Incomplete attempts have no accepted pad or sink result.');
note('## What crossed each boundary');
note('These are physical states. Time is seconds from the start. X is the Ring reference before spin, Y points along the station axis and Z is X × Y. The axes do not rotate with the floor. Position is measured from the hub in metres. Velocity is the inertial difference between ship and hub in m/s.');
table(['Entering','Time','X, Y, Z (m)','Vx, Vy, Vz (m/s)','Hub speed (m/s)','Range (km)'],gates.map(({gate:x})=>[x.stage,at(x.t),xyz(x.p),xyz(x.v,4),fix(x.speed,4),fix(x.range/1000,4)]));
note('The first recorded state in each new phase is the center sample. Each pair below gives the interval **into / out of** that state. Travel is actual displacement. Δv is the length of the change in the velocity vector. Closure checks the displacement against the integral of velocity over the interval.');
table(['Change','Time step (ms)','Travel (m)','Δv (m/s)','Closure (mm)','Acceleration (m/s²)','Gate jerk (m/s³)'],gates.map(g=>{
  const {gate:a,right:b}=g;
  return [label(g),[a,b].map(x=>fix(x?.dt*1000,0)).join(' / '),duo(a,b,'dp',5),duo(a,b,'dv',6),[a,b].map(x=>fix(x?.defect*1000,6)).join(' / '),duo(a,b,'acc',4),fix(b?.jerk,3)];
}));
if(turning) {
 const gate=turn.gate;
 note('The observed sweep lasted '+at(join.t-turn.t)+' s. The sampled chords add to '+fix(run.chord/1000,3)+' km. The ship turned '+fix(run.angle*D,2)+'° about the hub while the floor turned '+fix((join.t-turn.t)*W*D,2)+'°. At entry the ship moved along the axis at '+fix(gate.vc,3)+' m/s and its transverse speed was '+fix(Math.hypot(gate.v[0],gate.v[2]),5)+' m/s. The final gate was '+fix(lead.arc,2)+' m along the deck from Pad 2, '+fix(lead.h,2)+' m above the floor radius and '+fix(lead.c,2)+' m off the center plane.');
}
note('## Attitude and the flight path');
if (dense.length) {
 note('The body rate follows the recorded quaternions, with the sign ambiguity removed and Earth’s rotation restored for DFW. Track rate is the angle swept by the measured velocity vector per second. Neither the nozzle angle nor the direction of travel identifies the ship’s attitude. Each maximum below is confined to the indicated window. Times following @ are interval ends.');
 table(['Entering','Window (s)','Body step at gate (°) in / out','Body pitch rate (°/s) in / out','Peak body rate (°/s)','Peak track rate (°/s)','Peak jerk (m/s³)'],gates.filter(g=>g.dense).map(g=>{
   const a=g.dense;
   return [g.label,at(a[0].t)+'–'+at(a.at(-1).t),duo(g.gate,g.right,'dq',5),duo(g.gate,g.right,'pitchRate',3),star(a,'spin'),star(a,'turn'),star(a,'jerk')];
 }));
 note('Maximum quaternion norm error was '+max(dense,'qError').toExponential(2)+'. The launch-transfer and transfer-intercept windows can overlap. A window maximum can therefore come from an adjacent phase. The parked window ends at the last recorded tick.');
} else note('This file has no dense attitude samples. Positions and velocities do not identify body rotation.');
note('The harness reports a sweep-only peak of '+fix(s.maxSpin,5)+'°/s from body-to-site quaternions. It starts after the first sweep sample and ends before the first final sample. It excludes both boundary intervals. The recorded windows do not cover every attitude during the flight.');
if(attPeak) {
 const held=fast.find(x=>x.input.some((v,i)=>Math.abs(v-lead.input[i])>1e-8));
 const previous=join.left;
 const chosen=[previous,lead,join.right,...[.20,.50,1,1.5,2].map(dt=>fast.find(x=>x.k===lead.k+tick(dt))),attPeak].filter(Boolean);
 const detail=[...new Set(chosen)].sort((x,y)=>x.k-y.k);
 note('### First seconds under deck hold');
 table(['From switch (s)','Hub speed (m/s)','Along deck (m/s)','Height rate (m/s)','Stick pitch','Lever','Body pitch rate (°/s)','Acceleration (m/s²)','Jerk (m/s³)'],detail.map(x=>[at(x.t-join.t),fix(x.speed),fix(x.along),fix(x.hd),fix(x.stick),fix(x.lever),fix(x.pitchRate),fix(x.acc),fix(x.jerk)]));
 const rates=fast.map(x=>x.pitchRate);
 note('During these first '+at(fast.at(-1).t-join.t)+' s the signed body pitch rate ranged from '+fix(Math.min(...rates),2)+' to '+fix(Math.max(...rates),2)+'°/s. '+
   (Math.min(...rates)<-.1&&Math.max(...rates)>.1?'This includes a pitch reversal. ':'')+
   'The peak vector acceleration was '+fix(max(post,'acc'))+' m/s² at '+at(order(post,'acc').t)+' s. The largest individual attitude step after the switch was '+fix(max(post,'dq'),4)+'°. '+
   (held?'The first recorded change in stick, power, translation or brake input was at +'+at(held.t-join.t)+' s.':'The recorded hands stayed fixed in this window.'));
 note('The hands are sampled before the next control update. Stick pitch and lever are normalized pilot inputs. They can have a different effect as soon as the mode changes. The input log omits yaw, vertical trim and delivered thrust.');
}
note('## Motion down final and at rest');
if(final.length){
 note('The table lists uninterrupted gains over 1 m/s in along-deck speed magnitude before the ship’s center first reaches 3.05 m above the floor. The signed columns use the initial approach direction as positive. The 1 m/s reporting threshold filters small oscillations.');
 if(rises.length)table(['Start–end (s)','Signed speed (m/s)','Increase (m/s)','Height (m)'],rises.map(({a,b,delta})=>[at(a.t)+'–'+at(b.t),fix(a.closing,2)+' → '+fix(b.closing,2),fix(delta,2),fix(a.h,1)+' → '+fix(b.h,1)]));
 else note('No increases above that reporting threshold appeared in the final samples.');
 const back=order(final,'closing',-1);
 if(back.closing< -1)note('**A reversal exceeds 1 m/s.** Motion against the initial approach direction reaches '+fix(-back.closing,2)+' m/s at '+at(back.t)+' s, with a signed pad arc of '+fix(back.arc,2)+' m. The smallest signed arc on final is '+fix(min(final,'arc'),2)+' m.');
 const capped=final.filter(x=>Math.abs(x.nozzleRate-15)<=.001).reduce((d,x)=>d+x.dt,0);
 note('The measured nozzle angle on final ranged from '+fix(min(final,'nozzle'),2)+'° to '+fix(max(final,'nozzle'),2)+'°. Intervals averaging the 15°/s swivel limit to within 0.001°/s totaled '+fix(capped,2)+' s. A moving nozzle and body rotation are separate observations.');
 const last=r.at(-1);
 note((ok?'The simulator recorded a landed verdict on Pad 2. ':'**This log does not establish a completed Pad 2 landing.** ')+
   (landed(s)?'Its contact summary gives sink '+fix(s.sink,4)+' m/s, lateral drift '+fix(s.drift,4)+' m/s and pad offset '+fix(s.offset,3)+' m. ':'')+'At '+at(last.t)+' s the recorded speed was '+fix(last.speed,3)+' m/s relative to the hub and '+fix(last.deck,5)+' m/s relative to the moving deck. The ship center was '+fix(last.h,3)+' m above the floor.');
 if(low)note('The 3.05 m center-height window begins at '+at(low.t)+' s. It brackets the last part of the descent and gear settling. The logged parked time is a later brake-and-idle condition. The exact first contact tick and tilt are absent from the summary. The contact drift field measures sideways motion.');
}
note('## Sampling and independent checks');
note('The following maxima come from the **rounded route rows alone**. A derivative belongs to the interval ending at the displayed time. The first derivative in each phase can include the preceding phase. Sample rates vary, so these peaks may be substantially smaller than a 50 Hz peak. The steering cues and polynomial path are not used to reconstruct positions.');
const sections=[['Launch',r.filter(x=>x.stage==='launch')],['Transfer',r.filter(x=>x.stage==='transfer')],['Intercept',r.filter(x=>x.stage==='intercept')],['Sweep',sweep],['Final above 3.05 m',far],['Near floor',late]].filter(a=>a[1].length);
table(['Samples','Count','Max step (s)','Max accel (m/s²)','Max jerk (m/s³)','Max track rate (°/s)','Max closure (mm)'],sections.map(([name,a])=>[name,a.length,at(max(a,'dt')),star(a,'acc'),star(a,'jerk'),star(a,'turn'),fix(max(a,'defect')*1000,4)]));
note('All timestamps fall on the 20 ms simulation grid. Across local samples the independent height, axial offset and wrapped Pad 2 arc agree with the deck readouts to '+fix(max(local,'hError')*1000,4)+', '+fix(max(local,'offsetError')*1000,4)+' and '+fix(max(local,'arcError')*1000,4)+' mm respectively. The largest fuel draw over any sampled interval was '+fix(max(r,'flow'),4)+' kg/s.');
note('Closure is the norm of measured displacement minus the average of the two endpoint velocity vectors times elapsed seconds. It includes quadrature error and row rounding at 0.00001 SI units. Acceleration is Δv/Δt as a vector. Jerk is the norm of the difference between successive acceleration vectors divided by the separation of their interval midpoints. The listed time for jerk ends the second interval. These estimates describe motion relative to the hub, including centripetal acceleration. They do not measure seat load.');
note('The deck velocity subtracts (0.0443 z, 0, −0.0443 x) m/s from the hub-relative velocity. Height is 5,000 m minus the XZ radius. The signed deck arc is 5,000 times the wrapped difference of atan2(X, Z) and π/6 + 0.0443 t. Angular wrapping can make this coordinate change signs abruptly.');
note('In the inspected code, Journey07.commit requests a preselected change of control reference. formation07.h engages that mode without replacing the physical state. orbit_core.cpp clears formation and rearms the hold through oc_sas. deck.cpp initializes the deck commands from navigation and then applies the inputs. The trace records one state per tick, with no same-time before-and-after pair. Small closure errors support continuity at sampled resolution. They cannot exclude an unobserved transient or prove camera continuity.');
note('### Reproduction');
note('Run from the proof directory with Node. Add `--stdout` for a read-only preview. The generator tests the estimator on known motion and checks that injected jumps and a missing tick are detectable. Run `node.exe analyze07.mjs --self-test` for those checks alone.');
note('`node.exe analyze07.mjs '+runs.map(x=>x.name).join(' ')+'`');
for(const x of runs)note('- '+x.name+' SHA-256 `'+x.sha+'`');
const output=L.join('\n');
if(opt.includes('--stdout'))process.stdout.write(output);
else{
 const file=resolve(folder,'ARC-RESULTS-07.md');
 if(inputs.some(x=>resolve(x)===file))throw Error('The report cannot be its own input.');
 writeFileSync(file,output,'utf8');
 console.log(file+' · '+r.length+' route samples, '+dense.length+' distinct dense ticks');
}
