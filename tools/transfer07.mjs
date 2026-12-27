// Headless pilot. No controller is embedded in the game. Read the same
// controls shown on the windshield, hold them through the normal 50 Hz step.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {writeFileSync} from 'node:fs';
import {Input} from '../web/src/input.js';
import {start as depart} from './launch07.mjs';
import {vessel,start,built} from '../web/test/city-guard-flight.mjs';
import {Transfer07,transferFrame07,shapeTransferKeys,transferKeys} from '../web/src/transfer07.js';
import {DT,SAS,AUTO} from '../web/src/core.js';
import {SCENE} from '../web/src/scenes-cards.js';
import {GOAL} from '../web/src/fd-goal.js';

const round = v=>Math.round(v*1e3)/1e3;
const idle=()=>({pitch:0,roll:0,yaw:0,tx:0,ty:0,tz:0,gear:false,brake:0,throttle:0});

// Bench fixture only. Use the existing crew for the delayed runway departure.
// The hand-flown test instead uses launch07.mjs from zero on runway 17C.
async function bench({core,plain=false,wait=15,fast=0}) {
  core ??= await vessel(plain?resolve('build-web-core/orbit_core_plain.js'):built);
  start(core,fast?SCENE.orbit:SCENE.runway,1,1);
  const h = idle();
  core.auto(AUTO.off);
  if (fast) {
    core.controls({...h, throttle:.64});
    core.step(Math.round(fast/DT));
    core.controls(h);
    core.step(150);
  } else {
    core.controls({...h,brake:1,gear:true});
    core.step(Math.round((20+wait)/DT));
    core.auto(AUTO.crew);
    core.step(760/DT);
    core.auto(AUTO.off);
  }
  core.m._oc_fd_goal(GOAL.pad);
  core.sas(SAS.hold);
  return {core,hands:h};
}

function keyboard(h) {
  const old=globalThis.window;
  globalThis.window=new EventTarget();
  let input;
  try {input=new Input(new EventTarget());}
  finally {if(old) globalThis.window=old; else delete globalThis.window;}
  input.hands={...h};
  return (aim,update)=>{
    if(update) {
      const keys=new Set(transferKeys(aim,h));
      for (const key of input.held) if(!keys.has(key)) input.key({key,preventDefault(){}},false);
      for (const key of keys) if(!input.held.has(key)) input.key({key,preventDefault(){}},true);
    }
    const raw=input.hands;
    for(const cmd of input.poll(DT)){
      if(cmd==='cut') raw.throttle=0;
      else if(cmd==='gear') raw.gear=!raw.gear;
      else if(cmd==='brake') raw.brake=1-raw.brake;
      else throw Error('Unexpected command '+cmd);
    }
    Object.assign(h,shapeTransferKeys(raw,input.held));
    return Array.from(input.held).join(' ');
  };
}

