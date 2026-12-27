// Play the release through the same two simulated controllers used by
// headset09.mjs. Only the inputs and headset poses are synthetic. MIT.
import assert from 'node:assert/strict';

export async function liveView10({p,step,loaded,point,press,tap,wait,B,shot,frozen}){
  const read=()=>p.evaluate(()=>{
    const {ctx,core,state,craft}=orbitSketch,x=ctx.xr,a=x.viewAxes;
    const {sub,length,unit,dot}=ctx.frames;
    const gaze=unit(sub(ctx.P,ctx.cam));
    const dir=ctx.camera.matrixWorld.elements;
    return {view:x.liveView,index:state.view,t:core.s.t,paused:x.menu,
      mode:x.panel.mode,owner:x.panel.snapshot?.owner,armed:core.guard.on,
      hand:ctx.input.hands,held:x.user?.gripL&&x.user?.gripR,auto:core.s.auto,
      heading:core.s.hdg,distance:length(sub(ctx.P,ctx.cam)),hull:craft.group.visible,
      match:a&&dot(a.fwd,[-dir[8],dir[10],-dir[9]]),aligned:a&&dot(gaze,a.fwd),
      label:x.panel.snapshot?.live?.name,from:x.review.mode,
      poseSamples:ctx.blackbox.tape.count,sights:x.panel.snapshot?.sights};
  });
  const assertView=async(view,paused=false)=>{
    const v=await read();
    assert.equal(v.view,view);assert.equal(v.index,view==='chase'?0:1);
    assert.equal(v.paused,paused);assert.equal(v.from,'off');
    if(view==='chase'){
      assert(v.distance>26&&v.distance<60&&v.hull&&v.match>.99999&&v.aligned>.99,JSON.stringify(v));
    }else assert(v.distance<19&&v.match===null);
    return v;
  };
  const hold=async(view,label)=>{
    const old=await read();
    await step(()=>rig.L.gamepad.buttons[5].pressed=true,2);
    await wait(want=>orbitSketch.ctx.xr.liveView===want&&orbitSketch.ctx.xr.viewHold===0&&!orbitSketch.ctx.xr.menu,view);
    await step(()=>{},4);
    const v=await assertView(view);
    assert(v.t>old.t && v.auto===old.auto && v.armed===old.armed);
    await step(()=>rig.L.gamepad.buttons[5].pressed=false);
    await assertView(view);
    await shot(label);
    console.log(label,JSON.stringify(v));
    return v;
  };
  await assertView('cockpit',true);
  const initial=await frozen();
  await point('live-view');await assertView('chase',true);
  assert.deepEqual(await frozen(),initial);
  await shot('chase-menu');
  await point('scene-approach');await loaded();
  await assertView('chase',true);
  await B();await step();await shot('ring-outside');
  await hold('cockpit','ring-inside');
  await hold('chase','ring-chase');
  await step(()=>{rig.heading=.32;rig.lean=.06;});
  await assertView('chase');await shot('ring-look');
  await step(()=>{rig.heading=0;rig.lean=0;});
  await B();const keep=await frozen();
  await point('black-box');await tap('clip-0');
  await wait(()=>orbitSketch.ctx.xr.panel.mode==='film');
  await press('L',4);await B();
  await assertView('chase',true);assert.deepEqual(await frozen(),keep);
  await point('live-view');await point('guide-start');await loaded();
  await assertView('cockpit',true);
  await B();await step(()=>{rig.L.gamepad.buttons[1].pressed=rig.R.gamepad.buttons[1].pressed=true;},2);
  const v=await hold('chase','guide-chase');
  assert(v.held&&v.armed&&v.owner==='PILOT'&&!v.auto&&v.sights?.nose&&v.label==='Chase');
  await step(()=>{rig.L.gripSpace.position.z-=.025;rig.R.gripSpace.orientation={x:.15,y:0,z:0,w:Math.sqrt(1-.15*.15)};},3);
  const stick=await read();
  assert(stick.held&&stick.hand.throttle>.02&&stick.hand.pitch>.1);
  await step(()=>{rig.L.gamepad.buttons[1].pressed=rig.R.gamepad.buttons[1].pressed=false;});
  // Keep a tap to two XR frames even if the test driver is busy.
  // Waiting for a round trip through the browser can hold Y for 550 ms.
  await p.evaluate(async()=>{
    const key=rig.L.gamepad.buttons[5],frame=()=>new Promise(r=>requestAnimationFrame(r));
    key.pressed=true;await frame();await frame();key.pressed=false;await frame();
  });
  await step();
  await assertView('chase',true);
  await point('guide-orbit');await loaded();await B();
  const orb=await assertView('chase');
  assert(!orb.auto&&orb.owner==='PILOT');
  await shot('orbit');
  await step(()=>rig.L.gamepad.buttons[5].pressed=true,3);
  await step(()=>rig.loss=rig.L.gripSpace);
  await step(()=>rig.loss=null);
  await assertView('chase',true);
  await step(()=>rig.L.gamepad.buttons[5].pressed=false);
  await point('live-view');await assertView('cockpit',true);
  console.log('PASS live VR camera, stereo direction, grip authority, guidance, tracking and replay isolation');
}
