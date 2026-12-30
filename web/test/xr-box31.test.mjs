// CPU-only headset tests. The production menu and hand tracking read
// synthetic XR poses, without opening a browser or touching anyone's saves.
import test from 'node:test';
import assert from 'node:assert/strict';
import {PANEL} from '../src/xr-seat.js';
import {pose,press,seat} from './xr-pilot08-fixture.mjs';
import {XRConsole} from '../src/xr-console.js';
import {boxHit31,boxTargets31,boxWord31} from '../src/xr-box31.js';
import {entry20,options20} from '../src/xr-language20.js';
import {locale,setLocale} from '../src/i18n/index.js';
import {reviewPanel,reviewTargets,reviewHit} from '../src/xr-review-ui09.js';
import {fixture08} from './xr-hud08-cases.mjs';
import {Player} from '../src/cinema.js';
import {FlightStore08} from '../src/flight-store08.js';

const actions=['pilot','crew','guard','original','trials','bookmark','back','later','off'];
const timeline=(n=9)=>({page:'timeline',title:'Flight history',subtitle:'Dallas',note:'Ready',
  slider:{value:.39,label:'09.32 s'},rows:actions.slice(0,n).map(id=>({id,label:id,detail:'Open '+id,enabled:id!=='off',main:id==='pilot'}))});
const controls=b=>boxTargets31(b.view());
const find=(a,id)=>{const t=a.find(e=>e.id===id);assert(t,id);return t};
const separate=(a,b)=>a.x+a.w<=b.x||a.x>=b.x+b.w||a.y+a.h<=b.y||a.y>=b.y+b.h;
function point(t,p=PANEL,u=.5,v=.5){
  const x=p.x+((t.x+t.w*u)/p.pixelsX-.5)*p.width;
  const y=p.y+(.5-(t.y+t.h*v)/p.pixelsY)*p.height;
  return [x,y,p.z];
}
function aim(hand,t,p=PANEL,u=.5){
  const [x,y]=point(t,p,u);hand.targetRaySpace=pose(x,y,-.27);
}
function ray(t,p=PANEL,u=.5,v=.5,ox=.27){
  const [x,y,z]=point(t,p,u,v),o=[ox,-.28,-.28],d=[x-ox,y+.28,z+.28],size=Math.hypot(...d);
  return [o,d.map(n=>n/size)];
}
function family(r){
  const log=[];
  r.xr.session=r.frame.session;r.frame.session.visibilityState='visible';
  return r.ctx.box31={log,active:true,flying:false,paused:true,tick:301,busy:false,reviewing:false,
    view(){return this.flying?{...timeline(0),page:'pilot',rows:[{id:'fly',label:'Fly'},{id:'return',label:'Return'}]}:timeline()},
    open(source,tick){this.active=true;this.log.push(['open',source,tick])},
    act(id,v){this.log.push([id,v]);if(id==='close')this.active=false;if(id==='pause')this.paused=true;
      if(id==='fly')this.paused=false;if(id==='pilot'){this.paused=true;this.flying=true}},
    interrupt(){this.log.push(['lost']);this.paused=true}
  };
}
test.afterEach(()=>setLocale('en'));

