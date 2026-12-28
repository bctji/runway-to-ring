// The terminal gate is aerodynamic, not a runway landing. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planLunar19 as plan, startLunar19 as start, advanceLunar19 as run, readLunar19 as read,
  chooseLunar19 as choose } from '../src/lunar19.js';
import { ENTRY_LIMITS19, air19, brakePlan19 } from '../src/lunar-entry19.js';
import { DRY, EXHAUST, ME, PARK, RE } from '../src/lunar-dynamics19.js';

const cfg = {prop:30000, departureDv:300, entryMode:'brake'};
function near(a,b,e,label) {
  assert.ok(Math.abs(a-b) <= e, label+' '+a+' / '+b+' ± '+e);
}
const flight = p => run(start(p),1e6);

test('terrestrial air column is finite and the home conditions are visible', () => {
  near(air19(0).rho,1.225,.0001,'sea level density');
  near(air19(0).sound,340.29,.01,'sea level sound');
  near(air19(120000).rho,2.2e-8,1e-12,'120 km density');
  let previous = Infinity;
  for (let h=0; h<=300000; h+=250) {
    const a = air19(h);
    assert.ok(a.rho>0 && a.rho<previous && a.sound>200 && a.sound<400);
    previous=a.rho;
  }
  assert.equal(plan({...cfg,entryMode:'no-heat'}).ok,false);
});

test('the Earth braking burn begins and ends outside the atmosphere, targets a 60 × 500 km ellipse', () => {
  const p = plan({...cfg,entryMode:'brake-interface'}), f = start(p);
  const justBefore = run(f,p.brakeTime-.01);
  assert.equal(justBefore.phase,'inbound');
  assert.equal(justBefore.throttle,0);
  assert.equal(justBefore.brake,null);
  const burn = run(f,p.brakeTime-justBefore.t);
  assert.equal(burn.phase,'earthBrake');
  assert.ok(burn.brake.residual < .0001);
  near(burn.earthAlt,500000,.001,'ignition height');
  near(burn.brake.duration,286.8,.05,'burn seconds');
  assert.ok(burn.throttle>0 && burn.throttle<=1);
  const cutoff = run(f,burn.brake.duration);
  const {x,y,vx,vy} = cutoff, r = Math.hypot(x,y), h = x*vy-y*vx;
  const E = .5*(vx*vx+vy*vy)-ME/r;
  const ecc = Math.sqrt(1+2*E*h*h/ME**2);
  const rp = h*h/(ME*(1+ecc)), ra = h*h/(ME*(1-ecc));
  near(rp-RE,60000,1,'perigee');
  near(ra,PARK,1,'apogee');
  near(cutoff.earthAlt,burn.brake.cutoffAlt,.1,'predicted cutoff altitude');
  assert.ok(cutoff.earthAlt>150000 && cutoff.earthAlt<155000);
  assert.equal(cutoff.throttle,0);
  assert.equal(cutoff.phase,'entryCoast');
  near(cutoff.dv-burn.dv,p.brakeDv,1e-7,'debit m/s');
  near(cutoff.mass,burn.mass*Math.exp(-p.brakeDv/EXHAUST),.00001,'mass kg');
  const end = run(f,1e6);
  assert.equal(end.phase,'entry');
  assert.equal(end.prop,cutoff.prop);
  assert.equal(end.air,null);
  near(end.earthAlt,120000,.001,'interface');
  near(end.entry.angle,-1.30127,.0001,'interface degrees');
  near(end.entry.speed,7930.034,.001,'interface m/s');
  assert.equal(brakePlan19({x:PARK,y:0,vx:0,vy:0,t:0,phase0:0},11.5),null);
});

test('unbraked flights stop at the thermal limit; intact continuation is forecast only', () => {
  for (const route of ['free','orbit','land']) {
    const p = plan({...cfg,route,entryMode:'direct'});
    assert.ok(p.ok && p.warning && !p.assessment.safe);
    assert.ok(p.assessment.extrapolated && p.assessment.skip);
    assert.ok(p.assessment.peakHeat>2.7e6 && p.assessment.peakHeat<3e6);
    const end = flight(p);
    assert.ok(end.done && !end.success && end.phase==='failed');
    assert.match(end.reason,/heat/);
    assert.equal(end.reason,p.warning);
    near(end.t,p.duration,.000001,'first limit epoch');
    near(end.earthAlt,84800,50,'first limit m');
    near(end.air.peakHeat,ENTRY_LIMITS19.heat,.01,'actual heat limit');
    near(end.heatFlux,end.air.peakHeat,.01,'heat at stop');
    assert.ok(end.air.peakHeat < p.assessment.peakHeat && end.heatLoad < p.assessment.heatLoad);
    assert.ok(end.entry.t < end.t && end.entry.speed > 11000 && end.entry.prop === end.prop);
  }
});

