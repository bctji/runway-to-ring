// Exercise the shipped storage module in an isolated in-memory browser profile.
// No public URLs, player saves, GPU rendering or existing tabs are needed.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {graphicsArgs} from './graphics.mjs';
const source=readFileSync(new URL('../web/src/vault31.js',import.meta.url),'utf8');
const browser=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs()});
try{
  const context=await browser.newContext(),errors=[];
  await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='https://vault31.invalid')return route.abort();
    if(url.pathname==='/vault31.js')return route.fulfill({contentType:'application/javascript',body:source});
    return route.fulfill({contentType:'text/html',body:'<body style="background:magenta">TEST ONLY · IDB</body>'})
  });
  const open=async()=>{
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(String(e)));
    await page.goto('https://vault31.invalid/');
    assert(await page.evaluate(async()=>{
      const {Vault31}=await import('/vault31.js');
      window.vault=new Vault31();
      await vault.ready;
      return !vault.temporary&&vault.issue===''
    }));
    return page
  };
  const a=await open(),b=await open();
  const id='data31';
  const serial=await a.evaluate(async id=>(await vault.put({
    id,flight:'DFW',title:'Run one',first:125,last:132,kind:'original',parent:null,
    data:{n:new Float64Array([NaN,Infinity,-0,32]),m:new Map([[4,'ready']])}
  })).serial,id);
  const update=(p,last)=>p.evaluate(async({id,last,serial})=>{
    const original=await vault.get(id);
    try{return (await vault.put({...original,last},serial)).last}
    catch(e){return e.code}
  },{id,last,serial});
  const results=await Promise.all([update(a,136),update(b,139)]);
  assert(results.includes('changed'));
  const end=results.find(Number.isInteger);assert([136,139].includes(end));
  const branch=await a.evaluate(async id=>{
    const parent=await vault.get(id);
    return vault.put({id:'child',title:'My pass',kind:'pilot',first:131,last:141,
      flight:'DFW',fork:131,parent:id,parentSerial:parent.serial,data:{n:new Uint16Array([96])}})
  },id);
  const frozen=await b.evaluate(async id=>{
    try{return await vault.remove(id,(await vault.get(id)).serial)}catch(e){return e.code}
  },id);assert.equal(frozen,'children');
  await a.close();await b.close();
  const cold=await open();
  const restored=await cold.evaluate(async id=>{
    const [{id:child,serial},header]=await vault.list();
    const parent=await vault.get(id),m=await vault.get(child);
    return [header.id,header.last,Number.isNaN(parent.data.n[0]),parent.data.n[1]===Infinity,
       Object.is(parent.data.n[2],-0),parent.data.m.get(4),serial,m.data.n[0],header.children]
  },id);
  assert.deepEqual(restored,[id,end,true,true,true,'ready',branch.serial,96,1]);
  const stale=await cold.evaluate(async()=>{
    const target=await vault.get('child');
    await vault.remove('child',target.serial);
    const now=await vault.get('data31');
    await vault.remove(now.id,now.serial);
    return (await vault.list()).length
  });
  assert.equal(stale,0);assert.deepEqual(errors,[]);
  console.log('PASS Web 31 history · two real tabs, competing revisions, parent lock, cold restore, child-first removal')
}finally{await browser.close()}
