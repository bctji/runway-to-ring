// Integration checks against an existing WebAssembly host. No build step.
// The host's 50 Hz station clock, air and wind are inputs to both arrivals.
// Their physical probes go to the actual flight and walking kernels. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Core,DT} from '../src/core.js';
import {airAt,windAt} from '../src/ring-air.js';
import {DECK_OUT} from '../src/deck-hud.js';
import {makeAirspace} from '../src/airspace.js';
import {WalkCore,PLACE} from '../src/walk-core.js';
import {LandTeller,deckSolids} from '../src/walk-land.js';
import {Booster18,STANDS18,boosterWalkSolids18} from '../src/booster18.js';
import {inRing} from '../src/ring-deck-plan.js';
import {mountSurface17,START17,TANK17} from '../src/surface17.js';

const built=resolve(process.env.ORBIT_CORE||fileURLToPath(new URL('../generated/orbit_core.js',import.meta.url)));
const skip=!existsSync(built)&&'Requires the existing flight module';
async function deck(){
  const c=new Core(await createRequire(import.meta.url)(built)());
  c.addBlock('deck','_oc_deck_out','_oc_deck_out_len',DECK_OUT);
  c.reset();assert.equal(c.m._oc_world(1),1);assert.equal(c.m._oc_scene(8),1);
  c.m._oc_ring_wind(17,3);c.read();
  return c;
}

test('Native 50 Hz clock and Ring air drive both JS deliveries in strong wind without changing the pilot', {skip},async t=>{
  const c=await deck(),d=new Booster18(),epoch=c.s.t;
  const depot=mountSurface17(c),prop=c.s.prop,mass=c.s.mass;
  assert.ok(depot);
  const input={deck:c.deck,ringRange:c.s.ringRange,
    airAt:(s,cross,h)=>({...airAt(c,h,cross),...windAt(c,s,cross,h)}),
    accept:depot.accept.bind(depot)};
  assert.equal(airAt(c,301,-170).rho,0);
  assert.ok(airAt(c,10,-170).rho>.9);
  assert.ok(airAt(c,270,-170).rho<.2);
  d.request('tanker');d.request('cargo');d.sample(epoch,input);
  const before=c.hash();d.preview(28,input);assert.equal(c.hash(),before);
  for(let i=0;i<3000;i++){
    c.step(1);
    d.sample(c.s.t,input);
  }
  assert.ok(Math.abs(c.s.t-epoch-3000*DT)<1e-7);
  assert.equal(c.s.crashed,0);assert.equal(c.deck.onDeck,1);
  for(const q of d.actors){
    assert.equal(q.phase,'delivered');assert.equal(q.delivered,STANDS18[q.kind].payload);
    assert.ok(q.contact.sink<1&&q.contact.slip<.1&&q.contact.locked);
    assert.ok(q.surface.dustLifted>0);
    t.diagnostic(JSON.stringify({kind:q.kind,seconds:q.contact.time-epoch,sink:q.contact.sink,
      lateral:q.contact.slip,burned:q.burned,delivered:q.delivered}));
  }
  assert.equal(c.s.prop,prop);assert.equal(c.s.mass,mass);
  assert.ok(Math.abs(depot.cargo-6000)<1e-6);
  assert.ok(Math.abs(depot.stock-START17-16000)<1e-6);
  // The original store alone cannot fill Zero-One for departure. Exercise
  // the real valve until it closes, then reconcile both independent ledgers.
  assert.ok(prop+START17<TANK17);
  assert.ok(depot.setTarget(TANK17));
  assert.ok(depot.start(c),depot.reason(c));
  for(let i=0;i<4500&&depot.open;i++)c.step(1);
  assert.ok(!depot.open&&c.deck.onDeck===1);
  assert.ok(Math.abs(c.s.prop-TANK17)<1e-6);
  assert.ok(Math.abs(c.s.mass-mass-depot.pumped)<1e-6);
  assert.ok(Math.abs(depot.stock+depot.pumped-START17-16000)<1e-6);
  t.diagnostic(JSON.stringify({pumped:depot.pumped,ship:c.s.prop,stock:depot.stock,cargo:depot.cargo,mass:c.s.mass}));
});

test('Native walkers stop at the actual 13 m apron reservation, even on a running jump', {skip},async()=>{
  const c=await deck(),wc=new WalkCore(c.m);
  wc.reset(PLACE.craft);
  const land=new LandTeller(wc,{groundAt:()=>0,wetAt:()=>-12,
    solids:(a,b)=>deckSolids(a,b).concat(boosterWalkSolids18(a,b))});
  for(const b of Object.values(STANDS18)){
    land.round(b.s-21,b.c,Infinity);
    assert.ok(wc.put(b.s-21,b.c));
    let nearest=Infinity;
    for(let i=0;i<245;i++){
      wc.controls({fwd:1,right:0,pitch:0,heading:0,run:true,jump:i===98});
      const o=wc.step(1);
      nearest=Math.min(nearest,Math.hypot(o.s-b.s,o.c-b.c));
    }
    assert.ok(nearest>=13.29&&nearest<=13.32,'nearest '+nearest);
    assert.equal(land.left,0);
  }
});

test('Both spatial kernels see a parked booster while the other pad stays clear',()=>{
  const d=new Booster18();d.request('tanker');d.sample(0);d.sample(63,{accept:(k,x)=>x});
  const q=d.actors[0];assert.equal(q.phase,'delivered');
  for(const plain of [true,false]){
    const world=makeAirspace({landscape:false,sites:[],plain,traffic:(s,c,h,t,r,f)=>d.tracks(s,c,h,r,f)});
    const s={t:63,ringRange:4990,qw:1,qx:0,qy:0,qz:0,ringRefE:1,ringRefN:0,ringRefU:0,ringAxE:0,ringAxN:1,ringAxU:0};
    for(const b of Object.values(STANDS18)){
      const hit=world.contact({s,deck:{sectorS:b.sectorS,c:b.c,height:9.5}},inRing(b.sectorS,b.c,9.5),null);
      if(b.kind==='tanker')assert.equal(hit?.object,'spacecraft');
      else assert.equal(hit,null);
    }
  }
});
