// Render the real 07 pilot route in a private Chrome profile. Compare a cold
// arrival, the same view after warmup, and deliberate late shader readiness.
import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const file=pathToFileURL(resolve(process.argv[2]||'../build-web/index.html')).href;
const dest=resolve(import.meta.dirname,'../proof',process.argv[3]||'walls07');mkdirSync(dest,{recursive:true});
const before=process.argv.includes('--before'), check=process.argv.includes('--force-warm');
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking','--mute-audio','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1366,height:768}}),errors=[];
p.setDefaultTimeout(160000);
p.on('pageerror',e=>{console.log('pageerror',e.message);errors.push(e.message);});
p.on('console',m=>{if(/GL_INVALID|shader error|uncaught/i.test(m.text()))errors.push(m.text().slice(-200));});
try{
 await p.goto(file+'?guided=demo&q=medium&res=fixed'+(check?'&warm':''));
 await p.waitForFunction(()=>window.orbitSketch?.state.whole&&orbitSketch.core.s.t>0);
 console.log('Chrome',b.version(),await p.evaluate(()=>{
   const {ctx,state,warmer:w,core:c,renderer:r}=orbitSketch;
   state.warp=0;
   const log=window.wallTrace=[],gate=window.gate={force:false};
   const names=['open.hull','open.walls','deck.walls','deck.floor','open.ground'];
   const old=r.renderBufferDirect,fit=w.fit.bind(w);
   w.fit=(m,o)=>gate.force&&names.includes(o.name)?false:fit(m,o);
   r.renderBufferDirect=function(camera,scene,geometry,mat,obj,group){
     const watch=scene&&geometry.instanceCount!==0&&names.includes(obj.name)&&w.scenes.some(a=>a.scene===scene);
     const left=w.leftOut,n=r.info.render.calls;
     const result=old.call(this,camera,scene,geometry,mat,obj,group);
     if(watch)log.push({frame:r.info.render.frame,time:c.s.t,part:obj.name,forced:gate.force,
        required:!!mat.userData.must,omitted:w.leftOut>left,drawn:r.info.render.calls>n,eye:ctx.ring.open?.eye?.toArray()});
     return result;
   };
   window.advance=t=>{
     while(c.s.t<t-.001){
        const last=c.s.t;ctx.direct07.step(ctx,Math.min(1000,Math.round((t-c.s.t)*50)));
        if(last===c.s.t)throw Error('stopped at '+c.s.t+' '+ctx.direct07.j.fail);
     }
   };
   window.advance(758);
   return {ahead:ctx.ahead,parallel:w.parallel,t:c.s.t};
 }));
 await p.waitForFunction(()=>wallTrace.some(v=>v.part==='open.walls'));
 await p.evaluate(()=>window.advance(1790));
 await p.waitForFunction(()=>wallTrace.some(v=>v.time===1790));
 await p.screenshot({path:resolve(dest,'outside.png')});
 await p.evaluate(()=>window.advance(1898));
 await p.waitForFunction(()=>wallTrace.some(v=>v.time===1898));
 const shot=async name=>{
   await p.screenshot({path:resolve(dest,name+'.png')});
   const summary=await p.evaluate(()=>({t:orbitSketch.core.s.t,draws:wallTrace.length,skips:wallTrace.filter(v=>v.omitted).length,latest:wallTrace.slice(-3).map(x=>[x.part,x.omitted,x.drawn]),eye:orbitSketch.ring.open.eye.toArray()}));
   console.log(name,JSON.stringify(summary));return summary;
 };
 const cold=await shot('first');
 await p.waitForFunction(()=>wallTrace.filter(v=>v.time===1898&&v.part==='open.walls'&&v.drawn).length>=5);
 // The demo camera eases back from its broadside view in real time even
 // during pause. Wait for a stable eye, independently of shader readiness.
 await p.waitForFunction(()=>{
    const q=wallTrace.filter(v=>v.time===1898&&v.part==='open.walls');
    return q.length>16&&Math.hypot(...q.at(-1).eye.map((x,i)=>x-q.at(-16).eye[i]))<1e-5;
 });
 const warm=await shot('settled');
 await p.evaluate(()=>{window.gate.force=true;});
 const wait=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))));
 await wait();const delay=await shot('delay');
 await p.evaluate(()=>{window.gate.force=false;});
 await wait();const returned=await shot('recovered');
 assert.equal(cold.t,returned.t);
 for(let i=0;i<3;i++)assert(Math.abs(warm.eye[i]-returned.eye[i])<.25, 'camera changed');
 await p.evaluate(()=>window.advance(1935));await wait();await shot('strip');
 const log=await p.evaluate(()=>wallTrace);
 writeFileSync(resolve(dest,'trace.json'),JSON.stringify(log,null,1));
 const own=log.filter(x=>x.part==='open.walls');
 console.log('Natural early frames',own.slice(0,6).map(x=>[x.frame,x.required,x.omitted,x.drawn]));
 assert.deepEqual(errors,[]);
 if(!before){
   for(const part of ['open.walls','open.hull','deck.walls','deck.floor','open.ground']){
     const a=log.filter(x=>x.part===part);console.log('Part',part,a.length,'skipped',a.filter(x=>x.omitted).length,'drawn',a.filter(x=>x.drawn).length);assert(a.length&&a.some(x=>x.forced),part);
     assert(a.every(x=>!x.omitted&&x.drawn),part);
   }
 }
 console.log('PASS wall checks');
}finally{await b.close()}
