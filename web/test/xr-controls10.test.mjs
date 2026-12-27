// Independent Web 10 authority checks. Drive XRFlight only through observed
// device poses, button edges and panel rays. No WebGL context or WebXR device.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { AUTO, DT, SAS } from '../src/core.js';
import { FlightStore08 } from '../src/flight-store08.js';
import { CraftDepth } from '../src/fx-volume.js';
import { Plumes } from '../src/fx-plume.js';
import { Player } from '../src/cinema.js';
import { idle07, Journey07 } from '../src/journey07.js';
import { Pilot07 } from '../src/manual07.js';
import { handsFor } from '../src/scenes-cards.js';
import { VR_MENU, seatOrigin } from '../src/xr-seat.js';
import { reviewPanel, reviewTargets } from '../src/xr-review-ui09.js';
import { aimAt, pose, press, rig, seat, source } from './xr-pilot08-fixture.mjs';

const trigger=0,grip=1,thumb=3,A=4,B=5,X=4,Y=5;
const close=(a,b,eps=1e-7)=>assert(Math.abs(a-b)<eps,a+' vs '+b);
const yaw=a=>[0,Math.sin(a/2),0,Math.cos(a/2)];
const nextTurn=()=>new Promise(resolve=>setImmediate(resolve));

function controls() {
  const hands={...idle07(),gear:true,brake:1};
  const core={s:{t:0,auto:AUTO.off,crashed:0,onGround:1,gear:1},
    guard:{on:1,flying:0},deck:{onDeck:0},tv:{hands:0},m:{_oc_form_active:()=>0}};
  const r=rig({core,city:{},hands});
  Object.assign(r.direct,{active:true,ready:true,hand:{...hands},j:new Journey07(),pilot:new Pilot07()});
  r.read();
  return {...r,hands,core};
}

function checkView(r,view,paused=false) {
  assert.equal(r.xr.liveView,view);
  assert.equal(r.ctx.state.view,view==='chase'?0:1);
  assert.equal(r.xr.menu,paused);
  assert.equal(r.ctx.state.warp,paused?0:1);
  assert(r.xr.viewHold>=0 && r.xr.viewHold<=1);
}

// Keep each inter-frame interval below the flight's stale-sample limit.
function elapse(r,ms) {
  while(ms>0){const dt=Math.min(100,ms);r.read(dt);ms-=dt;}
}

test('live Y waits for release to recenter, paused Y acts immediately, neither changes camera',()=>{
  const r=controls(),{xr,left,read,select}=r;
  checkView(r,'cockpit',true);
  const from={...xr.origin};
  select('resume');
  xr.pose=pose(.2,.1,-.1,yaw(.2));
  press(left,Y);read();
  checkView(r,'cockpit');assert.deepEqual(xr.origin,from);
  elapse(r,549);
  assert(xr.viewHold>.95);
  checkView(r,'cockpit');assert.deepEqual(xr.origin,from);
  xr.pose=pose(.31,.16,-.23,yaw(.4));
  press(left);read(.5);
  checkView(r,'cockpit',true);
  assert.deepEqual(xr.origin,seatOrigin(xr.pose.transform));
  assert.equal(xr.viewHold,0);
  read();
  xr.pose=pose(-.12,.08,.07,yaw(-.3));
  press(left,Y);read();
  assert.deepEqual(xr.origin,seatOrigin(xr.pose.transform));
  elapse(r,1200);
  checkView(r,'cockpit',true);
});

test('550 ms is inclusive, one hold gives one switch, and release can cross the deadline',()=>{
  const r=controls(),{xr,read,left,select,ctx}=r;
  select('resume');
  ctx.state.debt=.013;
  const from={...xr.origin};
  xr.pose=pose(.1,.02,-.1,yaw(.5));
  press(left,Y);read();
  elapse(r,549);checkView(r,'cockpit');
  read(1);checkView(r,'chase');
  elapse(r,1750);checkView(r,'chase');
  press(left);read();checkView(r,'chase');
  assert.equal(xr.viewHold,0);
  press(left,Y);read();elapse(r,540);
  press(left);read(20);checkView(r,'cockpit');
  assert.deepEqual(xr.origin,from);
  assert.equal(ctx.state.debt,.013);
});

