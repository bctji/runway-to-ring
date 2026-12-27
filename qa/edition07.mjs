// Edition 07 release checks. Headless Chrome loads the standalone game from disk.
import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const file=pathToFileURL(resolve(process.argv[2]||'../build-web/index.html')).href;
const dest=resolve(import.meta.dirname,'../proof',process.argv[3]||'browser07');mkdirSync(dest,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking','--mute-audio','--ignore-gpu-blocklist']});
try{
 const p=await browser.newPage({viewport:{width:1366,height:768}}),errors=[];
 p.setDefaultTimeout(110000);
 p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url());});
 p.on('pageerror',e=>{console.log('pageerror',e.message,e.stack?.slice(0,250));errors.push(e.message);});
 p.on('console',m=>{if(/GL_INVALID|shader error|uncaught/i.test(m.text())){console.log('Render failure',m.text());errors.push(m.text().slice(-200));}});
 const until=async(f,arg)=>{console.log('waiting',String(f));try{await p.waitForFunction(f,arg,{polling:100,timeout:String(f).includes('state.whole')?140000:20000});}catch(e){console.log('diagnose',await snapshot());throw e;}};
 const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
 const shot=async n=>{await settle();console.log('frame',n,await snapshot());await p.screenshot({path:dest+'/'+n+'.png'});assert.deepEqual(errors,[]);};
 const snapshot=()=>p.evaluate(()=>{const {state,ctx,core:c}=orbitSketch,d=ctx.direct07;
   return [c.s.t,d.j?.phase,d.j?.fail,d.cue?.label,d.ready,d.demo,state.view,c.s.auto,c.s.sas,c.guard.on,c.guard.saves,ctx.cityGuard.takes,ctx.windshield.on,ctx.windshield.mode,c.tv.hands,c.s.prop,document.querySelector('#statusline').textContent];});
 const key=async k=>{console.log('key',k);await p.keyboard.press(k)};
 const view=async(target)=>{
    for(let i=0;i<8;i++){
      const old=await p.evaluate(()=>orbitSketch.state.view);
      if(old===target)return;
      await key('v');await until(prev=>orbitSketch.state.view!==prev,old);
    }
    throw Error('View not found');
 };
 const click=s=>p.locator(s).click();
 const menu=async()=>{await key('Home');await until(()=>document.body.classList.contains('first'));};
 const roll=async(arg='')=>{await p.goto(file+(file.includes('?')?'&':'?')+'q=medium&res=fixed'+arg);await until(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held);};
 const guide=async()=>{await click('[data-first=guide-start]');await until(()=>orbitSketch.ctx.direct07.ready);await p.waitForTimeout(390);};
 const film=async()=>{
   const before=await p.evaluate(()=>{let w=orbitSketch;w.state.warp=0; w.ctx.cinema.observe(w.ctx,true);
     return [w.core.s.t,w.core.hash(),w.ctx.cinema.recorder.size,w.ctx.cinema.recorder.film().marks?.length];});
   console.log('replay before',before);
   await key('Shift+[');await until(()=>orbitSketch.ctx.cinema.playing!==null&&document.body.classList.contains('filming'));
   await key('4');await shot('spectator');
   await key('Escape');await until(()=>!orbitSketch.ctx.cinema.playing);
   const after=await p.evaluate(()=>[orbitSketch.core.s.t,orbitSketch.core.hash()]);assert.deepEqual(after,before.slice(0,2));
 };
 if(process.argv.includes('--hands')){
   await roll('&guided&view=chase');
   await until(()=>orbitSketch.ctx.direct07.ready);
   await shot('manual-ready');
   const result=await p.evaluate(()=>{
     // Fixed 50 Hz game steps; 10 Hz readings with a 0.60 s delay. Feed
     // successive physical axis values to the same controls used by the page.
     const {ctx,core:c,state}=orbitSketch,d=ctx.direct07;
     ctx.command('guide-go');
     let h={...d.hand},phase=null,q=[],target=h,passes=0,commands=[];
     const clamp=(n,w)=>Math.max(-w,Math.min(n,w));
     for(let i=0;i<180000&&!d.j.fail&&!d.j.finished;i++){
       if(!d.active||d.everDemo||c.s.auto||c.s.crashed||ctx.cityGuard.hit||c.guard.flying||ctx.cityGuard.active)throw Error('Lost pilot authority at '+c.s.t);
       if(d.j.phase!==phase){phase=d.j.phase;target={...h};q=[];}
       const cue=d.cue;
       if(i%5===0&&cue?.aim){q.push({at:i+30,aim:{...cue.aim},action:cue.action});passes++;}
       if(q.length&&q[0].at<=i){
         const a=q.shift();target=a.aim;
         if(a.action&&!d.j.armed){
           const key=String(a.action);
           ctx.input.key({key,preventDefault(){}},true);ctx.input.key({key,preventDefault(){}},false);
           for(const cmd of ctx.input.poll(.02)){commands.push([cmd,c.s.t]);ctx.command(cmd);}
         }
       }
       for(const k of ['pitch','roll','yaw','tx','ty','tz','throttle']){
         const want=Math.round((target[k]||0)*100)/100;
         h[k]+=clamp(want-h[k],.02*(k==='throttle'?.6:1.6));
       }
       if(+!!h.gear!==+!!target.gear){ctx.command('gear');h.gear=!!ctx.input.hands.gear;}
       if(+!!h.brake!==+!!target.brake){ctx.command('brake');h.brake=+!!ctx.input.hands.brake;}
       Object.assign(ctx.input.hands,h);ctx.input.throttleBy='lever';ctx.dt=.02;
       d.steer(ctx);d.step(ctx,1);
       if(i%10===0)ctx.cinema.observe(ctx,false);
     }
     state.warp=0;
     return {elapsed:c.s.t,phase:d.j.phase,fail:d.j.fail,pad:c.deck.tdPad+1,verdict:c.deck.tdVerdict,offset:c.deck.tdOff,sink:c.deck.tdSink,armed:c.guard.on,saves:c.guard.saves,takes:ctx.cityGuard.takes,passes,commands,demo:d.everDemo,hash:c.hash()};
   });
   console.log('manual simulated pilot',JSON.stringify(result));
   await shot('manual-result');
   assert(!result.demo&&result.phase==='parked'&&result.pad===2&&result.verdict===1&&result.armed&&!result.takes&&!result.saves);
   await film();
   await p.evaluate(()=>orbitSketch.state.warp=1);
   await key('Enter');await until(()=>orbitSketch.ctx.walk?.v.on);
   await shot('step-out');
 }else if(process.argv.includes('--flight')){
  if(process.argv.includes('--practice')){
    await roll('&guided=orbit');
    await until(()=>orbitSketch.ctx.direct07.ready);
    await click('#guide07 [data-cmd=guide-watch]');
  }else await roll('&guided=demo');
  await until(()=>orbitSketch.ctx.direct07?.demo&&orbitSketch.core.s.t>0);
  const live=process.argv.includes('--live');
  if(!live)await p.evaluate(()=>{orbitSketch.state.warp=0});
  // Batch through quiet segments, still flying every production step; capture
  // real WebGL frames of the craft, runway, sky, turn, final and arrival.
  let ended=false;
  for(const target of [1,41,146,758,1300,1579,1790,1865,1898,1935,1951,1985,2100]){
    if(live&&target===41)await view(1);
    if(live&&target===146)await view(0);
    if(live&&target===1951)await view(1);
    const result=await p.evaluate(target=>{
      const {ctx,core:c}=orbitSketch,d=ctx.direct07;
      while(c.s.t<target-.001&&!d.j.finished&&!d.j.fail&&!c.s.crashed&&!ctx.cityGuard.hit){
        const before=c.s.t;d.step(ctx,Math.min(500,Math.round((target-c.s.t)*50)));
        if(before===c.s.t)break;
      }
      return {t:c.s.t,phase:d.j.phase,fail:d.j.fail,end:d.j.finished,guard:c.guard.on,save:c.guard.saves,take:ctx.cityGuard.takes,offset:c.deck.tdOff,sink:c.deck.tdSink,pad:c.deck.tdPad+1,verdict:c.deck.tdVerdict,gear:c.s.gear,hit:ctx.cityGuard.hit?.id,hash:c.hash()};
    },target);
    if(live)await p.waitForTimeout(240);
    await shot('tour-'+target);console.log('flight',JSON.stringify(result));
    assert(!result.fail&&!result.save&&!result.take&&!result.hit&&result.guard);
    if(result.end){assert.equal(result.pad,2);assert.equal(result.verdict,1);ended=true;break;}
  }
  assert(ended);await film();
 }else{
  await roll();await shot('menu');
  if(process.argv.includes('--layout')){
    for(const [width,height] of [[1024,576],[390,844],[1366,768]]){
      await p.setViewportSize({width,height});await shot('menu-'+width);
      const inside=await p.evaluate(()=>{const list=Array.from(document.querySelectorAll('#first [data-first]')).filter(b=>b.getClientRects().length);return list.every(b=>b.getBoundingClientRect().right<=innerWidth+1&&b.getBoundingClientRect().left>=-1);});assert(inside);
    }
  }
  await guide();await shot('ready');
  if(process.argv.includes('--layout')){
    for(const [width,height] of [[1024,576],[390,844],[1366,768]]){
      await p.setViewportSize({width,height});await shot('guide-'+width);
      const inside=await p.evaluate(()=>{const box=document.querySelector('#guide07');return box.scrollWidth<=box.clientWidth+1;});assert(inside);
    }
  }
  assert.equal((await snapshot())[0],0);
  await key('Shift+b');await until(()=>!orbitSketch.ctx.windshield.on);await p.mouse.move(740,450);await view(0);
  await until(()=>orbitSketch.state.view===0);await shot('classic');
  assert(!(await snapshot())[12]);await key('Shift+b');await until(()=>orbitSketch.ctx.windshield.mode==='chase');await shot('chase');
  await click('#quick07-fold');await p.mouse.move(500,320);await p.mouse.down();await p.mouse.move(470,316,{steps:3});await p.mouse.up();
  await view(1);await until(()=>orbitSketch.state.view===1);await shot('folded');
  assert.equal(await p.locator('#quick07').getAttribute('data-folded'),'true');
  await click('#guide07 [data-lead="0.9"]');await click('#guide07 [data-cmd=guide-go]');
  await until(()=>orbitSketch.core.s.t>.3);await shot('manual');
  await p.keyboard.down('=');await until(()=>orbitSketch.ctx.input.hands.throttle>.2);await p.keyboard.up('=');
  await key('b');await until(()=>!orbitSketch.ctx.input.hands.brake);
  assert.equal((await snapshot())[7],0);await shot('own');
  await key('Shift+b');await until(()=>!orbitSketch.ctx.windshield.on);
  await key('Backspace');await until(()=>orbitSketch.ctx.direct07.ready);
  assert(!(await snapshot())[12]);await key('Shift+b');await until(()=>orbitSketch.ctx.windshield.on);
  await click('#guide07 [data-cmd=guide-watch]');await until(()=>orbitSketch.ctx.direct07.demo&&orbitSketch.core.s.t>1);
  await shot('demo');await key('Space');await until(()=>!orbitSketch.ctx.direct07.demo);
  await menu();await guide();await click('#guide07 [data-cmd=guide-orbit]');await until(()=>orbitSketch.ctx.direct07.initial==='transfer');
  await shot('orbit');assert(!(await snapshot())[2]);
  await click('#guide07 [data-cmd=guide-go]');await until(()=>orbitSketch.ctx.direct07.j.pending===2);
  await key('2');await until(()=>orbitSketch.ctx.direct07.j.phase==='intercept');
  await p.keyboard.down('s');await until(()=>orbitSketch.ctx.direct07.hand.pitch>.009);await p.keyboard.up('s');await settle();
  assert((await p.evaluate(()=>orbitSketch.ctx.direct07.hand.pitch))>0);
  await shot('trim');
  await click('#guide07 [data-cmd=guide-end]');
  assert.equal(await p.evaluate(()=>orbitSketch.core.m._oc_form_active()),0);
  await menu();await click('[data-first=scene-approach]');await until(()=>!orbitSketch.ctx.direct07.active&&orbitSketch.core.s.auto===7&&orbitSketch.core.s.t>0&&orbitSketch.state.whole&&!orbitSketch.state.held);
  await shot('arrival'); assert(!(await snapshot())[12]);
 }
 assert.deepEqual(errors,[]); console.log('PASS live browser');
}finally{await browser.close();}
