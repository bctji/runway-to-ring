// Zero-One's lunar flight director. Serializable live state and an independent
// rehearsal use the same finite burns and numerical dynamics. SI throughout.
// The ideal parking orbit starts clear of the Ring at a selected coplanar
// window. No invisible RCS, station inventory, weather or rescue here. MIT.
import { RE, MM, RM, RATE, PARK, ENTRY, VC, DRY, CAP, EXHAUST, MAX,
  moon19, integrate19, step19 } from './lunar-dynamics19.js';
import { STAY, LEG_TIME, WHEEL, terrain19, horizon19, guide19, beginLeg19, support19 } from './lunar-surface19.js';
import { ENTRY_LIMITS19, airStep19, airStepData19, brakePlan19 } from './lunar-entry19.js';
import { FIRST, SECOND, PULSE, corrections19 } from './lunar-correction19.js';
import { INJECTION_PHASE19 } from './lunar-window19.js';
import { attitude19, drivePose19 } from './lunar-attitude19.js';
export { lunarWindow19 } from './lunar-window19.js';

// Shooting solution for the initial command. In reverse from lunar
// periapsis, vary lunar speed, apsis longitude, coast time, burn length and
// inertial pointing to hit a circular 500 km departure and ~45 km vacuum
// perigee on return. The forward flight must still find every crossing.
const PHASE = INJECTION_PHASE19, BURN = 269.47088440227;
const AIM = Math.PI / 2 + .14, ACC = 11.5;
const SOI = 65000000; // presentation boundary only, both gravities always act
const DAY = 86400, RAD = Math.PI / 180, WE = 7.2921159e-5;
const TLI = ACC * BURN;
// Fly the outbound leg unchanged until forty seconds before free perilune.
// Brake to a retrograde circle. After one circuit in the rotating frame,
// a second finite burn targets the rotated free-return outbound asymptote.
const LOI = 246907.24914512, CAPTURE = 80.39772952555, BRAKE = 4.687051828878;
const TEI = 253952.893384888, ESCAPE = 80.397730672606, LEAVE = 1.56388078250033;
const DOWN = LOI + CAPTURE + 1200, EXIT = .04041970581624923;
// An extra twenty minutes on the captured orbit crosses the limb. The
// approach and ascent are flown over the new longitude. No site translation.
const descentAt = site => site === 'near' ? DOWN + 1200 : DOWN;
const rEarth = s => Math.hypot(s.x, s.y);
function nearMoon(s) {
  const { mx, my, mvx, mvy } = moon19(s);
  const x = s.x - mx, y = s.y - my, vx = s.vx - mvx, vy = s.vy - mvy;
  const r = Math.hypot(x, y);
  return { x, y, vx, vy, r, speed: Math.hypot(vx, vy), radial: (x*vx + y*vy) / r };
}
const towardEarth = s => -(s.x*s.vx + s.y*s.vy) / rEarth(s);
const moonDistance = s => nearMoon(s).r;
const approach = s => SOI - moonDistance(s);
const recede = s => -approach(s);
const perilune = s => nearMoon(s).radial;
const lunarGround = s => RM + WHEEL - moonDistance(s);
const alignment = s => Math.sin(s.phase0 + RATE*s.t + EXIT - terrain19(s).angle);
const entry = s => ENTRY - rEarth(s);
const brakeAltitude = s => PARK - rEarth(s);
const brakeMode = mode => mode === 'brake' || mode === 'brake-interface';
const flyAir = mode => mode === 'brake' || mode === 'direct';
const gate = s => ENTRY_LIMITS19.tas - s.air.tas;
const over = s => Math.max(s.air.heatFlux / ENTRY_LIMITS19.heat, s.air.load / ENTRY_LIMITS19.load,
  s.air.qbar / ENTRY_LIMITS19.pressure) - 1;
const missedEntry = s => -towardEarth(s);
const massAfter = (mass, dv) => mass * Math.exp(-dv / EXHAUST);
const fuelLeft = (f, dv) => Math.max(0, massAfter(DRY + f.initialProp, dv) - DRY);