test('the switch follows elapsed XR time at common refresh rates',()=>{
  for(const hz of [72,90,120]){
    const r=controls();r.select('resume');
    const dt=1000/hz;
    press(r.left,Y);r.read(dt);
    let transitions=0,prior=r.xr.liveView;
    for(let i=1;i<=2*hz;i++){
      r.read(dt);
      if(r.xr.liveView!==prior){
        transitions++;
        assert(i*dt>=550-1e-6 && i*dt<550+dt+1e-6);
        prior=r.xr.liveView;
      }
    }
    assert.equal(transitions,1);
    press(r.left);r.read(dt);checkView(r,'chase');
  }
});

test('the paused switch accepts either pointer, preserves standby and ignores a held trigger',()=>{
  assert.equal(VR_MENU[28][0],'black-box');
  assert.equal(VR_MENU[29][0],'live-view');
  const r=controls(), {left,right,read,ctx,direct:d}=r;
  const before={...ctx.input.hands};
  for(const [device,view] of [[left,'chase'],[right,'cockpit']]){
    aimAt(device,'live-view');read();
    assert.equal(r.xr[device.handedness].hit.index,29);
    press(device,trigger);read();checkView(r,view,true);
    elapse(r,900);checkView(r,view,true);
    assert(d.ready && !d.demo);
    assert.deepEqual(ctx.input.hands,before);
    press(device);read();
  }
  r.select('live-view');r.select('resume');checkView(r,'chase');
  r.tap(right,B);checkView(r,'chase',true);
  r.tap(left,Y);checkView(r,'chase',true);
  r.select('resume');checkView(r,'chase');
  assert.deepEqual(r.commands.map(x=>x.id),['guide-go']);
});

test('B cancels a pending Y, including the frame on which the hold would mature',()=>{
  const r=controls();
  r.select('resume');
  press(r.left,Y);r.read();elapse(r,530);
  press(r.right,B);r.read(20);
  checkView(r,'cockpit',true);assert.equal(r.xr.viewHold,0);
  press(r.right);r.read();r.tap(r.right,B);
  checkView(r,'cockpit');
  elapse(r,750);press(r.left);r.read();
  checkView(r,'cockpit');
});

test('tracking interruption and controller swaps cannot replay a stale Y after resuming',()=>{
  for(const failure of ['lost left','lost right','replacement','gap','duplicate poll','lost focus']){
    const r=controls();
    r.select('resume');press(r.left,Y);r.read();elapse(r,400);
    assert(r.xr.viewHold>0);
    if(failure==='gap')r.read(501);
    else if(failure==='duplicate poll')r.xr.poll(DT);
    else if(failure==='lost focus')r.xr.reset('Visibility lost');
    else if(failure==='replacement'){
      r.left=source('left');press(r.left,Y);
      r.frame.session.inputSources[0]=r.left;r.read();
    }else{
      const hand=failure==='lost left'?r.left:r.right;
      hand.gripSpace.lost=true;r.read();hand.gripSpace.lost=false;
    }
    checkView(r,'cockpit',true);assert.equal(r.xr.viewHold,0,failure);
    r.read();elapse(r,650);
    r.tap(r.right,B);checkView(r,'cockpit');
    elapse(r,850);press(r.left);r.read();checkView(r,'cockpit');
    press(r.left,Y);r.read();elapse(r,560);checkView(r,'chase');
    assert(!r.direct.demo && !r.direct.j.armed);
  }
});

