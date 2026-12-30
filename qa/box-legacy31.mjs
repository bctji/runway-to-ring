// Browser compatibility. Use the shipping pages and a new temporary profile.
// node qa/box-legacy31.mjs proof/old-clip play/runway-to-ring.html
// node qa/box-legacy31.mjs proof/online --hosted [--scene=runway] [--long]
// Local: --prior=path/to/Web-30.html overrides the pinned Git source.
import {strict as assert} from 'node:assert';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';

const dest=resolve(process.argv[2]||'proof/old-clip');
const opt=(flag,def)=>process.argv.find(a=>a.startsWith('--'+flag+'='))?.slice(flag.length+3)??def;
const scene=opt('scene','approach'),prior=opt('prior',''),hosted=process.argv.includes('--hosted');
const required=process.argv.includes('--long')?2000:145;
assert(['runway','approach','aerobatics','final','glide'].includes(scene));
const web30='ea6e9d2140798f6ae653426e09abb113dddba166';
const digest30='9cdf79a1db46e3b236e44678b73dceee813b660dd742a5740be11655fb61256d';
const digest=b=>createHash('sha256').update(b).digest('hex');
const root=resolve(import.meta.dirname,'..');
const path31=process.argv[3]&&!process.argv[3].startsWith('--')?process.argv[3]:'play/runway-to-ring.html';
const next=readFileSync(resolve(root,path31));
const report={ok:false,hosted,scene,bytes:{30:digest30,31:digest(next)},errors:[],shots:{}};
const save=()=>writeFileSync(resolve(dest,'box-legacy31.json'),JSON.stringify(report,null,2)+'\n');
mkdirSync(dest,{recursive:true});
let host='https://bctji.github.io/runway-to-ring',server,browser,context,p;
const click=id=>p.locator('[data-box31="'+id+'"]:visible').first().click({timeout:20000});
const wait=fn=>p.waitForFunction(fn,null,{timeout:140000,polling:'raf'});
const frame=()=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
async function load(v,query){
  if(p)await p.close();
  p=await context.newPage();p.setDefaultTimeout(160000);
  p.on('pageerror',e=>report.errors.push(String(e.stack||e).slice(0,360)));
  p.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('/favicon.ico'))report.errors.push(m.text().slice(0,260))});
  const url=host+'/web-'+v+'/?'+query+'&lang=en&q=low&res=fixed';
  // Large standalones can exceed the browser inspector's response cache.
  if(hosted){
    const verify=await p.request.get(url,{timeout:120000});
    assert.equal(verify.status(),200);assert.equal(digest(await verify.body()),report.bytes[v]);await verify.dispose()
  }
  const response=await p.goto(url,{waitUntil:'domcontentloaded'});
  assert.equal(response.status(),200);assert.equal(response.url(),url);
  await wait(()=>window.orbitSketch?.state?.whole&&!orbitSketch.state.held);
  await p.evaluate(()=>orbitSketch.ctx.blackbox.ready);
  assert.equal(await p.evaluate(()=>!!orbitSketch.ctx.box31),v===31)
}
async function shot(name){
  await frame();
  const s=await p.evaluate(()=>{
    const c=orbitSketch.ctx,b=c.box31,x=c.core,w=x.s,gl=c.renderer.getContext();
    return {page:b?.view()?.page,selected:b?.row?.id,legacy:b?.row?.legacy,tick:b?.tick,
      flying:b?.flying,paused:b?.paused,review:b?.reviewing,note:b?.notice,problem:b?.problem,
      hash:x.hash(),original:b?.parent?.core?.hash(),flight:c.blackbox.tape.flight,auto:w.auto,
      step:Math.round(w.t*50),state:[w.siteE,w.siteN,w.siteU,w.qw,w.qx,w.qy,w.qz,w.prop,w.tas,w.gear],
      lost:gl.isContextLost(),gl:gl.getError()}
  });
  report.shots[name]=s;save();
  console.log(name,s.page,s.step,s.tick,s.hash,s.note,s.problem);
  await p.screenshot({path:resolve(dest,name+'.png'),timeout:30000});
  assert(!s.lost&&!s.gl&&!s.problem);assert.deepEqual(report.errors,[]);
  return s
}
const archived=()=>p.evaluate(async()=>{
  const a=orbitSketch.ctx.blackbox;
  await a.requests;const h=a.list().find(q=>q.cause==='Bookmark'&&q.storage==='Local');
  const clip=await a.get(h.id),t=clip.first+23;
  const checksum=async x=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',x))].map(v=>v.toString(16).padStart(2,'0')).join('');
  const data=keys=>keys.map(k=>clip.samples[(t-clip.first)*clip.fields.length+clip.fields.indexOf(k)]);
  return {id:h.id,first:clip.first,last:clip.last,t,filmFirst:Math.round(clip.movie.data[0]*50),
    state:data(['x','y','z','qw','qx','qy','qz','fuel','airSpeed','gear']),
    samples:await checksum(clip.samples),film:await checksum(clip.movie.data),
    motion:clip.motion?await checksum(clip.motion.data):null,
    events:await checksum(new TextEncoder().encode(JSON.stringify(clip.events)))}
});
try{
  if(!hosted){
    const old=prior?readFileSync(prior):execFileSync('git',['show',web30+':play/runway-to-ring.html'],
       {cwd:root,windowsHide:true,maxBuffer:32e6});
    assert.equal(digest(old),digest30);
    server=createServer((req,res)=>{
      const path=req.url.split('?')[0],data=path==='/web-30/'?old:path==='/web-31/'?next:null;
      if(!data){res.writeHead(204);res.end();return}
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(data)
    });
    await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
    host='http://127.0.0.1:'+server.address().port
  }
  browser=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs()});
  context=await browser.newContext({viewport:{width:1440,height:864},deviceScaleFactor:1});
  await load(30,'scene='+scene);
  if(scene==='runway'&&await p.evaluate(()=>!!orbitSketch.core.s.auto)){
    await p.keyboard.press('Space');await wait(()=>!orbitSketch.core.s.auto)
  }
  await p.waitForFunction(n=>orbitSketch.ctx.blackbox.tape.count>n,required,{timeout:240000,polling:'raf'});
  await p.keyboard.press('Shift+m');
  await wait(()=>orbitSketch.ctx.blackbox.list().some(q=>q.cause==='Bookmark'&&q.storage==='Local'));
  const old=report.original=await archived();assert(old.last-old.first>=required);
  // Preserve this synthetic clip exactly, including NaN sentinels and bits of odd ticks.
  // Read only the bookmark created above in our own empty temporary profile.
  const raw=await p.evaluate(async id=>{
    const c=orbitSketch.ctx,core=c.core;
    const clip=await c.blackbox.get(id);
    return JSON.stringify({clip,blocks:core.blocks,surface:!!core.surface17,plain:!!core.note,
      epoch:core.m._oc_sky_epoch(),law:core.tv?.hands,wind:core.ringAir?.wind},(_,x)=>{
      if(ArrayBuffer.isView(x)||x instanceof ArrayBuffer){
        const bytes=x instanceof ArrayBuffer?new Uint8Array(x):new Uint8Array(x.buffer,x.byteOffset,x.byteLength);
        let binary='';
        for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
        return {array31:x.constructor.name,base64:btoa(binary)}
      }
      if(typeof x==='number'&&(!Number.isFinite(x)||Object.is(x,-0)))return {scalar31:Object.is(x,-0)?'-0':String(x)};
      return x
    })
  },old.id);writeFileSync(resolve(dest,'raw.json'),raw);
  if(required>1500)assert(old.t<old.filmFirst);
  await shot('Recorded30');console.log('Saved 30',old.first,old.last,'first film tick',old.filmFirst);
  await load(31,'history31');
  await wait(()=>{const b=orbitSketch.ctx.box31;return b.active&&!b.busy&&b.items?.length>0});
  const initial=await shot('Library');
  assert.deepEqual(await archived(),old);
  await click('row0');await wait(()=>!orbitSketch.ctx.box31.busy);
  const oldCard=await shot('Legacy');assert.equal(oldCard.selected,old.id);
  await click('recover');await wait(()=>!orbitSketch.ctx.box31.busy);
  const verified=await shot('Verified');assert.equal(verified.page,'select');assert(verified.legacy);
  await p.locator('[data-box31="seek"]:visible').first().evaluate((slider,t)=>{
    assertRange();
    function assertRange(){if(slider.type!=='range'||slider.step!=='1'||t<+slider.min||t>+slider.max)throw Error('Seek not available')}
    slider.value=String(t);
    for(const type of ['input','change'])slider.dispatchEvent(new Event(type,{bubbles:true}))
  },old.t);
  await frame();assert.equal(await p.evaluate(()=>orbitSketch.ctx.box31.tick),old.t);
  await click('pilot');await wait(()=>!orbitSketch.ctx.box31.busy);
  const pilot=await shot('Pilot');
  assert(pilot.flying&&pilot.paused&&!pilot.review);
  assert.equal(pilot.tick,old.t);assert.equal(pilot.step,old.t);assert.equal(pilot.auto,0);
  assert.equal(pilot.original,initial.hash);assert.deepEqual(pilot.state,old.state);
  await click('return');await wait(()=>!orbitSketch.ctx.box31.busy);
  const back=await shot('Returned');
  assert.equal(back.hash,initial.hash);assert.equal(back.flight,initial.flight);assert(!back.flying);
  const rows=report.rows=await p.evaluate(async()=>{
    const db=orbitSketch.ctx.box31.archive.vault;
    if(db.temporary)throw Error('History unavailable');
    return (await db.list()).map(({id,kind,parent,fork,serial})=>({id,kind,parent,fork,serial}))
  });
  assert(rows.some(x=>x.id===old.id&&x.kind==='original'));
  assert(rows.some(x=>x.parent===old.id&&x.fork===old.t&&x.kind==='pilot'));
  assert.deepEqual(await archived(),old);
  await load(30,'scene='+scene);assert.deepEqual(await archived(),old);
  await shot('Back30');report.ok=true;save();
  console.log('PASS real 30 → 31 → 30 · original bytes unchanged, pilot at',old.t,'parent restored')
}catch(e){
  report.problem=String(e.stack||e).slice(0,900);save();console.error(report.problem);
  await p?.screenshot({path:resolve(dest,'Issue.png'),timeout:8000}).catch(()=>{});
  process.exitCode=1
}finally{
  await browser?.close();server?.close()
}