// Same upper atmosphere and 1 m stagnation point as the flight core. The
// planar model projects the full spin onto the orbit normal. Flux and load are
// indications; for the vacuum transfer no aero forces are applied above 120 km.
function heating(s) {
  if (s.air) return s.air.heatFlux;
  const h = rEarth(s) - RE;
  if (h > 500000) return 0;
  const rho = h < 200000 ? 2.2e-8 * Math.exp(-(h - 120000) / 17870) :
    2.5e-10 * Math.exp(-(h - 200000) / 48300);
  return 1.7415e-4 * Math.sqrt(rho) * Math.hypot(s.vx + WE*s.y, s.vy - WE*s.x) ** 3;
}

function initialAir(s,mass) {
  const a = airStepData19(s,mass);
  return {...a,peakHeat:a.heatFlux,peakLoad:a.load,peakQ:a.qbar};
}

// Projected distance only. The native terminal crew plans
// 200 km of *path*, including its turn and final. Add the remaining ground
// arc to that gate for an atmospheric handoff, removing Earth rotation.
function handoff(s, prop, terminal) {
  const { t,x,y,vx,vy } = s, radius = rEarth(s);
  const verticalSpeed = (x*vx+y*vy)/radius, horizontalSpeed = (x*vy-y*vx)/radius;
  const groundHorizontal = horizontalSpeed-WE*radius;
  const a = s.air ?? initialAir(s,DRY+prop);
  const gamma = Math.atan2(verticalSpeed,groundHorizontal), pitch = gamma+a.alpha;
  const arc = terminal ? Math.atan2(x*terminal.y-y*terminal.x,x*terminal.x+y*terminal.y) - WE*(terminal.t-t) : null;
  return { phase:s.phase, t,x,y,vx,vy,prop,radius,verticalSpeed,horizontalSpeed,groundHorizontal,
    tas:a.tas, mach:a.mach, alpha:a.alpha, pitch, gamma, heading:a.heading, bank:a.bank,
    distanceToGo:arc == null ? null : 200000+Math.max(0,arc*RE),
    heatLoad:s.heatLoad, heatFlux:heating(s), peakHeat:a.peakHeat, peakLoad:a.peakLoad, peakQ:a.peakQ };
}

function point(s) {
  const { x, y, vx, vy, t, dv, phase } = s;
  return { x, y, vx, vy, t, dv, phase, ...moon19(s) };
}
function airFields(a) {
  const {tas,mach,load,qbar,peakHeat,peakLoad,peakQ} = a;
  return {tas,mach,load,qbar,peakHeat,peakLoad,peakQ};
}
function record(f, kind) {
  const s = f.s;
  const event = { kind, ...point(s), prop: fuelLeft(f, s.dv), earthAlt: rEarth(s)-RE,
    moonAlt: moonDistance(s)-RM, heatFlux: heating(s), heatLoad: s.heatLoad };
  if (s.air) Object.assign(event,airFields(s.air));
  const cmd = command(f);
  if (cmd.a>0) event.aim = drivePose19(s,cmd).heading;
  if (kind === 'entry') event.aim = Math.atan2(s.vy-WE*s.x,s.vx+WE*s.y)-40*RAD;
  f.events.push(event);
  return event;
}
function fail(f, reason) {
  f.s = { ...f.s, phase:'failed' };
  f.done = true;
  f.reason = reason;
  record(f, 'failed');
}
function create(prop, departureDv, epoch, route, refinement, entryMode, bias = 0, correct = true, site = 'far') {
  const s = { x: PARK, y: 0, vx: 0, vy: VC, phase0: PHASE, t: 0, phase: 'injection',
    dv: departureDv, staging: departureDv, burn: 0, heatLoad: 0 };
  const f = { s, initialProp: prop, epoch, route, departureDv, refinement, entryMode, bias, correct, site, at: 0, events: [],
    done: false, success: false, reason: '', entry: null, predictions: [] };
  if (departureDv > 0) record(f, 'staging');
  record(f, 'injection');
  return f;
}