test('a camera hold neither starts nor ends the demo, and A retains the actual takeover',()=>{
  const r=controls();
  r.select('guide-watch');r.select('resume');
  assert(r.direct.demo && r.direct.follower);
  const actor=r.direct.follower;
  press(r.left,Y);r.read();elapse(r,550);checkView(r,'chase');
  assert.equal(r.direct.follower,actor);
  assert(r.direct.demo && r.direct.slow(r.ctx)===1);
  r.tap(r.right,A);
  assert(!r.direct.demo && !r.direct.follower);
  press(r.left);r.read();checkView(r,'chase');
  assert.deepEqual(r.commands.map(x=>x.id),['guide-watch','guide-resume']);
});

test('a live switch leaves simultaneous X and thumb button edges available',()=>{
  const r=controls(),{left,right,read,hands,core}=r;
  core.s.onGround=0;
  r.select('resume');
  press(left,Y);read();elapse(r,540);
  press(left,Y,X);read(10);checkView(r,'chase');
  assert(!hands.gear);
  press(left,Y,thumb);read();assert.equal(hands.brake,0);
  press(left,Y,grip);read();left.gripSpace=pose(-.2,-.24,-.38);read();
  assert(hands.throttle>.4);
  press(right,thumb);read();
  assert.equal(hands.throttle,0);checkView(r,'chase');
  assert.deepEqual(r.commands.map(c=>c.id),['guide-go','gear','brake','cut']);
});

test('crew flight and guard recovery remain in charge across a live camera switch',()=>{
  for(const owner of ['crew','guard','city']){
    const r=controls();
    r.direct.active=false;
    if(owner==='crew')r.core.s.auto=AUTO.crew;
    if(owner==='guard')r.core.guard.flying=1;
    if(owner==='city')r.ctx.cityGuard.active=true;
    const before=structuredClone({s:r.core.s,guard:r.core.guard,city:r.ctx.cityGuard});
    r.select('resume');
    press(r.left,grip,Y);press(r.right,grip);
    r.read();r.left.gripSpace=pose(0,0,-.4);elapse(r,600);
    checkView(r,'chase');
    assert(!r.xr.user.gripL && !r.xr.user.gripR);
    assert.deepEqual({s:r.core.s,guard:r.core.guard,city:r.ctx.cityGuard},before);
    assert.equal(r.commands.length,0);
  }
});

test('scene changes and retry keep the headset camera, parked on standby',async()=>{
  const r=await seat();
  r.select('live-view');
  for(const id of ['guide-start','guide-orbit','reset','scene-orbit','scene-approach','scene-deck','guide-start']){
    r.select(id);checkView(r,'chase',true);
    if(id.startsWith('scene-'))assert(!r.direct.active);
    else assert(r.direct.ready && !r.direct.demo);
    const hash=r.core.hash(), t=r.core.s.t;
    elapse(r,700);
    assert.equal(r.core.hash(),hash);
    assert.equal(r.core.s.t,t);
  }
  r.select('resume');checkView(r,'chase');
});

test('exit discards a partial hold and restores the desktop cockpit without resuming',()=>{
  const r=controls(),{xr,ctx}=r;
  r.select('live-view');r.select('resume');
  press(r.left,Y);r.read();elapse(r,400);
  assert(xr.viewHold>0);
  let exits=0;
  xr.button={};ctx.ring={};xr.hooks.exit=()=>exits++;
  const token=xr.session={};xr.finish(token);xr.finish(token);
  assert.equal(exits,1);assert(!xr.active);assert.equal(xr.viewHold,0);
  checkView(r,'cockpit',true);
});

