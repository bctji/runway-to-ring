// Physical and accounting contracts for the planar Moon flight. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planLunar19 as plan, startLunar19 as start, advanceLunar19 as run, chooseLunar19 as choose,
  readLunar19 as read } from '../src/lunar19.js';
import { DIST, ME, MM, PARK, RATE, MAX, EXHAUST, CAP, DRY, RM } from '../src/lunar-dynamics19.js';

function near(v, ref, tol, what) {
  assert.ok(Math.abs(v-ref) <= tol, what+' '+v+' vs '+ref+' ± '+tol);
}
const nominal = { prop: CAP, departureDv: 300 };
const norm = Math.hypot;
const radius = s => norm(s.x, s.y);
const selene = s => norm(s.x - s.mx, s.y - s.my);

test('Ring fuel is finite and planning spends none of it', () => {
  const p = plan(nominal);
  assert.ok(p.ok);
  near(p.budget, 13594.904, .001, 'full tank m/s');
  near(p.dv, p.tliDv + nominal.departureDv, 1e-8, 'charged m/s');
  near(p.required, DRY*Math.expm1(p.dv/EXHAUST), 1e-7, 'minimum kg');
  near(p.reserve, (CAP + DRY)*Math.exp(-p.dv/EXHAUST)-DRY, 1e-7, 'remaining kg');
  assert.ok(plan({...nominal, prop: p.required}).ok);
  for (const prop of [0,3040,3680,4380,p.required-.001]) {
    const q = plan({...nominal, prop});
    assert.equal(q.ok, false);
    assert.equal(start(q), null);
    near(q.shortfall, p.required-prop, 1e-7, 'shortfall kg');
    assert.equal(start({...q,ok:true}), null);
  }
  for (const prop of [-1,30001,Infinity,NaN,undefined]) assert.equal(plan({prop}).ok, false);
  assert.equal(plan({...nominal, departureDv: -1}).ok, false);
  assert.equal(plan({...nominal, route: 'teleport'}).ok, false);
  assert.deepEqual(nominal, { prop: CAP, departureDv: 300 });
});

test('finite mass burn, independently integrated flight, no translation on the coast', () => {
  const p = plan(nominal), f = start(p);
  const opening = read(f);
  near(radius(opening), PARK, .0001, 'parking radius');
  near(opening.vy, Math.sqrt(ME/PARK), .001, 'circular m/s');
  near(opening.prop, (CAP+DRY)*Math.exp(-300/EXHAUST)-DRY, 1e-6, 'release charged');
  const mid = run(f, p.burnTime*.5);
  near(mid.dv-300, .5*p.tliDv, 1e-6, 'half burn m/s');
  assert.ok(opening.throttle <= 1 && mid.throttle < opening.throttle);
  near(mid.acceleration, mid.throttle*MAX/mid.mass, 1e-10, 'force/mass');
  near(mid.prop, (CAP+DRY)*Math.exp(-mid.dv/EXHAUST)-DRY, 1e-6, 'rocket equation');
  const coast = run(f, p.burnTime*.5);
  assert.equal(coast.throttle, 0);
  assert.equal(coast.phase, 'outbound');
  assert.ok(coast.earthSpeed > 10600 && coast.earthSpeed < 10700);
  // Destroy the visible plan. A plan is never a tape that advances the ship.
  p.path.fill(null);
  p.events.forEach(e => { e.t = e.x = -1; });
  const g = read(f);
  g.events[0].kind = 'bogus';
  g.nextEvent.t = -1;
  const end = run(f, 1e6);
  assert.ok(end.done && end.success);
  assert.equal(coast.prop, end.prop);
  assert.equal(end.events[0].kind, 'staging');
  assert.deepEqual(end.events.map(e=>e.kind),
    ['staging','injection','cutoff','approach','perilune','departure','entry']);
  for (const e of end.events) {
    near(norm(e.mx,e.my), DIST, .001, 'moving Moon distance');
    near(e.prop,(CAP+DRY)*Math.exp(-e.dv/EXHAUST)-DRY,1e-6,'event fuel');
  }
  assert.ok(norm(end.mx-opening.mx, end.my-opening.my)>400e6);
  const perilune = end.events.find(e=>e.kind==='perilune');
  near(selene(perilune)-RM,100000,3,'lunar surface clearance');
  const radial = ((perilune.vx-perilune.mvx)*(perilune.x-perilune.mx) +
    (perilune.vy-perilune.mvy)*(perilune.y-perilune.my))/selene(perilune);
  near(radial,0,.0001,'lunar radial speed at turning point');
  assert.ok(perilune.t>2.8*86400 && perilune.t<3*86400);
  near(end.earthAlt,120000,.001,'entry altitude');
  near(end.t,494319,1,'flight seconds');
  near(end.entry.speed,11016,.2,'entry speed');
  near(end.entry.angle,-6.135,.01,'entry angle, degrees');
  assert.ok(end.heatFlux>30000 && end.heatFlux<31000 && end.heatLoad>0);
  assert.deepEqual(run(f, 1e6), end);
});

