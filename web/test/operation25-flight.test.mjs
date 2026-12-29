// A real parked vessel for every case, including the plain JS factory.
// Only fixture setup may choose a scene or tell the aircraft to depart. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {vessel,start} from './city-guard-flight.mjs';
import {mountSurface17} from '../src/surface17.js';
import {Operation25} from '../src/operation25.js';

const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' expected '+b);
const files=['orbit_core','orbit_core_plain'];
const make=mode=>vessel(fileURLToPath(new URL('../generated/'+mode+'.js',import.meta.url)));
function stand(core,scene=8){
  core.reset();start(core,scene);
  const d=core.depot17||mountSurface17(core);
  core.enableSurface17();
  const starts=[];
  const ctx={core,s:core.s,port17:{d},input:{hands:{gear:true,brake:1,throttle:.5}},
    equipment:{begin(...args){starts.push(args);return core.equip(args[0]);}}};
  const op=new Operation25(ctx);
  return {core,d,ctx,op,starts};
}
const yes=(op,id)=>{
  assert.equal(op.allow(id),true,'allow '+id);
  assert.equal(op.act(id),true,'act '+id);
};
const no=(op,id,reason)=>{
  assert.equal(op.allow(id),false,'allow '+id);
  const old=op.readHull(),t=structuredClone(op.tech);
  assert.equal(op.act(id),false,'act '+id);
  assert.equal(op.notice,reason);
  assert.deepEqual(op.readHull(),old);assert.deepEqual(op.tech,t);
};
const tick=(op,input={})=>{
  const n=op.readHull().tick,t=op.tech.tick;
  const out=op.step(input);
  assert.equal(out.advanced,true);
  assert.equal(out.hull.tick,n+1);
  assert.equal(out.tech.tick,t+1);
  return out;
};
function advance(op,n,input={}){
  let x;
  for(let i=0;i<n;i++)x=tick(op,input);
  return x;
}
function trip(op,id,steps,actor){
  yes(op,id);
  const x=advance(op,steps);
  assert.equal(x.tech.actor,actor);
  assert.equal(x.tech.mode,actor?'hold':'aboard');
  assert.equal(x.pending,0);assert.equal(x.hull.op,0);
  return x;
}
function work(op,id,command,ms){
  const initial=op.readHull();
  yes(op,id);
  assert.equal(op.observe().pending,command);
  assert.deepEqual(op.readHull(),initial,'asking cannot earn a step');
  for(let elapsed=20;elapsed<ms;elapsed+=20){
    const o=tick(op);
    assert.equal(o.result,1,id+' '+elapsed);
    assert.equal(o.hull.elapsedMs,elapsed);assert.equal(o.hull.targetMs,ms);
    assert.equal(o.hull.op,command);assert.equal(o.hull.actor,o.tech.actor);
    assert.equal(o.hull.spentMs,initial.spentMs+elapsed);
    for(const k of ['seals','calKits','tileReport','sensorReport','lastTick'])
      assert.equal(o.hull[k],initial[k],'early change to '+k);
  }
  const x=tick(op),h=x.hull;
  assert.equal(x.result,2);assert.equal(x.pending,0);assert.equal(h.op,0);
  assert.equal(h.lastOp,command);assert.equal(h.lastTick,h.tick);
  assert.equal(h.spentMs,initial.spentMs+ms);
  return h;
}

for(const file of files){
  test(file+' · preflight rejects wrong ship, coexisting playback, active hose and malformed starts',async()=>{
    const core=await make(file);
    const airborne=stand(core,6);
    const hash=core.hash();
    assert.equal(airborne.op.start(1),-4);
    assert.equal(core.hash(),hash);assert.equal(core.systems,null);
    const {op,d,ctx,starts}=stand(core);
    const before=core.hash();
    assert.equal(op.readHull().enabled,0);assert.equal(op.readHull().eligible,-1);
    assert.equal(op.preflight(),1);assert.ok(op.observe().allow['start-blind']);
    for(const value of [-1,4,NaN,1.5,'1',undefined])assert.equal(op.start(value),-10);
    ctx.cinema={playing:true};assert.equal(op.start(2),-3);ctx.cinema.playing=false;
    ctx.walk={v:{arrival:{clock:{playing:true}}}};
    assert.equal(op.start(2),-3);ctx.walk.v.arrival.clock.playing=false;
    assert.ok(d.start(core));assert.equal(op.preflight(),-9);assert.equal(op.start(1),-9);
    assert.equal(op.step().advanced,false);assert.equal(d.pumped,0);d.stop(core);
    assert.deepEqual(starts,[]);assert.equal(core.hash(),before);
    assert.ok(core.equip(1));assert.equal(op.start(2),1);assert.deepEqual(starts,[]);
    assert.equal(op.start(3),-2);assert.equal(op.art(),2);
    assert.equal(op.preflight(),-2);
    assert.deepEqual([op.readHull().seals,op.readHull().calKits],[1,1]);
    assert.equal(op.step({paused:true}).advanced,false);
  });
}