function command(f) {
  const s = f.s;
  if (s.phase === 'injection') return { a: ACC+f.bias/BURN, heading: AIM, dt: Math.min(2/f.refinement, BURN-s.t) };
  if (s.phase === 'correction') return { ...s.correction.first,dt:Math.min(PULSE/f.refinement,FIRST+PULSE-s.t) };
  if (s.phase === 'trim') return { ...s.correction.second,dt:Math.min(PULSE/f.refinement,SECOND+PULSE-s.t) };
  if (s.phase === 'capture') return { a: ACC, heading: BRAKE, dt: Math.min(.5/f.refinement, LOI+CAPTURE-s.t) };
  if (s.phase === 'descent' || s.phase === 'ascent') return guide19(s, f.refinement, ACC);
  if (s.phase === 'surface') return { a: 0, heading: terrain19(s).angle, dt: Math.min(30, s.support.t+STAY-s.t) };
  if (s.phase === 'transEarth') return { a: ACC, heading: LEAVE+RATE*(s.exit-TEI),
    dt: Math.min(.5/f.refinement, s.exit+ESCAPE-s.t) };
  if (s.phase === 'earthBrake') return { a: ACC, heading: s.brake.heading,
    dt: Math.min(1/f.refinement,s.brake.stop-s.t) };
  if (s.phase === 'atmosphere') return { a:0, heading:s.air.heading, dt:1/f.refinement,
    mass:DRY + fuelLeft(f,s.dv) };
  let dt = step19(s)/f.refinement;
  if (f.bias && s.phase === 'outbound' && s.t < FIRST) dt = Math.min(dt,FIRST-s.t);
  if (s.phase === 'closing') dt = Math.min(dt,SECOND-s.t);
  if (f.route !== 'free' && s.phase === 'approach') dt = Math.min(dt, LOI-s.t);
  if (s.phase === 'orbit') dt = Math.min(dt, (f.route === 'land' ? descentAt(f.site) : TEI)-s.t);
  return { a: 0, heading: Math.atan2(s.vy, s.vx), dt };
}
function flightStep(s, cmd, h) {
  if (s.phase === 'surface') return support19(s,h);
  if (s.phase === 'atmosphere') return airStep19(s,h,cmd.mass);
  const next = integrate19({ ...s }, h, cmd.a * Math.cos(cmd.heading), cmd.a * Math.sin(cmd.heading));
  next.burn = s.burn + cmd.a * h;
  next.dv = s.staging + next.burn;
  next.heatLoad = s.heatLoad + .5 * h * (heating(s) + heating(next));
  return next;
}