test('coast conserves the circular restricted three-body Jacobi integral', () => {
  const p = plan(nominal);
  function jacobi(s) {
    // Barycentric position, velocity relative to the rotating axes. Earth is
    // translated by its lunar reflex orbit; the velocity difference cancels.
    const q = MM/(ME+MM);
    const r = norm(s.x - q*s.mx, s.y - q*s.my);
    const v = norm(s.vx + RATE*s.y, s.vy - RATE*s.x);
    return 2*(ME/radius(s) + MM/selene(s)) + (RATE*r)**2 - v*v;
  }
  const C = jacobi(p.events.find(e=>e.kind==='cutoff'));
  for (const s of p.path.filter(s=>s.t>=p.burnTime)) near(jacobi(s), C,.1,'Jacobi m²/s²');
});

test('halving steps twice converges at the flyby and entry', () => {
  const [one,two,four] = [1,2,4].map(refinement=>plan({...nominal,refinement}));
  for (const [field,tol] of Object.entries({
    periAlt:2, periTime:.005, entryTime:.02, entryAngle:.002, entrySpeed:.0001,
  })) {
    near(one[field],four[field],tol,field);
    assert.ok(Math.abs(two[field]-four[field]) < Math.abs(one[field]-two[field])/10, field);
  }
  near(one.heatLoad,four.heatLoad,5000,'integrated thermal indication');
});

test('warping, pausing, resuming and exact event targeting keep one physical flight', () => {
  const p = plan({...nominal,epoch:1337}), baseline = run(start(p),1e6);
  let f = start(p);
  assert.throws(()=>run(f,-1), RangeError);
  assert.throws(()=>run(f,NaN), RangeError);
  assert.throws(()=>run(f,Infinity), RangeError);
  for (const dt of [0,.02,1.3,150,1000,901,28000,99999,60000,24000,33000,70000,90000,74000]) {
    const s = run(f,dt);
    assert.deepEqual(run(f,0),s);
    f = JSON.parse(JSON.stringify(f));
    assert.deepEqual(read(f),s);
  }
  assert.deepEqual(run(f,1e6),baseline);
  f = start(p);
  for (const expected of p.events.slice(2)) {
    const s = read(f);
    assert.equal(s.nextEvent.kind,expected.kind);
    const at = run(f,s.eta);
    assert.equal(at.events.at(-1).kind,expected.kind);
    near(at.t,expected.t,.0001,expected.kind);
  }
  assert.deepEqual(read(f),baseline);
});

test('late decisions only commit future burns when fuel and phase permit', () => {
  const free = plan(nominal), orbit = plan({...nominal,route:'orbit'});
  const low = start(plan({...nominal,prop:7000}));
  const before = run(low,12345);
  assert.equal(choose(low,'orbit'),false);
  assert.deepEqual(read(low),before);
  const f = start(free);
  const s = run(f,orbit.captureTime-.05);
  assert.equal(s.phase,'approach');
  assert.ok(choose(f,'land') && choose(f,'free') && choose(f,'orbit'));
  for (const k of ['x','y','vx','vy','t','dv','prop']) assert.equal(read(f)[k],s[k]);
  const capture = run(f,.05);
  assert.equal(capture.phase,'capture');
  assert.equal(choose(f,'free'),false);
  assert.deepEqual(run(f,1e6), run(start(orbit),1e6));
  const late = start(free);
  run(late,orbit.captureTime+1);
  assert.equal(choose(late,'orbit'),false);
  assert.deepEqual(run(late,1e6),run(start(free),1e6));
});

