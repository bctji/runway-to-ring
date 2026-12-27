// Pilot-only directions for a 17C departure and first orbital insertion. MIT.
import { AUTO, DT, RING, SAS, START } from './core.js';
import { add, cross, dot, scale, unit, RE } from './frames.js';
import { MU } from './map-math.js';
import { GOAL } from './fd-goal.js';
import { FD_PH as PH, wrap180, fdLabel } from './fd-hud.js';
import { horizontalToGo } from './fd-guide.js';
import { LIFT_MS, ROLL_POWER } from './hud.js';
import { HANDS } from './hands-hud.js';

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const limit = (x, max) => clamp(x, -max, max);
const quiet = (x, width) => Math.sign(x) * Math.max(0, Math.abs(x) - width);
const slew = (x, y, step) => x + limit(y - x, step);
const THRUST = 1.2 * 60000 * 9.80665;
const RAD = Math.PI / 180;

// ringRef spins with the station. Undo the rotation to recover the fixed
// orbital normal. The orbital-frame velocity is enough for its projection:
// the frame's transport velocity lies in the plane.
const POLE = [0, Math.cos(START.lat*RAD), Math.sin(START.lat*RAD)];
function ringPlane(s, need) {
  const ref = [s.ringRefE,s.ringRefN,s.ringRefU], axis = [s.ringAxE,s.ringAxN,s.ringAxU];
  const spin = RING.spin*s.t;
  const normal = add(scale(ref,Math.cos(spin)),scale(cross(ref,axis),Math.sin(spin)));
  const r = [s.siteE,s.siteN,s.siteU+RE], up = unit(r);
  const along = unit(cross(normal,up)), east = unit(cross(POLE,up)), north = cross(up,east);
  const offset = dot(normal,r), drift = dot(normal,[s.vrelE,s.vrelN,s.vrelU]);
  const power = THRUST/s.mass;
  const period = clamp(need/power/5,25,90);
  const accel = offset*(MU/((RE+s.alt)**3)-1/(period*period)) - 2*drift/period;
  const p = s.pitch*RAD;
  const side = (Math.sin(p)*dot(normal,up)-accel/power)/Math.max(.3,Math.cos(p));
  const heading = Math.atan2(dot(along,east),dot(along,north)) + Math.asin(limit(side,.26));
  return {heading:heading/RAD,offset,drift};
}

// A keyboard press has a fixed gain. Releasing it springs to centre.
// The mapped stick and throttle keep their full travel.
export function shapeLaunchKeys(hands, held, air) {
  const h = {...hands};
  if (!held) return h;
  const scaleKey = (axis, plus, minus, gain) => {
    const key = Number(held.has(plus)) - Number(held.has(minus));
    if (key && Math.sign(h[axis])===key) h[axis] *= gain;
  };
  if (held.has('s') || held.has('w')) scaleKey('pitch','s','w',.25);
  else scaleKey('pitch','ArrowDown','ArrowUp',air ? .05 : .025);
  if (held.has('d') || held.has('a')) scaleKey('roll','d','a',.20);
  else scaleKey('roll','ArrowRight','ArrowLeft',.05);
  scaleKey('yaw','e','q',air ? .2 : .05);
  return h;
}

// A small overlap between press and release thresholds prevents rapid
// taps while the hand is close to the requested rate.
export function launchKeys(aim, hand, air) {
  const keys = [];
  const key = (v, held, minus, plus, start=.024, release=.024) => {
    const on = held*v>0;
    if (Math.abs(v) > (on ? release : start)) keys.push(v<0 ? minus : plus);
  };
  if (Math.abs(aim.pitch)>.14) key(aim.pitch,hand.pitch,'w','s');
  else if (air) key(aim.pitch,hand.pitch,'ArrowUp','ArrowDown',.04,.016);
  else key(aim.pitch,hand.pitch,'ArrowUp','ArrowDown',.042,.002);
  if (Math.abs(aim.roll)>.12) key(aim.roll,hand.roll,'a','d');
  else key(aim.roll,hand.roll,'ArrowLeft','ArrowRight',.04,.016);
  key(aim.yaw,hand.yaw,'q','e',.035,.014);
  if(!aim.throttle && hand.throttle>0) keys.push('x');
  else if(aim.throttle>=.999 && hand.throttle<1) keys.push('z');
  else if(Math.abs(hand.throttle-aim.throttle)>.032) keys.push(aim.throttle>hand.throttle?'=':'-');
  if(aim.gear!==!!hand.gear) keys.push('g');
  if(aim.brake!==Number(!!hand.brake)) keys.push('b');
  return keys;
}