test('physical stereo and head movement compose with each mount, leaving the seat controls fixed',()=>{
  const r=controls(),{ctx,xr}=r;
  r.select('resume');
  const head=new THREE.Quaternion().fromArray(yaw(.44));
  const center=new THREE.Vector3(.11,-.03,.05);
  const views=[-1,1].map(side=>{
    const offset=new THREE.Vector3(.033*side,0,0).applyQuaternion(head).add(center);
    const projection=new THREE.PerspectiveCamera(85,1,.04,1e8).projectionMatrix.toArray();
    projection[8]=.032*side;
    projection[9]=-.014;
    return {...pose(...offset.toArray(),head.toArray()),side,projectionMatrix:projection};
  });
  const mount=new THREE.PerspectiveCamera(),world={},huds={};
  const samples=[], prior={}, restored=[];
  ctx.earth={};ctx.ring={};
  ctx.renderer={
    getRenderTarget:()=>prior,setRenderTarget:t=>restored.push(t),
    setRenderTargetFramebuffer(){},clear(){},clearDepth(){},
    render(scene,eye){
      samples.push({scene,p:eye.position.clone(),q:eye.quaternion.clone(),projection:eye.projectionMatrix.toArray()});
    },
  };
  xr.layer={framebuffer:{},getViewport:v=>({x:v.side<0?0:640,y:0,width:640,height:640})};
  xr.target={viewport:new THREE.Vector4(),scissor:new THREE.Vector4()};
  xr.panel={scene:huds,draw(){}};
  xr.pose={...pose(...center.toArray(),head.toArray()),views};
  press(r.left,grip);press(r.right,grip);r.read();
  r.right.gripSpace=pose(.25,-.28,-.29,[.12,0,0,Math.sqrt(1-.12**2)]);
  r.left.gripSpace=pose(-.25,-.28,-.34);elapse(r,350);
  for(const name of ['cockpit','chase']){
    if(name==='chase'){press(r.left,grip,Y);r.read();elapse(r,560);}
    checkView(r,name);
    const saved={...r.hands};
    assert(saved.pitch>0 && saved.throttle>0);
    mount.quaternion.setFromEuler(new THREE.Euler(.17,name==='chase'?-.51:.17,.16));
    mount.updateMatrixWorld(true);
    samples.length=0;
    xr.draw(world,[],mount,0);
    assert.deepEqual(samples.map(a=>a.scene===world),[true,false,true,false]);
    assert.equal(restored.at(-1),prior);
    for(let i=0;i<2;i++){
      const worldEye=samples[i*2],seatEye=samples[2*i+1],v=views[i];
      const position=new THREE.Vector3().copy(v.transform.position);
      close(seatEye.p.distanceTo(position),0);
      close(worldEye.p.distanceTo(position.clone().applyQuaternion(mount.quaternion)),0);
      close(Math.abs(seatEye.q.dot(head)),1);
      close(Math.abs(worldEye.q.dot(mount.quaternion.clone().multiply(head))),1);
      for(const rendered of [worldEye,seatEye]){
        close(rendered.projection[8],v.projectionMatrix[8]);
        close(rendered.projection[9],v.projectionMatrix[9]);
      }
    }
    close(samples[0].p.distanceTo(samples[2].p),.066);
    close(samples[1].p.distanceTo(samples[3].p),.066);
    assert.deepEqual(r.hands,saved);
  }
});

