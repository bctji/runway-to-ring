// Web 08. CPU-only checks of the in-seat projection, controls and display.
// No browser, XR session, GPU, game or control inputs are started. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Euler, PerspectiveCamera, Vector3 } from 'three';
import { XRConsole } from '../src/xr-console.js';
import { VR_MENU,PANEL,tile,tileAt,tileEnabled,pointerHit,xrButtons,pressEdges } from '../src/xr-seat.js';
import { HUD08,read08,owner08,isFresh08,symbol08 } from '../src/xr-hud08.js';
import { draw08,panel08,drawPanel08 } from '../src/xr-hud08-draw.js';
import {fixture08} from './xr-hud08-cases.mjs';

const near=(a,b,tol=1e-8)=>assert(Math.abs(a-b)<tol,a+' vs '+b);
const idIndex=id=>VR_MENU.findIndex(([name])=>id===name);
const words=g=>g.text.map(t=>t.s);
function recording() {
  // Record the literal labels, colors and actual needle endpoints.
  let line=[];
  const check=(...v)=>assert(v.every(Number.isFinite));
  const g={
    text:[],lines:[],clearRect(){this.text=[];this.lines=[];},createLinearGradient(){return {addColorStop(){}};},
    fillText(s,x,y,w){ check(x,y,w);assert(!/NaN|undefined|Infinity/.test(s),s); this.text.push({s,x,y,w,col:this.fillStyle}); },
    beginPath(){line=[];},stroke(){this.lines.push({line,col:this.strokeStyle});},
    moveTo(x,y){check(x,y);line.push([x,y]);},lineTo(x,y){check(x,y);line.push([x,y]);},
    fill(){},roundRect(...a){check(...a);},strokeRect(...a){check(...a);},arc(...a){check(...a);}
  };
  return g;
}

test('All guided and classic actions are reachable by either controller without head aiming',()=>{
  for(const id of ['resume','center','leave','guide-start','guide-orbit','guide-arm','guide-watch','guide-resume',
      'guide-end','sonic','bookmark','gear','brake','cut','reset','scene-approach','scene-runway','scene-orbit','scene-deck']){
    assert(idIndex(id)>=0,id);
  }
  for(let i=0;i<VR_MENU.length;i++){
    const b=tile(i);
    assert(b.x>0&&b.x+b.w<PANEL.pixelsX&&b.y>0&&b.y+b.h<PANEL.pixelsY);
    assert(b.h/PANEL.pixelsY*PANEL.height>.07);
    for(const x0 of [-.24,.24])for(const [u,v] of [[.05,.05],[.5,.5],[.95,.95]]){
      const x=b.x+b.w*u,y=b.y+b.h*v, o=[x0,-.2,-.17];
      const target=[PANEL.x+(x/PANEL.pixelsX-.5)*PANEL.width,PANEL.y+(.5-y/PANEL.pixelsY)*PANEL.height,PANEL.z];
      const delta=target.map((n,k)=>n-o[k]);
      const h=pointerHit(o,delta.map(n=>n/Math.hypot(...delta)));
      assert(h); assert.equal(h.index,i);near(h.x,x);near(h.y,y);
    }
  }
  for(const [x,y] of [[14,14],[264,223],[500,529],[144,968]])assert.equal(tileAt(x,y),-1);
});

test('Stick clicks have their own fresh edge, including after missing poses',()=>{
  const hot=xrButtons({buttons:[{},{},{},{value:.89}]}),idle=xrButtons();
  assert(hot.thumb&&!hot.trigger&&!hot.primary&&!hot.secondary);
  assert(!pressEdges(null,hot).thumb);assert(pressEdges(idle,hot).thumb);
  assert(!pressEdges(hot,hot).thumb);assert(!pressEdges(idle,null).thumb);
});

test('At 640 pixels per eye, the panel and glass fit both asymmetric lenses with a 4 cm seat shift',()=>{
  for(const surface of [PANEL,HUD08]){
    near(surface.width/surface.height,surface.pixelsX/surface.pixelsY);
    for(const eye of [-.032,.032])for(const lean of [-.04,.04])for(const shift of [-.04,.04]){
      const camera=new PerspectiveCamera(2*Math.atan(1/1.1)*180/Math.PI,1,.02,5);
      camera.position.set(eye+lean,shift,-.04);
      camera.projectionMatrix.elements[8]=eye*.45;
      camera.updateMatrixWorld(true);
      for(const x of [-1,1])for(const y of [-1,1]){
        const corner=new Vector3(surface.x+x*surface.width/2,surface.y+y*surface.height/2,surface.z);
        const ndc=corner.project(camera);
        assert(Math.abs(ndc.x)<.96 && Math.abs(ndc.y)<.96 && Math.abs(ndc.z)<1);
      }
    }
  }
  const screenWidth=surface=>320*1.1*surface.width/Math.abs(surface.z);
  assert(screenWidth(PANEL)>500 && screenWidth(HUD08)>475);
});