// Positive crossings are located against the physical step, including the
// Moon's motion, without replacing the state by a prescribed waypoint.
function locate(s, cmd, h, surface) {
  let lo = 0, hi = h;
  for (let j = 0; j < 40 && hi - lo > 1e-8; j++) {
    const mid = .5 * (lo + hi);
    if (surface(flightStep(s, cmd, mid)) >= 0) hi = mid;
    else lo = mid;
  }
  return flightStep(s, cmd, hi);
}
function accept(f, cmd) {
  const s = f.s, h = cmd.dt;
  let n = flightStep(s, cmd, h);
  if (!Number.isFinite(n.x + n.y + n.vx + n.vy + n.dv) || !(n.t > s.t))
    return fail(f, 'Invalid transfer state');
  if (n.dv > EXHAUST * Math.log1p(f.initialProp / DRY) + 1e-7) {
    if (cmd.a > 0) f.s = flightStep(s, cmd, Math.max(0, (EXHAUST * Math.log1p(f.initialProp / DRY) - s.dv) / cmd.a));
    return fail(f, 'Propellant exhausted');
  }
  if (s.phase !== 'surface' && lunarGround(n) >= 0) {
    const contact = locate(s, cmd, h, lunarGround), m = terrain19(contact);
    f.s = contact;
    if (s.phase !== 'descent' || m.radial < -2 || Math.abs(m.groundSpeed) > 1)
      return fail(f, 'Lunar impact');
    // Inelastic wheel support removes the measured contact velocity. Retain
    // the pre-contact state separately from the supported ship, same epoch.
    contact.phase = 'surface';
    contact.support = { t: contact.t, angle: m.angle };
    const event = record(f, 'touchdown');
    event.sink = -m.radial;
    event.slip = m.groundSpeed;
    event.longitude = m.moonLongitude;
    Object.assign(event,horizon19(contact,m));
    f.s = support19(contact,0);
    return;
  }
  let kind;
  if (s.phase === 'injection' && n.t >= BURN) {
    n.phase = 'outbound';
    kind = 'cutoff';
  } else if (s.phase === 'outbound' && f.bias && s.t < FIRST && n.t >= FIRST) {
    if (f.correct) {
      n.correction = corrections19(n,BURN,ACC,AIM,f.refinement);
      if (!n.correction) {
        f.s = n;
        return fail(f,'No bounded correction');
      }
      n.phase = kind = 'correction';
    } else kind = 'uncorrected';
  } else if (s.phase === 'correction' && n.t >= FIRST + PULSE) {
    n.phase = 'closing';
    kind = 'correctionCutoff';
  } else if (s.phase === 'closing' && n.t >= SECOND) {
    n.phase = kind = 'trim';
  } else if (s.phase === 'trim' && n.t >= SECOND + PULSE) {
    n.phase = 'outbound';
    kind = 'trimCutoff';
  } else if (s.phase === 'outbound' && approach(n) >= 0) {
    n = locate(s, cmd, h, approach);
    n.phase = 'approach';
    kind = 'approach';
  } else if (s.phase === 'approach' && f.route !== 'free' && n.t >= LOI) {
    n.phase = kind = 'capture';
  } else if (s.phase === 'capture' && n.t >= LOI + CAPTURE) {
    const m = nearMoon(n);
    if (Math.abs(m.radial) > 1 || Math.abs(m.speed - Math.sqrt(MM/m.r)) > 1) {
      f.s = n;
      return fail(f, 'Missed lunar capture');
    }
    n.phase = kind = 'orbit';
  } else if (s.phase === 'orbit' && f.route === 'land' && n.t >= descentAt(f.site)) {
    n.phase = kind = 'descent';
    beginLeg19(n);
  } else if (s.phase === 'descent' && n.t > s.guide.t + LEG_TIME + 2) {
    f.s = n;
    return fail(f, 'Missed lunar touchdown');
  } else if (s.phase === 'surface' && n.t >= s.support.t + STAY) {
    n.phase = kind = 'ascent';
    beginLeg19(n);
  } else if (s.phase === 'ascent' && n.t >= s.guide.t + LEG_TIME) {
    const m = terrain19(n);
    if (Math.abs(m.r - RM - 100000) > 50 || Math.abs(m.radial) > 1 ||
        Math.abs(m.tangent + Math.sqrt(MM/m.r)) > 1) {
      f.s = n;
      return fail(f, 'Missed ascent orbit');
    }
    n.phase = kind = 'parking';
  } else if (s.phase === 'parking' && alignment(s) < 0 && alignment(n) >= 0) {
    n = locate(s, cmd, h, alignment);
    n.exit = n.t;
    n.phase = kind = 'transEarth';
  } else if (s.phase === 'orbit' && n.t >= TEI) {
    n.exit = n.t;
    n.phase = kind = 'transEarth';
  } else if (s.phase === 'transEarth' && n.t >= s.exit + ESCAPE) {
    n.phase = 'flyby';
    kind = 'escape';
  } else if (s.phase === 'approach' && perilune(n) >= 0) {
    n = locate(s, cmd, h, perilune);
    if (f.route !== 'free') {
      f.s = n;
      return fail(f, 'Missed lunar capture');
    }
    n.phase = 'flyby';
    kind = 'perilune';
  } else if (s.phase === 'flyby' && recede(n) >= 0) {
    n = locate(s, cmd, h, recede);
    n.phase = 'inbound';
    kind = 'departure';
  } else if (s.phase === 'inbound' && brakeMode(f.entryMode) && brakeAltitude(n) >= 0) {
    n = locate(s, cmd, h, brakeAltitude);
    n.brake = brakePlan19(n,ACC);
    if (!n.brake) {
      f.s = n;
      return fail(f, 'Earth braking target did not converge');
    }
    n.phase = kind = 'earthBrake';
  } else if (s.phase === 'earthBrake' && n.t >= s.brake.stop) {
    n.phase = 'entryCoast';
    kind = 'brakeCutoff';
  } else if (s.phase === 'atmosphere') {
    if (over(n) >= 0) {
      f.s = locate(s, cmd, h, over);
      const a = f.s.air;
      return fail(f, a.heatFlux >= ENTRY_LIMITS19.heat ? 'Entry heat limit exceeded' :
        a.load >= ENTRY_LIMITS19.load ? 'Entry load limit exceeded' : 'Entry dynamic pressure limit exceeded');
    }
    if (gate(n) >= 0) {
      n = locate(s, cmd, h, gate);
      n.phase = kind = 'terminal';
      f.success = f.done = true;
    } else if (rEarth(n) > ENTRY + 5000 || rEarth(n) < RE || n.t - f.entry.t > 3600) {
      f.s = n;
      return fail(f, 'Terminal entry gate missed');
    }
  } else if (entry(n) >= 0) {
    n = locate(s, cmd, h, entry);
    const { t, x, y, vx, vy, dv } = n, speed = Math.hypot(vx, vy);
    const angle = Math.atan2(x*vx + y*vy, x*vy - y*vx) / RAD;
    f.entry = { t, x, y, vx, vy, speed, angle, prop: fuelLeft(f, dv), heatFlux: heating(n), heatLoad: n.heatLoad };
    const captured = s.phase === 'entryCoast' && angle > -2 && angle < -.5 && speed < 8100;
    const direct = s.phase === 'inbound' && angle > -8 && angle < -4;
    const valid = captured || direct;
    if (!valid) {
      f.s = n;
      return fail(f,'Outside the lunar return corridor');
    }
    f.done = !flyAir(f.entryMode);
    f.success = f.done;
    n.phase = f.done ? 'entry' : 'atmosphere';
    if (!f.done) n.air = initialAir(n, DRY+f.entry.prop);
    kind = 'entry';
  } else if ((s.phase === 'inbound' || s.phase === 'entryCoast') && missedEntry(s) < 0 && missedEntry(n) >= 0) {
    f.s = locate(s, cmd, h, missedEntry);
    return fail(f, 'Missed Earth entry');
  }
  f.s = n;
  if (kind) {
    const event = record(f, kind);
    if (cmd.a > 0) event.releaseHeading = drivePose19(s,cmd).heading;
  }
  if (!f.done && n.t >= 10*DAY) fail(f, 'No return within ten days');
}

