// node qa/box-xr31.mjs <proof directory> play/runway-to-ring.html en
// Pilot a real Dallas flight and its alternate. Only the XR compositor,
// hand poses, buttons and headset clock are supplied by the test.
import {strict as assert} from 'node:assert';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {browser,page,frames,press,errors,dest,lang,enter} from './lunar-rig22.mjs';
import {inspectStereo25} from './service25-rig.mjs';
import {boxTargets31} from '../web/src/xr-box31.js';
import {PANEL,tile,VR_MENU} from '../web/src/xr-seat.js';
import {reviewPanel,reviewTargets} from '../web/src/xr-review-ui09.js';
const report={simulatedXR:true,lang,errors,ok:false,shots:{}};
const save=()=>writeFileSync(resolve(dest,'box-xr31.json'),JSON.stringify(report,null,2));
const wait=(fn,t=55000)=>page.waitForFunction(fn,null,{timeout:t,polling:'raf'});
const status=()=>page.evaluate(()=>{
  const c=orbitSketch.ctx,x=c.xr,b=c.box31,g=c.renderer.getContext(),p=x.review.player;
  const v=b?.active&&b.view(),hands=c.input.hands,[l,r]=x.pose?.views||[];
  return {xr:x.active,n:rig.n,menu:x.menu,mode:x.panel?.mode,drawn:x.drawn,
    lang:document.documentElement.lang,gl:g.getError(),lost:g.isContextLost(),
    ipd:l&&r&&Math.hypot(...['x','y','z'].map(k=>l.transform.position[k]-r.transform.position[k])),
    time:Math.round(c.core.s.t*50),hash:c.core.hash(),fuel:c.core.s.prop,gear:c.core.s.gear,
    auto:c.core.s.auto,aircraft:c.craft.group.uuid,ring:c.ring.group.uuid,
    tape:[c.blackbox.tape.flight,c.blackbox.tape.count,c.blackbox.tape.last],
    hold:b?.paused,active:b?.active,busy:b?.busy,flying:b?.flying,watching:b?.reviewing,
    tick:b?.tick,source:b?.row?.id,prompt:x.boxInput31?.prompt,armed:c.pilotHost30?.armed,
    cursor:p&&Math.round((p.film.first+p.at)*50),review:x.review.mode,
    roll:hands.roll,branchRoll:c.pilotHost30?.p?.held?.roll,
    text:v?.title,note:v?.note,options:v?.rows?.filter(q=>q.enabled!==false).map(q=>q.id)}
});
async function shot(name){
  await frames(4);
  await page.evaluate(()=>{
    // An isolated history panel has its own completed stereo frame. The
    // parked world can still be waiting to warm after the return cut.
    rig.img=null;
    const c=orbitSketch.ctx;
    if(c.box31.active&&!c.box31.flying&&c.xr.drawn&&c.xr.panel.mode==='box31')rig.s.layer.copy();
    else rig.grab=true;
  });
  await wait(()=>!!rig.img);
  const {img,stats}=await page.evaluate(()=>({img:rig.img,stats:rig.stats}));
  const pixels=await page.evaluate(inspectStereo25),q=await status();
  writeFileSync(resolve(dest,name+'.png'),Buffer.from(img.split(',')[1],'base64'));
  report.shots[name]={...q,pixels,stats};save();
  console.log(name,q.mode,q.time,q.tick,q.hash,q.options?.join(','),q.note);
  assert(q.xr&&q.drawn&&!q.gl&&!q.lost&&Math.abs(q.ipd-.064)<1e-7);
  assert(!stats.gl&&stats.lo&&stats.hi&&stats.diff>6000);
  assert.equal(pixels.width,1280);assert.equal(pixels.height,640);
  assert(pixels.colours.every(n=>n>16)&&pixels.delta>60);
  assert.deepEqual(errors,[]);assert.equal(q.lang,lang);
  return q;
}
async function choose(surface,b,fraction=.5,hand='R'){
  assert(b&&b.enabled!==false,'Missing or disabled control');
  const x=surface.x+((b.x+b.w*fraction)/surface.pixelsX-.5)*surface.width;
  const y=surface.y+(.5-(b.y+b.h*.5)/surface.pixelsY)*surface.height;
  await page.evaluate(({x,y,hand})=>{rig[hand].targetRaySpace={position:{x,y,z:-.3},orientation:{x:0,y:0,z:0,w:1}}},{x,y,hand});
  await frames(3);await press(0,hand);await frames(3);
}
const seat=id=>choose(PANEL,tile(VR_MENU.findIndex(t=>t[0]===id)));
async function review(id,fraction=.5){
  const v=await page.evaluate(()=>orbitSketch.ctx.xr.review.view());
  return choose(reviewPanel(v),reviewTargets(v).find(t=>t.id===id),fraction);
}
async function box(id,fraction=.5,hand='R'){
  const v=await page.evaluate(()=>orbitSketch.ctx.box31.view());
  const t=boxTargets31(v).find(t=>t.id===id&&t.enabled);
  assert(t,id+' in '+JSON.stringify(v).slice(0,760));
  return choose(PANEL,t,fraction,hand)
}
const same=(a,b)=>{for(const k of ['time','hash','fuel','gear','aircraft','ring','tape'])assert.deepEqual(a[k],b[k],k)};
async function record(){
  await enter('&res=fixed');
  await wait(()=>orbitSketch.state.whole&&!orbitSketch.state.held);
  await seat('scene-aerobatics');
  await wait(()=>orbitSketch.state.whole&&!orbitSketch.state.held&&orbitSketch.ctx.xr.menu);
  await press(5);
  await wait(()=>!orbitSketch.ctx.xr.menu&&orbitSketch.ctx.blackbox.tape.count>=240);
  await press(5);
  const parent=await shot('Original');
  assert(parent.menu&&parent.tape[1]>=240);
  await seat('black-box');
  await wait(()=>orbitSketch.ctx.xr.review.view().items.some(x=>x.live));
  await shot('Recordings');
  await review('clip-0');
  await wait(()=>orbitSketch.ctx.xr.review.player?.paused);
  await review('seek',.35);
  const film=await shot('Film');same(film,parent);assert(Number.isSafeInteger(film.cursor));
  await review('history31');
  await wait(()=>{const b=orbitSketch.ctx.box31;return b.active&&!b.busy&&b.view().slider});
  const selected=await shot('Timeline');assert.equal(selected.tick,film.cursor);
  await box('seek',.58);
  const coarse=await status();assert.notEqual(coarse.tick,film.cursor);
  await box('nextTick',.5,'L');const fine=await status();assert.equal(fine.tick,coarse.tick+1);
  if(!(fine.tick%2))await box('prevTick');
  const timing=await shot('Chosen');
  assert.equal(timing.tick%2,1);
  return {parent,timing};
}
async function fly({parent,timing}){
  await box('pilot');
  await wait(()=>{const b=orbitSketch.ctx.box31;return b.flying&&!b.busy&&b.paused},90000);
  const handoff=await shot('Handoff');
  assert.equal(handoff.tick,timing.tick);assert.equal(handoff.time,timing.tick);
  assert.equal(handoff.auto,0);assert(!handoff.watching&&handoff.hold);
  await page.evaluate(()=>{rig.L.gamepad.buttons[1].pressed=true});
  await press(5);assert.equal((await status()).time,timing.tick);
  await page.evaluate(()=>{rig.L.gamepad.buttons[1].pressed=false});await frames(5);
  await box('fly');
  await wait(()=>orbitSketch.ctx.pilotHost30.armed&&!orbitSketch.ctx.box31.paused);
  await page.evaluate(()=>{rig.R.gamepad.buttons[1].pressed=true});await frames(3);
  await page.evaluate(()=>{const u=.061;rig.R.gripSpace.orientation={x:0,y:0,z:-Math.sin(u),w:Math.cos(u)}});
  await frames(4);const grip=await status();report.grip=grip;
  assert(grip.time>handoff.time&&Math.abs(grip.branchRoll??grip.roll)>.001);
  await page.evaluate(()=>{rig.R.gamepad.buttons[1].pressed=false;rig.R.gripSpace.orientation={x:0,y:0,z:0,w:1}});
  await shot('Flying');
  await page.evaluate(()=>{rig.loss=rig.L.gripSpace});await frames(3);
  const lost=await shot('Paused');assert(lost.hold&&lost.time>handoff.time);
  await page.evaluate(()=>{rig.loss=null;rig.R.gamepad.buttons[5].pressed=true});await frames(4);
  same(lost,await status());
  await page.evaluate(()=>{rig.R.gamepad.buttons[5].pressed=false});await frames(4);
  await box('return');
  await wait(()=>{const b=orbitSketch.ctx.box31;return !b.flying&&!b.busy});
  const history=await shot('History');assert(history.active);
  for(let i=0;i<3&&(await status()).active;i++)await box('close');
  await wait(()=>!orbitSketch.ctx.box31.active);
  const end=await shot('Seat');same(parent,end);assert(end.menu);
}
try{
  await fly(await record());
  report.ok=true;
  console.log('PASS headset Black Box film cursor, odd tick, pilot, tracking loss and original',lang);
}catch(e){
  report.failure=String(e.stack||e).slice(0,950);report.last=await status().catch(()=>null);
  console.error(report.failure,JSON.stringify(report.last)?.slice(-950));
  if(report.last?.drawn)await shot('Issue').catch(()=>{});
  process.exitCode=1;
}finally{save();await browser.close()}
