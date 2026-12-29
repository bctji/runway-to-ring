// Headset UI checks with synthetic controller rays, no GPU or flight session.
import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {PANEL,VR_MENU,tile,tileEnabled,pointerHit} from '../src/xr-seat.js';
import {reviewHit,reviewTargets,reviewPanel} from '../src/xr-review-ui09.js';
import {clipTime09,drawReview09} from '../src/xr-review-paint09.js';
import {XRConsole} from '../src/xr-console.js';
import {fixture08} from './xr-hud08-cases.mjs';

const close=(x,y)=>assert(Math.abs(x-y)<1e-7,x+' vs '+y);
const clips=()=>({mode:'list',items:Array.from({length:6},(_,i)=>({
  title:'Sample '+i,when:i?'Earlier':'Just now',cause:i?'Bookmark':'Impact',duration:18+i,available:true
})),selected:-1,page:0,more:true});
const movie=()=>({mode:'film',paused:true,at:5,duration:25,rate:1,angle:'Wing',controls:true,
  title:'Impact · The Ring',notice:'',reading:'182 m/s · 102 m FLOOR · 75% PWR'});
const target=(v,id)=>reviewTargets(v).find(x=>x.id===id);
function location(p,b,u=.5,v=.5){
  return [p.x+((b.x+b.w*u)/p.pixelsX-.5)*p.width,p.y+(.5-(b.y+b.h*v)/p.pixelsY)*p.height,p.z];
}
function ray(p,b,x=-.25,u=.5,v=.5){
  const o=[x,-.22,-.2],d=location(p,b,u,v).map((a,i)=>a-o[i]);
  return [o,d.map(c=>c/Math.hypot(...d))];
}
function context(){
  const noop=()=>{};
  const g={text:[],clearRect(){this.text.length=0;},createLinearGradient(){return {addColorStop:noop};},
    fillText(t,x,y,w){
      assert([x,y,w].every(Number.isFinite) && !/NaN|undefined|Infinity/.test(t));
      this.text.push(String(t));
    }};
  for(const k of ['arc','moveTo','lineTo','beginPath','closePath','roundRect','fill','stroke','strokeRect'])g[k]=noop;
  return g;
}
test('The 28 previous tile IDs stay in order and the 29th is available after impact',()=>{
  const ids=VR_MENU.map(a=>a[0]);
  assert.deepEqual(ids,['resume','center','leave','guide-start','guide-orbit','guide-arm','reset','guide-watch',
    'guide-resume','guide-end','bookmark','gear','brake','cut','crew','scene-runway','scene-orbit','scene-approach',
    'scene-deck','scene-aerobatics','scene-port','sas-next','hover','approach','autoland','return','goal','sonic','black-box','live-view','step-out','systems12','port17','moon19','home24','copilot25']);
  const {ctx,xr}=fixture08();ctx.s.crashed=1;ctx.cityGuard={hit:true};xr.menu=true;
  assert(tileEnabled('black-box',ctx,xr));
  assert(!tileEnabled('resume',ctx,xr));
  assert(!tileEnabled('home24',ctx,xr));
  for(const x of [-.25,.25])for(let i=0;i<ids.length;i++){
    assert.equal(pointerHit(...ray(PANEL,tile(i),x)).index,i);
  }
});

test('Both hand rays reach all interior points of every review action without a screen or head input',()=>{
  for(const v of [clips(),movie(),{...movie(),controls:false}]){
    const p=reviewPanel(v),all=reviewTargets(v);
    const seen=new Set();
    for(const [i,b] of all.entries()){
      assert(!seen.has(b.id));seen.add(b.id);
      assert(b.x>=0&&b.x+b.w<=p.pixelsX&&b.y>=0&&b.y+b.h<=p.pixelsY);
      assert(p.height*b.h/p.pixelsY>.075);
      for(const x of [-.25,.25])for(const uv of [[.05,.05],[.5,.5],[.95,.95]]){
        const hit=reviewHit(...ray(p,b,x,...uv),v);
        assert.equal(hit.id,b.id);assert.equal(hit.index,i);
        close(hit.x,b.x+b.w*uv[0]);close(hit.y,b.y+b.h*uv[1]);
      }
    }
    for(const o of [[0,0,1],[Infinity,0,-1],[1,0,0],[0,0,NaN]])assert.equal(reviewHit([0,0,0],o,v),null);
  }
  assert.equal(reviewHit([0,0,0],[0,0,-1],{mode:'off'}),null);
  assert.deepEqual(reviewTargets({mode:'off'}),[]);
});