// The same constant accelerations require less throttle as the tank drains.
// Rehearse only as far as 120 km independent of mass. Aerodynamic deceleration
// thereafter must use the actual mass left after all the burns.
const rehearsal = new Map();
function simulate(route, refinement, entryMode, bias, correct, site) {
  const mode = brakeMode(entryMode) ? 'brake-interface' : 'interface';
  const key = [route,refinement,mode,bias,bias && correct,route==='land' && site].join('/');
  if (rehearsal.has(key)) return rehearsal.get(key);
  const f = create(CAP, 0, 0, route, refinement, mode, bias, correct, site), path = [point(f.s)];
  let steps = 0;
  while (!f.done) {
    const count = f.events.length;
    accept(f, command(f));
    steps++;
    if (f.events.length !== count || steps % (8*refinement) === 0) path.push(point(f.s));
  }
  const result = { path, events: f.events, entry: f.entry, steps, success: f.success, reason: f.reason,
    dv: f.s.dv, end: f.s };
  if (rehearsal.size >= 12) rehearsal.delete(rehearsal.keys().next().value);
  rehearsal.set(key, result);
  return result;
}

const recentAir = new Map();
function assess(sim, prop, departureDv, route, refinement, entryMode) {
  const key = [prop, departureDv, route, refinement, entryMode, sim.end.t, sim.dv].join('/');
  if (recentAir.has(key)) return recentAir.get(key);
  const f = create(prop,departureDv,0,route,refinement,entryMode);
  f.events = [];
  f.s = { ...sim.end, phase:'atmosphere', staging:departureDv, dv:sim.dv+departureDv };
  const mass = DRY + fuelLeft(f,f.s.dv);
  f.s.air = initialAir(f.s,mass);
  f.entry = sim.entry;
  const path = [];
  let steps = 0;
  while (!f.done) {
    accept(f,command(f));
    steps++;
    if (f.done || steps % (12*refinement) === 0) path.push(point(f.s));
  }
  // A direct return is stopped at the first violated limit. Estimate how
  // hot it would get with the hull still intact on a throwaway copy only.
  let extrapolation = f.s;
  if (!f.success) {
    while (extrapolation.t < sim.entry.t+3600 && gate(extrapolation)<0 &&
           rEarth(extrapolation)>RE && rEarth(extrapolation)<ENTRY+5000)
      extrapolation = airStep19(extrapolation,1/refinement,mass);
  }
  const { peakHeat,peakLoad,peakQ } = extrapolation.air;
  const result = { path, events:f.events, steps, end:f.s, summary:{ safe:f.success, reason:f.reason,
    peakHeat,peakLoad,peakQ, heatLoad:extrapolation.heatLoad, extrapolated:!f.success,
    skip:rEarth(extrapolation)>=ENTRY+5000, finishAlt:rEarth(f.s)-RE, duration:f.s.t-f.entry.t } };
  if (recentAir.size >= 8) recentAir.delete(recentAir.keys().next().value);
  recentAir.set(key,result);
  return result;
}

