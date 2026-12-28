// CPU-only integration checks. The same scene loader, controls, 50 Hz flight
// module and packed observation block are used by the page. No state injection.
import test, {before} from 'node:test';
import assert from 'node:assert/strict';
import {ready} from '../../tools/launch07.mjs';
import {AUTO, DT, PH, SAS} from '../src/core.js';
import {SCENE, handsFor} from '../src/scenes-cards.js';
import {DECK_V} from '../src/deck-hud.js';
import {LevelPass08} from '../src/sonic08.js';
import {BONE,pose} from '../src/craft-shape.js';
import {FlightTape08} from '../src/flight-tape08.js';
import {ACTION12, LEGS12, ZONES12, systemsRead12} from '../src/systems12.js';

let c, m;
before(async () => {
  ({core:c} = await ready({wind:0, law:1}));
  m = c.m;
  assert.equal(typeof m._oc_systems_enable, 'function', 'rebuild both flight modules with systems support');
});

function scene(name, profile=1, guard=0, law=1) {
  assert.equal(m._oc_scene(SCENE[name]), 1, name);
  m._oc_guard(guard);
  m._oc_hands(law);
  m._oc_ring_wind(1, 0);
  c.read();
  assert.equal(c.systems, null, 'a scene starts in classic mode');
  if (profile) {
    assert.equal(c.equip(profile), true, name);
    assert.equal(c.systems.started, Math.round(c.s.t / DT));
    assert.equal(c.systems.tick, c.systems.started);
  }
  return handsFor(c.s, c.deck, SAS);
}

function near(actual, target, tolerance, message) {
  assert.ok(Math.abs(actual-target) <= tolerance, `${message} · ${actual} vs ${target}`);
}

function airframe() {
  const x = c.systems;
  assert.equal(x.tick, Math.round(c.s.t / DT), 'one equipment tick per flight tick');
  assert.equal(x.fault & 8192, 0, 'a feasible power solution was accepted');
  assert.equal(x.gear, !!c.s.gear, 'indicated request');
  near(c.s.mass, 30000 + c.s.prop - x.lostKg, 1e-7, 'dry mass plus fuel less departed parts');
  assert.equal(x.legs.length, LEGS12.length);
  for (const key of ['heat', 'hurt', 'equipment', 'flux']) assert.equal(x[key].length, ZONES12.length);
  near(x.maxSkinK, Math.max(...x.heat), 1e-8, 'hottest current zone');
  near(x.maxDamage, Math.max(...x.hurt), 1e-8, 'largest retained injury');
  const p = m._oc_systems_read()/8;
  assert.ok(p > 0 && Number.isInteger(p));
  const raw = m.HEAPF64.subarray(p, p + m._oc_systems_count());
  assert.equal(raw.length, 44 + 3*15 + 8*4);
  assert.ok(raw.every(Number.isFinite));
  assert.equal(raw[0], 1);
  assert.equal(raw[1], x.tick);
  for (const [i,g] of x.legs.entries()) {
    const k = 44+15*i;
    assert.equal(raw[k], g.pos);
    assert.equal(raw[k+4], g.force);
    assert.equal(raw[k+11], g.reason);
    assert.equal(raw[k+13], g.watts);
    if (g.locked) assert.equal(g.pos, 1);
    if (!g.pos || g.state === 5) assert.equal(g.force, 0);
  }
  return x;
}

function fingerprint() {
  return [c.hash(), m._oc_flight_hash()>>>0, m._oc_systems_hash()>>>0, c.s.t, c.s.prop];
}
const sum = (x,field) => x.legs.reduce((a,g) => a+g[field], 0);
const locked = x => x.legs.every(g => g.locked && g.pos === 1);
const stowed = x => x.legs.every(g => !g.locked && !g.pos && !g.door && !g.inner);