test('real capture, a whole retrograde circuit and a finite Earth departure burn', () => {
  const p = plan({...nominal,route:'orbit'});
  assert.ok(p.ok && p.dv > 5200 && p.dv < 5300);
  const f = start(p), s = run(f,p.periTime);
  assert.equal(s.phase,'orbit');
  near(s.moonSpeed,Math.sqrt(MM/(RM+s.moonAlt)),.005,'circular velocity');
  near(s.moonRadial,0,.005,'radial velocity');
  near(s.moonAlt,100000,2,'capture');
  const half = run(f,(p.departTime-p.periTime)/2);
  assert.ok(Math.abs(s.moonLongitude-half.moonLongitude)>3);
  assert.equal(s.prop,half.prop);
  const startBurn = run(f,p.departTime-half.t);
  assert.equal(startBurn.phase,'transEarth');
  near(startBurn.moonAlt,100000,5,'departure');
  const burn = run(f,40);
  assert.ok(burn.prop < s.prop && burn.throttle > 0 && burn.throttle <= 1);
  const end = run(f,1e6);
  near(end.prop,p.reserve,.00001,'arrival fuel');
  assert.ok(end.success);
  const refined = plan({...nominal,route:'orbit',refinement:2});
  near(p.entryTime,refined.entryTime,.1,'orbit arrival seconds');
  near(p.entryAngle,refined.entryAngle,.006,'orbit arrival degrees');
});

test('after capture the crew can still change the landing decision before braking down', () => {
  const a = plan({...nominal,entryMode:'brake',route:'orbit'});
  const b = plan({...nominal,entryMode:'brake',route:'land'});
  for (const [from,to] of [[a,b],[b,a]]) {
    const f = start(from);
    const before = run(f,from.landingDeadline-2);
    assert.equal(before.phase,'orbit');
    assert.equal(choose(f,'free'),false);
    assert.ok(choose(f,to.route));
    const after = read(f);
    assert.deepEqual(after.events,before.events);
    assert.equal(after.prop,before.prop);
    assert.equal(after.t,before.t);
    run(f,3);
    assert.equal(choose(f,from.route),false);
    const end = run(f,1e6);
    assert.deepEqual(end.events,to.events);
    assert.deepEqual(end,run(start(to),1e6));
  }
});

test('lunar wheel contact, supported rotation, powered ascent and departure', () => {
  const p = plan({...nominal,route:'land'});
  assert.ok(p.ok && p.dv > 9400 && p.dv < 9500);
  const f = start(p);
  const brake = run(f,p.landingTime-240);
  assert.equal(brake.phase,'descent');
  assert.ok(brake.groundAlt>49000 && brake.groundAlt<51000 && brake.moonRadial < -350);
  assert.ok(brake.throttle > 0 && brake.throttle <= 1);
  const final = run(f,239.9);
  assert.ok(final.groundAlt > .02 && final.groundAlt < .1);
  near(final.moonRadial,-.6,.01,'sink');
  const wheels = run(f,p.landingTime-final.t);
  assert.equal(wheels.phase,'surface');
  near(wheels.groundAlt,0,.0001,'wheels');
  near(wheels.groundSpeed,0,.0001,'supported');
  near(wheels.moonRadial,0,.0001,'supported radial');
  near(wheels.events.at(-1).sink,.6,.001,'touchdown sink');
  near(wheels.events.at(-1).slip,0,.001,'touchdown slip');
  const dwell = run(f,1500);
  near(dwell.moonLongitude,wheels.moonLongitude,1e-9,'fixed lunar meridian');
  assert.ok(norm(dwell.x-wheels.x,dwell.y-wheels.y)>1e6);
  assert.equal(dwell.prop,wheels.prop);
  assert.equal(dwell.throttle,0);
  const ascent = run(f,p.launchTime-dwell.t+240);
  assert.equal(ascent.phase,'ascent');
  assert.ok(ascent.groundAlt>49000 && ascent.groundAlt<51000 && ascent.moonRadial > 350);
  assert.ok(ascent.prop < dwell.prop && ascent.throttle > 0 && ascent.throttle <= 1);
  const parked = run(f,240);
  assert.equal(parked.phase,'parking');
  near(parked.moonAlt,100000,.1,'ascent cutoff altitude');
  near(parked.moonSpeed,Math.sqrt(MM/(RM+parked.moonAlt)),.005,'ascent velocity');
  const end = run(JSON.parse(JSON.stringify(f)),1e6);
  assert.ok(end.success);
  near(end.prop,p.reserve,.00001,'arrival fuel');
  assert.deepEqual(end, run(start(p),1e6));
  const refined = plan({...nominal,route:'land',refinement:2});
  near(p.entryTime,refined.entryTime,.1,'landing route arrival seconds');
  near(p.entryAngle,refined.entryAngle,.001,'landing route arrival degrees');
  near(p.landingTime,refined.landingTime,.01,'contact seconds');
  near(p.reserve,refined.reserve,.06,'reserve kg');
});