test('each charged route stays within heat, crew and pressure limits through 800 m/s', () => {
  for (const route of ['free','orbit','land']) {
    const p = plan({...cfg,route}), f = start(p);
    assert.ok(p.ok && !p.warning && p.assessment.safe && !p.assessment.extrapolated);
    const at = run(f,p.entryTime);
    assert.equal(at.phase,'atmosphere');
    near(at.earthAlt,120000,.001,'interface');
    assert.equal(at.done,false);
    const s = run(f,831.25);
    assert.ok(s.air.mach>3 && s.air.load>0 && s.heatLoad>at.heatLoad);
    assert.ok(s.air.qbar>0 && s.air.peakQ>=s.air.qbar);
    const end = run(JSON.parse(JSON.stringify(f)),1e6);
    assert.deepEqual(end,flight(p));
    assert.ok(end.done && end.success && end.phase==='terminal' && end.earthAlt>29000 && end.earthAlt<32000);
    assert.equal(end.t,p.duration);
    assert.equal(end.prop,at.prop);
    near(end.air.tas,800,.0001,'terminal airspeed');
    assert.ok(end.air.mach>2.6 && end.air.mach<2.7);
    for (const [key,max] of [['peakHeat',ENTRY_LIMITS19.heat],['peakLoad',ENTRY_LIMITS19.load],['peakQ',ENTRY_LIMITS19.pressure]]) {
      assert.ok(end.air[key]>0 && end.air[key]<max);
      near(end.air[key],p.assessment[key],.00001,key);
    }
    assert.ok(end.heatLoad>350e6 && end.heatLoad<440e6);
    near(end.heatLoad,p.assessment.heatLoad,.01,'heat dose');
    const q = plan({...cfg,route,refinement:2});
    near(p.duration,q.duration,.15,'half-step terminal time');
    near(p.assessment.peakHeat,q.assessment.peakHeat,2,'peak flux W/m²');
    near(p.assessment.peakLoad,q.assessment.peakLoad,.0001,'peak g');
    near(p.assessment.finishAlt,q.assessment.finishAlt,.1,'height m');
    for (const m of [p.required-.01, p.required,30000]) {
      const actual = plan({...cfg,route,prop:m});
      assert.equal(actual.ok,m>=p.required);
      if (actual.ok) near(flight(actual).prop, (DRY+m)*Math.exp(-actual.dv/EXHAUST)-DRY,.001,'remaining kg');
      else assert.equal(start(actual),null);
    }
  }
});

test('atmospheric plans vary with actual mass and cannot corrupt later runs', () => {
  const full = plan(cfg), light = plan({...cfg,prop:16000});
  assert.ok(light.ok);
  assert.ok(light.assessment.peakHeat < full.assessment.peakHeat-15000);
  assert.ok(light.assessment.finishAlt > full.assessment.finishAlt+1000);
  assert.equal(light.entryTime,full.entryTime);
  const keep = plan(cfg);
  full.assessment.peakHeat = 0;
  full.path.at(-1).x = Infinity;
  full.events.at(-1).t = 0;
  assert.deepEqual(plan(cfg),keep);
});

test('the runway allowance is carried to handoff and never charged twice', () => {
  const route = 'land', minimumReserve = 500, entryMode = 'brake-interface';
  const free = plan({...cfg,route:'free',minimumReserve,entryMode});
  const p = plan({...cfg,route,minimumReserve,entryMode});
  assert.ok(p.ok && p.required>p.burnMinimum+minimumReserve);
  near(p.required,(DRY+minimumReserve)*Math.exp(p.dv/EXHAUST)-DRY,.0001,'fuel with reserve');
  near(p.ignitionProp+p.stagingKg,cfg.prop,.0001,'departure inventory');
  const low = plan({...cfg,route,minimumReserve,entryMode,prop:p.required-.01});
  assert.equal(low.ok,false);
  assert.match(low.reason,/reserve/);
  const f = start(plan({...free,prop:p.required-.01}));
  assert.equal(choose(f,'land'),false);
  assert.equal(read(f).minimumReserve,minimumReserve);
  const exact = plan({...cfg,route,minimumReserve,entryMode,prop:p.required});
  assert.ok(exact.ok);
  const end = flight(exact);
  near(end.prop,minimumReserve,.0001,'delivered allowance');
  near(end.used+end.prop,p.required,.0001,'mass conservation');
  near(end.fuelRate,0,.0001,'coast');
  assert.equal(plan({...cfg,minimumReserve:-1}).ok,false);
});

test('late braking is an explicit choice that cannot spend missing fuel or rewrite history', () => {
  const p = plan(cfg), free = plan({...cfg,entryMode:'interface'});
  const low = start(plan({...cfg,prop:6500,entryMode:'interface'}));
  const old = run(low,450000);
  assert.equal(choose(low,'free','brake'),false);
  assert.deepEqual(read(low),old);
  const f = start(free);
  run(f,p.brakeTime-.01);
  assert.ok(choose(f,'free','brake'));
  const s = run(f,.02);
  assert.equal(s.phase,'earthBrake');
  assert.equal(choose(f,'free','interface'),false);
  assert.deepEqual(run(f,1e6),flight(p));
  const late = start(free);
  run(late,p.brakeTime+.1);
  assert.equal(choose(late,'free','brake'),false);
  assert.deepEqual(run(late,1e6),flight(free));
});
