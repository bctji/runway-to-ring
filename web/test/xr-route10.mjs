// Same delayed simulated pilot as Edition 08, now holding Y in flight.
// Follow the camera through all reference changes. The comparison flight
// runs without a switch and must arrive with identical flight authority.
import assert from 'node:assert/strict';
import {run} from './xr-pilot08-route.mjs';
import {XRChase10} from '../src/xr-chase10.js';
import {bodyAxes, RE, unit, dot, length, sub, add} from '../src/frames.js';
import {placeOf} from '../src/replay.js';

const plain=process.argv.includes('--plain');
const rate=Number(process.argv.find(s=>s.startsWith('--hz='))?.slice(5)||50);
const options={plain,systems:process.argv.includes('--systems'),hz:rate,lead:.6,delay:.6,regrip:rate===72?.25:0};
const baseline=await run(options);
const mount=new XRChase10(),shots=[],seen=new Set();
const change=(a,b)=>Math.acos(Math.min(1,Math.max(-1,dot(a,b))))*180/Math.PI;
let before=null,view='cockpit',maxTurn=0,maxUp=0,closest=Infinity,farthest=0;
let next=3,last=-2;
const sample={
  buttons({left,core:c}){
    // Let the simulated pilot handle the flight. Y alone changes camera.
    const t=c.s.t;
    if(t>=next){last=t;next=t+(t<1500?197:34);}
    left.gamepad.buttons[5].pressed=t-last<.84;
  },
  camera({ctx,core:c,xr,direct},dt){
    const s=c.s,P=placeOf(s);
    const axes=bodyAxes([s.qw,s.qx,s.qy,s.qz]);
    const v=mount.pose(ctx,axes,P,unit(add(P,[0,0,RE])),dt);
    const dir=unit(sub(v.target,v.eye)),d=length(sub(v.eye,P));
    assert([...v.eye,...dir,...v.up].every(Number.isFinite));
    assert(Math.abs(dot(v.up,dir))<1e-6);
    assert.equal(ctx.state.view,xr.liveView==='chase'?0:1);
    assert(!xr.menu&&!xr.review.active);
    if(before){
      const angle=change(dir,before.dir),tilt=change(v.up,before.up);
      if(angle>maxTurn)maxTurn=angle;
      if(tilt>maxUp)maxUp=tilt;
      assert(angle<1.5&&tilt<1.5,JSON.stringify({t:s.t,angle,tilt,d,stage:direct.j.phase}));
    }
    closest=Math.min(d,closest);farthest=Math.max(d,farthest);
    if(view!==xr.liveView){
      view=xr.liveView;shots.push([s.t,view,direct.j.phase]);
    }
    if(view==='chase')seen.add(direct.j.phase);
    before={dir,up:v.up};
  }
};
const switched=await run({...options,sample});
console.log(JSON.stringify({rate,plain,switches:shots.length,seen:[...seen],maxTurn,maxUp,closest,farthest,hash:switched.hash,offset:switched.offset}));
assert.deepEqual(switched,baseline);
assert(switched.finished&&switched.pad===2&&switched.deck&&switched.verdict===1&&switched.pilotOnly);
assert(switched.guard&&!switched.saves&&!switched.takes&&!switched.crash&&!switched.hit);
assert(closest>=30&&farthest<60);
assert(shots.length>=15 && ['launch','intercept','sweep','final'].every(k=>seen.has(k)));
console.log('PASS identical controller route and stable live exterior');
