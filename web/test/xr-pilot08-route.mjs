// A delayed simulated Quest pilot. Drive two controller poses and buttons
// through XRFlight itself. No direct hand, position or vehicle state writes. MIT.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {seat,pose,press} from './xr-pilot08-fixture.mjs';
import {DT,AUTO} from '../src/core.js';
import {hasTrim} from '../src/xr-pilot08.js';
import {decodeArrival} from '../src/arrival-track.js';
import {FlightTape08} from '../src/flight-tape08.js';

const clip=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const move=(x,y,speed,dt)=>x+clip(y-x,-speed*dt,speed*dt);
const rnd=x=>Math.round(x*1000)/1000;

// Convert a desired normalized hand position to a wrist tilt or thumb angle.
// The low-pass response, pickups and dead zones remain in the game.
function raw(y,dead=.14,full=1){
  if(!y)return 0;
  let lo=0,hi=1;
  for(let i=0;i<16;++i){
    const t=(lo+hi)/2;
    if(t*(.48+.52*t*t)<Math.abs(y))lo=t;else hi=t;
  }
  return Math.sign(y)*(dead+(full-dead)*(lo+hi)/2);
}
function wrist(pitch,roll){
  const angle=x=>raw(x,2,28)*Math.PI/180;
  const x=Math.tan(angle(roll)), z=Math.tan(angle(pitch));
  const n=Math.hypot(x,1,z),w=Math.sqrt((1+1/n)/2);
  return [z/(2*n*w),0,-x/(2*n*w),w];
}
function thumb(device,x,y){
  const a=raw(x), b=raw(y), n=Math.max(1,Math.hypot(a,b));
  device.gamepad.axes=[0,0,a/n,b/n];
}

