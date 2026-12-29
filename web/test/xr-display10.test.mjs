// Edition 10. Check the headset surfaces and optical projection independently
// of the game renderer. Optional --preview paints only isolated 2D canvases.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Euler,PerspectiveCamera,Vector3} from 'three';
import {XRConsole} from '../src/xr-console.js';
import {VR_MENU,PANEL,tile,tileEnabled,pointerHit} from '../src/xr-seat.js';
import {read08,symbol08,liveIndicator10} from '../src/xr-hud08.js';
import {drawPanel08,panel08,draw08} from '../src/xr-hud08-draw.js';
import {motion} from '../src/windshield-math.js';
import {three,add,scale} from '../src/frames.js';
import {fixture08} from './xr-hud08-cases.mjs';

const close=(a,b,tol=1e-7)=>assert(Math.abs(a-b)<tol,a+' vs '+b);
const asSite=v=>[v.x,-v.z,v.y];
function axesFromCamera(q) {
  const world=(x,y,z)=>asSite(new Vector3(x,y,z).applyQuaternion(q));
  return {fwd:world(0,0,-1),right:world(1,0,0),down:world(0,-1,0)};
}
function project(q,direction){
  const p=new Vector3(...three(direction)).applyQuaternion(q.clone().invert());
  return [p.x/-p.z,p.y/-p.z];
}
function recording() {
  const noop=()=>{};
  let path=[];
  const g={words:[],lines:[],clearRect(){this.words=[];this.lines=[];},
    beginPath(){path=[];},moveTo(x,y){path.push([x,y]);},lineTo(x,y){path.push([x,y]);},
    stroke(){this.lines.push({path,color:this.strokeStyle});},
    fillText(s,x,y,max){assert([x,y,max].every(Number.isFinite));this.words.push(String(s));},
    createLinearGradient(){return {addColorStop:noop};}};
  for(const k of ['arc','fill','roundRect','rect','closePath','strokeRect','fillRect'])g[k]=noop;
  return g;
}
function withConsole(check) {
  const old=globalThis.document;
  globalThis.document={createElement(){return {getContext:recording};}};
  const ui=new XRConsole();
  try{check(ui);}finally{
    ui.dispose();
    if(old)globalThis.document=old;else delete globalThis.document;
  }
}

test('The live-view switch keeps the previous top row and answers rays from either hand',()=>{
  const {ctx,xr}=fixture08();
  const index=VR_MENU.findIndex(([id])=>id==='live-view'),b=tile(index);
  assert.equal(index,29);assert.equal(VR_MENU.length,36);assert.equal(VR_MENU[34][0],'home24');assert.equal(VR_MENU[33][0],'moon19');assert.equal(VR_MENU[32][0],'port17');assert.equal(VR_MENU[30][0],'step-out');
  assert.equal(VR_MENU[35][0],'copilot25');assert(tile(35).x+tile(35).w<tile(34).x);
  assert.equal(VR_MENU[33][0],'moon19');assert(tile(33).x+tile(33).w<tile(32).x);
  assert.equal(VR_MENU[31][0],'systems12');assert(tile(31).y>tile(26).y+tile(26).h);
  assert.equal(VR_MENU[27][0],'sonic');assert.equal(VR_MENU[28][0],'black-box');
  assert(b.y+b.h<tile(0).y && b.x+b.w<PANEL.pixelsX);
  for(const x of [-.24,.24])for(const dx of [.06,.5,.94])for(const dy of [.06,.5,.94]){
    const origin=[x,-.2,-.19];
    const to=[PANEL.x+((b.x+b.w*dx)/PANEL.pixelsX-.5)*PANEL.width,
      PANEL.y+(.5-(b.y+b.h*dy)/PANEL.pixelsY)*PANEL.height,PANEL.z];
    const d=to.map((value,k)=>value-origin[k]);
    const hit=pointerHit(origin,d.map(v=>v/Math.hypot(...d)));
    assert.equal(hit.index,index);close(hit.x,b.x+b.w*dx);close(hit.y,b.y+b.h*dy);
  }
  xr.menu=true;
  const g=recording();
  for(const liveView of ['cockpit','chase']){
    xr.liveView=liveView;
    const model=panel08(ctx,xr,'','PILOT',ctx.blackbox.summary());
    assert.equal(model.entries[index].enabled,true);
    drawPanel08(g,model,[index]);
    assert(g.words.includes(liveView.toUpperCase()));
    assert(g.words.includes(liveView==='cockpit'?'Switch to Chase':'Switch to Cockpit'));
    assert(g.words.some(x=>x.includes('0.55 s')&&x.includes('Tap Y')));
  }
  xr.review={active:true};assert(!tileEnabled('live-view',ctx,xr));
});