test('The timeline exposes the exact endpoints, midpoint and clamped grab radius',()=>{
  const v=movie(),p=reviewPanel(v),b=target(v,'seek');
  for(const u of [-.008,0,.125,.5,.875,1,1.008]){
    const hit=reviewHit(...ray(p,b,.25,u),v);
    assert.equal(hit.id,'seek');close(hit.fraction,Math.max(0,Math.min(1,u)));
  }
  for(const rate of [.25,4]){
    v.rate=rate;
    const id=rate===4?'faster':'slower';
    const disabled=reviewHit(...ray(p,target(v,id)),v);
    assert.equal(disabled.id,null);assert.equal(disabled.index,-1);
  }
  assert.equal(reviewHit(...ray(p,b),{...v,controls:false}),null);
  assert.equal(reviewHit(...ray(p,b),{...v,duration:0}).id,null);
  assert.equal(clipTime09(59.99),'1:00.0');
  assert.equal(clipTime09(-1),'—');
});
test('Only playable recordings can be selected, paging never reuses a missing row',()=>{
  const v=clips(),g=context();
  v.items[2].available=false;
  drawReview09(g,v);
  assert(g.text.includes('More clips')&&g.text.includes('Unavailable')&&g.text.includes('Sample 0'));
  const b=target(v,'clip-2'),touch=ray(PANEL,b);
  assert.equal(reviewHit(...touch,v).id,null);
  v.page=1;v.items=v.items.slice(0,1);
  drawReview09(g,v);
  assert(g.text.includes('First six')&&!g.text.includes('Sample 2'));
  assert.equal(reviewHit(...touch,v).id,null);
  v.items=[];v.more=false;
  drawReview09(g,v);assert(g.text.includes('No recordings yet'));
  assert.deepEqual(reviewTargets(v).filter(t=>t.enabled).map(t=>t.id),['seat']);
  v.notice='Reading local recordings…';drawReview09(g,v);
  assert(g.text.includes(v.notice));
});

test('The transport is below the sightline, fits asymmetric stereo and remains seat-relative with a 4 cm lean',()=>{
  const p=reviewPanel(movie());
  assert(p.y+p.height/2<.35*p.z);
  close(p.width/p.height,p.pixelsX/p.pixelsY);
  for(const eye of [-.032,.032])for(const lean of [-.04,.04]){
    const camera=new PerspectiveCamera(2*Math.atan(1/1.1)*180/Math.PI,1,.02,5);
    camera.position.set(eye+lean,lean,-.04);
    camera.projectionMatrix.elements[8]=eye*.45;camera.updateMatrixWorld(true);
    for(const x of [-1,1])for(const y of [-1,1]){
      const point=new Vector3(p.x+p.width*x/2,p.y+p.height*y/2,p.z).project(camera);
      assert(Math.abs(point.x)<.96&&Math.abs(point.y)<.96&&Math.abs(point.z)<1);
    }
  }
});

test('Recorded film is exclusive, has no live telemetry dependency, and restores the same paused seat',()=>{
  const previous=globalThis.document;
  globalThis.document={createElement(){return {getContext:context};}};
  try {
    const {ctx,xr}=fixture08('final'),ui=new XRConsole();
    xr.menu=true;
    const status={...ctx.s},hands={...ctx.input.hands};
    let v=clips();xr.review={view:()=>v};
    const locked=new Proxy({},{get(){throw Error('Unexpected access to the flight');}});
    ui.draw(locked,xr,0);
    assert.equal(ui.mode,'list');assert(ui.menu.mesh.visible&&!ui.guide.mesh.visible&&!ui.hud.mesh.visible&&!ui.sight.visible);
    const version=ui.menu.map.version;
    ui.draw(locked,xr,5);assert.equal(ui.menu.map.version,version);
    v=movie();ui.draw(locked,xr,10);
    assert.equal(ui.mode,'film');
    assert(!ui.menu.mesh.visible&&ui.transport.mesh.visible&&!ui.guide.mesh.visible&&!ui.hud.mesh.visible&&!ui.sight.visible);
    assert(ui.transport.g.text.includes(v.reading)&&ui.transport.g.text.includes(v.angle));
    const [x,y]=location(reviewPanel(v),target(v,'seek'),.8);
    xr.right.ray={pos:[x,y,-.25],quat:[0,0,0,1]};
    xr.right.hit={id:'clip-0',index:1,x:380,y:152,distance:.92};
    ui.draw(locked,xr,11);assert(ui.transport.g.text.includes('0:20.0'));
    close(ui.models.right.point.position.x,x);close(ui.models.right.point.position.y,y);
    assert(ui.models.right.beam.visible&&!ui.models.right.shell.visible);
    v.controls=false;ui.draw(locked,xr,12);
    assert(!ui.models.right.beam.visible && !ui.models.right.point.visible);
    assert(!ui.transport.g.text.includes('Restart'));
    assert(ui.transport.g.text.includes('R3   Controls'));
    v={mode:'off'};ui.draw(ctx,xr,13);
    assert.equal(ui.mode,'menu');assert(!ui.transport.mesh.visible&&ui.menu.mesh.visible&&xr.menu);
    assert.deepEqual(ctx.s,status);assert.deepEqual(ctx.input.hands,hands);
    let disposed=0;ui.transport.map.addEventListener('dispose',()=>disposed++);
    ui.dispose();assert.equal(disposed,1);
  } finally {if(previous)globalThis.document=previous;else delete globalThis.document;}
});