export function planLunar19({ prop, route = 'free', epoch = 0, departureDv = 0, refinement = 1,
  entryMode = 'interface', bias = 0, correct = true, minimumReserve = 0, site = 'far' } = {}) {
  if (!['free','orbit','land'].includes(route)) return { ok: false, reason: 'Unknown lunar route', route, path: [], events: [] };
  if (!Number.isFinite(prop) || prop < 0 || prop > CAP || !Number.isFinite(epoch) ||
    !Number.isFinite(departureDv) || departureDv < 0 || departureDv > 14000 || ![1,2,4].includes(refinement) ||
    !Number.isFinite(minimumReserve) || minimumReserve < 0 || minimumReserve > CAP ||
    !['interface','direct','brake','brake-interface'].includes(entryMode) ||
    ![-1,0,1].includes(bias) || typeof correct !== 'boolean' || !['near','far'].includes(site))
    return { ok: false, reason: 'Invalid lunar flight inputs', route, path: [], events: [] };
  const sim = simulate(route, refinement, entryMode, bias, correct, site), dv = departureDv + sim.dv;
  // A downstream reserve rides along through every burn. Reserving 500 kg
  // on arrival therefore requires more than 500 extra kg at departure.
  const ratio = Math.expm1(dv / EXHAUST), burnMinimum = DRY * ratio;
  const required = burnMinimum + minimumReserve * (1+ratio), shortfall = Math.max(0, required - prop);
  const reserve = Math.max(0, massAfter(DRY + prop, dv) - DRY);
  const ignitionProp = Math.max(0,massAfter(DRY + prop,departureDv)-DRY);
  const ration = e => ({ ...e, dv: e.dv + departureDv,
    prop: Math.max(0, massAfter(DRY + prop, e.dv + departureDv) - DRY) });
  const path = sim.path.map(ration), events = sim.events.map(ration);
  if (departureDv > 0) events.unshift({ ...events[0], kind: 'staging' });
  const assessment = sim.success && !shortfall && entryMode !== 'interface' ?
    assess(sim,prop,departureDv,route,refinement,brakeMode(entryMode)?'brake':'direct') : null;
  const air = flyAir(entryMode) ? assessment : null;
  const terminal = assessment?.summary.safe ? assessment.end : null;
  if (air) {
    Object.assign(events.at(-1),{phase:'atmosphere'},airFields(initialAir(sim.end,DRY+reserve)));
    path[path.length-1].phase = 'atmosphere';
    for (const e of air.events) events.push({...e});
    for (const p of air.path) path.push({...p,prop:reserve});
  }
  const peri = events.find(e => e.kind === 'perilune' || e.kind === 'orbit');
  const landing = events.find(e=>e.kind==='touchdown');
  const exercise = bias !== 0 && !correct;
  return { ok: (sim.success || exercise) && !shortfall, route, site, epoch, prop, departureDv, refinement, entryMode,
    reason: !sim.success && !exercise ? sim.reason : !shortfall ? '' :
      prop < burnMinimum ? 'Insufficient propellant' : 'Below planned reserve',
    burnMinimum, minimumReserve, reserveMargin:reserve-minimumReserve, ignitionProp, stagingKg:prop-ignitionProp,
    usableDv:Math.max(0, EXHAUST*Math.log((DRY+prop)/(DRY+minimumReserve))),
    bias,correct,correctionTime:bias ? FIRST : null, trimTime:sim.end.correction ? SECOND : null,
    correctionDv:sim.end.correction?.dv ?? 0, drift:sim.end.correction?.drift ?? 0,
    budget: EXHAUST * Math.log1p(prop/DRY), required, shortfall, reserve, dv, burnTime: BURN, tliDv: TLI+bias,
    periAlt: peri?.moonAlt, periTime: peri?.t, entryTime: sim.entry?.t, entrySpeed: sim.entry?.speed,
    entryAngle: sim.entry?.angle, heatFlux: sim.entry?.heatFlux, heatLoad: sim.entry?.heatLoad,
    captureTime: events.find(e => e.kind === 'capture')?.t, departTime: events.find(e => e.kind === 'transEarth')?.t,
    orbitTime: events.find(e => e.kind === 'orbit')?.t, descentTime: events.find(e => e.kind === 'descent')?.t,
    captureDeadline:LOI, landingDeadline:descentAt(site),
    landingTime:landing?.t, siteLongitude:landing?.longitude, earthElevation:landing?.earthElevation,
    earthVisible:landing?.earthVisible, launchTime: events.find(e => e.kind === 'ascent')?.t,
    brakeTime:sim.end.brake?.start, brakeDuration:sim.end.brake?.duration, brakeDv:sim.end.brake?.dv ?? 0,
    assessment:assessment && {...assessment.summary}, warning:sim.reason || assessment?.summary.reason || '',
    handoff:sim.success && !shortfall && (!air || terminal) ? handoff(air?.end ?? sim.end,reserve,terminal) : null,
    duration: events.at(-1).t, steps: sim.steps+(air?.steps??0), events, path };
}
function forecast(f,p) {
  f.route = p.route;
  f.site = p.site;
  f.correct = p.correct;
  f.entryMode = p.entryMode;
  f.warning = p.warning;
  f.minimumReserve = p.minimumReserve;
  f.reserve = p.reserve;
  f.predictions = p.events;
  f.terminal = p.handoff?.phase === 'terminal' ? {x:p.handoff.x,y:p.handoff.y,t:p.handoff.t} : null;
  f.interfaceRange = p.handoff?.phase === 'entry' ? p.handoff.distanceToGo : null;
}
export function startLunar19(plan) {
  if (!plan?.ok) return null;
  const p = planLunar19(plan);
  if (!p.ok) return null;
  const f = create(p.prop, p.departureDv, p.epoch, p.route, p.refinement, p.entryMode, p.bias,p.correct,p.site);
  forecast(f,p);
  return f;
}

