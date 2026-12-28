// One Zero-One, one flight core. Actual 17C start to Ring, load from a
// flying tanker, fly a lunar mission, land back at DFW. No scene cuts.
// Optional slow integration run after node tools/web-edition.mjs. MIT.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {run} from './journey07.mjs';
import {ready} from './launch07.mjs';
import {SKY} from '../web/src/sky-model.js';
import {RET_OUT} from '../web/src/return-view.js';
import {Port17} from '../web/src/port17.js';
import {MoonOps19} from '../web/src/lunar-ops19.js';
import {mountSurface17} from '../web/src/surface17.js';
import {Freight18,freightRails18} from '../web/src/freight18.js';
import {makeAirspace} from '../web/src/airspace.js';
import {fixes19} from '../web/src/lunar-log19.js';

// Edition 20 reuses this exact route. Optional CPU-test observers only.
export async function roundtrip19(flags=new Set(), observer={}){
const plain=flags.has('--plain'),keys=flags.has('--keys');
const route=flags.has('--free')?'free':flags.has('--orbit')?'orbit':'land';
const rig=await ready({plain,wind:1}),{core:c,city,hands:h}=rig;
const d=mountSurface17(c),s=c.s;
const near=(a,b)=>assert(Math.abs(a-b)<1e-4, a+' vs '+b);
c.addBlock('sky','_oc_sky_out','_oc_sky_out_len',SKY);
c.addBlock('ret','_oc_return_out','_oc_return_out_len',RET_OUT);
const x={s,core:c,traffic15:city.traffic15,cityGuard:city,input:{hands:h,held:new Set(),commands:[]},state:{warp:1}};
const port=x.port17=Object.assign(Object.create(Port17.prototype),{ctx:x,d,keys18:new Set()});
port.freight=d.freight=new Freight18(x,port);
city.world=makeAirspace({plain,traffic:city.traffic15.stationTracks,rails18:freightRails18()});
const op=x.moon19=new MoonOps19(x),m=op.m;
const events=[];
observer.start?.({rig,x,d,op,m});
function observe(label){
  const note={label,t:s.t,aboard:m.owns?m.result.prop:s.prop,owner:m.owns?'Lunar':'Native',stock:d.stock,received:d.received,pumped:d.pumped,
    auto:s.auto,deck:c.deck.onDeck,crash:s.crashed,hit:city.hit?.object,message:m.message};
  console.log('event',JSON.stringify(note));events.push(note);
  assert(!city.hit&&!s.crashed);near(d.stock,d.initial+d.received-d.pumped);
  observer.checkpoint?.(note);
}
function step(n){
  c.controls(h);
  city.step(c,h,n);
  if(s.ringRange>18000)x.traffic15.airportStep(s.t,s);
  op.native();
  if(city.hit||s.crashed)observe('Stopped');
}
observe('Dallas');
const leg1=await run({surface:true,keys,plain,rig});
assert(leg1.summary.finished&&leg1.summary.pad===2&&leg1.summary.verdict===1);
assert(!leg1.summary.saves&&!leg1.summary.takes&&c.guard.on);
observer.guideEnd?.(leg1.summary);
observe('Ring');
const landed=s.prop;
Object.assign(h,{pitch:0,roll:0,yaw:0,throttle:0,gear:true,brake:1,tx:0,ty:0,tz:0});
for(let n=0;n<120&&c.ground17.reason;n++)step(1);
assert.equal(c.ground17.reason,0);
assert(m.select({route,site:flags.has('--far')?'far':'near',bias:flags.has('--bias')?-1:0}));
assert(op.prepare(),m.message);
for(let i=0;m.fueling&&i<4400;i++)step(5);
observe('Serviced');
assert(!m.fueling&&!d.open);
near(d.pumped,s.prop-landed);near(s.prop,op.wanted);
if(route!=='free')assert(d.received>=15999.99);
assert(m.launch(),m.message);
while(m.departing)step(5);
observe('Port hold');
assert(m.owns&&!m.lost);assert(m.liftSpent>0);near(s.prop,0);near(m.paid+m.liftSpent,op.wanted);
const stable=d.stock;
const mode=flags.has('--play');
let calls=0;
while(!m.result.done&&calls++<200000){
  if(mode){m.running=true;m.update(.1);}else assert(m.next());
  observer.lunar?.(calls);
}
assert(m.result.done&&m.result.success,m.result.reason);assert(!m.lost);
if(route==='land')assert(m.result.events.some(e=>e.kind==='touchdown'&&e.sink<1));
assert(m.transfer(),m.message);
near(s.prop,m.result.prop);near(d.stock,stable);
observe('Entry');
const entry=s.t;
while(m.returning&&s.t-entry<4000)step(s.alt>16000?50:20);
observe('Runway');
assert(c.ret.stopped&&c.ret.touched&&s.prop>0);near(d.stock,stable);
const result={route,plain,keys,mode:mode?'play':'events',calls,flight:events,fixes:fixes19(m),
  controls:{lead:leg1.summary.lead,delay:leg1.summary.delay,interventions:leg1.summary.interventions,padMiss:leg1.summary.offset,ringSink:leg1.summary.sink},peakHeat:c.ret.heatPeak,peakLoad:c.ret.loadPeak,
  touchdown:c.ret.tdAlong,sink:c.ret.tdSink,miss:c.ret.tdOff,stop:c.ret.stopAlong,elapsed:s.t,hash:c.hash()};
console.log(JSON.stringify(result));
console.log('PASS 17C to Pad 2, funded lunar '+route+' and atmospheric return to 17C');
return result;
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)){
  await roundtrip19(new Set(process.argv.slice(2)));
}
