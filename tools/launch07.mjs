// Offline pilot for LaunchGuide. Uses ordinary hands and ticks, never writes state. MIT.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {why} from '../web/test/three-here.mjs';
import {vessel,built} from '../web/test/city-guard-flight.mjs';
import {AUTO, SAS, DT, START} from '../web/src/core.js';
import {FDO, GOAL} from '../web/src/fd-goal.js';
import {GUARD_OUT} from '../web/src/guard-hud.js';
import {TV_OUT} from '../web/src/tv-hud.js';
import {DECK_OUT} from '../web/src/deck-hud.js';
import {RING_AIR_OUT} from '../web/src/ring-air.js';
import {LaunchGuide,shapeLaunchKeys,launchKeys} from '../web/src/launch07.js';
import {Input} from '../web/src/input.js';
import {CityGuard} from '../web/src/city-guard.js';
import {makeAirspace} from '../web/src/airspace.js';
import {noiseBlocks} from '../web/src/earth-noise.js';
import {WIND_SEED} from '../web/src/ring-air.js';

const round = x=> Math.round(x*1e4)/1e4;
const near = (held,want,rate)=>held + Math.max(-rate*DT, Math.min(rate*DT, want-held));
const vector = (s,key)=>['E','N','U'].map(a=>s[key+a]);
let field;
export async function ready({core,plain=false,wind=1,law=0}={}) {
  if(why) throw Error(why);
  const {DfwGuard} = await import('../web/src/dfw-guard.js');
  const {Standing} = await import('../web/src/earth-standing.js');
  if (!field) {
    field = new Standing({}, [START.lat, START.lon]);
    field.set(noiseBlocks(64), 1, 2600);
  }
  core ??= await vessel(plain ? resolve(import.meta.dirname,'../build-web-core/orbit_core_plain.js') : built);
  for(const [key,name,fields] of [['fdo','fd',FDO],['guard','guard',GUARD_OUT],['tv','tv',TV_OUT],
    ['deck','deck',DECK_OUT],['ringAir','ring_air',RING_AIR_OUT]]){
    if(!core[key]) core.addBlock(key,'_oc_'+name+'_out','_oc_'+name+'_out_len',fields);
  }
  core.reset();
  core.m._oc_world(1);
  core.m._oc_guard(1);
  core.m._oc_hands(law);
  core.m._oc_ring_wind(WIND_SEED,wind);
  core.m._oc_fd_goal(GOAL.pad);
  core.auto(AUTO.off);
  core.sas(SAS.hold);
  const city = new CityGuard();
  const {Traffic15}=await import('../web/src/traffic15.js');
  const traffic=city.traffic15=new Traffic15();
  city.dfw = new DfwGuard(field,{plain,traffic:traffic.airportTracks});
  city.world = makeAirspace({plain,traffic:traffic.stationTracks});
  city.dfw.ready();
  assert.equal(city.dfw.world.native,!plain);
  assert.equal(city.world.native,!plain);
  const hands = {pitch:0,roll:0,yaw:0,throttle:0,gear:true,brake:1,tx:0,ty:0,tz:0};
  return {core,city,hands};
}

// Actual keyboard events and pilot polling as on the flight page. Only the
// event target is a stub. Read fresh stick directions at the pilot cadence.
export function keyboard(h) {
  const old=globalThis.window;
  globalThis.window=new EventTarget();
  let input;
  try {input=new Input(new EventTarget());}
  finally {if(old) globalThis.window=old; else delete globalThis.window;}
  input.hands={...h};
  let keys=new Set();
  return (a,s,update)=>{
    if(update) {
      keys=new Set(launchKeys(a,h,s.airLaw || s.onGround));
      for (const key of input.held) if(!keys.has(key)) input.key({key,preventDefault(){}},false);
      for (const key of keys) if(!input.held.has(key)) input.key({key,preventDefault(){}},true);
    }
    const raw=input.hands;
    for(const cmd of input.poll(DT)){
      if(cmd==='cut') raw.throttle=0;
      else if(cmd==='full') raw.throttle=1;
      else if(cmd==='gear') raw.gear=!raw.gear;
      else if(cmd==='brake') raw.brake=1-raw.brake;
      else throw Error('Unexpected command '+cmd);
    }
    Object.assign(h,shapeLaunchKeys(raw,input.held,s.onGround || s.airLaw));
    return Array.from(keys).join(' ');
  };
}