test('classic flight is still the original roofed 17C reference and carries no equipment', () => {
  m._oc_world(0);
  c.reset();
  try {
    const initial = fingerprint();
    for (const profile of [-1,0,2,3,4,5]) assert.equal(c.equip(profile), false);
    assert.equal(c.equipmentAction('tripL'), false);
    assert.deepEqual(fingerprint(), initial);
    c.step(37951);
    assert.equal(c.s.phase, PH.orbit);
    assert.equal(c.s.crashed, 0);
    assert.equal(c.systems, null);
    assert.equal(m._oc_systems_read(), 0);
    assert.equal(m._oc_systems_hash(), 0);
    assert.equal(c.hash(), 0x03b21c18);
  } finally {
    assert.equal(m._oc_scene(SCENE.runway),1);
    m._oc_world(1);
  }
});

test('request serials, observations, controller reads and returned arrays stay isolated', () => {
  scene('floor',1,1);
  assert.equal(c.equip(1), false);
  assert.ok(c.equipmentAction('cutL',1));
  c.step(110);
  const before = fingerprint(), o = airframe();
  assert.equal(o.authority, .5);
  assert.equal(o.serial, 1);
  assert.equal(o.command, ACTION12.cutL);
  for (const serial of [0,1,-1,1.5,4294967296]) assert.equal(c.equipmentAction('runL',serial), false);
  assert.equal(c.equipmentAction('unknown'), false);
  assert.deepEqual(fingerprint(), before, 'a rejected serial must not reschedule the guard');
  for (let i=0;i<40;i++) {
    c.step(0);
    assert.deepEqual(systemsRead12(m), o);
  }
  const local = systemsRead12(m);
  local.legs[1].pos = 99;
  local.heat.fill(-1);
  assert.deepEqual(systemsRead12(m), o);
  assert.deepEqual(fingerprint(), before);
  assert.ok(c.equipmentAction('runL',2));
  c.step(1);
  assert.equal(airframe().authority, 1);
});

test('on the runway and rotating deck, the three settled wheel loads carry the ship once', () => {
  for (const name of ['runway','deck']) {
    scene(name);
    const fuel = c.s.prop;
    c.step(150);
    const x = airframe(), support = sum(x,'force') / c.s.mass;
    assert.ok(locked(x) && x.legs.every(g => g.force > 0 && g.q < 1e-4));
    near(support, 9.80665, .03, 'approximately one g');
    near(support, c.s.g*9.80665, .005, 'contact loads and felt acceleration');
    assert.equal(c.s.prop, fuel);
    assert.equal(c.s.onGround, +(name==='runway'));
    assert.equal(c.deck.onDeck, +(name==='deck'));
    assert.equal(m._oc_service_available(),1);
    assert.ok(c.equipmentAction('connect'));
    c.step(10);
    assert.ok(airframe().ground && c.systems.groundW > 0);
    assert.equal(c.s.prop, fuel);
  }
  scene('runway');
  c.step(1200);
  assert.ok(c.s.onGround && c.s.tas>1);
  assert.equal(m._oc_service_available(),0);
});

test('equipped crew retracts after lift, reaches orbit and can land on Earth', () => {
  scene('runway');
  c.step(2100);
  assert.equal(c.s.onGround, 0);
  assert.ok(locked(airframe()));
  c.step(100);
  assert.ok(airframe().legs.every(g => !g.locked && g.pos > 0 && g.pos < 1));
  c.step(37951-2200);
  assert.equal(c.s.phase, PH.orbit);
  assert.ok(c.s.peri > 490000 && c.s.apo < 510000 && c.s.prop > 4000);
  assert.ok(stowed(airframe()));
  assert.equal(c.systems.fault, 0);
  scene('final');
  c.auto(AUTO.return);
  c.step(8200);
  assert.equal(c.s.onGround, 1);
  assert.equal(c.s.crashed, 0);
  assert.ok(locked(airframe()) && c.systems.legs.every(g => g.force > 0));
});

test('the healthy stowed approach proves the 140 tick reference on the installed motors', () => {
  scene('approach',5);
  assert.equal(m._oc_service_available(),0);
  assert.ok(stowed(c.systems));
  c.step(139);
  const partial=airframe();
  assert.ok(!locked(partial) && partial.legs.every(g=>g.watts===4000));
  near(sum(partial,'pos')/3,139/140,1e-10,'travel before lock');
  c.step(1);
  assert.ok(locked(airframe()));
  c.step(1);
  assert.equal(sum(airframe(),'watts'),0);
});

