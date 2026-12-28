// Exercise the real flight modules and recorder with synthetic XR poses.
// Only the obstacle report and session-only storage are supplied here. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {AUTO,DT,SAS} from '../src/core.js';
import {FlightStore08} from '../src/flight-store08.js';
import {recordedFilm08} from '../src/recorded-view08.js';
import {Player} from '../src/cinema.js';
import {cell13} from '../src/xr-escape13.js';
import {seat} from './xr-pilot08-fixture.mjs';

function record(ctx){
  ctx.recordVisuals=true;
  ctx.cinema={prepare:(_,film)=>new Player(film),restore(){}};
  return ctx.blackbox=new FlightStore08(ctx,{mode:'30',storage:async()=>{throw Error('Session only');}});
}
const tick=c=>Math.round(c.s.t/DT);
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,a+' vs '+b);
const hullEnd=clip=>Math.round(clip.movie.data[clip.movie.data.length-clip.movie.width]/DT);

for(const plain of [false,true]){
  const engine=plain?'JS':'Wasm';
  test('separation removes previously latched pilot demand during distant manual coast · '+engine,async()=>{
    const r=await seat({plain}),{xr,ctx,core:c}=r;
    r.select('scene-orbit');c.auto(AUTO.off);c.sas(SAS.hold);
    c.m._oc_guard(0);c.read();r.select('resume');
    assert(c.s.ringRange>20000&&!c.guard.on);
    const store=record(ctx),h=ctx.input.hands;
    Object.assign(h,{pitch:.2,roll:.4,yaw:-.3,tx:.5,ty:.8,tz:.4,gear:false,throttle:1});
    c.controls(h);c.step(3);
    const at=tick(c),power=c.s.throttle;
    assert(power>.1);
    assert(xr.escape.launch(xr,0));
    // Even an unrelated UI write must not fly the separated aircraft.
    Object.assign(h,{pitch:.6,roll:-.8,tx:1,throttle:.9});
    for(let i=1;i<=25;i++){
      xr.escape.step(xr,DT,i*20);
      assert.equal(tick(c),at+i);
      const ptr=c.m._oc_flight_sample()/8,u=c.m.HEAPF64;
      assert.equal(u[ptr],at+i);
      assert.equal(u[ptr+1],0,'actual main command');
      assert.equal(u[ptr+3],0,'actual translation jet acceleration');
    }
    near(c.s.throttle,power*(1-DT/.4)**25);
    near(xr.escape.current.age,.5);
    const clip=store.tape.snapshot();
    assert.equal(clip.separatedAt13,at);
    const film=recordedFilm08(clip,c),view=film.scratch(),release=at*DT-film.first;
    near(film.separatedAt13,at*DT);
    // The release falls between movie samples. Scrubbing in either
    // direction must move the occupant at exactly the recorded tick.
    for(const offset of [-1,0,1,-1,0]){
      film.read(release+offset*DT,view);
      assert.equal(view.separated13,offset>=0);
    }
    const read=(row,name)=>clip.samples[row*clip.fields.length+clip.fields.indexOf(name)];
    for(let n=at+1;n<=at+25;n++){
      const row=n-clip.first;
      assert.equal(clip.owners[read(row,'owner')],'Uncrewed');
      assert(Number.isNaN(read(row,'pLever')));
      for(const field of ['aPitch','aRoll','aYaw','aLever','aX','aY','aZ'])assert.equal(read(row,field),0,field);
    }
  });

  test('odd-tick hull impact remains replayable after the rescue cell lands · '+engine,async()=>{
    const r=await seat({plain}),{xr,ctx,core:c}=r;
    r.select('scene-approach');r.select('resume');
    const store=record(ctx),e=xr.escape,initial=tick(c);
    // The visual history normally samples alternate 50 Hz ticks. Strike
    // between samples on tick 5, then let the real cell continue alone.
    let flown=0;
    ctx.cityGuard={active:false,hit:null,step(core,hands,n){
      assert.equal(n,1);
      core.controls(hands);core.step(n);
      if(++flown===5)this.hit={object:'Synthetic wall',id:'wall'};
      return core.s;
    }};
    assert(e.launch(xr,0));
    for(let i=1;i<=5;i++)e.step(xr,DT,i*20);
    const end=initial+5;
    assert(c.s.crashed&&store.tape.sealed&&!e.terminal);
    assert.equal(store.tape.last,end);
    const original=store.tape.snapshot('Impact');
    assert.equal(hullEnd(original),end);assert(recordedFilm08(original,c));
    for(let i=6;i<=4000&&!e.terminal;i++)e.step(xr,DT,i*20);
    assert(e.terminal&&e.current.phase===5);
    assert(tick(c)>end+500);
    e.save();await store.requests;
    const rows=store.list();
    const impact=await store.get(rows.find(h=>h.cause==='Impact').id);
    const rescue=await store.get(rows.find(h=>h.title.startsWith('E-01')).id);
    const outcome=rescue.escape13.events.at(-1);
    assert.equal(outcome.type,'Pilot outcome');assert.equal(outcome.tick,tick(c));
    assert.equal(rows.filter(h=>h.title.startsWith('E-01')).length,1);
    for(const clip of [impact,rescue,store.tape.snapshot('Review',30)]){
      assert.equal(clip.last,end);
      assert.equal(clip.separatedAt13,initial);
      assert.equal(hullEnd(clip),end,clip.title+' appended a later rescue tick to the sealed movie');
      assert.deepEqual(clip.movie.data,original.movie.data);
      const film=recordedFilm08(clip,c);
      assert(film,'the hull movie must decode');
      near(film.duration,5*DT);
    }
    xr.dispatch('panel',90000);
    const fingerprint=()=>[c.hash(),c.s.t,e.current.age,e.current.phase,store.tape.last,store.tape.count];
    const before=fingerprint();
    await xr.review.open();
    const index=xr.review.rows.findIndex(row=>row.available&&row.title.includes('E-01'));
    assert(index>=0,'the live row must not hide the rescue bookmark');
    await xr.review.select(index);
    const p=xr.review.player;
    assert(p&&p.core!==c,xr.review.notice);
    p.seek(p.film.duration);
    assert.equal(tick(p.core),end);
    assert.equal(p.core.separated13,true);
    xr.review.close();
    assert.deepEqual(fingerprint(),before);
  });
}