const comparable=[];
for(const file of files){
  test(file+' · all four faults, independent reports, finite spares and actual departure',async t=>{
    const core=await make(file),traces=[];
    let blind;
    for(let scenario=0;scenario<=3;scenario++){
      const {ctx,op,starts}=stand(core);
      const original={prop:core.s.prop,hands:{...ctx.input.hands},tick:op.readHull().tick};
      assert.equal(op.start(scenario),1);
      assert.deepEqual(starts,[[1,'heat','']]);
      const initial=op.observe();
      assert.equal(initial.hull.tick,original.tick);
      assert.equal(initial.hull.alert,scenario?1:0);
      assert.equal(initial.hull.tileReport,0);assert.equal(initial.hull.sensorReport,0);
      if(scenario===1)blind=initial;
      if(scenario>=2)assert.deepEqual({...initial,branch:0},{...blind,branch:0});
      assert.equal(op.art(),scenario);
      assert.doesNotMatch(JSON.stringify([initial,op.events]),/"(?:bits|scenario|loose|seam)"/);
      no(op,'seal',-12);no(op,'probe',-12);no(op,'scan',-12);
      const prop=core.s.prop;
      const cam=trip(op,'drone',290,1);
      assert.ok(cam.tech.canScan&&!cam.tech.canTool);
      no(op,'seal',-12);no(op,'probe',-12);no(op,'walk',-12);
      yes(op,'lamp');no(op,'scan',-14);yes(op,'lamp');
      const measured=work(op,'scan',1,1200);
      assert.equal(measured.tileActor,1);assert.equal(measured.tileReport,scenario&2?2:1);
      assert.equal(op.events.at(-1).tileReport,measured.tileReport);
      assert.equal(measured.sensorReport,0);
      if(scenario===0){
        // Stay powered without a HUD. Reserve recall wins against both
        // brake and away-stick commands and cannot create a new battery.
        let x=op.observe();
        for(let i=0;i<4000&&!x.tech.low;i++)x=tick(op);
        assert.equal(x.tech.mode,'reserve');assert.equal(x.tech.lamp,false);
        no(op,'cancel',-12);
        x=advance(op,290,{forward:1,brake:true});
        assert.equal(x.tech.actor,0);assert.ok(x.tech.droneJ>0);no(op,'drone',-1);
        const without=trip(op,'walk',927,2);
        assert.ok(!without.tech.kit&&!without.tech.canTool);
        no(op,'probe',-12);no(op,'kit',-12);no(op,'lamp',-12);
        trip(op,'home',927,0);
      }else trip(op,'home',290,0);
      yes(op,'kit');
      const human=trip(op,'walk',927,2);
      assert.ok(human.tech.canScan&&human.tech.canTool);
      no(op,'calibrate',-15);
      const probe=work(op,'probe',2,1600);
      assert.equal(probe.sensorReport,scenario&1?2:1);
      assert.equal(op.events.at(-1).sensorReport,probe.sensorReport);
      assert.equal(probe.tileReport,measured.tileReport);
      if(scenario&2){
        const closed=work(op,'seal',3,4800);
        assert.equal(closed.seals,0);assert.equal(closed.tileReport,0);
        assert.equal(closed.sensorReport,probe.sensorReport);
        assert.equal(closed.alert,scenario&1);
        no(op,'seal',-16);
        const checked=work(op,'scan',1,1200);
        assert.equal(checked.tileReport,1);assert.equal(checked.tileActor,2);
      }else no(op,'seal',-15);
      if(scenario&1){
        const calibrated=work(op,'calibrate',4,2600);
        assert.equal(calibrated.calKits,0);assert.equal(calibrated.sensorReport,0);
        assert.equal(calibrated.tileReport,1);no(op,'calibrate',-16);
        assert.equal(work(op,'probe',2,1600).sensorReport,1);
      }else no(op,'calibrate',-15);
      const back=trip(op,'home',927,0);
      assert.equal(back.hull.spentMs,2800+(scenario&2?6000:0)+(scenario&1?4200:0));
      assert.deepEqual([back.hull.alert,back.hull.tileReport,back.hull.sensorReport],[0,1,1]);
      assert.equal(op.art(),0);assert.equal(core.s.prop,prop);
      assert.equal(core.s.auto,0);assert.equal(core.deck.onDeck,1);
      assert.deepEqual(ctx.input.hands,original.hands);
      assert.equal(op.start(0),-2);assert.deepEqual(op.readHull(),back.hull);
      assert.ok(op.events.every((e,i,a)=>e.tick>=original.tick&&(!i||e.tick>=a[i-1].tick)));
      // Takeoff is a distinct action by the flight host, never a tool.
      core.auto(6);core.step(250);
      const left=op.readHull();
      assert.equal(core.s.crashed,0);assert.equal(core.deck.onDeck,0);
      assert.ok(core.deck.height>10&&core.s.prop<prop);
      assert.equal(left.eligible,-4);
      for(const key of ['tileTick','tileReport','sensorTick','sensorReport','seals','calKits','spentMs'])
        assert.equal(left[key],back.hull[key]);
      assert.ok(!op.allow('drone')&&!op.allow('walk'));
      traces.push({measured,probe,back:back.hull,left});
      t.diagnostic('case '+scenario+' returned T'+back.hull.tick+' spent '+back.hull.spentMs+
        ' ms, T'+left.tick+' height '+core.deck.height.toFixed(3)+' m, '+core.s.prop.toFixed(3)+' kg');
    }
    comparable.push(traces);
    if(comparable.length===files.length)assert.deepEqual(comparable[1],comparable[0]);
  });
}

