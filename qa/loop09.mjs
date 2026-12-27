import { graphicsArgs } from './graphics.mjs';
// Edition 09 · one private Chrome session, one active page at a time.
// node.exe qa/loop09.mjs [optional-path-to-standalone-html]
// All scene controls are user-facing inputs. The only simulator calls in
// evaluate/waitForFunction read state. No skipped frames or injected poses.
import {chromium} from 'playwright';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const root=resolve(import.meta.dirname,'..');
const out=join(root,'proof','loop09');
mkdirSync(out,{recursive:true});
const html=readFileSync(process.argv[2]?resolve(process.argv[2]):join(root,'build-web','index.html'));
const sha=createHash('sha256').update(html).digest('hex');
assert(html.includes('loop-ready09')&&html.includes('loop-pull09'),'Rebuild Web 09 first');
const copy=join(out,'private-'+sha.slice(0,12)+'.html');
writeFileSync(copy,html);
const base=pathToFileURL(copy).href;
const result={sha,started:new Date().toISOString(),browser:'',passed:false,checks:[],errors:[]};
const save=()=>writeFileSync(join(out,'results.json'),JSON.stringify(result,null,2)+'\n');
const log=(name,s)=>{
 result.checks.push({name,...s});save();
 console.log(name,JSON.stringify(s));
};
const browser=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs(true)});
result.browser=browser.version();
save();
let p;
const wait=(f,a)=>p.waitForFunction(f,a,{polling:'raf',timeout:360000});
const frame=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
const ready=()=>p.locator('#loop-ready09');
const pull=()=>p.locator('#loop-pull09');
const state=()=>p.evaluate(()=>{
 const {core,ctx,state}=orbitSketch,{s,guard:g,deck:d,ringAir:a}=core;
 const l=ctx.loopPractice,h=ctx.input.hands;
 const box=document.getElementById('loop-ready09'),rect=box?.getBoundingClientRect();
 const panel=rect?.width>0;
 const overlap=[];
 if(panel)for(const id of ['controls-strip','btn-controls','sound-invite','buttons','quick07','stick','throttle','readouts','top']){
   const r=document.getElementById(id)?.getBoundingClientRect();
   if(r?.width&&r.height&&r.left<rect.right&&r.right>rect.left&&r.top<rect.bottom&&r.bottom>rect.top)overlap.push(id);
 }
 return {t:s.t,ready:l?.ready,repeat:l?.repeat,aborted:l?.aborted,path:l?.path,laps:l?.laps,
   end:l?.end,released:l?.released,inverted:l?.inverted,up:l?.up,down:l?.down,back:l?.back,
   auto:s.auto,crash:s.crashed,hit:!!ctx.cityGuard.hit,saves:g.saves,guard:g.on,takes:ctx.cityGuard.takes,
   pitch:h.pitch,roll:h.roll,lever:h.throttle,thrust:s.throttle,speed:-d.along,height:d.height,vs:d.vertical,
   airPitch:a.pitch,bank:a.bank,assist:core.m._oc_loop_active(),hint:document.getElementById('hint').textContent,
   panel,text:panel?box.innerText:null,overlap,view:ctx.VIEWS[state.view]};
});
const shot=async name=>{
 const s=await state();log(name,s);
 await p.screenshot({path:join(out,name+'.png'),timeout:150000});
 assert.deepEqual(result.errors,[]);
 return s;
};
const check=s=>{
 assert.equal(s.auto,0);assert.equal(s.crash,0);assert(!s.hit);
 assert.equal(s.guard,1);assert.equal(s.saves,0);assert.equal(s.takes,0);
};
const start=async(repeat,touch=false)=>{
 if(p)await p.close();
 p=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1216,height:684},hasTouch:touch,offline:true});
 p.setDefaultTimeout(180000);
 p.on('pageerror',err=>{result.errors.push(err.message.slice(0,400));save();});
 p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|shader error/i.test(m.text())){result.errors.push(m.text().slice(0,400));save();}});
 console.log('Loading',repeat?'loops':'loop',result.browser,sha);
 await p.goto(base+'?scene='+(repeat?'loops':'loop')+'&q=low&res=fixed');
 await wait(()=>window.orbitSketch?.state.whole && !!orbitSketch.ctx.loopPractice);
 await pull().waitFor({state:'visible',timeout:20000});
 await frame();
 const s=await shot(repeat?'07-assisted-ready':'01-ready');
 check(s);assert(s.ready&&s.panel&&s.repeat===repeat&&!s.pitch&&s.lever===1);
 assert.deepEqual(s.overlap,[]);
 await frame();
 assert.equal((await state()).t,s.t);
 return s.t;
};
const mouse=async()=>{
 const r=await pull().boundingBox();assert(r);
 await p.mouse.move(r.x+r.width*.5,r.y+r.height*.5);
 await p.mouse.down();
};
try{
 const t0=await start(false);
 await p.keyboard.press('x');
 await p.locator('#loop-power09').waitFor({state:'visible'});
 const low=await shot('02-low-power');assert(low.ready&&!low.lever&&low.t===t0);
 await p.locator('#loop-power09').click();await pull().waitFor({state:'visible'});
 assert.equal((await state()).t,t0);
 await p.keyboard.press(']');
 await wait(()=>document.body.classList.contains('clear'));
 assert(!await ready().isVisible());
 await p.keyboard.press(']');await pull().waitFor({state:'visible'});
 await p.setViewportSize({width:800,height:480});await frame();
 await mouse();
 await wait(()=>!orbitSketch.ctx.loopPractice.ready);
 await p.mouse.move(7,79);
 await wait(t=>orbitSketch.core.s.t>=t+.2,t0);
 const held=await shot('03-mouse-held');check(held);
 assert(!held.ready&&!held.panel&&held.pitch===1&&!held.roll&&held.lever===1);
 await wait(t=>orbitSketch.ctx.loopPractice.inverted||orbitSketch.ctx.loopPractice.aborted||orbitSketch.core.s.t>t+17,t0);
 const upside=await shot('04-inverted');check(upside);assert(upside.inverted&&upside.pitch===1);
 const cue=await wait(t=>{
   const o=orbitSketch,l=o.ctx.loopPractice;
   if(l.path>=338&&l.down||l.aborted||o.core.s.t>t+18)
      return {t:o.core.s.t,path:l.path,down:l.down,pitch:o.ctx.input.hands.pitch,hint:document.getElementById('hint').textContent};
   return false;
 },t0);
 await p.mouse.up();
 const at=await cue.jsonValue();log('release-cue',at);assert(at.path>=338&&at.down&&at.pitch===1);
 await wait(t=>!!orbitSketch.ctx.loopPractice.end||orbitSketch.ctx.loopPractice.aborted||orbitSketch.core.s.t>t+20,t0);
 const finish=await shot('05-complete');check(finish);
 assert(finish.end&&finish.up&&finish.down&&finish.inverted&&finish.back&&finish.path>=360&&!finish.pitch&&!finish.aborted);
 await p.keyboard.press('Backspace');await pull().waitFor({state:'visible'});
 await mouse();await wait(()=>!orbitSketch.ctx.loopPractice.ready);
 await p.keyboard.press('Backspace');await pull().waitFor({state:'visible'});await p.mouse.up();await frame();
 const reset=await state();log('reset-held-mouse',reset);assert(reset.ready&&!reset.pitch&&reset.t===t0);
 await p.keyboard.down('d');await wait(()=>!orbitSketch.ctx.loopPractice.ready);
 const roll=await shot('06-roll');await p.keyboard.up('d');check(roll);assert(!roll.panel&&!roll.pitch&&roll.roll===1);
 await p.keyboard.press('Backspace');await pull().waitFor({state:'visible'});
 await p.keyboard.down('s');await wait(()=>!orbitSketch.ctx.loopPractice.ready);
 const key=await state();log('S-held',key);assert(!key.panel&&key.pitch===1);
 await p.keyboard.up('s');
 const t1=await start(true,true);
 const cdp=await p.context().newCDPSession(p);
 async function finger(type){
   let touchPoints=[];
   if(type==='touchStart'){
     const r=await pull().boundingBox();assert(r);
     touchPoints=[{x:r.x+r.width/2,y:r.y+r.height/2}];
   }
   await cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 }
 await finger('touchStart');
 await wait(t=>orbitSketch.core.s.t>t+.3,t1);
 const touch=await shot('08-touch-held');check(touch);
 assert(touch.pitch===1&&!touch.ready&&!touch.panel&&touch.assist===2);
 await wait(t=>orbitSketch.ctx.loopPractice.laps>=1||orbitSketch.ctx.loopPractice.aborted||orbitSketch.core.s.t>t+18,t1);
 const lap=await shot('09-assisted-lap');check(lap);assert(lap.laps>=1&&lap.pitch===1&&lap.assist===2);
 await finger('touchEnd');
 await wait(()=>orbitSketch.ctx.input.hands.pitch===0&&orbitSketch.core.m._oc_loop_active()===0);
 const free=await shot('10-touch-release');check(free);
 assert(free.released&&free.pitch===0&&free.laps>=1);
 await p.keyboard.press('Backspace');await pull().waitFor({state:'visible'});
 await finger('touchStart');await wait(()=>!orbitSketch.ctx.loopPractice.ready);
 await finger('touchCancel');await wait(()=>orbitSketch.ctx.input.hands.pitch===0);
 const cancel=await state();log('touch-cancel',cancel);assert(!cancel.pitch);
 assert.deepEqual(result.errors,[]);
 result.passed=true;
 console.log('PASS · Full mouse loop and held-touch assisted lap');
}catch(error){
 result.failure=String(error.stack||error).slice(0,1300);
 if(p)try{log('failure',await state());await p.screenshot({path:join(out,'failure.png'),timeout:15000});}catch{}
 throw error;
}finally{
 save();await browser.close();
}
