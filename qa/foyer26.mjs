// Direct front-hall start on the real player. Only the two-eye compositor,
// head pose and the two tracked controllers are supplied by the test. MIT.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFileSync} from 'node:fs';
import {rig} from './xr-runtime.mjs';
import {page,browser,errors,frames,press,stick,until,dest,lang,source} from './lunar-rig22.mjs';
const url=/^https:/.test(source)?source:pathToFileURL(resolve(source)).href;
const shots={};
const read=()=>page.evaluate(()=>{
  const {ctx:c,core}=orbitSketch,h=c.home24,d=c.ring.open?.sites24?.stations[0]?.detail;
  return {language:document.documentElement.lang,here:h.area.s.location,door:h.area.s.house.travel.front,
    position:{...h.area.p},paused:h.paused,focus:h.ui?.controls.lock,reading:core.systems?.tick,
    t:core.s.t,fuel:core.s.prop,ship:core.deck.onDeck,home:d?.group.uuid,hardware:d?.detail.stats,
    same:window.check26.visitor===h.area&&window.check26.state===h.area.s&&window.check26.core===c.core,
    tier:c.quality?.name,rebuilt:window.check26.open!==c.ring.open,
    xr:c.xr.active,frames:rig.n,gl:c.renderer.getContext().getError(),width:document.documentElement.scrollWidth,
    viewport:innerWidth}
});
const capture=async name=>{
  const q=shots[name]=await read();
  console.log(name,q.here,q.t,q.door,q.paused,q.frames,q.position.z);
  if(q.xr){
    await page.evaluate(()=>{rig.img=null;rig.grab=true});
    await until(()=>rig.img);
    const {img,stats}=await page.evaluate(()=>({img:rig.img,stats:rig.stats}));
    assert.equal(stats.gl,0);assert(stats.diff>6500);
    writeFileSync(resolve(dest,name+'.png'),Buffer.from(img.split(',')[1],'base64'));
  }else await page.screenshot({path:resolve(dest,name+'.png')});
  assert(q.gl===0&&q.home&&q.ship&&q.here==='homestead'&&q.reading===Math.round(q.t*50));
  assert.equal(q.fuel,shots.Welcome.fuel);assert(q.same);
  // A change of renderer tier disposes the old OpenRing. The same
  // visitor and live state must bind to a stable new display instance.
  assert.equal(q.home,q.rebuilt?shots.Menu.home:shots.Welcome.home);
  assert.equal(q.language,lang);assert.equal(q.width,q.viewport);
  assert.deepEqual(errors,[]);return q
};
try{
  await page.addInitScript(rig);
  await page.addInitScript(()=>{
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>raf(()=>setTimeout(()=>fn(performance.now()),56))
  });
  await page.goto(url+'?journey&vr&q=low&lang='+lang);
  await until(()=>window.orbitSketch?.ctx?.home24?.active&&orbitSketch.state.whole&&
    orbitSketch.ctx.home24.area.s.time>.2&&orbitSketch.ctx.xr?.button&&!orbitSketch.ctx.xr.button.disabled);
  await page.evaluate(()=>{
    const c=orbitSketch.ctx;
    window.check26={visitor:c.home24.area,state:c.home24.area.s,core:c.core,open:c.ring.open}
  });
  await capture('Welcome');
  await page.setViewportSize({width:390,height:789});await page.waitForTimeout(700);
  await capture('Phone');
  await page.setViewportSize({width:960,height:576});
  await page.evaluate(()=>{rig.deny=false;rig.stepMS=80});
  await page.locator('.d24-live [data-home24="enter"]:visible').click();
  await until(()=>rig.n>10&&orbitSketch.ctx.xr.drawn&&orbitSketch.ctx.home24.active&&
    !orbitSketch.ring.stale&&orbitSketch.ring.open?.sites24?.stations[0]?.detail&&orbitSketch.state.whole);
  await frames(6);
  if((await capture('Menu')).paused)await press(5);
  await frames(6);
  assert(!(await capture('Foyer')).paused);
  if(!(await read()).door)await press(4);
  await frames(16);assert.equal((await capture('Open')).door,1);
  await stick(0,-1,32,'L');
  const outside=await capture('Outside');
  assert(outside.position.z>shots.Foyer.position.z+2.4);
  console.log('PASS');
}finally{
  writeFileSync(resolve(dest,'door26.json'),JSON.stringify({shots,errors},null,2));
  await browser.close()
}