// The branches share all controls up to ignition. Replanning changes no
// velocity, inventory or event on the flown part, and cannot buy extra fuel.
export function chooseLunar19(f, route, entryMode = f.entryMode, correct = f.correct, site = f.site) {
  const deadline = f.route === 'free' || route === 'free' ? LOI :
    descentAt(f.route==='land' ? f.site : site);
  if (f.done || (route !== f.route && f.at >= deadline) ||
     (site !== f.site && f.route === 'land' && route === 'land' && f.at >= Math.min(descentAt(f.site),descentAt(site))) ||
     (correct !== f.correct && (!f.bias || f.at >= FIRST)) ||
     (entryMode !== f.entryMode && (f.s.brake || f.entry || (f.s.phase === 'inbound' && readLunar19(f).earthAlt <= 500000)))) return false;
  const p = planLunar19({ route, prop: f.initialProp, epoch: f.epoch, departureDv: f.departureDv,
    refinement: f.refinement, entryMode, bias:f.bias,correct,minimumReserve:f.minimumReserve,site });
  if (!p.ok) return false;
  forecast(f,p);
  return true;
}

export function chooseLunarCorrection19(f, correct) {
  if (!f.bias || f.at >= FIRST || typeof correct !== 'boolean') return false;
  return chooseLunar19(f,f.route,f.entryMode,correct);
}