test('failed-source crew approach spends real actuator energy and lands on pad 2', () => {
  scene('approach',3);
  assert.equal(c.s.auto, AUTO.autoland);
  assert.ok(c.systems.gear && stowed(c.systems));
  // The mesh uses actual strut and door angles even with the lever down.
  const before=pose({gear:1,legs:c.systems.legs}), folded=pose({gear:0});
  for (const name of ['legN','wheelL','pistonR','noseDoorL','innerDoorR'])
    assert.deepEqual(before[BONE[name]], folded[BONE[name]]);
  let joules=0, firstPower=0, firstLock=0;
  for (let n=1;n<=170;n++) {
    c.step(1);
    const x=airframe();
    assert.ok(x.fault & 1);
    if (n<=5) assert.ok(!x.tie && !x.feed[0] && stowed(x));
    if (n===6) assert.ok(x.tie && x.feed[0]>0 && !sum(x,'watts'));
    if (n===7) assert.ok(x.tie && !x.sensors[0] && x.sensors[1]);
    if (n===50) assert.ok(x.sensors.every(Boolean));
    const watts=sum(x,'watts');
    joules+=watts*DT;
    if (watts && !firstPower) firstPower=n;
    if (locked(x) && !firstLock) firstLock=n;
    near(joules, sum(x,'pos')*11200, 1e-6, 'stroke follows accepted motor work');
  }
  // Six transfer ticks, 44 ticks with a concurrent priority load, then
  // normal travel. These are the installed flight loads, not a bench trace.
  assert.equal(firstPower, 7);
  assert.equal(firstLock, 161);
  near(joules,33600,1e-6,'energy in all three strokes');
  c.step(3400-170);
  assert.equal(c.s.crashed, 0);
  assert.equal(c.deck.onDeck, 1);
  assert.equal(c.deck.tdVerdict, DECK_V.landed);
  assert.equal(c.deck.tdPad, 1);
  assert.ok(locked(airframe()) && c.systems.legs.every(g => g.force > 0 && !g.watts));
});

test('shorted bus stays isolated on approach, with no support from a requested but absent wheel', () => {
  scene('approach',4);
  for (const steps of [1,170,2900,175,100,100,100,100]) {
    c.step(steps);
    const x=airframe();
    assert.ok((x.fault & 4) && !x.tie && !x.feed[0] && x.feed[1]>0);
    assert.ok(stowed(x) && !sum(x,'force') && !sum(x,'watts'));
    assert.equal(c.deck.onDeck, 0);
  }
  assert.equal(c.s.crashed, 1, 'an unattended descent cannot land on invisible wheels');
  assert.equal(c.deck.tdVerdict, DECK_V.crashed);
  assert.equal(c.equipmentAction('resetL'), false);
});

test('a refused drive cannot give the pilot extra pitch torque by moving an unpowered lever', () => {
  // In orbital free flight the independent attitude jets can produce
  // 0.10 rad/s² times 2.5e6 kg m². The trace atmosphere adds less than 1 N m.
  const rcs = .10*2.5e6, readings=[];
  for (const [throttle,warm] of [[0,0],[1,0],[1,15]]) {
    const h=scene('orbit');
    c.auto(AUTO.off);
    c.sas(SAS.hold);
    if (warm) {
      c.controls({...h,gear:false,brake:0,throttle:1});
      c.step(warm);
      assert.ok(c.s.throttle>.5,'the drive was delivering force before the cutoff');
    }
    const pitch=c.s.pitch, fuel=c.s.prop;
    assert.ok(c.equipmentAction('cutL') && c.equipmentAction('cutR'));
    c.controls({...h,gear:false,brake:0,pitch:1,throttle});
    for (const steps of [1,24,25]) {
      c.step(steps);
      const x=airframe(), p=m._oc_flight_sample()/8, u=m.HEAPF64;
      assert.equal(x.authority,0);
      assert.equal(c.s.prop,fuel);
      assert.equal(u[p],x.tick);
      assert.equal(u[p+2],0,'zero applied main drive force');
      near(u[p+28],rcs,1,'actual pitch moment limit with no gimbal thrust');
      near(u[p+8],rcs,1,'attitude jets still deliver torque independently');
    }
    if (!warm) readings.push(c.s.pitch-pitch);
    if (throttle) {
      assert.ok(c.equipmentAction('runR'));
      c.step(2);
      assert.equal(airframe().authority,.5);
      assert.ok(c.s.prop<fuel && m.HEAPF64[m._oc_flight_sample()/8+28]>rcs+1);
    }
  }
  near(readings[0],readings[1],1e-8,'unpowered lever gives identical orbital pitch response');
});

