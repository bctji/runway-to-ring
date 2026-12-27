// Instrument checks on the integrated offline game. No control emulation
// apart from real keyboard/mouse input and page commands to choose a scene.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
if (import.meta.main && !process.env.NODE_TEST_CONTEXT) {
  const root = resolve(import.meta.dirname,'../..');
  const {chromium} = createRequire(import.meta.url)(resolve(root,'qa/node_modules/playwright'));
  const file = pathToFileURL(resolve(process.argv[2] || resolve(root,'build-web/index.html'))).href;
  const out = resolve(root,'proof/windshield07',process.argv[3] || 'page');
  mkdirSync(out,{recursive:true});
  const b = await chromium.launch({channel:'chrome',headless:true,args:[
    '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist',
    '--mute-audio','--disable-background-networking','--no-first-run']});
  const errors=[],records={};
  try {
    const p = await b.newPage({viewport:{width:1280,height:720}});
    p.setDefaultTimeout(120000);
    p.on('pageerror',e=>{console.error('Page error',String(e));errors.push(String(e));});
    p.on('request',q=>{if (/^https?:/.test(q.url())) errors.push(q.url());});
    p.on('console',msg=>{if (/GL_INVALID|shader error|uncaught/i.test(msg.text()))errors.push(msg.text().slice(-200));});
    const until=f=>p.waitForFunction(f,null,{polling:100});
    const press=k=>p.keyboard.press(k);
    const read=()=>p.evaluate(()=>{
      const {ctx,state,core:c}=orbitSketch,w=ctx.windshield,doc=document;
      const show=sel=>{const n=doc.querySelector(sel);return n&&getComputedStyle(n).visibility==='visible'&&n.getBoundingClientRect().width>0;};
      return {t:c.s.t,auto:c.s.auto,view:ctx.VIEWS[state.view],mode:w.mode,on:w.on,
        guide:w.cue?.source,aim:w.cue?.aim,frame:w.frame,range:w.range,symbols:w.symbols,box:w.box,
        speed:{tas:c.s.tas,vorb:c.s.vorb,floor:Math.hypot(c.deck.along,c.deck.across,c.deck.vertical)},
        vs:{earth:c.s.vs,floor:c.deck.vertical},hand:ctx.input.hands,drive:c.s.throttle,
        visible:show('#windshield'),classic:show('#fd-display'),oldVelocity:show('#fpm'),panel:show('#pad-flight'),
        pads:ctx.padGuide.active,ready:ctx.padGuide.ready,controls:doc.body.classList.contains('controls-open'),
        classes:doc.body.className,status:doc.getElementById('statusline').innerText};
    });
    const shot=async key=>{
      await p.screenshot({path:resolve(out,key+'.png')});
      const a=records[key]=await read();
      console.log(key,JSON.stringify([a.t,a.view,a.mode,a.guide,a.frame?.frame,a.frame?.speed,a.frame?.vertical,a.status]));
      if (a.visible) {
        assert.equal(a.classic,false);assert.equal(a.oldVelocity,false);
        const m=a.frame;
        assert.equal(a.auto,0);
        assert(Math.abs(m.vertical-a.vs[m.frame==='RING'?'floor':'earth'])<1e-6);
        assert(Math.abs(m.speed-a.speed[{RING:'floor',ORBIT:'vorb',EARTH:'tas'}[m.frame]])<.01);
        assert(a.box.yawWidth<=a.box.w*.36&&a.box.yawWidth<a.box.heightTape);
      }
      assert.deepEqual(errors,[]);
      return a;
    };
    const ready=()=>until(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held);
    const visible=()=>until(()=>orbitSketch.ctx.windshield?.mode==='cockpit'&&!orbitSketch.ctx.windshield.el.hidden);
    const cockpit=async()=>{
      if ((await read()).auto) {await press('Space');await until(()=>orbitSketch.core.s.auto===0);}
      if (!(await read()).on) {await press('Shift+b');await until(()=>orbitSketch.ctx.windshield.on);}
      for (let i=0;i<5;i++) {
        const {view}=await read();
        if (view==='cockpit') break;
        await press('v');
        await p.waitForFunction(old=>orbitSketch.ctx.VIEWS[orbitSketch.state.view]!==old,view);
      }
      await visible();
    };
    const scene=async name=>{
      await p.evaluate(n=>orbitSketch.command(n),name);
      await ready();
      await cockpit();
      await p.waitForTimeout(600);
    };
    await p.goto(file+'?scene=runway&q=low&res=fixed');
    await ready(); console.log('ready',b.version());
    assert(!(await read()).on);
    if ((await read()).auto) { await press('Space');await until(()=>orbitSketch.core.s.auto===0); }
    const original=await shot('original-chase');
    assert(!original.visible);
    await press('Shift+b'); await until(()=>orbitSketch.ctx.windshield.mode==='chase');
    assert((await shot('manual-chase')).visible);
    await cockpit();
    await press('8'); await p.waitForTimeout(2100);
    const runway=await shot('runway');
    assert(runway.visible&&runway.frame.frame==='EARTH');
    await p.mouse.move(1150,130); await p.mouse.move(1200,285);
    assert(!(await read()).controls);
    await press(']'); await until(()=>document.body.classList.contains('clear'));
    assert(!(await shot('clear')).visible);
    await press(']'); await visible();
    await press('Shift+b'); await until(()=>!orbitSketch.ctx.windshield.on);
    assert(!(await read()).visible);
    await press('Shift+b'); await visible();
    await press('v'); await until(()=>orbitSketch.ctx.windshield.mode!=='cockpit');
    await cockpit();
    await p.locator('#btn-controls').click();
    await until(()=>document.body.classList.contains('controls-open'));
    assert((await shot('controls')).controls);
    assert.equal(await p.locator('#buttons [data-cmd=windshield]').count(),1);
    await p.locator('#btn-controls').click();
    await press('Space'); await until(()=>orbitSketch.core.s.auto&&!orbitSketch.ctx.windshield.mode);
    assert(!(await read()).visible);
    await scene('scene-final');
    await p.waitForTimeout(2400);
    await shot('long-final');
    await press('Shift+p');await until(()=>orbitSketch.ctx.flightPath.on);
    await shot('held-path');await press('Shift+p');
    await scene('scene-glide');await p.waitForTimeout(1700);
    const descent=await shot('glide'); assert(descent.frame.vertical<0);
    await scene('scene-edge');await p.waitForTimeout(1700);
    assert((await shot('climb')).frame.vertical>0);
    await scene('scene-orbit');await p.waitForTimeout(1800);
    assert((await shot('orbit')).frame.frame==='ORBIT');
    await scene('scene-floor');await p.waitForTimeout(1500);
    assert((await shot('floor')).frame.frame==='RING');
    await scene('pad-start');
    await until(()=>orbitSketch.ctx.padGuide.ready);
    const pad=await shot('pad-ready'); assert(pad.panel&&pad.guide==='pad');
    await p.setViewportSize({width:800,height:540});await p.waitForTimeout(450);
    assert((await shot('pad-compact')).panel);
    await p.locator('#pad-fly').click();await until(()=>!orbitSketch.ctx.padGuide.ready);
    await p.waitForTimeout(2000);
    const manual=await shot('pad-hand');assert(manual.guide==='pad'&&manual.t>pad.t);
    await press('Shift+6');await until(()=>!orbitSketch.ctx.padGuide.active);
    await press('Space');await until(()=>orbitSketch.core.s.auto&&!orbitSketch.ctx.windshield.mode);
    assert(!(await read()).visible);
    assert.deepEqual(errors,[]);
    console.log('PASS windshield chrome');
  } finally {
    writeFileSync(resolve(out,'frames.json'),JSON.stringify({file,records,errors},null,2));
    await b.close();
  }
}