for(const file of files){
  test(file+' · cancellation at the aircraft, stale inputs, fuel priority and no observer writes',async()=>{
    const core=await make(file),{ctx,d,op}=stand(core);
    assert.equal(op.start(3),1);trip(op,'drone',290,1);
    yes(op,'scan');advance(op,13);
    const old=op.observe(),hash=core.hash(),copy=structuredClone(op.tech);
    for(let k=0;k<8;k++){op.observe();op.readHull();op.art();op.allow('scan');}
    assert.deepEqual(op.tech,copy);assert.equal(core.hash(),hash);
    assert.equal(old.hull.elapsedMs,260);op.pause();op.pause();
    const paused=op.observe();
    assert.equal(paused.hull.op,0);assert.equal(paused.pending,0);
    assert.equal(paused.hull.spentMs,260);assert.equal(paused.hull.tileReport,0);
    assert.equal(paused.hull.tick,old.hull.tick);
    const reopened=new Operation25(ctx);
    assert.deepEqual(reopened.observe(),paused);
    assert.deepEqual(reopened.events,op.events);
    yes(reopened,'scan');advance(reopened,2);
    const loss=tick(reopened,{view:{yaw:2,pitch:0}});
    assert.equal(loss.pending,0);assert.equal(loss.hull.op,0);
    assert.equal(loss.hull.spentMs,300);assert.equal(loss.hull.tileReport,0);
    reopened.view=null;tick(reopened);
    yes(reopened,'scan');advance(reopened,3);yes(reopened,'cancel');
    assert.equal(op.readHull().elapsedMs,0);assert.equal(op.readHull().spentMs,360);
    assert.equal(reopened.pending,0);
    // A paused/detached operator cannot submit their own paid duration.
    const result=tick(reopened,{op:1,paidMs:100,actor:1});
    assert.equal(result.hull.spentMs,360);
    yes(reopened,'scan');tick(reopened);core.step(1);
    const gap=tick(reopened);
    assert.equal(gap.pending,0);assert.equal(gap.notice,-11);assert.equal(gap.result,-11);
    assert.equal(gap.hull.spentMs,380);
    const inspected=work(reopened,'scan',1,1200);
    assert.equal(inspected.tileReport,2);
    yes(reopened,'scan');tick(reopened);
    const prop=core.s.prop,stock=d.stock;
    assert.ok(d.start(core));
    const pump=tick(reopened);
    assert.equal(pump.pending,0);assert.equal(pump.notice,-9);
    assert.equal(pump.hull.op,0);assert.equal(pump.hull.spentMs,1600);
    near(core.s.prop-prop,6.4);near(stock-d.stock,6.4);
    d.stop(core);
    assert.ok(core.equipmentAction('dataOff'));assert.equal(tick(reopened).hull.alert,-1);
    assert.ok(core.equipmentAction('dataOn'));assert.equal(advance(reopened,10).hull.alert,1);
    trip(reopened,'home',290,0);yes(reopened,'kit');trip(reopened,'walk',927,2);
    no(reopened,'seal',-15);
    work(reopened,'scan',1,1200);
    yes(reopened,'seal');advance(reopened,239);reopened.pause();
    const stopped=reopened.readHull();
    assert.equal(stopped.seals,1);assert.equal(stopped.tileReport,2);
    assert.equal(stopped.op,0);assert.equal(stopped.elapsedMs,0);
    assert.equal(stopped.sealTick,0);assert.equal(stopped.alert,1);
    const branch=stand(core);
    assert.equal(branch.op.start(1),1);
    const current=branch.op.observe();
    assert.equal(reopened.step().advanced,false);reopened.pause();
    assert.deepEqual(branch.op.observe(),current);
  });
}