test('the black box retains the compressive strike once, even when the brace folds between substeps', () => {
  // A direct 20 m drop and a climb before cutoff exercise both sides of the
  // deck's 20 m/s fast-strike rule. Incidence, pressure and load are measured.
  for (const climb of [0,180]) {
    const h=scene('hover'), folded=new Set();
    h.throttle=climb ? 1 : .5;
    const prior=c.recorder;
    const tape=new FlightTape08({core:c,input:{hands:h}},()=>{},30);
    c.recorder=tape;
    try {
      c.controls(h);
      if (climb) c.step(climb);
      assert.ok(locked(airframe()) && c.deck.height>19);
      assert.ok(c.equipmentAction('cutL') && c.equipmentAction('cutR'));
      for (let n=0;n<300 && folded.size<3;n++) {
        c.step(1);
        const x=airframe();
        assert.equal(x.lostKg,0,'collapsed assemblies stay attached');
        for (const [i,g] of x.legs.entries()) {
          if (folded.has(i)) {
            assert.equal(g.force,0,'no residual support after collapse');
            continue;
          }
          if (g.state!==6) continue;
          assert.equal(-c.deck.vertical>20,!!climb);
          assert.equal(g.reason,2);
          assert.equal(g.locked,false);
          assert.ok(g.q>0 && g.q<1000,'a low pressure impact rather than an air-load failure');
          assert.ok(g.force>(i?2350000:1450000) && g.force<2e7,
            'retain the physical spring and damper load, excluding zero and sentinel values');
          const event=tape.events.find(e=>e.tick===x.tick && e.type==='Gear damage'
            && e.detail.startsWith(LEGS12[i]+' '));
          assert.ok(event?.detail.includes(g.force.toFixed(0)+' N'),'impact event preserves the force');
          assert.ok(event.detail.includes((g.q/1000).toFixed(2)+' kPa'),'impact event preserves local pressure');
          folded.add(i);
        }
      }
      assert.equal(folded.size,3);
      c.step(1);
      assert.ok(airframe().legs.every(g=>g.state===6 && !g.locked && g.force===0));
      assert.equal(c.deck.onDeck,0);
    } finally {
      c.recorder=prior;
    }
  }
});

test('actual propulsion observations agree with two cutoffs and no propellant', () => {
  scene('approach',1);
  c.step(1);
  assert.ok(c.autoland.upDrive > 0);
  const fuel = c.s.prop;
  assert.ok(c.equipmentAction('cutL') && c.equipmentAction('cutR'));
  c.step(5);
  assert.equal(airframe().authority, 0);
  assert.equal(c.s.throttle, 0);
  assert.equal(c.s.prop, fuel);
  near(c.autoland.upDrive, 0, 1e-12, 'achieved vertical thrust');
  near(c.autoland.backDrive, 0, 1e-12, 'achieved reverse thrust');
  const h=scene('glide');
  c.controls({...h, throttle:1, gear:true});
  c.step(150);
  assert.equal(c.s.prop, 0);
  assert.equal(c.s.throttle, 0);
  assert.ok(locked(airframe()), 'a dry tank does not remove electrical service');
});

