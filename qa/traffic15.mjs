// Local desktop and simulated XR validation. No network or navigation off the built file.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import {rig} from './xr-runtime.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const out=resolve(process.env.FLEET_CAPTURE||'proof/fleet15');
const href=pathToFileURL(resolve('build-web/index.html')).href;
mkdirSync(out,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs(true)});
try{
 const params=process.argv.slice(2);
 for(const test of params.length?params:['day','night','ring','xr']){
  const p=await b.newPage({viewport:{width:1500,height:880}});
  p.setDefaultTimeout(60000);const problems=[];
  p.on('pageerror',e=>{problems.push(e.message);console.log('Error',String(e.stack).slice(0,700));});
  p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|Shader Error/.test(m.text())){
    problems.push(m.text().slice(0,1200));console.log(problems.at(-1));}});
  if(test==='xr')await p.addInitScript(rig);
  const q=test==='xr'?'vr&q=low':test==='ring'?'scene=deck&world=open&q=medium':'spot=apron&q=medium&date=2026-11-12T'+(test==='night'?'03':'19')+':00Z';
  console.log('Loading',test,new Date().toISOString());
  await p.goto(href+'?'+q);
  await p.waitForFunction(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held);
  const shot=async name=>{
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))));
    await p.screenshot({path:resolve(out,name+'.png'),timeout:16000});
    const info=await p.evaluate(()=>{const {ctx:c,core:k}=orbitSketch,t=c.traffic15;
      return {t:k.s.t,range:k.s.ringRange,open:k.ringAir?.open,front:!!c.front.first,hit:c.cityGuard.hit,flight:c.spot15,
        flights:t.air.length,ground:t.earthView.root.visible,models:t.earthView.models.size,ring:t.ringView.root.visible,
        guests:t.ships.map(a=>[a.callsign,a.phase,a.pad,a.h]),aboard:t.ringView.models.size,fov:c.camera.fov,board:document.getElementById('traffic-board15')?.hidden,eye:c.cam.map(Math.round)};});
    console.log(name,JSON.stringify(info));
    assert(!info.hit);
    return info;
  };
  if(test==='xr'){
    await p.waitForSelector('#enter-vr:not(:disabled)');
    await p.evaluate(()=>{rig.deny=false;rig.stepMS=40;});
    await p.click('#enter-vr');
    await p.waitForFunction(()=>rig.n>4&&orbitSketch.ctx.xr.drawn&&!orbitSketch.state.held&&orbitSketch.ctx.traffic15.ringView.models.size===2);
    const i=await shot('stereo');assert(i.ring&&i.aboard===2);
  }else if(test==='ring'){
    await p.evaluate(()=>{const {command,core}=orbitSketch;
      if(!core.ringAir.open)command('world-open');command('scene-deck');});
    await p.waitForFunction(()=>!orbitSketch.state.held&&orbitSketch.ctx.traffic15.ringView.models.size===2);
    const i=await shot('pad');assert(i.ring&&i.aboard===2);
    await p.evaluate(()=>orbitSketch.command('traffic15'));
    assert.equal((await shot('ring-board')).board,false);
    await p.waitForFunction(()=>orbitSketch.core.s.t>=1126);
    for(const name of ['atlas','gateway']){
      await p.click('#traffic-board15 .tb-spot');const v=await shot(name);assert.equal(v.flight,name);
    }
    await p.keyboard.press('v');await p.waitForFunction(()=>!orbitSketch.ctx.spot15);
  }else{
    const i=await shot(test+'-apron');assert(i.models>0&&i.ground);
    for(const spot of test==='night'?['dallas','fort-worth']:['17c','dallas']){
      await p.evaluate(s=>orbitSketch.ctx.spot15=s,spot);
      await shot(test+'-'+spot);
    }
    if(test==='day'){
      await p.evaluate(()=>{orbitSketch.ctx.spot15='apron';orbitSketch.command('traffic15');});
      assert.equal((await shot('earth-board')).board,false);
    }
  }
  assert.deepEqual(problems,[]);
  await p.close();
 }
}finally{await b.close();}