test('A paused panel mirrors lock states and never switches mode or creates a bookmark',()=>{
  const {ctx,xr,j,cue}=fixture08('sweep');xr.menu=true;
  const read=()=>panel08(ctx,xr,'',owner08(ctx),ctx.blackbox.summary());
  assert(tileEnabled('guide-arm',ctx,xr));
  let rows=read().entries;
  assert.equal(rows[idIndex('guide-arm')].name,'ARM  6');
  assert.equal(rows[idIndex('guide-arm')].sub,'DECK HOLD');
  assert(!rows[idIndex('crew')].enabled && rows[idIndex('guide-watch')].enabled);
  assert(rows[idIndex('bookmark')].sub.includes('2 clips'));
  cue.t-=.02;assert(!tileEnabled('guide-arm',ctx,xr));cue.t+=.02;
  j.pending=0;j.armed=6;
  assert(!tileEnabled('guide-arm',ctx,xr));
  ctx.direct07.demo=true;rows=read().entries;
  assert(rows[idIndex('guide-resume')].enabled);
  for(const id of ['guide-watch','cut','gear','brake','guide-arm','crew'])assert(!rows[idIndex(id)].enabled);
  xr.holdReason=()=>'Center the thumbsticks before Fly.';
  assert.equal(read().entries[0].name,'STANDBY');
  const g=recording();drawPanel08(g,read(),[idIndex('bookmark')]);
  assert(words(g).includes(xr.holdReason()));
  assert(g.text.every(x=>x.x>0&&x.x<PANEL.pixelsX&&x.y>0&&x.y<PANEL.pixelsY));
  ctx.s.crashed=1;
  assert(!tileEnabled('resume',ctx,xr));
  for(const id of ['reset','guide-start','leave','center','bookmark'])assert(tileEnabled(id,ctx,xr));
  assert(!ctx.direct07.ready&&ctx.direct07.demo&&j.armed===6);
});

test('Gold nose, green travel and blue attitude are three independent seat directions',()=>{
  const {ctx,xr,cue}=fixture08();
  const r=read08(ctx,xr);
  near(r.pitch,15);near(r.path,-3);near(r.sights.nose.y,0);
  near(r.sights.travel.y,-Math.tan(18*Math.PI/180));
  near(r.sights.attitude.y,0);near(r.sights.attitude.angle,0);
  cue.pitchDeg=21;cue.bankDeg=17;
  const rotated=read08(ctx,xr).sights;
  near(rotated.attitude.y,Math.tan(Math.PI/30));
  assert(rotated.attitude.angle<0);
  near(rotated.travel.y,r.sights.travel.y);
  assert.equal(symbol08(ctx.axes,ctx.axes.fwd.map(v=>-v)),null);
  assert.equal(symbol08(ctx.axes,[0,0,1]),null);
  assert(HUD08.height/2+HUD08.y < -Math.abs(HUD08.z)*.35);
});

test('Painted numbers separate power demand, engine, hands, trim, yaw and actual-only V/S',()=>{
  const {ctx,xr,s,hand}=fixture08('sweep');
  const g=recording();
  for(const rate of [5.1,0,-5.1]){
    s.vs=ctx.core.deck.vertical=rate;
    const r=read08(ctx,xr);draw08(g,r);
    assert.equal(r.sights.attitude,null);
    assert.equal(r.action,'A   Arm 6  /  DECK HOLD    ·    X   Gear down');
    assert(words(g).includes('47.5%') && words(g).includes('49.3%') && words(g).includes('21%'));
    assert(words(g).includes('↑ 83.1%')&&words(g).includes('↑ 85.2%'));
    assert(words(g).includes('L 0.3%')&&words(g).includes('L 0.1%'));
    assert.notEqual(g.text.find(x=>x.s==='47.5%').col,g.text.find(x=>x.s==='49.3%').col);
    const [pivot,tip]=g.lines.find(l=>l.line[0]?.[0]===1428).line;
    assert(tip[0]<pivot[0]&&Math.sign(pivot[1]-tip[1])===Math.sign(rate));
    assert(!g.lines.some(l=>l.col==='#139aff'&&l.line.some(([x])=>x>1230)));
    assert(g.text.every(x=>x.x>=0&&x.x<HUD08.pixelsX&&x.y>=0&&x.y<HUD08.pixelsY));
  }
  xr.left.rawSqueeze=true;
  const released=read08(ctx,xr);assert.equal(released.left,'RE-GRIP');assert.equal(hand.throttle,.475);
});