// Independent reconstruction from Earth-fixed site coordinates. The subtraction
// of two world-scale positions loses a few nanometres relative to the local path.
const vector = (s,key) => ['E','N','U'].map(a => s[key+a]);
const dot = (a,b) => a.reduce((r,x,i) => r+x*b[i], 0);
const cross = (a,b) => a.map((_,i) => a[(i+1)%3]*b[(i+2)%3]-a[(i+2)%3]*b[(i+1)%3]);
function ringPoint(s) {
  const x=vector(s,'ringRef'), y=vector(s,'ringAx'), origin=vector(s,'ring');
  const body=vector(s,'site').map((v,i) => v-origin[i]);
  return [x,y,cross(x,y)].map(axis => dot(body,axis));
}

test('both manual forecasts reproduce live motion through travel, cutoffs and an unavailable sensor', () => {
  for (const actions of [[],['cutL'],['cutL','cutR'],['dataOff']]) {
    const h=scene('floor',1,1);
    c.controls({...h, throttle:1, gear:true});
    for (const a of actions) assert.ok(c.equipmentAction(a));
    const before=fingerprint(), start=c.s.prop;
    const args=[0,0,0,1,0,0,0,1,0];
    const snap=(ptr,count) => {
      assert.ok(ptr && ptr%8===0);
      return m.HEAPF64.slice(ptr/8,ptr/8+count);
    };
    const path=snap(m._oc_preview(...args),125);
    const roll=snap(m._oc_roll_path(...args,0),184);
    assert.equal(path[0],41);
    assert.equal(path[1],1);
    assert.ok(roll[183]>=40);
    assert.deepEqual(fingerprint(),before);
    let burn=0;
    for (let j=0;j<=40;j++) {
      if (j) for (let k=0;k<5;k++) {
        c.step(1);
        burn+=36*c.s.throttle*DT;
      }
      assert.equal(c.guard.flying,0);
      for (const [i,value] of ringPoint(c.s).entries()) {
        near(value,path[2+3*j+i],1e-6,'manual preview position in metres');
        near(value,roll[3*j+i],1e-6,'roll forecast position in metres');
      }
    }
    near(start-c.s.prop,burn,1e-7,'only the live achieved throttle spends fuel');
    const x=airframe();
    assert.equal(x.authority,1-actions.filter(id=>id.startsWith('cut')).length/2);
    if (actions.includes('dataOff')) {
      assert.equal(x.inhibit,2);
      assert.ok(stowed(x) && x.displays.every(Boolean) && x.legs.every(g=>!g.valid));
    } else assert.ok(locked(x));
  }
});

test('air-data loss blocks new requests without disabling an accepted motor stroke', () => {
  const h=scene('floor');
  c.controls({...h, gear:true});
  c.step(10);
  const position=airframe().legs[0].pos;
  assert.ok(position>0);
  assert.ok(c.equipmentAction('dataOff'));
  c.step(20);
  assert.ok(airframe().legs.every(g=>g.pos>position && !g.valid && g.watts>0));
  assert.ok(c.systems.displays.every(Boolean));
  assert.equal(c.systems.inhibit,0);
  assert.ok(c.equipmentAction('dataOn'));
  c.step(120);
  assert.ok(locked(airframe()) && c.systems.legs.every(g=>g.valid));

  scene('floor');
  assert.ok(c.equipmentAction('dataOff'));
  c.controls({...h, gear:true});
  c.step(1);
  assert.equal(airframe().inhibit,2);
  assert.ok(c.equipmentAction('dataOn'));
  c.step(30);
  assert.ok(stowed(airframe()) && c.systems.sensors.every(Boolean));
  c.controls(h);
  c.step(1);
  c.controls({...h, gear:true});
  c.step(140);
  assert.ok(locked(airframe()));
});