export async function flyTransfer07({core,hands,city},opts={}) {
  const {lead=.6,delay=lead,cadence=5,step=.01,upset=0,trace=0,miss=0,limit=2550}=opts;
  const s=core.s, t0=s.t, initial=transferFrame07(s), prop=s.prop;
  const guide = new Transfer07(), q=[], events=[];
  const keys=opts.keys?keyboard(hands):null;
  let keyChanges=0, prevKeys='';
  let aim=idle(),status='timeout',out,low=initial.range,lastMode,changeAt;
  let previousU,previousA,maxAccel=0,maxXYZerr=0,maxVerr=0,replans=0;
  let maxPower=0,totalTurn=0,minPeri=s.peri,maxJerk=0;
  for (let tick=0;tick<=limit/DT;tick++) {
    assert.equal(s.auto,AUTO.off);
    assert.equal(s.sas,SAS.hold);
    assert.equal(core.guard.on,1);
    assert(!city?.hit && !city?.active && !core.guard.flying && !s.crashed,'pilot lost authority');
    assert(Math.abs(s.t-t0-DT*tick)<1e-6);
    const check=tick%250===0, hash=check&&core.hash(), before=check&&{...hands};
    out = guide.read(core,hands,lead);
    if (check) {
      assert.equal(core.hash(),hash);
      assert.deepEqual(hands,before);
      assert.deepEqual(guide.read(core,hands,lead),out);
    }
    if (!out.valid) {status=out.status;break;}
    low=Math.min(low,out.range);
    minPeri=Math.min(minPeri,s.peri);
    maxPower=Math.max(maxPower,s.throttle);
    totalTurn+=DT*Math.hypot(hands.pitch,hands.yaw);
    // Velocity in axes fixed among the stars. Compare the independent
    // unspinning calculation against the 07 core and difference it at 50 Hz.
    const {U,P}=out.debug;
    replans=Math.max(replans,out.debug.replans);
    if (core.m._oc_relative) {
      const r=core.m._oc_relative()/8;
      const now=core.m.HEAPF64.subarray(r,r+6);
      maxXYZerr=Math.max(maxXYZerr,Math.hypot(...P.map((x,i)=>x-now[i])));
      maxVerr=Math.max(maxVerr,Math.hypot(...U.map((v,i)=>v-now[i+3])));
      assert(maxXYZerr<1e-5 && maxVerr<1e-7,'relative frame disagreement');
    }
    if (previousU) {
      const a=U.map((u,i)=>(u-previousU[i])/DT);
      maxAccel=Math.max(maxAccel,Math.hypot(...a));
      if(previousA) maxJerk=Math.max(maxJerk,Math.hypot(...a.map((x,i)=>(x-previousA[i])/DT)));
      previousA=a;
    }
    previousU=U;
    if (trace && (tick%trace===0 || out.status!==lastMode)) {
      console.log([s.t-t0,out.phase,out.status,out.range,out.speed,out.debug.c,out.debug.dv1,
        out.debug.dv2,out.debug.angle,out.throttle,s.throttle,hands.pitch,hands.yaw,
        out.seconds].map(n=>typeof n==='number'?round(n):n).join(' '));
    }
    if (out.status!==lastMode) {
      events.push({t:round(s.t-t0),status:out.status,range:round(out.range),speed:round(out.speed)});
      lastMode=out.status;
    }
    if (out.ready) {
      assert.equal(s.throttle,0);
      assert.equal(hands.throttle,0);
      status='ready';break;
    }
    if (tick===Math.floor(limit/DT)) break;
    if (tick%cadence===0) q.push({aim:out.aim,at:tick+Math.round(delay/DT)});
    const update=q.length && tick>=q[0].at;
    if (update) aim=q.shift().aim;
    if (keys) {
      const held=keys(miss?idle():aim,update);
      keyChanges+=Number(prevKeys!==held);
      prevKeys=held;
    } else for (const key of ['pitch','yaw','roll','throttle']) {
      const target=miss ? 0 : step ? Math.round(aim[key]/step)*step : aim[key];
      const rate=(key==='throttle'?.6:1.6)*DT;
      hands[key]+=Math.max(-rate,Math.min(rate,target-hands[key]));
    }
    if(upset && s.throttle>.25) changeAt ??= tick;
    if (tick>=changeAt && tick<changeAt+Math.abs(upset)) hands.yaw = Math.sign(upset)*.4;
    if (!keys) { hands.gear=aim.gear; hands.brake=aim.brake; }
    core.controls(hands);
    if(city) city.step(core,hands,1); else core.step(1);
  }
  const end=transferFrame07(s);
  const result={status,lead,delay,cadence,step,upset,miss,time:round(s.t-t0),
    start:round(initial.range),startSpeed:round(initial.speed),low:round(low),
    range:round(end.range),c:round(end.c),speed:round(end.speed),orbitSpeed:round(end.orbitSpeed),
    p:end.p.map(round),vel:end.vel.map(round),P:end.P.map(round),U:end.U.map(round),
    minPeri:round(minPeri),burned:round(prop-s.prop),
    prop:round(s.prop),maxPower:round(maxPower),maxJerk:round(maxJerk),stick:round(totalTurn),saves:core.guard.saves,
    maxAccel:round(maxAccel),maxXYZerr:core.m._oc_relative?maxXYZerr:null,maxVerr:core.m._oc_relative?maxVerr:null,
    replans,keyChanges,cityTakes:city?.takes,hash:core.hash(),events};
  return {core,hands,city,result};
}

export async function transfer07(opts={}) {
  const state=opts.bench ? await bench(opts) :
    await depart({...opts,limit:opts.launchLimit,upset:opts.launchUpset,trace:opts.launchTrace});
  if (state.result?.status && state.result.status!=='orbit') throw Error(JSON.stringify(state.result));
  const run=await flyTransfer07(state,opts);
  run.result.departure=state.result;
  return run;
}

if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)) {
  const opts={};
  for(const arg of process.argv.slice(2)) {
    const [key,value]=arg.slice(2).split('=');
    opts[key]=value===undefined?true:key==='json'?value:Number(value);
  }
  const {result}=await transfer07(opts);
  if (opts.json) writeFileSync(opts.json,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify(result));
  if (!opts.miss) assert.equal(result.status,'ready');
}