test('stereo jet depth uses each physical eye and restores its framebuffer, even on a failed pass',t=>{
  const r=controls(),{xr,ctx}=r;
  r.select('live-view');r.select('resume');checkView(r,'chase');
  const depth=new CraftDepth(),plumes=new Plumes(5,depth);
  const mesh=new THREE.Mesh(),group=new THREE.Group();
  const skin=mesh.material,hook=mesh.onBeforeRender;
  group.add(mesh);group.position.set(3,-4,-41);
  t.after(()=>{depth.dispose();plumes.dispose();mesh.geometry.dispose();skin.dispose();});
  ctx.fx={eyeDepth:true,depth};
  ctx.craft={group,mesh};
  ctx.ring={};ctx.earth={};
  assert(depth.material.userData.must);
  for(const key of ['uPicture','uOrigin','uCraftDepth','uCraftRange','uCraftOn'])
    assert.equal(plumes.uniforms[key],depth.uniforms[key],key);

  const ports=[{x:13,y:22,width:641,height:673},{x:660,y:31,width:640,height:661}];
  const camera=new THREE.PerspectiveCamera();
  camera.quaternion.setFromEuler(new THREE.Euler(-.31,1.02,.11));
  const views=ports.map((port,i)=>{
    const side=i===0?-1:1;
    const lens=new THREE.PerspectiveCamera(86,port.width/port.height,.04,1e8);
    const matrix=lens.projectionMatrix.toArray();
    matrix[0]*=1+.012*side;
    matrix[8]=side*.076;matrix[9]=-.043+.007*side;
    return {...pose(.06+side*.032,-.04,.07,yaw(-.23)),projectionMatrix:matrix,port};
  });
  xr.pose={...pose(.06,-.04,.07,yaw(-.23)),views};
  xr.layer={framebuffer:{},getViewport:v=>v.port};
  xr.target={viewport:new THREE.Vector4(),scissor:new THREE.Vector4()};
  const world={},near={},panel={},prior={},order=[],masks=[];
  xr.panel={scene:panel,draw(){}};
  let bound=prior,fail=false;
  const renderer=ctx.renderer={
    shadowMap:{autoUpdate:true},getRenderTarget:()=>bound,setRenderTarget:target=>{bound=target;},
    setRenderTargetFramebuffer(target,buffer){
      assert.equal(target,xr.target);assert.equal(buffer,xr.layer.framebuffer);
    },
    clear(){},clearDepth(){},
    render(scene,eye){
      if(scene===mesh){
        assert.equal(bound,depth.target);
        assert.equal(mesh.material,depth.material);
        assert.notEqual(mesh.onBeforeRender,hook);
        assert(!this.shadowMap.autoUpdate);
        if(fail)throw Error('simulated depth error');
        const i=masks.length%2,port=ports[i],projection=eye.projectionMatrix.elements;
        order.push('mask');
        masks.push({target:bound,p:eye.position.clone(),q:eye.quaternion.clone()});
        assert.equal(depth.uniforms.uCraftDepth.value,bound.depthTexture);
        assert.equal(depth.uniforms.uCraftOn.value,1);
        assert.deepEqual(depth.uniforms.uOrigin.value.toArray(),[port.x,port.y]);
        assert.deepEqual(depth.uniforms.uPicture.value.toArray(),[port.width,port.height]);
        assert.deepEqual(depth.uniforms.uCraftRange.value.toArray(),[eye.near,eye.far]);
        for(let k=0;k<16;k++)if(k!==10 && k!==14)
          close(projection[k],views[i].projectionMatrix[k]);
        const z=d=>(-d*projection[10]+projection[14])/d;
        close(z(eye.near),-1);close(z(eye.far),1);
        const product=new THREE.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.projectionMatrixInverse);
        product.elements.forEach((n,k)=>close(n,k%5===0?1:0));
        return;
      }
      const mask=masks.at(-1);
      const port=ports[(masks.length-1)%2];
      assert.equal(bound,xr.target);
      assert(this.shadowMap.autoUpdate);
      assert.equal(mesh.material,skin);
      assert.equal(mesh.onBeforeRender,hook);
      const coordinates=[port.x,port.y,port.width,port.height];
      assert.deepEqual(bound.viewport.toArray(),coordinates);
      assert.deepEqual(bound.scissor.toArray(),coordinates);
      order.push(scene===world?'far':scene===near?'near':'overlay');
      if(scene!==panel){
        close(mask.p.distanceTo(eye.position),0);
        close(Math.abs(mask.q.dot(eye.quaternion)),1);
      }
    },
  };
  const draw=()=>xr.draw(world,[{scene:near,near:.055,far:26000}],camera,100);
  draw();
  assert.deepEqual(order,['mask','far','near','overlay','mask','far','near','overlay']);
  assert.equal(masks[0].target,masks[1].target,'reuse the completed larger depth target');
  close(masks[0].p.distanceTo(masks[1].p),.064);
  assert.equal(bound,prior);
  fail=true;
  assert.throws(draw,/simulated depth error/);
  assert.equal(bound,prior);
  assert.equal(mesh.material,skin);
  assert.equal(mesh.onBeforeRender,hook);
  assert(renderer.shadowMap.autoUpdate);
  renderer.render=()=>{};
  depth.draw(renderer,ctx.craft,camera,1200,650);
  assert.deepEqual(depth.uniforms.uOrigin.value.toArray(),[0,0]);
  assert.deepEqual(depth.uniforms.uPicture.value.toArray(),[1200,650]);
  assert.equal(bound,prior);
});

