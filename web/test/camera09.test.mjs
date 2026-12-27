// Camera changes operate only on view state. Exercise the real effect
// update and the renderer's shader gate without creating a GPU context. MIT.
import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync } from 'node:fs';
import * as THREE from 'three';
import { Craft } from '../src/craft.js';
import { fx as effects } from '../src/fx.js';
import { Warmer } from '../src/warm.js';
import { bodyAxes, RE, unit, three, sub } from '../src/frames.js';
import { AUTO, SAS } from '../src/core.js';
import { SCENE } from '../src/scenes-cards.js';
import { direct07, guidedView09 } from '../src/direct07.js';
import { viewMode } from '../src/windshield-math.js';
import { built, vessel } from './city-guard-flight.mjs';

const views=['chase','cockpit','from the Ring','from the ground','flyby'];
const quality={craft:{detail:0,plumeSteps:8}};

test('desktop defaults to Chase, keeps the chosen view and respects availability and XR',()=>{
  const ctx={VIEWS:views,core:{s:{alt:500000,ringRange:25000}}};
  const view=(last,pref)=>views[guidedView09(ctx,last,pref)];
  assert.equal(view(),'chase');
  assert.equal(view(null,'cockpit'),'cockpit');
  assert.equal(view(null,'chase'),'chase');
  assert.equal(view('chase','cockpit'),'chase');
  assert.equal(view('cockpit','chase'),'cockpit');
  assert.equal(view('from the Ring','chase'),'from the Ring');
  assert.equal(view('from the ground','cockpit'),'cockpit');
  assert.equal(view('flyby','chase'),'flyby');
  ctx.core.s={alt:3,ringRange:3.45e6};
  assert.equal(view('from the Ring','chase'),'chase');
  assert.equal(view('from the ground','chase'),'from the ground');
  ctx.xr={active:true};
  assert.equal(view('chase','chase'),'cockpit');
});

test('camera commands stay local to the route, including standby, demo and handback',()=>{
  const hands={pitch:.3,roll:-.075,throttle:.44,gear:false,brake:0};
  const ctx={
    core:{s:{t:100,auto:AUTO.off}}, state:{view:0,warp:1},VIEWS:views,cityGuard:{},hud:{},
    input:{hands:{...hands},look:{az:.23,el:.08,dist:60},pads:{letGo(){},quiet:false}},
  };
  const d={...direct07,active:false,panel:{show(){}},hand:{...hands},j:{phase:'launch',pending:0}};
  assert(!d.command('guide-camera-cockpit',ctx));
  assert.equal(ctx.state.view,0,'classic view remains untouched');
  d.active=true;d.ready=true;
  assert(d.command('guide-camera-cockpit',ctx));
  assert.equal(ctx.state.view,1);
  assert.deepEqual(ctx.input.look,{az:0,el:.08,dist:60});
  assert(d.ready && !d.demo && !d.everDemo);
  assert(!d.command('view',ctx),'V still reaches the normal multi-camera handler');
  assert(!d.command('windshield',ctx));
  assert(d.command('guide-watch',ctx));
  assert(d.demo && ctx.state.view===1);
  assert(d.command('guide-camera-chase',ctx));
  assert(d.demo && ctx.state.view===0);
  assert(d.command('guide-resume',ctx));
  assert(!d.demo && ctx.state.view===0);
  assert.deepEqual(ctx.input.hands,hands);
  assert.equal(ctx.core.s.t,100);
  ctx.xr={active:true};
  assert(!d.command('guide-camera-cockpit',ctx),'do not take over an immersive camera');
  assert.equal(ctx.state.view,0);
});

test('the shader guard always submits the essential skin, including after a tier change',()=>{
  const craft=new Craft(quality);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();
  scene.add(craft.group);
  const sent=[];
  const renderer={
    extensions:{has:()=>true},shadowMap:{enabled:false},
    renderBufferDirect(cam,world,geometry,material,mesh){sent.push(mesh);},
  };
  const w=new Warmer(renderer);
  w.watch(scene,camera);w.on=true;
  try {
    for(const detail of [0,1,2]){
      if(detail)craft.setQuality({craft:{detail,plumeSteps:8}});
      const skin=craft.mesh;
      assert(skin.material.userData.must && skin.visible && craft.body.visible);
      assert(!skin.frustumCulled);
      assert(skin.geometry.attributes.position.count>0);
      craft.group.visible=false;
      w.queue=[];w.look();
      assert.equal(w.queue[0].thing,skin,'the opaque shell should warm before optional effects');
      craft.group.visible=true;
      // Outstanding cold materials cannot draw under the normal shader gate.
      w.hastyMs=Infinity;
      const submit=m=>renderer.renderBufferDirect(camera,scene,m.geometry,m.material,m);
      submit(craft.glass);
      assert.equal(sent.length,detail);
      submit(skin);
      assert.equal(sent.length,detail+1);
      assert.equal(sent[detail],skin);
    }
    assert.equal(w.leftOut,3);
  }finally{craft.dispose();}
});