test('All three thumb translation axes, active gates and an explicit demo takeover',()=>{
  const {ctx,xr,j,cue,aim,hand}=fixture08('final');
  aim.tz=1;hand.tz=-.3;
  const v=read08(ctx,xr);
  assert.deepEqual(v.jets.map(a=>a.want),['FWD 100%','LEFT 100%','DOWN 100%']);
  assert.deepEqual(v.jets.map(a=>a.actual),['FWD 81%','LEFT 66%','UP 30%']);
  assert.equal(v.frame,'RING');near(v.vertical,-.35);
  for(const n of [2,3,6]){
    j.pending=cue.action=n;
    assert.match(read08(ctx,xr).action,new RegExp('A +Arm '+n));
  }
  ctx.direct07.demo=true;
  const demo=read08(ctx,xr);
  assert.equal(demo.owner,'DEMO');assert.match(demo.action,/A.+Take control/);
});

test('No stale blue guidance through pause, failure, intervention, missing route or wrong owner',()=>{
  for(const patch of [
    a=>a.cue.t-=.02,a=>a.cue.valid=false,a=>a.ctx.direct07.ready=true,a=>a.j.phase='sweep',
    a=>a.j.fail='Missed approach',a=>a.ctx.core.guard.flying=1,a=>a.ctx.cityGuard={active:true},
    a=>a.ctx.state.warp=0,a=>a.xr.menu=true,a=>a.ctx.replay={playing:true},
    a=>a.ctx.direct07.cue=null,a=>a.s.auto=1,a=>a.s.crashed=1,
  ]){
    const a=fixture08();assert(isFresh08(a.ctx));patch(a);
    const v=read08(a.ctx,a.xr);
    assert(!v.command&&!v.sights.attitude);
  }
});

test('Stereo has no direction parallax, retains the seat distance and never renders two instrument sets',()=>{
  const old=globalThis.document;
  globalThis.document={createElement(name){assert.equal(name,'canvas');return {getContext:()=>recording()};}};
  try {
    const {ctx,xr,hand}=fixture08(),panel=new XRConsole();
    const original=structuredClone(hand);
    panel.draw(ctx,xr,100);
    assert(panel.guide.mesh.visible && !panel.hud.mesh.visible && !panel.menu.mesh.visible);
    for(const hand of Object.values(panel.models)){
      assert(hand.shell.children.every(part=>part.renderOrder<panel.guide.mesh.renderOrder));
      assert(hand.beam.renderOrder>panel.menu.mesh.renderOrder && hand.point.renderOrder>panel.menu.mesh.renderOrder);
    }
    const version=panel.guide.map.version;
    panel.draw(ctx,xr,110);assert.equal(panel.guide.map.version,version);
    const eyes=[];
    for(const offset of [-.032,.032]){
      const eye=new PerspectiveCamera(86,1,.02,5);
      eye.projectionMatrix.elements[8]=offset*.63;
      eye.position.set(offset+.04,-.02,.1);
      eye.quaternion.setFromEuler(new Euler(.12,-.14,.04));
      eye.updateMatrixWorld(true);
      panel.scene.updateMatrixWorld(true);
      panel.scene.onBeforeRender(null,panel.scene,eye);
      const pixel=mesh=>mesh.getWorldPosition(new Vector3()).project(eye);
      const mark=pixel(panel.glyphs.travel.mesh);
      const at=panel.snapshot.sights.travel;
      const ray=new Vector3(at.x,at.y,-1).applyQuaternion(eye.quaternion.clone().invert()).applyMatrix4(eye.projectionMatrix);
      near(mark.x,ray.x);near(mark.y,ray.y);
      const glass=pixel(panel.guide.mesh);
      eyes.push({mark:mark.x+eye.projectionMatrix.elements[8],glass:glass.x+eye.projectionMatrix.elements[8]});
    }
    near(eyes[0].mark,eyes[1].mark);
    assert(Math.abs(eyes[0].glass-eyes[1].glass)>.02);
    xr.menu=true;panel.draw(ctx,xr,111);
    assert(panel.menu.mesh.visible&&!panel.sight.visible&&!panel.guide.mesh.visible&&!panel.hud.mesh.visible);
    const frozen=panel.menu.map.version;
    panel.draw(ctx,xr,117);assert.equal(frozen,panel.menu.map.version);
    xr.menu=false;ctx.direct07.active=false;panel.draw(ctx,xr,118);
    assert(panel.hud.mesh.visible&&!panel.sight.visible&&!panel.guide.mesh.visible&&!panel.menu.mesh.visible);
    assert.deepEqual(hand,original);
    let freed=0;
    for(const surface of [panel.menu,panel.hud,panel.guide,...Object.values(panel.glyphs)])
      surface.map.addEventListener('dispose',()=>freed++);
    panel.dispose();assert.equal(freed,6);
  } finally {if(old)globalThis.document=old;else delete globalThis.document;}
});