test('the pressure interlock and override work with either guard setting during a real fast pass', () => {
  for (const guard of [0,1]) {
    scene('floor',1,guard,0);
    const pass=new LevelPass08(), seen=new Set();
    for (let n=0;n<940;n++) {
      if (n===810) assert.ok(c.equipmentAction('override'));
      c.controls({...pass.command(c,1), gear:n>=800});
      c.step(1);
      if (n<800) continue;
      const x=airframe();
      assert.ok(c.s.qbar>30000 && c.s.mach>1);
      assert.equal(c.guard.on,guard);
      if (n<810) {
        assert.equal(x.inhibit,1);
        assert.ok(stowed(x) && !sum(x,'watts') && !x.lostKg);
      } else {
        assert.equal(x.inhibit,0);
        for (const g of x.legs) seen.add(g.state);
      }
    }
    assert.ok(seen.has(3) && seen.has(4) && seen.has(5), 'bend, bind and separate');
    const x=airframe();
    assert.equal(x.lostKg,797);
    assert.ok(x.legs.every(g=>g.state===5 && g.reason===1 && g.doorLost && !g.locked && !g.watts));
    const after=pose({gear:1,legs:x.legs});
    for (const k of ['N','L','R']) {
      for (const name of ['leg','piston','wheel'])
        assert.ok(after[BONE[name+k]].every(v=>v===0), 'departed geometry is hidden');
    }
    for (const k of ['L','R']) {
      for (const name of ['noseDoor','innerDoor','legDoor'])
        assert.ok(after[BONE[name+k]].every(v=>v===0), 'torn leaves are hidden');
    }
    assert.equal(c.s.crashed,0);
  }
});

test('the guard can intervene without adding a second live systems clock', () => {
  for (const guard of [0,1]) {
    const h=scene('floor',1,guard);
    c.controls({...h,pitch:-1,roll:.35});
    c.step(75);
    const x=airframe();
    assert.equal(x.tick-x.started,75);
    assert.equal(c.guard.flying,guard);
    assert.equal(c.guard.saves,guard);
    c.step(50);
    assert.equal(airframe().tick-x.started,125);
    assert.equal(c.s.crashed,1-guard);
  }
});

test('matched entry starts heat opposite faces and only the dorsal route loses equipment', () => {
  scene('entry',1);
  const altitude=c.s.alt, speed=c.s.tas, alpha=c.s.alpha, fuel=c.s.prop;
  c.step(13000);
  const cold=airframe();
  assert.equal(cold.fault,0);
  assert.ok(cold.heat[1]>cold.heat[2]+300 && cold.maxDamage===0);
  assert.equal(cold.authority,1);
  scene('entry',2);
  near(c.s.alt,altitude,1e-6,'same starting height');
  near(c.s.tas,speed,1e-6,'same through-air speed');
  near(c.s.alpha,-alpha,1e-6,'opposite signed incidence');
  assert.equal(c.systems.maxDamage,0);
  assert.equal(c.systems.fault,0);
  const order=[];
  for (let i=0;i<130;i++) {
    c.step(100);
    const x=airframe();
    const route = x.fault & (64|128|16|32);
    if (route!==(order.at(-1)??0)) order.push(route);
    if (route & 64) assert.ok(x.equipment[2]>=348 && x.legs.every(g=>!g.valid));
    if (route & 128) assert.ok(x.equipment[2]>=374);
    if (route & 16) assert.ok(x.equipment[2]>=410);
  }
  assert.deepEqual(order,[64,192,208]);
  const hot=airframe();
  assert.ok(hot.hurt[2]>.9 && hot.hurt[1]===0 && hot.heat[2]>hot.heat[1]+500);
  assert.equal(hot.cooling,0);
  assert.equal(hot.authority,.5);
  assert.equal(c.s.prop,fuel);
  assert.equal(c.s.crashed,0);
  for (const id of ['dataOn','pumpOn','runL','resetL']) {
    assert.equal(c.equipmentAction(id),false,'a switch cannot repair the hot route');
    assert.equal(c.systems.denied,ACTION12[id]);
    assert.equal(c.systems.tick,hot.tick);
  }
  c.step(1);
  assert.equal(airframe().fault & 208,208);
});