test('a real upward RCS request shows no detached jet in the windshield and remains visible outside',
  {skip:!existsSync(built)},async()=>{
    const core=await vessel();
    const s=core.s;
    core.m._oc_world(1);
    assert.equal(core.m._oc_scene(SCENE.orbit),1);
    core.m._oc_guard(1);
    core.auto(AUTO.off);core.sas(SAS.hold);
    const h={pitch:0,roll:0,yaw:0,throttle:0,tx:0,ty:0,tz:-1,gear:false,brake:0};
    const craft=new Craft(quality),fx={...effects};
    const ctx={
      core,craft,s,quality,AUTO,VIEWS:[...views],state:{view:1,warp:1},input:{hands:h,pads:{}},
      renderer:{toneMappingExposure:1},camera:new THREE.PerspectiveCamera(60,16/9,.2,300000),
      earth:{uniforms:{}},near:new THREE.Scene(),ring:{spin:new THREE.Group()},
      pipeline:{bend:new THREE.Scene()},ready:()=>false,
      xr:{active:false},windshield:{mode:null},front:{},cityGuard:{active:false},
    };
    ctx.near.add(craft.group);
    fx.init(ctx);
    const show=(view,hud,{xr=false,telescope=false}={})=>{
      const hash=core.hash();
      ctx.xr.active=xr;ctx.state.view=ctx.VIEWS.indexOf(view);
      ctx.windshield.mode=viewMode(ctx,hud);
      ctx.camera.fov=telescope?1.4:60;
      ctx.P=[s.siteE,s.siteN,s.siteU];
      ctx.alt=s.alt;ctx.up=unit([s.siteE,s.siteN,s.siteU+RE]);
      ctx.axes=bodyAxes([s.qw,s.qx,s.qy,s.qz]);
      ctx.sunSite=[s.sunE,s.sunN,s.sunU];
      ctx.cam=sub(ctx.P,ctx.axes.fwd.map(v=>v*(view==='cockpit'?-10.5:70)));
      ctx.rel=p=>three(sub(p,ctx.cam));
      craft.group.position.set(...ctx.rel(ctx.P));
      // main.js hides the aircraft at the pilot's eye, and sky hides it at the telescope.
      craft.group.visible=view!=='cockpit'&&!telescope;
      fx.update(ctx);
      assert.equal(core.hash(),hash,'camera or effects changed physical state');
      return [craft.group.visible,fx.parts.ports.mesh.visible,fx.parts.plumes.mesh.visible];
    };
    try{
      core.controls(h);core.step(25);
      assert.equal(core.guard.on,1);
      assert(core.craft.pushZ<0);
      assert.deepEqual(show('cockpit',true),[false,false,false]);
      assert(fx.parts.ports.was.some(Boolean),'valve timing continues on a hidden craft');
      assert.deepEqual(show('chase',true),[true,true,false]);
      assert.deepEqual(show('cockpit',true),[false,false,false]);
      assert.deepEqual(show('cockpit',false),[true,true,false]);
      assert.deepEqual(show('cockpit',true,{xr:true}),[true,true,false]);
      assert.deepEqual(show('chase',true,{telescope:true}),[false,false,false]);
      h.throttle=.6;core.controls(h);core.step(20);
      assert.deepEqual(show('chase',true),[true,true,true]);
      assert.deepEqual(show('chase',false),[true,true,true]);
      assert.deepEqual(show('cockpit',true),[false,false,false]);
      assert.deepEqual(show('chase',true,{telescope:true}),[false,false,false]);
      assert.deepEqual(show('flyby',true),[true,true,true]);
      craft.body.visible=false;
      assert.deepEqual(show('chase',true),[true,false,false]);
      craft.body.visible=true;
      h.tz=0;core.controls(h);core.step(1);
      assert.deepEqual(show('cockpit',true),[false,false,false]);
    }finally{
      fx.clear();
      craft.dispose();
    }
  });