test('Chase projects all three direction marks through the tracking mount, including aircraft bank',()=>{
  const {ctx,xr,cue}=fixture08();
  const camera=new PerspectiveCamera();
  camera.lookAt(new Vector3(.08,-.22,1));camera.rotateZ(.16);
  const q=camera.quaternion;
  ctx.axes=axesFromCamera(new PerspectiveCamera().quaternion.copy(q).multiply(
    new PerspectiveCamera().quaternion.setFromEuler(new Euler(.24,.10,.53))));
  cue.pitchDeg=7;cue.bankDeg=-18;cue.headingDeg=178;
  const cabin=read08(ctx,xr);
  close(cabin.sights.nose.x,0);close(cabin.sights.nose.y,0);
  xr.liveView='chase';xr.viewAxes=axesFromCamera(q);
  const outside=read08(ctx,xr);
  assert.deepEqual(outside.hand,cabin.hand);assert.deepEqual(outside.command,cabin.command);
  close(outside.path,cabin.path);close(outside.pitch,cabin.pitch);
  for(const [key,dir,wing] of [['nose',ctx.axes.fwd,ctx.axes.right],['travel',motion(ctx).velocity],
      ['attitude',outside.command.ref.fwd,outside.command.ref.right]]){
    const symbol=outside.sights[key];assert(symbol,key);
    const [x,y]=project(q,dir);close(symbol.x,x);close(symbol.y,y);
    if(wing){
      const [u,v]=project(q,add(dir,scale(wing,.0001)));
      close(symbol.angle,Math.atan2(v-y,u-x));
    }
    assert(Math.abs(x)+Math.abs(y)>.01);
  }
  xr.viewAxes=null;
  const noPose=read08(ctx,xr);
  assert(Object.values(noPose.sights).every(x=>x===null));
  assert(noPose.command.stick);
  assert.equal(symbol08(ctx.axes,scale(ctx.axes.fwd,-1),null,true),null);
  xr.liveView='cockpit';xr.viewAxes=axesFromCamera(q);
  assert.deepEqual(read08(ctx,xr).sights,cabin.sights);
});

test('Hold feedback leaves the safety and mode instructions untouched and stops with the gesture',()=>{
  const {ctx,xr}=fixture08('sweep'),g=recording(),start=read08(ctx,xr).action;
  xr.liveView='cockpit';xr.viewHold=.5;
  const v=read08(ctx,xr,10,310);
  draw08(g,v);
  assert(g.words.includes('HOLD Y FOR') && g.words.includes('CHASE'));
  assert(g.words.includes(start) && start.includes('Arm 6'));
  const bar=g.lines.find(l=>l.color==='#ffce67'&&l.path[0]?.[1]===70);
  close(bar.path[1][0]-bar.path[0][0],73);
  xr.liveView='chase';xr.viewHold=0;xr.viewChangedAt=550;
  assert(liveIndicator10(xr,550).changed);assert(!liveIndicator10(xr,2000).changed);
  draw08(g,read08(ctx,xr,10,560));assert(!g.words.includes('HOLD Y FOR'));
  assert(g.words.includes('B   PANEL')&&g.words.includes('CHASE')&&g.words.includes(start));
  ctx.core.guard.flying=1;xr.viewHold=.35;
  const guarded=read08(ctx,xr,10,600);
  draw08(g,guarded);
  assert(g.words.includes('GUARD')&&g.words.includes(guarded.action)&&!guarded.command);
  assert.equal(liveIndicator10({...xr,viewHold:NaN},660).hold,0);
});

test('Chase strip stays below the aircraft in both eyes and returns to its original cockpit location',()=>withConsole(ui=>{
  const {ctx,xr}=fixture08();
  const pristine=structuredClone(ctx.input.hands);ctx.direct07.active=false;
  ui.draw(ctx,xr,0);
  const p=ui.hud.mesh,initial=p.position.clone();
  assert(ui.hud.mesh.visible&&!ui.guide.mesh.visible);
  xr.liveView='chase';xr.viewChangedAt=1;
  ui.draw(ctx,xr,1);
  assert(ui.hud.g.words.some(t=>t.includes('CHASE')));
  assert(p.position.y<initial.y-.34&&p.renderOrder>ui.models.left.shell.children[0].renderOrder);
  const {width,height}=p.geometry.parameters;
  for(const x of [-.032,.032])for(const lean of [-.04,.04]){
    const eye=new PerspectiveCamera(2*Math.atan(1/1.1)*180/Math.PI,1,.02,5);
    eye.position.set(x+lean,lean,-.04);eye.projectionMatrix.elements[8]=x*.45;eye.updateMatrixWorld(true);
    for(const u of [-1,1])for(const v of [-1,1]){
      const corner=new Vector3(u*width/2,v*height/2,0);
      const ndc=p.localToWorld(corner).project(eye);
      assert(Math.abs(ndc.x)<.95 && ndc.y<-.35 && ndc.y>-.95);
    }
  }
  xr.viewHold=.6;ui.draw(ctx,xr,2);
  assert(ui.hud.g.words.some(t=>t.includes('HOLD Y')&&t.includes('COCKPIT')));
  xr.viewHold=0;xr.liveView='cockpit';ui.draw(ctx,xr,3);
  assert(p.position.equals(initial));close(p.scale.x,1);close(p.scale.y,1);
  assert.deepEqual(pristine,ctx.input.hands);
}));

