// node qa/box-session31.mjs <proof directory> play/runway-to-ring.html es
// A clean, temporary Chrome profile. All mission changes come from the user's
// actual buttons, range element and keyboard. IndexedDB checks are read-only.
import {strict as assert} from 'node:assert';
import {writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';

const dest=resolve(process.argv[2]||'proof/box-session31'),src=process.argv[3]||'build-web/index.html',lang=process.argv[4]||'es';
const url=/^https?:/.test(src)?src:pathToFileURL(resolve(src)).href;
mkdirSync(dest,{recursive:true});
const report={ok:false,lang,errors:[],shots:{}},errors=report.errors;
const save=()=>writeFileSync(resolve(dest,'box-session31.json'),JSON.stringify(report,null,2));
const browser=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs()});
const context=await browser.newContext({viewport:{width:1440,height:864},deviceScaleFactor:1});
let p;
const wait=(f,timeout=60000)=>p.waitForFunction(f,null,{polling:'raf',timeout});
const key=k=>p.keyboard.press(k);
const frame=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
const button=id=>p.locator('[data-box31="'+id+'"]:visible').first();
async function click(id){
  await button(id).click({timeout:12500});await frame();
}
async function fresh(where){
  if(p)await p.close();
  p=await context.newPage();p.setDefaultTimeout(120000);
  p.on('pageerror',e=>errors.push(String(e.stack||e).slice(0,670)));
  p.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('/favicon.ico'))errors.push(m.text().slice(0,390))});
  await p.goto(url+'?'+where+'&lang='+lang+'&q=low&res=fixed',{waitUntil:'domcontentloaded'});
  await wait(()=>window.orbitSketch?.ctx?.box31&&orbitSketch.state.whole&&!orbitSketch.state.held,140000);
}
const state=()=>p.evaluate(()=>{
  const c=orbitSketch.ctx,b=c.box31,t=b.take,v=b.active&&b.view(),a=c.core,gl=c.renderer.getContext();
  const meta=h=>h&&({id:h.id,kind:h.kind,serial:h.serial,parent:h.parent,first:h.first,last:h.last,fork:h.fork,flight:h.flight});
  return {lang:document.documentElement.lang,now:Math.round(a.s.t*50),hash:a.hash(),gear:a.s.gear,
    roll:c.input.hands.roll,fuel:a.s.prop,auto:a.s.auto,guard:a.guard?.on,
    parkedHash:b.parent?.core?.hash(),tape:[c.blackbox.tape.flight,c.blackbox.tape.last,c.blackbox.tape.count],
    tick:b.tick,active:!!b.active,flying:!!b.flying,hold:!!b.paused,busy:!!b.busy,review:!!b.reviewing,
    page:v?.page,note:v?.note,options:v?.rows?.filter(q=>q.enabled!==false).map(q=>q.id),
    parent:b.reference?.id,ghost:!!b.ghost?.mesh?.visible,shown:b.showGhost,
    items:b.items?.map(meta),row:meta(b.row),take:t?.id,done:t?.done,
    gl:gl.getError(),lost:gl.isContextLost(),title:!!c.front.first}
});
async function shot(name){
  await frame();
  const q=report.shots[name]=await state();
  console.log(name,q.now,q.hash,q.page,q.tick,q.options?.join(','),q.note);save();
  await p.screenshot({path:resolve(dest,name+'.png'),timeout:18000});
  assert.equal(q.lang,lang);assert(!q.lost&&!q.gl);assert.deepEqual(errors,[]);
  return q;
}
// All payload buffers and non-binary fields enter the digest. No data is
// imported, changed or written through this inspection.
async function records(){
  return p.evaluate(async()=>{
    const name='RunwayToRing-Flights-31';
    if(indexedDB.databases&&!(await indexedDB.databases()).some(v=>v.name===name))throw Error('Missing history');
    const open=indexedDB.open(name),db=await new Promise((ok,bad)=>{
      open.onupgradeneeded=()=>open.transaction.abort();
      open.onerror=()=>bad(open.error);open.onsuccess=()=>ok(open.result)
    });
    const req=db.transaction('history','readonly').objectStore('history').getAll();
    const rows=await new Promise((ok,bad)=>{req.onsuccess=()=>ok(req.result);req.onerror=()=>bad(req.error)});
    db.close();
    const hash=async data=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',data))].map(h=>h.toString(16).padStart(2,'0')).join('');
    const meta=rows.find(r=>Array.isArray(r.rows));if(!meta)throw Error('Missing catalog');
    const result={};
    for(const {id,serial,first,last,kind,parent,fork} of meta.rows){
      const data=rows.find(x=>x.id===id&&x.serial===serial&&x.data);
      if(!data)throw Error('Missing '+id);
      const parts=[];
      const json=JSON.stringify(data,(_,v)=>{
        if(v instanceof Map)return [...v.entries()];
        if(v instanceof ArrayBuffer||ArrayBuffer.isView(v)){
          const bytes=v instanceof ArrayBuffer?new Uint8Array(v):new Uint8Array(v.buffer,v.byteOffset,v.byteLength);
          parts.push(hash(bytes));return [v.constructor.name,bytes.length,parts.length]
        }
        if(typeof v==='number'&&(!Number.isFinite(v)||Object.is(v,-0)))return Object.is(v,-0)?'-0':String(v);
        return v;
      });
      result[id]={serial,first,last,kind,parent,fork,digest:await hash(new TextEncoder().encode(json+'|'+(await Promise.all(parts)).join('|')))}
    }
    return result
  });
}
async function seek(requested){
  const got=await button('seek').evaluate((slider,t)=>{
    if(slider.type!=='range'||slider.step!=='1'&&slider.step!=='')throw Error('Expected a one-tick range');
    if(t<Number(slider.min)||t>Number(slider.max))throw Error('Out of range '+t+' / '+slider.min+' … '+slider.max);
    slider.value=String(t);
    slider.dispatchEvent(new Event('input',{bubbles:true}));
    slider.dispatchEvent(new Event('change',{bubbles:true}));return Number(slider.value);
  },requested);
  assert.equal(got,requested);await frame();assert.equal((await state()).tick,requested);
}
const odd=n=>n%2?n:n+1;
async function startPilot(tick,name){
  await seek(tick);await click('pilot');
  await wait(()=>{const b=orbitSketch.ctx.box31;return b.flying&&b.paused&&!b.busy},115000);
  const held=await shot(name);
  assert.equal(held.tick,tick);assert.equal(held.now,tick);
  assert(!held.review&&!held.done);assert.equal(held.auto,0);return held;
}
async function move(key,steps){
  const start=(await state()).now;
  await p.keyboard.down(key);
  try{
    await p.waitForFunction(t=>orbitSketch.ctx.core.s.t*50>=t,start+steps,{timeout:12000});
    const v=await state();assert(v.now>start&&(!v.active||!v.hold));
    if(key==='a'||key==='d')assert(Math.abs(v.roll)>.001,'Roll request failed');
  }finally{await p.keyboard.up(key)}
}
async function flight(n,t,name){
  await click('fly');await wait(()=>!orbitSketch.ctx.box31.paused);
  await move(n===1?'d':'a',24);await move(n===1?'s':'w',23);
  await p.waitForFunction(t=>orbitSketch.ctx.core.s.t*50>=t,t+(n===1?325:110),{timeout:25000});
  await key('Escape');await wait(()=>orbitSketch.ctx.box31.paused&&!orbitSketch.ctx.box31.busy);
  const held=await shot(name);assert(held.now>t+100&&held.flying&&!held.review&&!held.done);
  await click('save');await wait(()=>!orbitSketch.ctx.box31.busy);
  await button('return').waitFor({timeout:20000});
  await click('return');await wait(()=>!orbitSketch.ctx.box31.flying&&!orbitSketch.ctx.box31.busy);
  return held;
}
async function history(child){
  await fresh('history31');
  await wait(()=>{const b=orbitSketch.ctx.box31;return b.active&&!b.busy&&b.items?.length>=2});
  await click('row0');await wait(()=>orbitSketch.ctx.box31.view()?.page==='select'&&!orbitSketch.ctx.box31.busy);
  const q=await shot('Reopened');assert.equal(q.row.id,child);
  return q;
}
async function compare(child,branch){
  await seek(branch.fork+125);
  await click('original');
  await wait(()=>{const b=orbitSketch.ctx.box31;return b.flying&&!b.busy&&b.reviewing},100000);
  await frame();
  const before=await state();assert.equal(before.parent,branch.parent);
  if(before.hold){
    if(await button('ghost').isVisible()){
      const shown=before.shown;
      await click('ghost');assert.notEqual((await state()).shown,shown);
      if(shown)await click('ghost')
    }
    await click('fly')
  }
  await wait(()=>orbitSketch.ctx.box31.ghost?.mesh?.visible,14000);
  const q=await shot('Replay');assert(q.review&&q.ghost&&q.shown);assert.equal(q.row.id,child);
  if(!(await state()).hold)await key('Escape');
  await wait(()=>orbitSketch.ctx.box31.paused);
  await click('return');
  await wait(()=>!orbitSketch.ctx.box31.flying&&!orbitSketch.ctx.box31.busy);
  await history(child);
}
try{
  await fresh('scene=aerobatics');
  await wait(()=>!orbitSketch.ctx.front.first&&orbitSketch.ctx.blackbox.tape.count>45);
  await move('a',12);
  await wait(()=>orbitSketch.ctx.blackbox.tape.count>640);
  await key('Shift+k');await p.locator('#rec08[open]').waitFor({timeout:12000});
  const base=await shot('Recorder');assert(!base.auto);
  await p.locator('#rec-history31').click();
  await click('live');await wait(()=>orbitSketch.ctx.box31.view()?.page==='select'&&!orbitSketch.ctx.box31.busy);
  const live=await shot('Timeline'),first=odd(live.row.first+95);
  assert(live.row.last-first>=500);
  await startPilot(first,'Pilot');
  const childEnd=await flight(1,first,'Branch');
  const ready=await shot('Saved');
  assert.equal(ready.now,base.now);assert.equal(ready.hash,base.hash);
  assert.deepEqual(ready.tape,base.tape);
  const rows=report.first=await records();
  const child=Object.keys(rows).find(id=>rows[id].kind==='pilot'&&rows[id].fork===first);
  assert(child,'The first manual flight must be durable');
  const parent=rows[child].parent;
  assert.equal(rows[parent].kind,'original');assert.equal(rows[child].last,childEnd.now);
  await history(child);await compare(child,rows[child]);
  const next=odd(first+90);await startPilot(next,'NestedPilot');
  const nestedEnd=await flight(2,next,'NestedFlight');
  await shot('Family');
  const all=report.final=await records();
  const nested=Object.keys(all).find(id=>all[id].parent===child&&all[id].fork===next);
  assert(nested,'A nested manual flight must point to its own parent');
  assert.equal(all[nested].last,nestedEnd.now);
  assert.deepEqual(all[child],rows[child]);assert.deepEqual(all[parent],rows[parent]);
  report.unchanged=true;report.ok=true;
  console.log('PASS actual manual Black Box → pilot → fresh browser page → ghost playback → nested pilot, both sources identical',lang)
}catch(e){
  report.failure=String(e.stack||e).slice(0,900);report.last=await state().catch(()=>null);
  console.error(report.failure,JSON.stringify(report.last)?.slice(-1600));
  await p?.screenshot({path:resolve(dest,'Issue.png'),timeout:9500}).catch(()=>{});
  process.exitCode=1
}finally{save();await browser.close()}
