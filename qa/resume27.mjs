// A departure, hard reload, and matched thrust / mission receipts.
// No clock, aircraft, camera or control writes from the observer.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
const dir=resolve(process.argv[2]||'proof/resume27'),src=process.argv[3]||'build-web/index.html',lang=process.argv[4]||'zh-Hans';
const file=(/^https:/.test(src)?src:pathToFileURL(resolve(src)).href);
mkdirSync(dir,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs()});
const p=await b.newPage({viewport:{width:1016,height:648}});
p.setDefaultTimeout(130000);
const errors=[],shots={};
const hold=(fn,t=210000)=>p.waitForFunction(fn,null,{timeout:t,polling:90});
p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack?.slice(0,420))});
p.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('favicon.ico'))errors.push(m.text().slice(0,500))});
const read=()=>p.evaluate(()=>{
 const c=orbitSketch.ctx,h=c.home24,a=h.area,d=c.ferry27,f=d.d,l=d.ledger,core=c.core;
 return {id:f?.id,t:core.s.t,hash:core.hash(),prop:core.s.prop,park:f?.handback,deck:core.deck.onDeck,
  position:{...a.p},swim:a.swimming,place:a.s.location,tick:f?.tick,key:l.saved?.id,
  stamp:l.saved?.state,goal:d.rebuild?.state.tick,phase:f?.phase,speed:d.rate,feed:d.feed,
  gate:d.gate,prompt:d.prompt,loaded:d.loaded,ledger:l.issue,why:d.reason,fault:f?.issue,
  events:f?.events,traffic:c.traffic15?.ships.map(t=>[t.id,t.phase,t.s,t.c,t.h]),
  frame:c.renderer.getContext().getError(),paused:h.paused,words:document.body.innerText.slice(0,330),
  identity:core.recorder?.flight,owner:core.recorder?.fields?.length,recorded:core.recorder?.count,
  last:core.recorder?.last,tank:core.depot17?.stock}
});
const snap=async n=>{
 const q=shots[n]=await read();
 writeFileSync(resolve(dir,'trace.json'),JSON.stringify({lang,errors,shots},null,2));
 await p.screenshot({path:resolve(dir,n+'.png')});
 console.log(n,q.id,q.t,q.phase,q.prop,q.hash,q.fault,q.why,q.ledger,q.gate,q.speed,q.paused);
 assert(!q.frame&&!errors.length);return q
};
const tap=k=>p.locator('[data-home24="'+k+'"]:visible').first().click();
const key=k=>p.keyboard.press(k);
const ready=()=>hold(()=>window.orbitSketch?.ctx?.ferry27?.ready&&orbitSketch.state.whole&&orbitSketch.ctx.home24.area?.s.time>.12);
try{
 await p.goto(file+'?homecoming&lang='+lang+'&q=low');
 await ready();
 await snap('Start');await key('e');await hold(()=>orbitSketch.ctx.ferry27.airborne,8000);
 await p.keyboard.down('w');await hold(()=>orbitSketch.ctx.home24.area.p.z< -9.05,6000);await p.keyboard.up('w');
 await key('e');await hold(()=>orbitSketch.core.s.t>810||orbitSketch.ctx.ferry27.d.failed);
 await key('b');await hold(()=>orbitSketch.ctx.home24.paused,8000);
 const first=await snap('Suspended');assert(!first.fault&&first.gate&&first.stamp.tick===first.tick);
 await p.reload();await ready();
 const start=await snap('Offer');assert.equal(start.key,first.id);assert.equal(start.prompt,'previous');
 await tap('mission27');await hold(()=>orbitSketch.ctx.ferry27.rebuilding||orbitSketch.ctx.ferry27.loaded||orbitSketch.ctx.ferry27.reason,10000);
 await snap('Replay');
 await hold(()=>!orbitSketch.ctx.ferry27.rebuilding);const again=await snap('Recovered');
 for(const k of ['id','prop','t','tick','hash','position','traffic','tank','phase','events'])assert.deepEqual(again[k],first[k],k);
 assert(again.loaded&&again.paused);
 await key('b');await hold(()=>!orbitSketch.ctx.home24.paused,7000);
 await key('e');
 await hold(()=>orbitSketch.ctx.ferry27.rate===1&&orbitSketch.core.s.t>=1676||orbitSketch.ctx.ferry27.d.failed);
 const sky=await snap('Sky');assert(!sky.fault);
 await hold(()=>orbitSketch.core.s.t>1701.4);await snap('Swimmer');
 await hold(()=>orbitSketch.core.s.t>1710);await key('e');
 await hold(()=>orbitSketch.ctx.ferry27.d.parked||orbitSketch.ctx.ferry27.d.failed);const final=await snap('Parked');
 assert(!final.fault&&final.park&&final.id===first.id);
 await key('f');await hold(()=>orbitSketch.ctx.home24.paused,5000);await tap('report27');await snap('Record');
 console.log('PASS',JSON.stringify(final.park));
}catch(e){
 console.log('FAIL',e.stack?.slice(0,390));console.log('State',await read().catch(()=>null));await snap('Issue').catch(()=>{});process.exitCode=1;
}finally{await b.close()}