test('a nearly dry burn ends within the tick and single-engine thrust yaws in mirrored directions', () => {
  const fuel=.005, impulse=2000*9.80665*Math.log1p(fuel/30000);
  // Eastbound at the equator. Over 20 ms both fast and slow burns finish.
  // Subtract the unpowered trajectory to remove the common gravity impulse.
  const flights=[];
  try {
    for (const cuts of [['cutL','cutR'],[],['cutL'],['cutR']]) {
      assert.equal(m._oc_begin(0,0,90,500000,7300,fuel),1);
      c.read();
      assert.ok(c.equip(1));
      for (const id of cuts) assert.ok(c.equipmentAction(id));
      const radius=6371000+c.s.alt;
      const radial=c.s.vorb**2/radius-3.986004418e14/radius**2;
      c.controls({pitch:0,roll:0,yaw:0,throttle:1,gear:false,brake:0,tx:0,ty:0,tz:0});
      c.step(1);
      const x=airframe();
      assert.equal(x.authority,1-.5*cuts.length);
      assert.equal(c.s.prop,cuts.length===2 ? fuel : 0);
      assert.equal(c.s.throttle,0,'no remaining thrust at the end of the depletion step');
      if (cuts.length===2) near(c.s.vs,radial*DT,1e-8,'ballistic acceleration including Earth gravity exactly once');
      flights.push({speed:c.s.vorb,heading:c.s.hdg});
      c.step(1);
      assert.equal(c.s.throttle,0);
      assert.equal(c.s.prop,cuts.length===2 ? fuel : 0);
    }
  } finally {
    c.reset(); // oc_begin is the independent-world start and removes the Ring
    m._oc_world(1);
  }
  for (const f of flights.slice(1))
    near(f.speed-flights[0].speed,impulse,1e-8,'rocket equation at depletion');
  const [,both,leftCut,rightCut]=flights;
  assert.ok(leftCut.heading<both.heading && rightCut.heading>both.heading);
  near(leftCut.heading+rightCut.heading,2*both.heading,1e-8,'equal opposite moments');
});

test('a fractional burn loses gimbal torque as soon as the remaining gram of propellant is gone', () => {
  // Tick one spins the drive to 5% and consumes 36 g. Tick two starts from
  // the same state in both branches. One cuts both drives immediately.
  // The other uses the 1 g left and completes the tick on attitude jets.
  const shots=[];
  try {
    for (const cut of [true,false]) {
      assert.equal(m._oc_begin(0,0,90,500000,7300,.037),1);
      c.read();
      assert.ok(c.equip(1));
      const h={pitch:0,roll:0,yaw:0,throttle:1,gear:false,brake:0,tx:0,ty:0,tz:0};
      c.controls(h);
      c.step(1);
      near(c.s.prop,.001,1e-12,'one gram remaining');
      const pitch=c.s.pitch, remaining=c.s.prop;
      if (cut) assert.ok(c.equipmentAction('cutL') && c.equipmentAction('cutR'));
      c.controls({...h,pitch:1});
      c.step(1);
      const p=m._oc_flight_sample()/8, u=m.HEAPF64;
      assert.equal(u[p],airframe().tick);
      assert.equal(c.s.prop,cut ? remaining : 0);
      assert.equal(c.s.throttle,0);
      shots.push({torque:u[p+8],force:u[p+2],angle:c.s.pitch-pitch});
    }
  } finally {
    c.reset();
    m._oc_world(1);
  }
  const [off,on]=shots;
  assert.equal(off.force,0);
  const burn=.001*2000*9.80665/on.force;
  near(burn,.001/(36*.0975),1e-12,'powered prefix in seconds');
  assert.ok(on.torque>off.torque && on.angle>off.angle);
  // Extra angular acceleration acts for the powered prefix alone. Its
  // acquired rate persists for the coast. The small angular tolerance
  // allows the two trajectories to diverge in local vertical and drag.
  const extra=(on.torque-off.torque)/2.5e6*burn*(DT-.5*burn)*180/Math.PI;
  near(on.angle-off.angle,extra,2e-8,'no gimbal work after depletion');
});