function record(r) {
  const {ctx}=r;
  ctx.recordVisuals=true;
  ctx.cinema={prepare:(_,film)=>new Player(film),restore(){}};
  return ctx.blackbox=new FlightStore08(ctx,{mode:'30',storage:async()=>{throw Error('test session only');}});
}

// Compare two flights from independently initialized real cores. The same
// pose sequence moves all seven axes. Only the left Y button differs.
async function fly(guided,switches){
  const r=await seat();
  const {ctx,core,city,left,right,hands,select,direct:d,xr}=r;
  if(guided)select('guide-orbit');
  else{
    select('scene-orbit');
    core.auto(AUTO.off);core.sas(SAS.hold);
    core.m._oc_guard(1);core.read();
    Object.assign(hands,handsFor(core.s,core.deck,SAS));
  }
  select('resume');
  const tape=record(r).tape;
  const initial=core.s.t,trace=[],changes=[];
  const oldOrigin={...xr.origin};
  let last=xr.liveView;
  for(let i=0;i<144;i++){
    // A requests the live 2 gate for the guided flight only.
    const down=switches && ((i>=14 && i<72)||(i>=87&&i<133));
    const flying=i>=5;
    press(left,...(flying?[trigger,grip]:[]),...(down?[Y]:[]),...(i===53?[X]:i===98?[thumb]:[]));
    press(right,...(flying?[trigger,grip]:[]),...(i===2 && guided?[A]:[]));
    const angle=.11*Math.sin(i/12);
    left.gripSpace=pose(-.27,-.22,-.26-.065*Math.sin(i/45));
    right.gripSpace=pose(.25,-.25,-.26,[Math.sin(angle)*.8,0,-Math.sin(angle)*.6,Math.cos(angle)]);
    left.gamepad.axes=flying?[0,0,.3*Math.cos(i/12),.35*Math.sin(i/19)]:[0,0,0,0];
    right.gamepad.axes=flying?[0,0,-.3*Math.sin(i/14),-.28*Math.cos(i/15)]:[0,0,0,0];
    xr.pose=pose(.08*Math.cos(i/37),.01,-.04,yaw(Math.sin(i/90)));
    const hash=core.hash();
    r.read();
    assert.equal(core.hash(),hash,'a camera or input observation modified the simulation');
    if(last!==xr.liveView){last=xr.liveView;changes.push(i);}
    if(flying){
      assert(xr.user.gripL&&xr.user.gripR&&xr.user.fineL&&xr.user.fineR);
      assert.equal(xr.user.trim,guided);
    }
    checkView(r,last);
    assert.deepEqual(xr.origin,oldOrigin);
    assert(!d.demo && !d.everDemo && !d.follower);
    assert.equal(core.guard.on,1);
    assert.equal(core.s.auto,AUTO.off);
    assert(!core.guard.flying && !city.active && !core.s.crashed && !city.hit);
    if(guided)d.step(ctx,1);
    else{core.controls(hands);city.step(core,hands,1);}
    close(core.s.t,initial+(i+1)*DT);
    trace.push([core.hash(),{...hands}]);
  }
  assert.deepEqual(changes,switches?[42,115]:[]);
  if(guided)assert.equal(d.j.phase,'intercept');
  for(const axis of ['pitch','roll','throttle','yaw','tx','ty','tz'])
    assert(trace.some(([,h])=>Math.abs(h[axis])>.001),axis+' was not exercised');
  assert.equal(tape.count,145);
  const clip=tape.snapshot();
  const width=clip.fields.length,view=clip.fields.indexOf('view');
  assert(view>=0);
  for(let i=0;i<tape.count;i++){
    const k=i*width;
    assert.equal(clip.samples[k+clip.fields.indexOf('device')],1);
    assert.equal(clip.samples[k+clip.fields.indexOf('owner')],0);
    assert.equal(clip.samples[k+view],switches && i>=43 && i<=115 ? 0 : 1);
    clip.samples[k+view]=0; // normalize only the expected presentation difference on the detached copy
  }
  return {trace,events:clip.events,samples:clip.samples,movie:clip.movie.data,commands:r.commands};
}