test('all nine actions, scrub endpoints, step keys and language control have non-overlapping stereo targets',()=>{
  for(let n=0;n<=9;n++)for(const slider of [true,false]){
    const v=timeline(n);if(!slider)v.slider=null;
    const a=[...boxTargets31(v),entry20.box31];
    assert.equal(a.length,n+(slider?6:3));
    for(const [i,t] of a.entries()){
      assert(t.x>=0&&t.y>=0&&t.x+t.w<=1440&&t.y+t.h<=1024);
      assert(a.slice(i+1).every(q=>separate(t,q)));
      for(const h of [-.27,.27])for(const u of [.02,.52,.98]){
        const result=boxHit31(...ray(t,PANEL,u,.5,h),v);
        assert.equal(result.id,t.enabled===false?null:t.id);
      }
    }
    if(slider)for(const u of [-.008,.5,1.008]){
      const h=boxHit31(...ray(find(a,'seek'),PANEL,u),v);
      assert(Math.abs(h.fraction-Math.max(0,Math.min(1,u)))<1e-6);
    }
    assert.equal(boxHit31([0,0,0],[0,1,0],v),null);
  }
});
test('history entry keeps clip paging, seat, transport and translation controls intact',()=>{
  for(const mode of ['list','film']){
    const v={mode,paused:true,controls:true,more:true,duration:29,items:Array(6).fill({})};
    const prev=reviewTargets(v);
    v.box31=true;
    const t=find(reviewTargets(v),'history31'),p=reviewPanel(v);
    assert(prev.every(b=>separate(t,b)));assert(separate(t,entry20[mode]));
    assert.equal(reviewHit(...ray(t,p),v).id,'history31');
    assert.deepEqual(reviewTargets(v).filter(b=>b.id!==t.id),prev);
    if(mode==='film'){
      v.paused=false;assert(!reviewTargets(v).some(b=>b.id==='history31'));
      v.paused=true;v.controls=false;assert(!reviewTargets(v).some(b=>b.id==='history31'));
    }
  }
});
test('an actual paused 3D reel transfers its odd 50 Hz tick and lets go before opening history',async()=>{
  const r=await seat(),b=family(r),{ctx,core,xr,right,read,tap}=r;
  b.active=false;
  const restored=[];
  ctx.recordVisuals=true;
  ctx.cinema={prepare:(_,film)=>new Player(film),restore:(_,p)=>restored.push(p)};
  const db=ctx.blackbox=new FlightStore08(ctx,{storage:async()=>{throw Error('session only')}});
  core.controls(ctx.input.hands);for(let n=0;n<131;n++)core.step(1);
  const before=[core.hash(),db.tape.count,db.tape.last];
  await xr.review.open();await xr.review.select(0);
  const p=xr.review.player;assert(p);p.seek(.31);
  const entry=find(reviewTargets(xr.review.view()),'history31');
  aim(right,entry,reviewPanel(xr.review.view()));read();tap(right,0);
  assert.equal(xr.review.active,false);assert.deepEqual(restored,[p]);assert(xr.menu);
  const [id,desc,tick]=b.log[0];
  assert.equal(id,'open');assert.equal(tick,Math.round((p.film.first+.31)*50));
  assert.equal(desc.live,true);assert.equal(desc.flight,db.tape.flight);assert.equal(desc.last,db.tape.last);
  assert(!desc.samples&&!desc.movie);assert.deepEqual([core.hash(),db.tape.count,db.tape.last],before);
});
test('one physical click is one command, slider owns the initiating hand, left stick has single-tick pickup',async()=>{
  const r=await seat(),b=family(r),{left,right,read,xr}=r;
  const slider=find(controls(b),'seek');
  read();aim(left,slider,PANEL,.3);press(left,0);read();
  aim(left,slider,PANEL,.8);read();read();
  assert.deepEqual(b.log.map(a=>a[0]),['seek','seek']);
  assert(Math.abs(b.log[1][1]-.8)<1e-6);
  press(left);read();read();
  left.gamepad.axes[2]=-.9;read();read();read();
  left.gamepad.axes[2]=0;read();left.gamepad.axes[2]=.8;read();read();
  assert.deepEqual(b.log.slice(2).map(q=>q[0]),['prevTick','nextTick']);
  left.gamepad.axes[2]=0;read();
  b.row={last:600};b.first=200;
  right.gamepad.axes[2]=.86;read();read();
  assert.deepEqual(b.log.slice(4),[['seek',(b.tick+50-200)/400]]);
  right.gamepad.axes[2]=0;read();
  aim(right,find(controls(b),'pilot'));press(right,0);read();read();
  aim(right,find(controls(b),'fly'));read();assert(b.paused);
  press(right);read();press(left,1);press(right,5);read();
  assert(b.paused);assert.equal(xr.boxInput31.prompt,'hold');
  assert(!b.log.some(([k])=>k==='fly'));
});
test('a translation visit retains the branch cursor and held buttons cannot operate the history underneath',async()=>{
  const r=await seat(),b=family(r),{read,tap,right,xr}=r;
  const before=r.core.hash();read();aim(right,entry20.box31);tap(right,0);assert(xr.languagePage);
  aim(right,find(options20,'lang-es'));tap(right,0);
  assert.equal(locale(),'es');aim(right,find(options20,'back'));press(right,0);read();
  assert(!xr.languagePage);aim(right,find(controls(b),'pilot'));read();read();press(right);read();
  assert.deepEqual(b.log,[]);assert.equal(before,r.core.hash());assert(xr.menu);
});
test('read-only playback can pause and change view but never steers, even on tracking loss or a stale B edge',async()=>{
  const r=await seat(),b=family(r),{read,tap,left,right,xr}=r;
  Object.assign(b,{flying:true,paused:false,reviewing:true});const hands={...r.hands};
  read();tap(left,5);assert.equal(b.log[0][0],'view');
  press(right,1,4);right.gripSpace=pose(.13,.14,-.48);read();
  assert.deepEqual(r.hands,hands);assert.deepEqual(r.commands,[]);
  left.gripSpace.lost=true;read();assert(b.paused&&xr.menu);
  left.gripSpace.lost=false;press(right,5);read();read();assert(b.paused);
  press(right);read();tap(right,5);assert(!b.paused);
  tap(right,5);assert(b.paused);
  assert.deepEqual(b.log.map(q=>q[0]),['view','lost','fly','pause']);
});
test('several paused frames with one hand cannot arm B on the precise frame the other hand returns',async()=>{
  const r=await seat(),b=family(r),{read,right,left,xr}=r;
  Object.assign(b,{flying:true,paused:true});
  left.gripSpace.lost=true;
  for(let i=0;i<9;i++)read();
  left.gripSpace.lost=false;press(right,5);
  for(let i=0;i<6;i++)read();
  assert(b.paused&&xr.menu&&!b.log.some(([id])=>id==='fly'));
  press(right);read();read();
  assert(b.paused&&xr.menu&&xr.boxInput31.armed);
  press(right,5);read();
  assert(!b.paused);assert.equal(b.log.filter(([id])=>id==='fly').length,1);
});
test('closing a library with B consumes the release and keeps the seat paused',async()=>{
  const r=await seat(),b=family(r);r.read();press(r.right,5);r.read();r.read();r.read();
  assert(!b.active&&r.xr.menu);assert.equal(r.ctx.state.warp,0);
  press(r.right);r.read();assert(r.xr.menu);
  assert.deepEqual(b.log.map(q=>q[0]),['close']);
});
test('trilingual text draws once per panel revision and neither eye inherits a live cockpit during review',()=>{
  const original=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>({text:[],fillText(t,x,y,w){
    assert([x,y,w].every(Number.isFinite));this.text.push(t)},clearRect(){this.text.length=0},
    beginPath(){},roundRect(){},moveTo(){},lineTo(){},closePath(){},arc(){},fill(){},stroke(){},measureText(s){return {width:s.length*10}}
  })})};
  try{
    const {ctx,xr}=fixture08(),ui=new XRConsole();
    xr.menu=true;const b=ctx.box31={active:true,view:()=>({...timeline(),metrics:[['Fuel','42 kg'],['G','1.21 g']]}),paused:true};
    for(const lang of ['en','zh-Hans','es']){
      setLocale(lang);ui.draw(ctx,xr,0);assert.equal(ui.mode,'box31');
      const revision=ui.menu.map.version;ui.draw(ctx,xr,3);assert.equal(ui.menu.map.version,revision);
      assert(ui.menu.g.text.includes(boxWord31('close')));assert(ui.menu.g.text.includes('42 kg'));
      assert(ui.menu.mesh.visible&&!ui.hud.mesh.visible&&!ui.guide.mesh.visible);
    }
    xr.menu=false;Object.assign(b,{paused:false,reviewing:true,flying:true,tick:125,separation:()=>11.99});
    ui.draw(ctx,xr,4);assert.equal(ui.mode,'box31-play');
    assert(!ui.menu.mesh.visible&&ui.hud.mesh.visible);assert(ui.hud.g.text.includes('T 2.50 s'));assert(ui.hud.g.text.includes('Δ 12.0 m'));
    ui.dispose();
  }finally{globalThis.document=original}
});
