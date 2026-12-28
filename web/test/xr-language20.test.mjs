// Edition 20. CPU fixtures exercise production XRFlight controller arbitration,
// both projected rays, the switched text sinks, and the actual Wasm pilot.
import test from 'node:test';
import assert from 'node:assert/strict';
import {locale,style,setLocale,setStyle,t} from '../src/i18n/index.js';
import {entry20,options20,drawLanguage20,languageHit20} from '../src/xr-language20.js';
import {VR_MENU,tile,PANEL} from '../src/xr-seat.js';
import {lunarTile19} from '../src/xr-lunar19.js';
import {reviewPanel,reviewTargets} from '../src/xr-review-ui09.js';
import {walkPanel11,walkTargets11,walkHit11} from '../src/xr-walk-panel11.js';
import {focus13,paintStatic13,paintKey13} from '../src/xr-switches13-print.js';
import {rayFocus20,BANKS13} from '../src/xr-switches13.js';
import {read08} from '../src/xr-hud08.js';
import {draw08} from '../src/xr-hud08-draw.js';
import {XRConsole} from '../src/xr-console.js';
import {fixture08} from './xr-hud08-cases.mjs';
import {pose,seat,press,aimAt} from './xr-pilot08-fixture.mjs';

const start=()=>{setLocale('en');setStyle('aviation');};
test.afterEach(start);
function canvas(){
  const words=[];
  return {words,fillText(s,x,y,w){assert([x,y,w].every(Number.isFinite));words.push(s);},
    clearRect(){words.length=0;},measureText(s){return {width:s.length*12};},
    createLinearGradient(){return {addColorStop(){}};},beginPath(){},roundRect(){},moveTo(){},lineTo(){},
    strokeRect(){},fill(){},stroke(){},arc(){},fillRect(){},closePath(){}};
}
const button=id=>options20.find(e=>e.id===id);
function aim(device,b,s=PANEL){
  const x=s.x+((b.x+b.w/2)/s.pixelsX-.5)*s.width,y=s.y+(.5-(b.y+b.h/2)/s.pixelsY)*s.height;
  const ox=device.handedness==='left'?-.24:.24,oy=-.23,oz=-.265;
  const dx=x-ox,dy=y-oy,dz=s.z-oz,n=Math.hypot(dx,dy,dz);
  const w=Math.sqrt((1-dz/n)/2);
  device.targetRaySpace=pose(ox,oy,oz,[dy/n/(2*w),-dx/n/(2*w),0,w]);
}
test('language regions leave every existing tile and selectable timeline clear',()=>{
  const separate=(a,b)=>a.x+a.w<=b.x||a.x>=b.x+b.w||a.y+a.h<=b.y||a.y>=b.y+b.h;
  for(const [b,rows] of [
    [entry20.seat,VR_MENU.map((_,i)=>tile(i))],
    [entry20.lunar,Array.from({length:16},(_,i)=>lunarTile19(i))],
    [entry20.list,reviewTargets({mode:'list',more:true,items:[{}]})],
    [entry20.film,reviewTargets({mode:'film',duration:4})],
    ...[{mode:'pause',basis:'body',eva:{available:true}},{mode:'pause',pack:true,eva:{active:true}},
      {mode:'watch',arrival:{}}].map(model=>[entry20.walk,walkTargets11(model)])
  ])for(const row of rows)assert(separate(b,row),row.id);
  for(const b of options20){
    for(const other of options20)if(other!==b)assert(separate(b,other));
    for(const k of [.01,.5,.99])assert.equal(languageHit20({x:b.x+k*b.w,y:b.y+k*b.h},true),b.id);
  }
});
test('both hands use the angled EVA sheet. A language option cannot arm or release a pack',()=>{
  for(const yaw of [0,.73,-1.1])for(const handedness of ['left','right']){
    const model={mode:'pause',pack:true,eva:{active:true,line:2},panelYaw:yaw};
    const s=walkPanel11(model);
    for(const b of [entry20.walk,...options20]){
      const x=((b.x+b.w/2)/s.pixelsX-.5)*s.width,y=s.y+(.5-(b.y+b.h/2)/s.pixelsY)*s.height;
      const offset=.19*(handedness==='left'?-1:1);
      const ray={pos:[Math.cos(yaw)*x-Math.sin(yaw)*offset,y,Math.sin(yaw)*x+Math.cos(yaw)*offset],
        quat:[0,-Math.sin(yaw/2),0,Math.cos(yaw/2)]};
      assert.equal(walkHit11({ray},model,{languagePage:b!==entry20.walk}).id,b.id);
    }
  }
});
test('each language and cockpit style leaves canonical owner, emergency limits and lock evidence distinct',()=>{
  const g=canvas(),{ctx,xr}=fixture08('sweep');
  for(const lang of ['zh-Hans','es','en']){
    setLocale(lang);drawLanguage20(g,[]);
    for(const text of ['English','简体中文','Español'])assert(g.words.some(w=>w.includes(text)));
    const v=read08(ctx,xr);assert.equal(v.owner,'PILOT');assert.match(v.action,/Arm 6/);
    draw08(g,v);assert(g.words.includes(t(v.action,'xr')));
    if(lang!=='en')assert.notEqual(t(v.action,'xr'),v.action);
    // A concurrent gear instruction takes priority over the countdown.
    assert.match(t(v.action,'xr'),/6.*X/);
    assert.match(t('A   Arm 6  /  DECK HOLD    19 s','xr'),/6.*19 s/);
    assert.equal(new Set(['GEAR DOWN','GEAR LOCKED','GEAR NO DATA'].map(s=>t(s,'xr'))).size,3);
    assert.match(t('LIFT   12.5 cm','xr-warning'),/12\.5 cm/);
    for(const mode of ['aviation','native','bilingual']){
      setStyle(mode);g.words.length=0;
      paintStatic13(g);paintKey13(g,'guard',{value:'FLY',tone:'amber'});
      assert(g.words.includes(mode==='native'?t('GEAR','xr-switch'):'GEAR'));
      assert(focus13('gear','LOCKED').includes('GEAR'));
      assert.notEqual(focus13('gear',''),focus13('gear','LOCKED'));
      if(mode!=='aviation')assert(focus13('gear','LOCKED').includes(t('Raise or lower gear','xr-focus')));
    }
  }
});
test('hardware rays supply focus on every switch without authorizing a press',()=>{
  for(const bank of BANKS13)for(const cell of bank.cells){
    const [x,y,z]=bank.out, w=Math.sqrt((1+z)/2);
    const hand={ray:{pos:cell.point.map((p,i)=>p+.2*bank.out[i]),quat:[-y/(2*w),x/(2*w),0,w]}};
    assert.equal(rayFocus20(hand,bank),cell.id);
    hand.squeeze=true;assert.equal(rayFocus20(hand,bank),null);
  }
});
test('one repaint per new preference, shared by both eyes, even during a paused frame',()=>{
  const old=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>canvas()})};
  try{
    const {ctx,xr}=fixture08(),ui=new XRConsole();
    xr.menu=xr.languagePage=true;
    ui.draw(ctx,xr,1);
    const version=ui.menu.map.version;
    setLocale('zh-Hans');ui.draw(ctx,xr,2);assert.equal(ui.menu.map.version,version+1);
    assert(ui.menu.g.words.includes('驾驶舱标记'));
    ui.draw(ctx,xr,3);assert.equal(ui.menu.map.version,version+1);
    setStyle('native');ui.draw(ctx,xr,4);assert.equal(ui.menu.map.version,version+2);
    xr.languagePage=false;ui.draw(ctx,xr,5);
    assert(ui.menu.g.words.includes('17C 至 2 号坪'));
    ui.dispose();
  }finally{globalThis.document=old;}
});
test('real paused Wasm pilot retains the same trajectory after left and right selections and held triggers',async()=>{
  async function run(switching){
    start();
    const r=await seat(),{xr,core,left,right,read,select,tap}=r;
    select('guide-orbit');select('resume');
    for(let i=0;i<12;i++){read();r.direct.step(r.ctx,1);}
    tap(right,5);assert(xr.menu);
    const before=[core.hash(),core.s.prop,core.s.t,structuredClone(r.hands),r.commands.length];
    const click=(hand,b)=>{aim(hand,b);tap(hand,0);};
    click(left,entry20.seat);assert(xr.languagePage);
    click(right,button(switching?'lang-zh-Hans':'lang-en'));
    click(left,button(switching?'style-native':'style-aviation'));
    click(left,button(switching?'lang-es':'lang-en'));
    assert.equal(locale(),switching?'es':'en');assert.equal(style(),switching?'native':'aviation');
    aim(right,button('back'));press(right,0);read();assert(!xr.languagePage);
    aimAt(right,'guide-start');press(right,0,5);read();read();
    assert(xr.menu);press(right);read();
    assert.deepEqual([core.hash(),core.s.prop,core.s.t,r.hands,r.commands.length],before);
    tap(right,5);assert(!xr.menu);
    const trace=[];
    for(let i=0;i<72;i++){read();r.direct.step(r.ctx,1);trace.push(core.hash());}
    return [trace,r.commands];
  }
  assert.deepEqual(await run(true),await run(false));
});
test('a replay stick held through Back must recenter before it can seek again',async()=>{
  const r=await seat(),{xr,left,right,tap,read}=r;read();
  const seeks=[];
  const player={film:{duration:44},angle:1,at:13,paused:true,rate:1,
    seek(at){seeks.push(at);this.at=at;}};
  Object.assign(xr.review,{mode:'film',title:'Test',meter:()=>'',player});
  read();assert(xr.review.stickReady);
  aim(right,entry20.film,reviewPanel(xr.review.view()));tap(right,0);
  assert(xr.languagePage);
  left.gamepad.axes[2]=.94;
  aim(right,button('lang-zh-Hans'));tap(right,0);
  aim(right,button('back'));tap(right,0);
  assert(!xr.languagePage&&xr.menu);
  read();read();read();
  assert.deepEqual(seeks,[]);
  assert.equal(player.at,13);
  left.gamepad.axes[2]=0;read();assert(xr.review.stickReady);
  left.gamepad.axes[2]=.94;read();
  assert.equal(seeks.length,1);assert(player.at>13);
});
test('paused film returns to its original cursor and tracking recovery follows a reason code',async()=>{
  const r=await seat(),{xr,right,tap}=r; r.read();
  Object.assign(xr.review,{mode:'film',title:'Test',meter:()=>'',player:{film:{duration:44},angle:1,at:13,paused:true,rate:1}});
  aim(right,entry20.film,reviewPanel(xr.review.view()));tap(right,0);assert(xr.languagePage);
  aim(right,button('lang-es'));tap(right,0);tap(right,5);
  assert(!xr.languagePage&&xr.review.player.paused&&xr.menu);
  assert.equal(xr.review.player.at,13);
  let received;
  xr.foot={interrupt(note){received=note;}};
  xr.reset('Sin seguimiento',true,'head');assert.match(received,/Resume walk/);
  xr.reset('Fly');assert.equal(received,'Fly');
});
