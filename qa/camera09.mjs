import { graphicsArgs } from './graphics.mjs';
// Exercise the standalone page with real clicks and keyboard events.
// Count completed renderer draws in the live pass, excluding shader warm-up.
import { chromium } from 'playwright';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';
import assert from 'node:assert/strict';

const channel=process.argv[2]||'msedge';
const file=resolve(process.argv[3]||'build-web/index.html');
const out=resolve(process.argv[4]||'proof/camera09-'+channel);
mkdirSync(out,{recursive:true});
const sha=createHash('sha256').update(readFileSync(file)).digest('hex');
const browser=await chromium.launch({channel,headless:true,args:graphicsArgs()});
const summary={channel,version:browser.version(),sha,errors:[],shots:[]};
const report=()=>writeFileSync(join(out,'camera09.json'),JSON.stringify(summary,null,2)+'\n');
try {
  console.log(channel,summary.version,sha);
  const page=await browser.newPage({viewport:{width:1216,height:684}});
  page.setDefaultTimeout(120000);
  page.on('pageerror',err=>summary.errors.push(err.message));
  page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|shader error/i.test(m.text()))summary.errors.push(m.text().slice(0,350));});
  const wait=fn=>page.waitForFunction(fn,null,{polling:120});
  const render=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
  async function start(query) {
    await page.goto(pathToFileURL(file).href+'?q=low&res=fixed&'+query);
    await wait(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held&&orbitSketch.ctx.direct07?.ready);
    await page.evaluate(()=>{
      const o=window.orbitSketch,{ctx,renderer,pipeline,craft}=o;
      const draw=renderer.renderBufferDirect,paint=pipeline.render;
      let row=null;
      window.frames09=[];
      pipeline.render=function(...args){
        row={t:ctx.s.t,view:ctx.VIEWS[o.state.view],body:0,ports:0,engine:0};
        try{return paint.apply(this,args);}
        finally{frames09.push(row);if(frames09.length>90)frames09.shift();row=null;}
      };
      renderer.renderBufferDirect=function(...args){
        const [cam,scene,,,object]=args;
        const k=object===craft.mesh?'body':object===ctx.fx.parts.ports.mesh?'ports':object===ctx.fx.parts.plumes.mesh?'engine':null;
        const before=renderer.info.render.calls;
        const result=draw.apply(this,args);
        if(k&&row&&cam===ctx.camera&&scene===ctx.near&&renderer.info.render.calls>before)row[k]++;
        return result;
      };
    });
    await render();
  }
  async function shot(name) {
    await render();
    const r=await page.evaluate(()=>{
      const o=orbitSketch,{ctx,core,craft,state}=o;
      const root=document.getElementById('guide07'),active=root.querySelector('[data-camera][aria-pressed=true]');
      const header=document.getElementById('top').getBoundingClientRect();
      const panel=root.getBoundingClientRect();
      const boxes=[...root.querySelectorAll('button')].filter(b=>b.getClientRects().length).map(b=>{
        const r=b.getBoundingClientRect();
        return {text:b.innerText,x:r.x,y:r.y,w:r.width,h:r.height};
      });
      return {view:ctx.VIEWS[state.view],chosen:active?.dataset.camera||null,selected:root.dataset.camera,
        ready:ctx.direct07.ready,demo:ctx.direct07.demo,phase:ctx.direct07.j.phase,t:core.s.t,
        auto:core.s.auto,body:craft.group.visible,required:craft.mesh.material.userData.must,
        jet:ctx.fx.parts.ports.mesh.visible,push:core.craft.pushZ,windshield:ctx.windshield.mode,
        engine:ctx.fx.parts.plumes.mesh.visible,folded:ctx.quick07?.el.dataset.folded,
        size:[innerWidth,innerHeight],overflow:root.scrollWidth-root.clientWidth,boxes,
        heightOverflow:root.scrollHeight-root.clientHeight,above:panel.top-header.bottom,
        draws:frames09.slice(-4),parallel:o.warmer.parallel};
    });
    console.log(name,r.view,r.chosen,r.windshield,r.t,r.push,JSON.stringify(r.draws.at(-1)));
    summary.shots.push({name,...r});report();
    await page.screenshot({path:join(out,name+'.png')});
    assert(r.required && r.auto===0,'mandatory skin and pilot flight');
    assert.equal(r.selected,r.view);
    assert.equal(r.chosen,['chase','cockpit'].includes(r.view)?r.view:null);
    assert(r.overflow<=1,'horizontal overflow '+r.overflow);
    if(r.ready)assert(r.above>=0,'brief covers header by '+(-r.above));
    for(const b of r.boxes)assert(b.x>=0 && b.x+b.w<=r.size[0]+1,'off-screen control '+JSON.stringify(b));
    return r;
  }
  const click=selector=>page.locator(selector).click();
  const key=key=>page.keyboard.press(key);
  const choose=(part,name)=>click('#guide09-view-'+part+' [data-camera="'+name+'"]');

  await start('guided=orbit&view=cockpit');
  const brief=await shot('01-orbit-brief-cockpit');
  assert.equal(brief.chosen,'cockpit');assert(!brief.body && brief.ready);
  await click('#guide07 [data-cmd="guide-go"]');
  await page.keyboard.down('u');
  await wait(()=>orbitSketch.core.craft.pushZ<-.1 && orbitSketch.ctx.direct07.j.pending===2);
  const inSeat=await shot('02-orbit-cockpit-rcs');
  assert(!inSeat.body&&!inSeat.jet&&!inSeat.engine);
  assert.equal(inSeat.draws.at(-1).ports,0);
  assert.equal(inSeat.draws.at(-1).body,0);

  await choose('flight','chase');
  await wait(()=>orbitSketch.ctx.windshield.mode==='chase' && frames09.at(-1)?.ports>0);
  const chase=await shot('03-orbit-chase-rcs');
  assert(chase.body && chase.jet && chase.push<0);
  assert(chase.draws.at(-1).body>0 && chase.draws.at(-1).ports>0);
  assert(await page.evaluate(()=>frames09.every(f=>!f.ports||f.body>0)),'no detached port draw, even during first switch');
  await key('v');
  await wait(()=>orbitSketch.ctx.windshield.mode==='cockpit');
  const back=await shot('04-v-cockpit-rcs');
  assert(!back.body && !back.jet && back.push<0);
  await key('Shift+b');
  await wait(()=>!orbitSketch.ctx.windshield.on && frames09.at(-1)?.body>0);
  const cabin=await shot('05-cockpit-original-instruments');
  assert(cabin.body && cabin.jet && cabin.chosen==='cockpit' && !cabin.windshield);
  await page.keyboard.up('u');
  await key('Shift+b');
  await wait(()=>orbitSketch.ctx.windshield.mode==='cockpit');
  await key('Backspace');
  await wait(()=>orbitSketch.ctx.direct07.ready);
  const retry=await shot('06-retry-cockpit');
  assert(retry.ready && retry.chosen==='cockpit');
  await key('v');
  await wait(()=>orbitSketch.ctx.VIEWS[orbitSketch.state.view]!=='cockpit');
  await shot('07-v-other-camera');
  await key('f');
  await wait(()=>orbitSketch.ctx.camera.fov<2);
  await choose('brief','chase');
  await wait(()=>orbitSketch.ctx.camera.fov>30);
  await render();
  await click('#guide07 [data-cmd="guide-start"]');
  await wait(()=>orbitSketch.ctx.direct07.initial==='launch'&&orbitSketch.state.whole);
  const dfw=await shot('08-dfw-brief-chase');
  assert(dfw.ready && dfw.chosen==='chase' && dfw.t===0);
  await choose('brief','cockpit');
  await click('#guide07 [data-cmd="guide-watch"]');
  await wait(()=>orbitSketch.ctx.direct07.demo&&orbitSketch.core.s.t>0);
  const demo=await shot('09-cockpit-demo');
  assert(demo.chosen==='cockpit' && demo.demo);
  await key('Space');
  await wait(()=>!orbitSketch.ctx.direct07.demo);
  assert.equal((await shot('10-cockpit-return')).chosen,'cockpit');
  await click('#quick07-fold');
  await key(']');
  await wait(()=>document.body.classList.contains('clear'));
  assert(!await page.locator('#guide07').isVisible());
  await key(']');
  await wait(()=>!document.body.classList.contains('clear'));
  await choose('flight','chase');
  const restored=await shot('11-clear-restored-chase');
  assert.equal(restored.folded,'true');

  await start('guided=orbit');
  const fresh=await shot('12-default-orbit-chase');
  assert(fresh.ready&&fresh.chosen==='chase'&&fresh.body);
  for(const [width,height] of [[1024,576],[390,844],[640,360],[800,480]]){
    await page.setViewportSize({width,height});
    await shot('13-brief-'+width);
  }
  await click('#guide07 [data-cmd="guide-go"]');
  await wait(()=>orbitSketch.ctx.direct07.j.pending===2);
  await shot('14-gate-800');
  await page.setViewportSize({width:390,height:844});
  await shot('15-gate-390');
  await choose('flight','cockpit');
  await shot('16-compact-cockpit');
  await page.setViewportSize({width:1216,height:684});
  await start('guided&view=chase');
  assert.equal((await shot('17-query-chase')).chosen,'chase');
  await page.locator('#guide09-view-brief [data-camera="cockpit"]').focus();
  await key('Enter');
  await wait(()=>orbitSketch.ctx.windshield.mode==='cockpit');
  await click('#guide07 [data-cmd="guide-orbit"]');
  await wait(()=>orbitSketch.ctx.direct07.initial==='transfer'&&orbitSketch.state.whole);
  assert.equal((await shot('18-keyboard-camera-practice')).chosen,'cockpit');
  assert.deepEqual(summary.errors,[]);
  summary.passed=true;
  console.log('PASS',channel,summary.shots.length,'camera checks');
} finally {
  report();
  await browser.close();
}