export async function run({systems=false,plain=false,lead=.6,delay=lead,wait=0,trace=0,negative=false,limit=4380,hz=50,regrip=0,sample=null}={}){
  assert(hz>=20 && hz<=144);
  const dt=1/hz;
  const releaseFrames=Math.max(1,Math.round(regrip*hz));
  const flight=await seat({plain});
  const {core:c,city,ctx,hands:h,xr,left,right,direct:d,select,commands,read}=flight;
  const s=c.s;
  let saved;
  ctx.blackbox=c.recorder=new FlightTape08(ctx,b=>{saved=b});
  d.lead=lead;
  select('guide-start');
  if(systems)assert(c.equip());
  assert(d.active&&d.ready&&xr.menu&&!d.demo&&s.onGround&&h.brake&&s.t===0);
  select('resume');
  assert(!d.ready && !xr.menu && !d.demo);
  const j=d.j,q=[],changes=[],lag=Math.round(delay*hz);
  let leftWait=0,rightWait=0,steps=0,reading=0,frames=0,dp=0,dr=0;
  let stage='',aim={...h},user={...h},action=0,anchor=null,leftHeld=false,z=0,base=0,prevTrim=false;
  let fineTime=0,travel=0,maxRadius=0,grabCount=0,highestBank=0;
  for(let i=0;i<limit*hz;i++){
    const cue=d.cue;
    if(j.fail||j.finished||s.crashed||city.hit)break;
    assert(!d.everDemo && !d.demo && !d.follower);
    assert.equal(s.auto,AUTO.off);
    assert.equal(c.guard.on,1);
    assert(!city.active&&!c.guard.flying);
    assert(Math.abs(s.t-steps*DT)<1e-7);
    assert(cue && cue.valid && cue.t===s.t);
    if(stage!==j.phase){
      changes.push({stage:j.phase,t:rnd(s.t),range:rnd(s.ringRange),height:rnd(c.deck.height)});
      stage=j.phase;q.length=0;aim={...h};user={...h};action=0;
      console.log(changes.at(-1));
    }
    if(i>=Math.round(reading*hz/10)){
      q.push({at:i+lag,action:cue.action||0,aim:{...cue.aim}});
      reading++;
    }
    if(q.length&&q[0].at<=i){
      const next=q.shift();
      aim=next.aim;action=next.action;
    }
    if(negative || wait && s.t<20+wait)aim={...h};
    for(const k of ['pitch','roll','yaw','tx','ty','tz','throttle']){
      user[k]=move(user[k],Math.round(aim[k]*100)/100,k==='throttle'?.6:1.6,dt);
    }

    // Each mode selection and switch needs a fresh physical button press.
    let aL=-1,aR=-1;
    if(action && !j.armed && !right.gamepad.buttons[4].pressed)aR=4;
    else if(!!aim.gear!==!!h.gear && !left.gamepad.buttons[4].pressed)aL=4;
    else if(!!aim.brake!==!!h.brake && !left.gamepad.buttons[3].pressed)aL=3;
    else if(!aim.throttle && h.throttle>0 && !right.gamepad.buttons[3].pressed)aR=3;

    const trim=hasTrim(c),reset=prevTrim!==trim;
    prevTrim=trim;
    const fine=trim || stage==='launch' && s.alt>70000 && s.alt<475000;
    if(aR===3)user.throttle=0;
    if(reset || aR===3 || leftHeld && Math.abs(user.throttle-base)>(trim?.155:1.01))
      leftWait=releaseFrames;
    if(leftWait){
      leftHeld=false;
      z-=z/leftWait--;
      user.throttle=aR===3?0:h.throttle;
    }else{
      if(!leftHeld){
        leftHeld=true;base=h.throttle;user.throttle=base;
      }
      z=(base-user.throttle)*(trim?1:.2);
    }
    left.gripSpace=pose(-.25,-.3,-.26+z);
    travel=Math.max(travel,Math.abs(z));
    press(left,aL,leftHeld?1:-1,leftHeld&&trim?0:-1);
    thumb(left,user.ty,-user.tx);

    // Pick up the trim at its present value. Move one fifth as far per
    // degree on fine grabs. Release and re-grab before reaching the stop.
    if(reset || (anchor && (anchor.fine!==fine || (trim &&
       Math.max(Math.abs(anchor.p-user.pitch),Math.abs(anchor.r-user.roll))>.18))))
      rightWait=releaseFrames;
    const gain=fine?.2:1;
    if(rightWait){
      anchor=null;
      dp-=dp/rightWait;dr-=dr/rightWait--;
      if(regrip){user.pitch=trim?h.pitch:0;user.roll=trim?h.roll:0;}
    }else if(!anchor){
      anchor={p:trim?h.pitch:0,r:trim?h.roll:0,fine};grabCount++;dp=dr=0;
    }else{
      dp=(user.pitch-anchor.p)/gain;dr=(user.roll-anchor.r)/gain;
    }
    maxRadius=Math.max(maxRadius,Math.hypot(dp,dr));
    right.gripSpace=pose(.25,-.3,-.26,wrist(dp,dr));
    press(right,aR,anchor?1:-1,fine?0:-1);
    thumb(right,user.yaw/gain,user.tz);
    sample?.buttons?.(flight,dt);
    read(dt*1000);
    sample?.camera?.(flight,dt);
    frames++;
    if(xr.user.fineR)fineTime+=dt;
    highestBank=Math.max(highestBank,Math.abs(s.roll));
    if(trace && i%trace===0)console.log([s.t,stage,s.alt,s.vs,s.roll,h.roll,h.pitch,h.throttle,h.yaw,s.ringRange,c.deck.height,c.deck.sectorS,c.deck.c].map(v=>typeof v==='number'?rnd(v):v).join(' '));
    assert(!xr.menu&&ctx.state.warp===1);
    const n=Math.floor((i+1)*50/hz+1e-7)-steps;
    d.step(ctx,n);steps+=n;
  }
  const deck=c.deck;
  if(!negative && j.finished){
    assert(saved&&saved.cause==='Parked'&&saved.last-saved.first===15000);
    const w=saved.fields.length,owner=saved.fields.indexOf('owner'),device=saved.fields.indexOf('device');
    for(let n=0;n<saved.samples.length;n+=w){
      assert.equal(saved.samples[n+device],1);assert.equal(saved.samples[n+owner],0);
    }
    assert(saved.events.some(e=>e.type==='Touchdown'));
    const observed=decodeArrival(saved);
    assert(observed,'The parked approach needs a playable on-foot history');
    console.log('Observer',JSON.stringify({duration:observed.duration,touch:observed.touch,
      width:saved.motion.width,first:observed.first,last:observed.last}));
    assert.equal(observed.duration,300);
    assert(observed.touch>260&&observed.touch<=300);
    for(const at of [0,15,75,130,224,observed.touch,300]){
      const f=observed.read(at);
      assert([...f.at,...f.fwd,...f.up,...f.right].every(Number.isFinite));
    }
    assert(observed.read(300).onDeck);
  }
  if(systems&&j.finished){
    assert(c.systems&&c.systems.legs.every(g=>g.locked)&&saved?.systems);
    assert.equal(c.systems.tick,Math.round(c.s.t*50));
  }
  const summary={
    systems:systems?{fault:c.systems?.fault,source:c.systems?.source}:undefined,plain,lead,delay,wait,negative,hz,frames,regrip,logged:c.recorder.count,clip:saved?.cause,finished:j.finished,fail:j.fail,stage:j.phase,t:rnd(s.t),phaseChanges:changes,
    actions:commands.map(({id,pending})=>id==='guide-arm'?pending:id),
    gripCount:grabCount,fineSeconds:rnd(fineTime),railMetres:rnd(travel),maxStick:rnd(maxRadius),maxBank:rnd(highestBank),
    pilotOnly:!d.everDemo&&s.auto===AUTO.off,guard:c.guard.on,saves:c.guard.saves,takes:city.takes,
    crash:s.crashed,hit:!!city.hit,deck:deck.onDeck,pad:deck.tdPad+1,verdict:deck.tdVerdict,sink:rnd(deck.tdSink),
    drift:rnd(deck.tdDrift),offset:rnd(deck.tdOff),thrust:s.throttle,brake:h.brake,prop:rnd(s.prop),hash:c.hash(),
  };
  console.log(JSON.stringify(summary));
  return summary;
}

if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)){
  const opts={};
  for(const arg of process.argv.slice(2)){
    const [key,value]=arg.slice(2).split('=');
    opts[key]=value===undefined?true:Number(value);
  }
  if(opts.negative)opts.limit=95;
  const s=await run(opts);
  if(opts.negative){
    assert(!s.finished&&s.stage==='launch'&&s.thrust===0&&s.brake&&s.prop===30000);
  }else{
    assert.deepEqual(s.actions.filter(Number.isInteger),[2,3,6]);
    assert(s.finished && s.pilotOnly && !s.crash && !s.hit && s.guard && !s.saves && !s.takes);
    assert(s.deck && s.pad===2 && s.verdict===1 && s.thrust===0 && s.brake);
  }
}
