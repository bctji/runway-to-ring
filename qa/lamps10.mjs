// On-foot pixel check of the real mast lights. Position the player's
// gaze at a single rack. Use the existing ladder spawn and renderer.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
import {MASTS,inRing} from '../web/src/ring-deck-plan.js';
import {directionTo} from '../web/src/arrival-playback.js';
const out=resolve('proof',process.argv[2]||'lamps');mkdirSync(out,{recursive:true});
const url=pathToFileURL(resolve(process.argv[3]||'build-web/index.html')).href;
const tiers=process.argv.includes('--old')?['low']:['low','high'];
const b=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs()});
try{
 for(const tier of tiers){
  const p=await b.newPage({viewport:{width:2200,height:1280}}),errors=[];
  p.setDefaultTimeout(90000);
  p.on('pageerror',e=>{console.log(String(e));errors.push(e.message)});
  p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,500));errors.push(m.text());}});
  await p.goto(url+'?scene=approach&res=fixed&q='+tier);
  await p.waitForFunction(()=>window.orbitSketch?.state.whole&&orbitSketch.core.s.auto===7);
  // Match the reported shot's actual evening landing. Capture both
  // editions at the same station rotation with active pad lighting.
  await p.evaluate(()=>{
    const {ctx,core:c,state}=orbitSketch;
    state.warp=0;
    for(let i=0;i<4500&&c.s.t<1297.5;i++)ctx.cityGuard.step(c,ctx.input.hands,1);
    if(!c.deck.onDeck || c.s.auto)throw Error('Expected parked ship');
    state.warp=1;
  });
  await p.keyboard.press('Enter');
  await p.waitForFunction(()=>window.orbitSketch?.state.whole&&orbitSketch.ctx.walk.v.on&&!orbitSketch.ctx.walk.v.down);
  // The ladder can place the fuselage across the intended sightline.
  // Use a checked point clear of the berth on both releases.
  const view=await p.evaluate(()=>{
    const v=orbitSketch.ctx.walk.v,w=v.core,flight=orbitSketch.core;
    const n=Math.max(0,Math.round((1318-flight.s.t)*50));
    if(n)flight.step(n);
    const s=5000*Math.PI/6-24.5,c=14;
    v.land.round(s,c,Infinity);
    if(!w.put(s,c))throw Error('walk point blocked');
    w.controls({fwd:0,right:0,run:false,jump:false,heading:0,pitch:0,use:false});
    w.step(0);v.prev=v.cur={...w.o};
    return {s:w.o.s,c:w.o.c,h:w.o.h,t:flight.s.t};
  });
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
  console.log('standing',view);
  const target=inRing(...MASTS.find(m=>m.pad===1&&m.i===-1&&m.j===1).head);
  const {ear,th}=await p.evaluate(()=>{const v=orbitSketch.ctx.walk.v;
    return {ear:v.cam.position.toArray(),th:v.core.o.upTheta};});
  const look=directionTo(ear,target,th,0);
  await p.evaluate(d=>{const v=orbitSketch.ctx.walk.v;v.look.heading=d.heading;v.look.pitch=d.pitch;},look);
  await p.waitForTimeout(800);
  await p.screenshot({path:resolve(out,tier+'-context.png')});
  const img=await p.screenshot({path:resolve(out,tier+'.png'),clip:{x:920,y:508,width:360,height:264}});
  const stats=await p.evaluate(async data=>{
    const bytes=Uint8Array.from(atob(data),ch=>ch.charCodeAt(0)),pic=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
    const cv=document.createElement('canvas');cv.width=pic.width;cv.height=pic.height;
    const g=cv.getContext('2d');g.drawImage(pic,0,0);const rgba=g.getImageData(0,0,cv.width,cv.height).data;
    const bright=new Set(),components=[];
    for(let x=116;x<244;x++)for(let y=80;y<184;y++){
      const i=y*cv.width+x;
      if(Math.min(rgba[4*i],rgba[4*i+1],rgba[4*i+2])>180)bright.add(i);
    }
    const count=bright.size;
    while(bright.size){
      const todo=[bright.values().next().value];let n=0;
      while(todo.length){
        const i=todo.pop();if(!bright.delete(i))continue;n++;
        todo.push(i-1,i+1,i-cv.width,i+cv.width);
      }
      if(n>=4)components.push(n);
    }
    return {count,components:components.sort((a,b)=>b-a).slice(0,10)};
  },img.toString('base64'));
  console.log(tier,look.range,stats);assert.deepEqual(errors,[]);
  if(!process.argv.includes('--old'))assert((stats.components[0]||0)<650,'An entire rack is blown out');
  writeFileSync(resolve(out,tier+'.json'),JSON.stringify(stats));
  await p.close();
 }
}finally{await b.close();}
