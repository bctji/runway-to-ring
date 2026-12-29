// Navigate from the ordinary flight menu, then leave and recover a trip
// from the existing house. This check runs with networking disabled.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import assert from 'node:assert/strict';
const out=path.resolve(process.argv[2]||'proof/entry27');
const file=url.pathToFileURL(path.resolve(process.argv[3]||'build-web/index.html')).href;
const checks=[],errors=[];
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs()});
 try{
  const p=await b.newPage({viewport:{width:1360,height:820}});
  p.setDefaultTimeout(80000);
  await p.context().setOffline(true);
  p.on('pageerror',e=>{console.log(e.message);errors.push(e.message.slice(0,250))});
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('HTTP requested '+r.url().slice(0,180))});
  const wait=fn=>p.waitForFunction(fn);
  const tap=k=>p.locator('[data-home24="'+k+'"]:visible').first().click({timeout:35000});
  const state=()=>p.evaluate(()=>{
    const {ctx:c}=orbitSketch,h=c.home24,a=h.area,f=c.ferry27;
    return {t:c.core.s.t,deck:c.core.deck.onDeck,hand:c.core.s.auto,home:h.active,ready:f.ready,active:f.active,airborne:f.airborne,wet:a?.swimming,key:f.d?.id,slot:f.ledger.open?.id,
      lang:document.documentElement.lang,menu:!!c.front.first,tab:h.tab,paused:h.paused,route:f.route,prompt:f.prompt,
      hero:document.querySelector('#homecoming-intro').innerText,guard:c.core.guard?.on,
      gl:c.renderer.getContext().getError(),documentWidth:document.documentElement.scrollWidth,width:innerWidth};
  });
  const shot=async name=>{
    await p.waitForTimeout(240);const q=await state();checks.push({name,...q});
    fs.writeFileSync(path.join(out,'entry.json'),JSON.stringify({checks,errors},null,2));
    await p.screenshot({path:path.join(out,name+'.png')});
    assert.deepEqual(errors,[]);assert.equal(q.gl,0);assert.equal(q.width,q.documentWidth);
    console.log(name,q.t,q.active,q.deck,q.hero,q.tab,q.lang);return q;
  };
  await p.goto(file+'?lang=es&q=low');await wait(()=>window.orbitSketch?.ctx.ferry27&&orbitSketch.state.whole);
  const first=await shot('Start');
  assert(first.hero.includes('Cero Uno')&&first.menu);
  assert.match(await p.locator('body').innerText(),/WEB\s*\/\s*30.*RAMAS DE PILOTO/i);
  await p.locator('#homecoming-intro:visible').click({timeout:10000});
  await wait(()=>orbitSketch.ctx.ferry27.ready&&orbitSketch.ctx.home24.area.s.time>.12&&!document.querySelector('[aria-busy="true"]#district24'));
  const start=await shot('Riviera');assert(start.home&&start.wet>.7&&!start.deck);
  await tap('route27-direct');await tap('mission27');
  await wait(()=>orbitSketch.ctx.ferry27.airborne&&orbitSketch.core.s.t>.2);
  const sent=await shot('Running');assert.equal(sent.route,'direct');
  await p.keyboard.press('b');await wait(()=>orbitSketch.ctx.home24.paused);
  await tap('settingsTab');await tap('language');await wait(()=>document.documentElement.lang==='en');const change=await shot('Language');
  assert(change.lang!==sent.lang&&change.key===sent.key&&change.slot===sent.key);
  await p.keyboard.press('b');await wait(()=>!orbitSketch.ctx.home24.paused);
  await p.keyboard.press('f');await tap('cancel27');await tap('leave27');
  await wait(()=>!orbitSketch.ctx.ferry27.active&&!!orbitSketch.ctx.front.first);
  const left=await shot('Saved');assert.equal(left.slot,sent.key);
  await p.locator('#journey-intro:visible').click();
  await wait(()=>orbitSketch.ctx.home24.active&&orbitSketch.ctx.home24.area.s.location==='homestead'&&document.querySelector('#district24:not([aria-busy])'));
  const house=await shot('House');assert(house.deck&&!house.active);
  await p.keyboard.press('b');await tap('observerTab');await tap('new27');const offer=await shot('NewVisit');
  assert(offer.deck&&offer.tab==='confirm27'&&!offer.active);
  await tap('new27');await wait(()=>orbitSketch.ctx.ferry27.ready&&document.querySelector('#district24:not([aria-busy])'));
  const saved=await shot('Return');assert.equal(saved.prompt,'previous');assert.equal(saved.slot,sent.key);
  await p.keyboard.press('f');await tap('call27');const replace=await shot('Replace');
  assert.equal(replace.prompt,'replace');assert.equal(replace.slot,sent.key);
  await tap('confirm27');await tap('resume27');
  await wait(()=>orbitSketch.ctx.ferry27.loaded&&orbitSketch.ctx.home24.paused);
  const old=await shot('Resumed');
  assert(old.active&&old.guard&&old.airborne&&!old.deck&&old.wet>.7);
  assert.equal(old.key,sent.key);assert.equal(old.slot,sent.key);assert.equal(old.route,'direct');
  assert(old.t>=sent.t&&old.t<sent.t+10);assert.deepEqual(errors,[]);
  console.log('PASS title, saved and fresh flight, visit boundary, transfer and language change without network');
 }catch(e){await b.contexts()[0]?.pages()[0]?.screenshot({path:path.join(out,'Issue.png')}).catch(()=>{});throw e}finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,600));process.exitCode=1})