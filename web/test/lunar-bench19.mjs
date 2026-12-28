// Bounded opt-in benchmark. Only this development harness reads a clock. MIT.
// node web/test/lunar-bench19.mjs
import { performance } from 'node:perf_hooks';
import assert from 'node:assert/strict';
import {planLunar19, startLunar19, advanceLunar19, readLunar19} from '../src/lunar19.js';

// A single JSON receipt for a chosen flight, including the measured native
// handoff. Example: node web/test/lunar-bench19.mjs --flight land brake-interface 30000 300 -1 true 1 500 near
if (process.argv[2] === '--flight') {
  const [route='free',entryMode='brake',prop='30000',departureDv='300',bias='0',correct='true',
    refinement='1',minimumReserve='0',site='far'] = process.argv.slice(3);
  if (!['true','false'].includes(correct)) throw new Error('Use true or false for correction');
  const input={route,entryMode,prop:Number(prop),departureDv:Number(departureDv),bias:Number(bias),
    correct:correct==='true',refinement:Number(refinement),minimumReserve:Number(minimumReserve),site};
  const {events,path,...p}=planLunar19(input);
  const f=startLunar19(p);
  const actual=[];
  if (f) {
    let q=readLunar19(f);
    for (let i=0; i<40 && !q.done; i++) {
      const next = q.nextEvent;
      assert.ok(next,'A flight in progress has a future event');
      q=advanceLunar19(f,q.eta);
      assert.equal(q.events.at(-1).kind,next.kind);
      actual.push({kind:next.kind,phase:q.phase,t:q.t,dv:q.dv,prop:q.prop,
        earthAlt:q.earthAlt,moonAlt:q.moonAlt,heatFlux:q.heatFlux});
    }
    assert.ok(q.done);
    if (!p.warning) assert.ok(q.success);
    assert.equal(q.t,p.duration);
    if (p.handoff) assert.deepEqual(q.handoff,p.handoff);
  }
  const observed=f?readLunar19(f):null;
  console.log(JSON.stringify({input,prediction:p,actual,conclusion:observed && {
    success:observed.success,reason:observed.reason,handoff:observed.handoff,
    touchdown:observed.events.find(e=>e.kind==='touchdown'),correction:observed.correction}},null,2));
  process.exitCode = p.ok ? 0 : 1;
} else benchmark();

function time(fn) {
  const t = performance.now(), value = fn();
  return [value,performance.now()-t];
}
function benchmark() {
  const ms = t => +t.toFixed(3);
  const report = [];
  const flights = [['free',0],['orbit',0],['land',0,'far'],['land',0,'near'],['land',-1,'near']];
  for (const [route,bias,site='far'] of flights) {
    const options = {prop:30000,departureDv:300,entryMode:'brake',minimumReserve:500,route,bias,site};
    const [p,cold] = time(()=>planLunar19(options));
    assert.ok(p.ok && p.assessment.safe);
    const [,warm] = time(()=>{for (let i=0;i<5;i++) planLunar19(options);});
    const f = startLunar19(p);
    const [end,flight] = time(()=>advanceLunar19(f,1e6));
    const live = startLunar19(p), times=[];
    let q;
    const [,framed] = time(()=>{
      for(let i=0;i<540 && !q?.done;i++) {
        const [current,duration] = time(()=>advanceLunar19(live,1000));
        times.push(duration);
        q = current;
      }
    });
    assert.deepEqual(end,q);
    assert.ok(q.success && q.phase==='terminal');
    times.sort((a,b)=>a-b);
    report.push({route,site:route==='land'?site:'',bias,steps:p.steps,samples:p.path.length,
      planMs:ms(cold),cachedMs:ms(warm/5),uninterruptedMs:ms(flight),frames:times.length,allFramesMs:ms(framed),
      frameP95Ms:ms(times[Math.floor(times.length*.95)]),worstFrameMs:ms(times.at(-1)),
      saveBytes:Buffer.byteLength(JSON.stringify(f))});
  }
  console.table(report);
}