export async function start(opts={}) {
  const {lead=.6,delay=lead,cadence=5,step=.01,wait=0,upset=false,trace=0,limit=880} = opts;
  const {core,city,hands:h} = await ready(opts);
  const s=core.s, g=new LaunchGuide(lead);
  const keyboardPilot=opts.keys?keyboard(h):null;
  let aim={...h}, lift, maxBank=0, status='expired', lastPhase, out;
  let keyChanges=0, prevKeys='', minRange=Infinity;
  let maxQ=0, maxLoad=0, rotateAt, cutAt, rollAt, gearUp, speedAtPull;
  const axes={pitch:0,roll:0,yaw:0,throttle:0}, phases=new Set();
  const q=[], stop=Math.floor(limit/DT);
  for(let j=0;j<=stop;j++) {
    if(city.hit || city.active || core.guard.flying || s.auto || !core.guard.on || s.crashed) {
      status='guard'; break;
    }
    assert.equal(s.auto,AUTO.off);
    assert.equal(s.sas,SAS.hold);
    assert.equal(core.tv.hands,opts.law??0);
    assert(Math.abs(s.t-DT*j)<1e-7);
    if(!s.onGround) lift ??= s.t;
    if(!s.gear) gearUp ??= s.t;
    if(h.pitch>.15 && s.onGround) speedAtPull ??= s.tas;
    if(!h.brake && h.throttle>0) rollAt ??= s.t;
    maxQ=Math.max(maxQ,s.qbar);
    maxLoad=Math.max(maxLoad,s.g);
    for(const axis in axes) axes[axis]=Math.max(axes[axis],Math.abs(h[axis]));
    maxBank=Math.max(maxBank,Math.abs(s.roll));
    minRange=Math.min(minRange,s.ringRange);
    const check = j%100===0, hash=check && core.hash(), before=check && {...h};
    out = g.sample(core,h);
    if(check) {
      assert.equal(core.hash(),hash);
      assert.deepEqual(h,before);
      assert.equal(g.sample(core,h),out);
    }
    if(!out){ status='lost';break; }
    phases.add(out.label);
    if(out.rotate) rotateAt ??= s.t;
    if(out.cutNow) cutAt ??= s.t;
    assert(out.valid && out.hint && Number.isFinite(out.speed));
    for(const axis in axes) assert(Number.isFinite(out.aim[axis]) && Math.abs(out.aim[axis])<=1);
    if(trace && (j%trace===0 || s.fdPhase!==lastPhase)) {
      console.log([s.t,s.fdPhase,s.airLaw,s.alt,s.tas,s.vs,s.hdg,s.roll,s.pitch,s.fdHdg,s.fdBank,s.fdPitch,h.pitch,h.roll,h.yaw,h.throttle,out.need,s.ringRange].map(round).join(' '));
    }
    lastPhase=s.fdPhase;
    if(out.end){ status='orbit';break; }
    if(j%cadence===0) q.push({aim:out.aim, at:j+Math.round(delay/DT)});
    const update=q.length && j>=q[0].at;
    if(update) aim=q.shift().aim;
    if(j===stop) break;
    // A negative wait deliberately rolls ahead of the displayed window.
    if (wait<0 && s.t>=20+wait && s.t<20 && aim.brake)
      aim={...aim,brake:0,throttle:.6};
    if(!opts.noInput && (s.t >= 20+wait || !wait)) {
      if(keyboardPilot) {
        const keys = keyboardPilot(aim,s,update);
        if(keys!==prevKeys) {
          keyChanges++;
          if (opts.showkeys && s.t>opts.showkeys && s.t<opts.showkeys+30) console.log(round(s.t),keys,h.throttle);
          prevKeys=keys;
        }
      }
      else {
        const snap = v=>step?Math.max(-1,Math.min(1,Math.round(v/step)*step)):v;
        for (const a of ['pitch','roll','yaw']) h[a]=near(h[a],snap(aim[a]),1.6);
        h.throttle=near(h.throttle,snap(aim.throttle),.6);
        h.gear=aim.gear;h.brake=aim.brake;
      }
      if(upset&&j>=2500&&j<2550) {h.pitch=.05;h.roll=.27;}
      if(opts.wrong && s.t>46) h.roll=.2;
    }
    core.controls(h);
    city.step(core,h,1);
  }
  const result={status,lead,delay,cadence,step,wait,upset,t:s.t,lift,maxBank:round(maxBank),alt:round(s.alt),vs:round(s.vs),
    apo:round(s.apo),peri:round(s.peri),range:round(s.ringRange),relP:vector(s,'site').map((v,i)=>round(v-vector(s,'ring')[i])),
    relV:vector(s,'vrel').map(round),fuel:round(s.prop),speed:round(out?.need),throttle:round(s.throttle),hash:core.hash(),
    saves:core.guard.saves,takes:city.takes,minRange:round(minRange),keyChanges,keys:!!opts.keys,law:core.tv.hands,
    noInput:!!opts.noInput,wrong:!!opts.wrong,rollAt,rotateAt,speedAtPull:round(speedAtPull),gearUp,cutAt,
    maxQ:round(maxQ),maxLoad:round(maxLoad),axes,phases:[...phases]};
  return {core,hands:h,city,result};
}

if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)) {
  const opts={};
  for(const arg of process.argv.slice(2)){
    const [key,value]=arg.slice(2).split('=');
    opts[key]=value===undefined?true:key==='json'?value:Number(value);
  }
  const runs=opts.all ? [
    {},{lead:.3,step:.05},{lead:1.2,step:.05},{keys:true},{keys:true,lead:.3},{keys:true,lead:1.2},
    {delay:.8,cadence:10,step:.05,upset:true},{keys:true,upset:true,cadence:10},{wait:-1.5},{wait:15},
    {noInput:true,limit:95},{wrong:true,limit:110},
  ] : [{}];
  const results=[];
  for(const scenario of runs) {
    const {core,hands,result}=await start({...opts,...scenario});
    results.push(result);
    console.log(JSON.stringify(result));
    if(opts.verbose) console.log({s:core.s,hands,fd:core.fdo,tv:core.tv});
    if(opts.all && !scenario.noInput && !scenario.wrong) {
      assert.equal(result.status,'orbit');
      assert.equal(result.saves + result.takes,0);
      assert(result.peri>490000 && result.apo<510000 && result.fuel>4000);
      assert(result.minRange>5400 && Math.hypot(...result.relV)<15);
      assert(scenario.wait>10 ? result.range>100000 : result.range<50000);
    }
    if(scenario.noInput) assert(!result.lift && !result.rollAt && result.status!=='orbit');
    if(scenario.wrong) assert(result.status!=='orbit' && result.maxBank>50);
  }
  if(opts.json) writeFileSync(opts.json,JSON.stringify({plain:!!opts.plain,results},null,2)+'\n',{flag:'wx'});
}
