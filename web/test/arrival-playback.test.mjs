// Pure playback logic plus independent listener geometry. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ArrivalClock,closestPass,directionTo,distanceToStand} from '../src/arrival-playback.js';
import {RF,viewAxes} from '../src/walk-math.js';
import {add,scale} from '../src/frames.js';
const track={duration:300,touch:294,
  read(t){return {at:[(t-18.45)*40,0,4870],onDeck:t>=294,speed:40};}};

test('arrival clock uses touchdown and the available span, never invents a padded start',()=>{
  const c=new ArrivalClock();
  c.select(track);assert.equal(c.time,234);assert(!c.playing);
  c.arrival(30);assert.equal(c.time,264);assert(c.playing);
  c.arrival(300);assert.equal(c.time,0);
  c.select({...track,duration:12.02,touch:10});assert.equal(c.time,0);
  c.play();assert(c.playing);c.seek=false;c.step(1/20);assert.equal(c.time,.05);
  c.scrub(7.86);c.seek=false;c.step(.1);
  assert.equal(c.time,7.86);assert(c.paused);
  c.play();c.step(.1);assert(Math.abs(c.time-7.96)<1e-10);
  c.scrub(-1);assert.equal(c.time,0);
  c.scrub(45);assert(c.pose&&c.paused);
  c.play();assert(!c.paused);assert.equal(c.time,0);
  c.select(null);assert(!c.playing&&!c.pose);
});

test('the same trajectory has different closest approaches at two windows',()=>{
  const a=closestPass(track,[0,0,4990]),b=closestPass(track,[1300,0,4990]);
  assert(Math.abs(a-18.45)<.01);assert(Math.abs(b-50.95)<.01);
  const c=new ArrivalClock();c.select(track);assert(c.closest([0,0,4990]));
  assert(Math.abs(c.time+12-a)<.01);assert.equal(c.mode,'pass');
  assert.equal(closestPass({...track,read:()=>({onDeck:true})},[0,0,0]),null);
});

test('look at a ship from either side of the seam, at any local pitch and heading',()=>{
  for(const th of [0,.56,1.8,Math.PI,-.0001])for(const heading of [-3,.2,2.85]){
    const f=viewAxes(th,heading,.62),p=[2,0,4800];
    const d=directionTo(p,add(p,scale(f.fwd,73)),th,heading+.1);
    assert(Math.abs(d.range-73)<1e-7);assert(Math.abs(d.pitch-.62)<1e-6);
    assert(Math.abs(d.bearing+18/Math.PI)<1e-6);
  }
  assert(Math.abs(distanceToStand({craft:true,s:2*Math.PI*RF-4,c:0,craftS:2,craftC:0})-6)<1e-6);
  assert.equal(distanceToStand({craft:false}),Infinity);
});

test('a finished recording returns the model while the last wave can still propagate',()=>{
  const c=new ArrivalClock();c.select(track);c.cue(299.94);c.seek=false;
  c.step(.12);assert(c.end&&!c.pose);assert(c.at>300);
  c.step(.1);assert(Math.abs(c.at-300.16)<1e-8);assert.equal(c.time,300);
  c.stop();assert(!c.end&&!c.playing&&!c.pose);
});
