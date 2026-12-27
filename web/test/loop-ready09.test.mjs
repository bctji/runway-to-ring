// Gate and authority tests. No rendering or flight builds. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {LoopPractice,RELEASE_DEGREES} from '../src/loop-practice.js';
import {AUTO,SAS} from '../src/core.js';

function exercise(repeat=false){
  const core={
    s:{auto:AUTO.off,sas:SAS.hold,crashed:0,t:1210,prop:2200},
    deck:{height:repeat?74:59,vertical:0,along:-32},
    guard:{on:1,flying:0}, tv:{hands:1,on:0,flying:0},
    ringAir:{inside:1,pitch:22,bank:0},m:{_oc_loop_active:()=>1}
  };
  const input={hands:{pitch:0,roll:0,yaw:0,throttle:1},commands:[]};
  return {core,input,cityGuard:{hit:null,active:false},loopPractice:new LoopPractice(core,repeat)};
}
for(const repeat of [false,true]){
  const title=repeat?'Repeated loops':'Single loop';
  test(title+' waits for deliberate pull AND the original entry power',()=>{
    const ctx=exercise(repeat),lesson=ctx.loopPractice,h=ctx.input.hands;
    const power=repeat?.95:.99;
    const s=structuredClone(ctx.core.s);
    for (const pitch of [0,.01,-.1,-.25,.5,.94999]){
      h.pitch=pitch;
      lesson.poll(ctx);
      assert.equal(lesson.waiting(ctx),true);
      assert.equal(h.pitch,pitch);
    }
    h.pitch=1;h.throttle=power-.00001;
    assert.equal(lesson.waiting(ctx),true);
    assert.match(lesson.status(ctx).hint,/full power/i);
    h.pitch=.95;h.throttle=power;
    assert.equal(lesson.waiting(ctx),false);
    assert.equal(lesson.aborted,false);
    h.pitch=0;lesson.poll(ctx);assert.equal(lesson.waiting(ctx),false);
    assert.equal(h.throttle,power);assert.deepEqual(ctx.core.s,s);
    assert.deepEqual(ctx.input.commands,[]);
    lesson.dispose();
  });
  test(title+' preserves deliberate push, roll or yaw in either direction',()=>{
    for(const [k,d] of [['pitch',-.2501],['roll',.3501],['roll',-.3501],['yaw',.3501],['yaw',-.3501]]){
      const c=exercise(repeat),h=c.input.hands;
      h.throttle=.35;h[k]=d;
      const before={...h};
      c.loopPractice.poll(c);
      assert(!c.loopPractice.waiting(c));assert(!c.loopPractice.aborted);
      assert.deepEqual(h,before);
    }
  });
  test(title+' withdraws when the pilot or the air law changes',()=>{
    for(const edit of [c=>c.core.s.auto=AUTO.crew,c=>c.core.s.sas=SAS.deck,c=>c.core.s.crashed=1,
      c=>c.core.tv.hands=2,c=>c.core.tv.on=1,c=>c.core.tv.flying=1,c=>c.core.guard.flying=1,
      c=>c.cityGuard.hit={},c=>c.cityGuard.active=true,c=>c.core.ringAir.inside=0]){
      const c=exercise(repeat);edit(c);
      const h={...c.input.hands};
      c.loopPractice.poll(c);
      assert(!c.loopPractice.waiting(c));assert(c.loopPractice.aborted);
      assert.equal(c.loopPractice.status(c),null);
      assert.deepEqual(c.input.hands,h);
      c.loopPractice.suspend();c.loopPractice.dispose();
    }
  });
}
test('a release cue never releases the pilot input',()=>{
  const c=exercise(),p=c.loopPractice;
  c.input.hands.pitch=1;p.waiting(c);
  p.down=true;p.path=RELEASE_DEGREES;
  assert.match(p.status(c).hint,/Release now/);
  assert.equal(c.input.hands.pitch,1);
});