const AIR_BAND = {pitch:.055, roll:.06, yaw:.05, throttle:.035};
const SPACE_BAND = {pitch:.024, roll:.04, yaw:.024, throttle:.035};
const ARROWS = { ArrowUp:'↑', ArrowDown:'↓', ArrowLeft:'←', ArrowRight:'→' };
const H = RE + 500000;
const angularMomentum = Math.sqrt(MU*H);
const pct = x=>Math.round(100*x)+'%';

function readout(s, hand, air, cue) {
  const { aim, end, rotate, secondsToRotate:pull, secondsToCut:cut, cutNow, phase } = cue;
  const band = air ? AIR_BAND : SPACE_BAND;
  const score = k=>Math.abs(aim[k]-hand[k])/band[k];
  const top = Object.keys(band).reduce((a,b)=>score(a)>score(b)?a:b);
  const gear = aim.gear!==!!hand.gear;
  const onTarget = score(top)<=1 && !gear && aim.brake===Number(!!hand.brake);
  const keys = launchKeys(aim,hand,air).map(key=>ARROWS[key] ?? key.toUpperCase());
  const speed = air ? s.tas : Math.sqrt(Math.max(0,s.vorb*s.vorb-s.vs*s.vs));
  const targetSpeed = air ? (phase<=PH.rotate ? LIFT_MS : null) : angularMomentum/(RE+s.alt);
  const label = end ? 'Orbit' : aim.brake ? 'Hold' : rotate ? 'Rotate' :
    cutNow ? 'Cut throttle' : phase===PH.hold ? 'Roll' : fdLabel(phase);
  let hint;
  if (end) hint = 'Engine idle · orbit established';
  else if (cutNow) hint = hand.throttle ? 'Cut power now · X' :
    s.throttle ? 'Lever closed · thrust fading' : 'Outside orbit limits · stay idle';
  else if (aim.brake) hint = 'Brakes on · roll in '+Math.ceil(s.window)+' s';
  else if (s.onGround && hand.brake) hint = 'Release brakes · B · 60% power';
  else if (rotate) hint = 'Pull 25% · hold through liftoff';
  else if (pull!==null && pull<5) hint = 'Rotate in '+pull.toFixed(1)+' s · '+LIFT_MS+' m/s';
  else if (gear) hint = aim.gear ? 'Gear down · G' : 'Raise gear · G';
  else if (cut!==null && cut<3) hint = 'Cut in ~'+cut.toFixed(1)+' s at this power';
  else if (phase===PH.roll) hint = '60% power · rotate at '+LIFT_MS+' m/s';
  else if (phase===PH.insert && cue.need<150) hint = 'Ease power to '+pct(aim.throttle);
  else if (score('throttle')>1) hint = 'Set power to '+pct(aim.throttle);
  else if (onTarget) hint = air ? 'On cue · hold steady' : 'On cue · small corrections';
  else if (Math.abs(aim[top])<band[top]) hint = 'Centre '+top;
  else if (top==='pitch') hint = (aim.pitch>0 ? 'Pull ' : 'Push ')+pct(Math.abs(aim.pitch));
  else hint = (top==='roll'?'Roll ':'Rudder ')+(aim[top]>0?'right ':'left ')+pct(Math.abs(aim[top]));
  return {...cue,valid:true,t:s.t,band,onTarget,keys,speed,targetSpeed,label,hint,frame:air?'air':'orbit'};
}