test('equipping before a release on the same tick retains the separation marker after the recorder changes layout',async()=>{
  const r=await seat(),{xr,ctx,core:c}=r;
  r.select('scene-orbit');r.select('resume');
  const store=record(ctx);
  c.step(3);
  assert(store.tape.count>1);
  const at=tick(c);
  assert(c.equip());
  assert(xr.escape.launch(xr,1000));
  for(let i=1;i<=6;i++)xr.escape.step(xr,DT,1000+i*20);
  const clip=store.tape.snapshot();
  assert(clip.systems);
  assert.equal(clip.separatedAt13,at);
  assert.deepEqual(clip.events.filter(e=>e.type==='Separation').map(e=>e.tick),[at]);
  const film=recordedFilm08(clip,c);
  near(film.separatedAt13,at*DT);
  assert.equal(film.read(0,film.scratch()).separated13,true);
});

test('guided retry restores the chosen start and equipment with a fresh occupied seat',async()=>{
  for(const [mode,phase] of [['guide-start','launch'],['guide-orbit','transfer']]){
    const r=await seat(),{xr,ctx,core:c}=r;
    r.select(mode);r.select('resume');
    const equipped=phase==='transfer';
    if(equipped){
      ctx.equipment={begin:profile=>c.equip(profile)};
      assert(c.equip());
    }
    const initial=tick(c);
    assert(xr.escape.launch(xr,1000));
    xr.escape.step(xr,.04,1040);
    assert(!r.direct.active&&cell13(c));
    xr.dispatch('panel',1100);
    const stamp=c.hash();
    for(const id of ['step-out','crew','brake','gear','live-view','systems12'])xr.dispatch(id,1120);
    assert.equal(c.hash(),stamp);assert(!xr.foot&&xr.escape.active&&xr.menu);
    r.select('reset');
    assert(!xr.escape.active&&xr.menu&&r.direct.active&&r.direct.ready&&!r.direct.demo);
    assert.equal(r.direct.initial,phase);
    assert.equal(!!c.systems,equipped);
    assert.equal(tick(c),initial);assert.equal(cell13(c),null);
    assert.equal(xr.liveView,'cockpit');
    assert.equal(ctx.state.warp,0);
  }
});