for(const guided of [false,true])test('identical inputs with and without Y preserve every '+(guided?'guided formation':'classic')+' tick and recorder channel except view',async t=>{
  const a=await fly(guided,false),b=await fly(guided,true);
  assert.deepEqual(b.commands,a.commands);
  assert.deepEqual(b.trace,a.trace);
  assert.deepEqual(b.events,a.events);
  assert.deepEqual(b.samples,a.samples);
  assert.deepEqual(b.movie,a.movie);
  t.diagnostic(JSON.stringify({guided,ticks:b.trace.length,hash:b.trace.at(-1)[0]}));
});

test('real black box replay owns X and Y, preserves camera and clip, and returns to a paused seat',async()=>{
  const r=await seat();
  const {core,xr,hands,ctx,left,right,read,tap,select}=r;
  select('guide-orbit');select('live-view');select('resume');checkView(r,'chase');
  const box=record(r);
  for(let i=0;i<75;i++){read();r.direct.step(ctx,1);}
  tap(right,B);checkView(r,'chase',true);
  select('bookmark');await box.requests;
  const stamp=()=>[core.hash(),core.s.t,box.tape.count,box.tape.last,box.list().length,{...hands}];
  const before=stamp();
  const film=box.tape.snapshot().movie.data;
  select('black-box');await nextTurn();
  assert.equal(xr.review.mode,'list');
  const v=xr.review.view(),surface=reviewPanel(v);
  const button=reviewTargets(v).find(t=>t.id==='clip-0' && t.enabled);
  assert(button);
  const x=surface.x+((button.x+button.w/2)/surface.pixelsX-.5)*surface.width;
  const y=surface.y+(.5-(button.y+button.h/2)/surface.pixelsY)*surface.height;
  right.targetRaySpace=pose(x,y,-.26);
  tap(right,trigger);await nextTurn();
  const p=xr.review.player;
  assert(p?.paused && p.core!==core);
  tap(right,A);p.advance(.1);assert(!p.paused && p.at>0);
  const angle=p.angle;
  press(left,X);read();elapse(r,800);
  assert.notEqual(p.angle,angle);checkView(r,'chase',true);
  press(left);read();
  xr.pose=pose(.12,-.1,.07,yaw(.24));
  press(left,Y);read();
  assert.deepEqual(xr.origin,seatOrigin(xr.pose.transform));
  assert(p.paused && xr.review.active);elapse(r,850);
  checkView(r,'chase',true);assert.equal(xr.viewHold,0);
  tap(right,B);assert(!xr.review.active);checkView(r,'chase',true);
  assert.deepEqual(stamp(),before);
  assert.deepEqual(box.tape.snapshot().movie.data,film);
  assert.equal(ctx.state.debt,0);
  tap(right,B);elapse(r,700);press(left);read();checkView(r,'chase');
  assert.deepEqual(stamp(),before);
  r.direct.step(ctx,1);close(core.s.t,before[1]+DT);
});