export class LaunchGuide {
  constructor(lead = .6) { this.lead = lead; this.reset(); }
  reset() { this.last = this.out = null; return null; }
  sample(core, hands, lead = this.lead) {
    const {s, fdo:f, guard} = core;
    if (s.auto !== AUTO.off || s.sas !== SAS.hold || s.crashed || guard?.flying ||
        core.tv?.hands===HANDS.free || core.hover?.on ||
        core.tv?.on || core.tv?.flying || core.deck?.onDeck || !(s.mass>0) || !(s.prop>0) ||
        !s.fdOn || ![GOAL.orbit,GOAL.pad].includes(f?.goal) || ![s.t,s.pitch,s.roll,s.hdg,s.mass,
          s.tas,s.alt,s.vs,s.vorb,s.throttle,s.fdPitch,s.fdBank,s.fdThrottle,f.yaw,
          hands.throttle,hands.pitch,hands.roll,hands.yaw,lead].every(Number.isFinite))
      return this.reset();
    const lag = clamp(lead,.3,1.2);
    const last = this.last, dt = last ? s.t - last.t : 0;
    const initial = !s.t && s.onGround;
    const phase = initial ? PH.hold : s.fdPhase, wheels = s.onGround > .5, air = wheels || s.airLaw > .5;
    if (last && dt < 0) return this.reset();
    if (last && last.goal!==f.goal) return this.reset();
    const linked = last && dt > 0 && dt <= .25 && air === last.air;
    const from = linked ? this.out : null;
    const need = horizontalToGo(s);
    const ending = s.peri > 350000 && Math.abs(s.alt-500000)<30000 && need<3;
    if (!ending && !initial && (!s.fdValid || phase < PH.hold || phase > PH.insert)) return this.reset();
    if (last && dt === 0 && last.phase === phase && last.air === air) return this.out;
    const plane = air ? null : ringPlane(s, need);
    if (!Number.isFinite(need) || (plane && !Number.isFinite(plane.heading))) return this.reset();
    const now = { t:s.t, phase, air, goal:f.goal, pitch:s.pitch, roll:s.roll, tas:s.tas, fdPitch:s.fdPitch, fdBank:s.fdBank };
    const smooth = 1 - Math.exp(-dt/.14);
    const rate = (key, max) => {
      const r = key+'Rate';
      return now[r] = linked && phase === last.phase ?
        last[r] + smooth*(limit(wrap180(now[key]-last[key])/dt,max)-last[r]) : 0;
    };
    const accel = rate('tas',26), fp = rate('fdPitch',5), fr = rate('fdBank',20);
    const pr = rate('pitch',12), br = rate('roll',45);
    const pull = wheels && s.tas > 50 && !hands.brake && accel>1 ? Math.max(0,(LIFT_MS-s.tas)/accel) : null;
    const hold = wheels && phase === PH.hold && s.window > lag + .5;
    const rotate = (pull !== null && pull <= lag) || (phase === PH.rotate && (wheels || s.alt<8));
    // Air control integrates pitch and bank. Estimate the demanded angles from
    // current angles and their measured rates at the two air-law gains. In
    // space the pilot asks for body rates directly. Project the error to the
    // selected reaction time using the input actually held right now.
    function move(error, target, max, held, band) {
      const near = error + (target-held*max)*lag;
      return limit(target/max + quiet(near,band)/(max*(.94+.78*lag)),1);
    }
    let pitch = rotate ? .25 : wheels ? 0 :
      move(s.fdPitch-s.pitch-(air?pr/1.5:0),fp,air?12:.25/RAD,hands.pitch,.18);
    let roll = wheels ? 0 : limit(move(wrap180(s.fdBank-s.roll)-(air?br/2:0),air ? 0 : fr,air?45:.5/RAD,hands.roll,.4),.20);
    let yaw = air ? limit(f.yaw,1) : move(wrap180(plane.heading-s.hdg)*Math.cos(s.pitch*RAD),0,.25/RAD,hands.yaw,.12);
    let throttle = hold ? 0 : wheels && phase <= PH.roll ? ROLL_POWER : s.fdThrottle;
    const late = ending || phase === PH.insert && need < 150 && s.alt > 470000;
    let secondsToCut = null;
    if (late) {
      const normal = Math.max(.4,Math.cos(s.pitch*RAD))*THRUST/s.mass;
      // Closing the lever leaves a geometric thrust tail. Subtract the
      // delivered tail and the pilot's reaction before easing the demand.
      const left = need/normal - (.4-DT)*s.throttle;
      if (hands.throttle>.01 && need < 10) secondsToCut = Math.max(0,left/hands.throttle);
      const shut = left <= lag*hands.throttle || (from?.cutNow && need < 2);
      throttle = shut ? 0 : clamp((left - lag*hands.throttle)/2.6,.05,1);
      if (ending && (!s.fdValid || phase !== PH.insert || shut)) pitch = roll = yaw = 0;
    }
    if (from) {
      pitch = slew(from.aim.pitch,pitch,1.6*dt);
      roll = slew(from.aim.roll,roll,1.6*dt);
      yaw = slew(from.aim.yaw,yaw,1.4*dt);
      if (throttle>0 && !wheels) throttle = slew(from.aim.throttle,throttle,.55*dt);
    }
    const aim = {pitch,roll,yaw,throttle,tx:0,ty:0,tz:0,gear:wheels || s.alt<40,brake:hold?1:0};
    const cutNow = late && !throttle;
    const end = ending && s.peri > 450000 && s.apo < 560000 && cutNow && !s.throttle && !hands.throttle;
    this.last = now;
    return this.out = readout(s,hands,air,{aim,end,phase,need,secondsToCut,cutNow,secondsToRotate:pull,rotate,plane});
  }
}