export function chooseLunarSite19(f,site) {
  if (f.route !== 'land' || !['near','far'].includes(site)) return false;
  return chooseLunar19(f,f.route,f.entryMode,f.correct,site);
}

export function readLunar19(f) {
  // Retain a canonical accepted state. A partial display step is disposable,
  // so pausing, changing warp or saving cannot perturb the physical trajectory.
  const cmd = command(f);
  const s = f.at > f.s.t ? flightStep(f.s, cmd, f.at-f.s.t) : f.s;
  const prop = fuelLeft(f, s.dv), mass = DRY + prop, moon = nearMoon(s);
  const terrain = terrain19(s);
  const { groundAlt, groundSpeed, moonLongitude } = terrain;
  const nextEvent = f.done ? null : f.predictions[f.events.length] ?? null;
  const pose = attitude19(s,cmd,f.events.at(-1),nextEvent);
  const gear = s.phase === 'surface' ? 1 : s.phase === 'descent' || s.phase === 'ascent' ?
    Math.min(1,Math.max(0,(2500-groundAlt)/1000)) : 0;
  const gate = f.entry && s.phase !== 'failed' ? handoff(s,prop,f.terminal) : null;
  if (gate && !f.terminal) gate.distanceToGo=f.interfaceRange;
  return { ...point(s), route: f.route, site:f.site, entryMode:f.entryMode, epoch: f.epoch, done: f.done, success: f.success,
    absoluteTime:f.epoch+s.t, minimumReserve:f.minimumReserve, reserve:f.reserve,
    fuelRate:cmd.a*mass/EXHAUST, used:f.initialProp-prop,
    bias:f.bias,correct:f.correct,correctionTime:f.bias ? FIRST : null,correctionDv:s.correction?.dv ?? 0,
    correction:s.correction ? {...s.correction,first:{...s.correction.first},second:{...s.correction.second}} : null,
    reason: f.reason, warning:f.warning, prop, mass, earthAlt: rEarth(s)-RE, moonAlt: moon.r-RM,
    earthSpeed: Math.hypot(s.vx,s.vy), moonSpeed: moon.speed, moonRadial: moon.radial,
    groundAlt, groundSpeed, moonLongitude, ...horizon19(s,terrain),
    ...pose, gear,
    acceleration: cmd.a, throttle: cmd.a*mass/MAX,
    handoff:gate, radius:rEarth(s), horizontalSpeed:(s.x*s.vy-s.y*s.vx)/rEarth(s),
    groundHorizontal:gate?.groundHorizontal ?? null, verticalSpeed:-towardEarth(s),
    tas:gate?.tas ?? s.air?.tas ?? null, alpha:gate?.alpha ?? null, pitch:gate?.pitch ?? null,
    distanceToGo:gate?.distanceToGo ?? null,
    air:s.air ? {...s.air} : null, brake:s.brake ? {...s.brake} : null,
    heatFlux: heating(s), heatLoad: s.heatLoad, events: f.events.map(e => ({...e})),
    entry: f.entry && {...f.entry}, nextEvent: nextEvent && {...nextEvent},
    eta: nextEvent ? Math.max(0,nextEvent.t-s.t) : 0,
    remaining: f.done ? 0 : Math.max(0, f.predictions.at(-1).t-s.t) };
}
export function advanceLunar19(f, seconds, sample = null) {
  if (!Number.isFinite(seconds) || seconds < 0) throw new RangeError('Invalid lunar interval');
  if (f.done || !seconds) return readLunar19(f);
  const target = f.at + seconds;
  while (!f.done) {
    const cmd = command(f);
    if (f.s.t + cmd.dt > target) {
      // An event may lie inside this interval. Resolve it even when the
      // caller advances exactly to the ETA rather than a full step beyond.
      const copy = { ...f, events: f.events.slice() };
      accept(copy, cmd);
      if (copy.s.t > target) break;
      Object.assign(f, copy);
    } else accept(f, cmd);
    // Record accepted steps only. A preview of the next step may find an
    // event beyond the current target. It must never make the film.
    if (sample && (f.s.phase === 'descent' || f.s.phase === 'surface')) sample(f);
  }
  f.at = f.done ? f.s.t : target;
  return readLunar19(f);
}
