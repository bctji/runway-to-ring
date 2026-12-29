// DFW release gate. Capture real game pixels and nonzero graph samples for
// both strikes. Audio goes to a silent test browser, never to a microphone.
// The detector observes the shipped page without injecting any Mach events.
import {chromium} from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import url from 'node:url';
import assert from 'node:assert/strict';
import {graphicsArgs} from './graphics.mjs';
const root=path.resolve(process.argv[3]||'build-web/index.html'),dest=path.resolve(process.argv[2]||'proof/dfw21');
fs.mkdirSync(dest,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs()});
const errors=[];
try{
 const pg=await browser.newPage({viewport:{width:1104,height:621}});pg.setDefaultTimeout(40000);
 pg.on('pageerror',e=>errors.push(e.message.slice(0,200)));
 await pg.addInitScript(()=>{
  const prev=AudioNode.prototype.connect;
  window.tapped=[];
  AudioNode.prototype.connect=function(node,...args){
    let res=prev.call(this,node,...args);
    if(node===this.context.destination && !this.tagged){
     this.tagged=true;
     let a=this.context.createAnalyser();a.fftSize=2048;prev.call(this,a);window.tapped.push(a);
    }
    return res
  }
 });
 await pg.goto(url.pathToFileURL(root).href+'?at=70&date=2026-11-12T13:05Z&lang=en&q=low&res=fixed');
 await pg.waitForFunction(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held);
 await pg.keyboard.press('Shift');
 console.log('initial',await pg.evaluate(()=>[orbitSketch.core.s.t,orbitSketch.state.view,orbitSketch.ctx.sound.state,orbitSketch.core.boom.mach,document.body.innerText.slice(0,180)]));
 if(await pg.evaluate(()=>orbitSketch.ctx.sound.state!=='running'))await pg.keyboard.press('y');
 await pg.evaluate(()=>{
   let o=orbitSketch,b=o.ctx.boom,orig=b.struckBy,buf=new Float32Array(2048);window.hits=[];window.observations=[];
   b.struckBy=function(ctx,h){hits.push([h.t,h.which,h.k,!!h.aboard]);return orig.call(b,ctx,h)};
   function sample(){
    let M=o.core.boom,s=o.core.s,peak=0;
    for(let a of tapped){a.getFloatTimeDomainData(buf);for(let v of buf)peak=Math.max(peak,Math.abs(v))}
    observations.push({t:s.t,m:M.mach,c:M.crossings,x:M.crossT,alt:s.alt,r:o.state.running,cloud:!!b.vapour?.mesh.visible,torn:!!b.torn?.mesh.visible,title:document.getElementById('mach')?.firstChild?.textContent,peak});
    if(M.crossings&&s.t-M.crossT>2.4)window.finished=1;else requestAnimationFrame(sample)
   }
   o.state.warp=50;sample()
 });
 await pg.waitForFunction(()=>observations.at(-1)?.m>.991,null,{timeout:62000});
 await pg.screenshot({path:path.join(dest,'DFW-Web-approach.png')});
 await pg.waitForFunction(()=>hits.length===1||observations.at(-1)?.m>1.003);
 await pg.screenshot({path:path.join(dest,'DFW-Web-front.png')});
 await pg.waitForFunction(()=>observations.at(-1)?.title==='MACH 1'||window.finished);
 await pg.screenshot({path:path.join(dest,'DFW-Web-Mach.png')});
 await pg.waitForFunction(()=>window.finished);await pg.screenshot({path:path.join(dest,'clear.png')});
 const r=await pg.evaluate(()=>({version:document.title,state:orbitSketch.ctx.sound.state,channels:tapped.length,wasm:!!orbitSketch.core.m,frames:observations,hits}));
 fs.writeFileSync(path.join(dest,'web-data.json'),JSON.stringify(r,null,1));
 const f=r.frames.find(x=>x.c),near=r.frames.filter(x=>Math.abs(x.t-f.x)<1.2);
 console.log(JSON.stringify({views:r.version,state:r.state,outputs:r.channels,n:r.frames.length,first:f,hits:r.hits,peak:Math.max(...near.map(v=>v.peak)),cloud:near.filter(v=>v.cloud).length,tear:near.filter(v=>v.torn).length,rate:[...new Set(near.map(v=>v.r))]}));
 assert.deepEqual(r.hits.map(h=>h[1]),['nose','tail']);assert(near.some(v=>v.cloud)&&near.some(v=>v.torn)&&near.some(v=>v.peak>.1));assert(near.every(v=>v.r===1))
 assert.deepEqual(errors,[]);
 const distance=r.hits[1][0]-r.hits[0][0];assert(distance>.30&&distance<.55);
 for(let h of r.hits)assert(near.some(v=>v.t>=h[0]&&v.t<h[0]+.155&&v.peak>.1),'No audible signal near '+h[1]);
 assert(near.some(v=>v.title==='MACH 1'));
 assert(!r.frames.at(-1).cloud&&!r.frames.at(-1).torn);
 console.log('PASS DFW departure, two measured hits, transonic cloud and recovery');
}finally{await browser.close()}