test('Seat-relative indicators survive head rotation and switch to replay without a second HUD',()=>withConsole(ui=>{
  const {ctx,xr}=fixture08();
  const base=new PerspectiveCamera();base.lookAt(new Vector3(0,-.21,1));
  xr.liveView='chase';xr.viewAxes=axesFromCamera(base.quaternion);
  const hand=structuredClone(ctx.input.hands);ui.draw(ctx,xr,100);
  assert(ui.guide.mesh.visible&&ui.sight.visible);
  for(const side of [-.032,.032]){
    const eye=new PerspectiveCamera(84,1,.02,5);
    eye.position.set(side+.025,.01,-.035);eye.quaternion.setFromEuler(new Euler(.09,.17,-.06));
    eye.projectionMatrix.elements[8]=side*.52;eye.updateMatrixWorld(true);
    ui.scene.updateMatrixWorld(true);ui.scene.onBeforeRender(null,ui.scene,eye);
    const expected=new Vector3(...three(ctx.axes.fwd)).applyQuaternion(base.quaternion.clone().invert())
      .applyQuaternion(eye.quaternion.clone().invert()).applyMatrix4(eye.projectionMatrix);
    const mark=ui.glyphs.nose.mesh.getWorldPosition(new Vector3()).project(eye);
    close(mark.x,expected.x);close(mark.y,expected.y);
  }
  xr.menu=true;xr.review={active:true,view:()=>({mode:'film',controls:true,paused:true,angle:'High',at:0,duration:25,rate:1})};
  ui.draw(ctx,xr,110);
  assert(!ui.guide.mesh.visible&&!ui.sight.visible&&!ui.hud.mesh.visible&&ui.transport.mesh.visible);
  assert(!ui.transport.g.words.some(w=>/CHASE|COCKPIT|HOLD Y/.test(w)));
  xr.review={active:false,view:()=>({mode:'off'})};ui.draw(ctx,xr,120);
  assert.equal(ui.mode,'menu');assert.equal(xr.liveView,'chase');
  assert(ui.menu.g.words.includes('Switch to Cockpit'));
  xr.menu=false;ui.draw(ctx,xr,130);
  assert(ui.guide.mesh.visible&&ui.snapshot.live.chase);assert.deepEqual(ctx.input.hands,hand);
}));

// Optional UI texture proof. This never opens the game or a WebGL context.
if(import.meta.main && process.argv.includes('--preview') && !process.env.NODE_TEST_CONTEXT){
  const {createRequire}=await import('node:module');
  const {mkdirSync}=await import('node:fs');
  const {resolve}=await import('node:path');
  const {build}=await import('esbuild');
  const root=resolve(import.meta.dirname,'../..'),out=resolve(root,'proof/xr-display10');
  const {chromium}=createRequire(import.meta.url)(resolve(root,'qa/node_modules/playwright'));
  const bundle=await build({stdin:{resolveDir:import.meta.dirname,contents:`
    export {fixture08} from './xr-hud08-cases.mjs';
    export {XRConsole} from '../src/xr-console.js';
  `},bundle:true,write:false,format:'iife',globalName:'Seat'});
  mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-webgl','--disable-gpu','--mute-audio','--disable-background-networking']});
  try{
    const page=await browser.newPage({viewport:{width:1480,height:1024}});
    await page.setContent('<style>body{background:#08131f;margin:0}canvas{display:block}</style>');
    await page.addScriptTag({content:bundle.outputFiles[0].text});
    for(const name of ['menu','menu-chase','hold','chase','classic','classic-hold']){
      await page.evaluate(name=>{
        const {ctx,xr}=Seat.fixture08('sweep');
        const panel=new Seat.XRConsole();
        xr.menu=name.startsWith('menu');
        xr.liveView=name==='menu'||name==='hold'?'cockpit':'chase';
        xr.viewHold=name.endsWith('hold') ? .60 : 0;
        xr.viewChangedAt=name==='chase'?510:-Infinity;
        if(name.startsWith('classic')){ctx.direct07.active=false;xr.note='Flight controls active';}
        if(name==='menu-chase')xr.note='Stabilized Chase · Hold Y in flight to switch.';
        panel.draw(ctx,xr,560);
        const surface=xr.menu?panel.menu:ctx.direct07.active?panel.guide:panel.hud;
        document.body.replaceChildren(surface.g.canvas);
        panel.dispose();
      },name);
      await page.locator('canvas').screenshot({path:resolve(out,name+'.png')});
    }
  }finally{await browser.close();}
}
