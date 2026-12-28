// Private browser context, same-origin path changes and desktop in-flight language settings.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import {createServer} from 'node:http';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {bookURL} from '../web/src/i18n/index.js';
import assert from 'node:assert/strict';

const out=resolve('proof',process.argv[2]||'desktop20');mkdirSync(out,{recursive:true});
const data=readFileSync(resolve(process.argv[3]||'build-web/index.html'));
const server=createServer((req,r)=>{
  if(!req.url.startsWith('/game/')){r.writeHead(204);r.end();return;}
  r.writeHead(200,{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'});r.end(data);
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const url='http://127.0.0.1:'+server.address().port+'/game/';
const b=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs(true)});
const page=await b.newPage({viewport:{width:1440,height:880},locale:'es-MX'});
const errors=[],requests=[];
page.setDefaultTimeout(40000);
page.on('pageerror',e=>{console.log(e.stack?.slice(0,420));errors.push(e.message)});
page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(url))requests.push(r.url())});
await page.addInitScript(()=>{
  globalThis.noticed=new Set();
  globalThis.__rtrUntranslated20=(s,c,v)=>{if(s.length>=4&&noticed.size<3000)noticed.add(s+' @ '+v)};
});
const click=s=>page.locator(s).first().click({timeout:7000});
const text=s=>page.locator(s).first().innerText();
const press=k=>page.keyboard.press(k);
const snapshot=async name=>{
  await page.waitForTimeout(260);await page.screenshot({path:resolve(out,name+'.png')});
  const report=await page.evaluate(()=>({lang:document.documentElement.lang,text:document.body.innerText,
    wide:[...document.querySelectorAll('button,b,a,label,dt,dd')].filter(b=>b.clientWidth&&b.scrollWidth>b.clientWidth+4&&b.getBoundingClientRect().top>0).map(x=>x.innerText.slice(0,40)).slice(0,18),
    missing:[...noticed]}));
  writeFileSync(resolve(out,name+'.json'),JSON.stringify(report,null,1));
  console.log(name,report.lang,report.wide);
  assert.deepEqual(errors,[]);
};
async function checkLanguage(id){
  assert.equal(await page.locator('html').getAttribute('lang'),id);
  assert.equal(await page.getAttribute('#handbook20','href'),bookURL(id));
  assert(await page.evaluate(()=>document.fonts.check('16px "Ring CJK"','简体中文')));
}
const load=async (q='',lang='es')=>{
  await page.goto(url+q);
  await page.waitForFunction(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held);
  await page.evaluate(()=>document.fonts.ready.then(()=>true));
  await checkLanguage(lang);
};
const change=async (id,via=null)=>{
  if(via)await click(via);else await press('Alt+l');
  await click('[data-locale="'+id+'"]');
  await checkLanguage(id);await click('.l20done');
};
const sim=()=>page.evaluate(()=>{
  const {ctx:x,core:c}=orbitSketch;
  return {hash:c.hash(),time:c.s.t,prop:c.s.prop,owner:c.s.auto,warp:x.state.warp,mode:x.direct07.j?.phase,guide:x.direct07.active,brakes:x.input.hands.brake,gear:x.input.hands.gear,held:[...x.input.held].filter(k=>k!=='Alt')};
});
try{
  await load('?q=low');await snapshot('01-es-home');
  await change('zh-Hans','#language20');await snapshot('02-zh-home');
  assert.match(await text('#first'),/星环/);
  await load('web-20/?q=low&lang=en#start','en');
  assert.equal(await page.evaluate(()=>localStorage.getItem('runway-to-ring.ui.language.v1')),'zh-Hans');
  await click('#language20');await click('[data-style="native"]');await click('[data-locale="es"]');
  assert(!new URL(page.url()).searchParams.has('lang')&&page.url().endsWith('#start'));
  await snapshot('03-es-selection');await click('.l20done');
  await click('[data-first="guide-start"]');await snapshot('04-es-guide');
  const still=await sim();assert(still.guide);
  await change('zh-Hans','#language20-flight');await snapshot('05-zh-guide');
  assert.deepEqual(await sim(),still);
  await change('en');assert.deepEqual(await sim(),still);
  assert.match(await text('#guide07'),/Fly by hand/);
  await click('#guide07 [data-cmd="guide-watch"]');
  await page.waitForFunction(()=>orbitSketch.core.s.t>0.3);
  await change('es');await snapshot('06-es-live');
  await change('zh-Hans');await snapshot('07-zh-live');
  await press('Space');await page.waitForFunction(()=>!orbitSketch.ctx.direct07.demo,null,{timeout:3500});
  await page.keyboard.down('s');await press('Alt+l');await page.keyboard.up('s');await press('Escape');
  assert(!(await sim()).held.includes('s'));
  await load('?q=low','zh-Hans');
  await click('#equipment-intro');await snapshot('08-zh-systems');
  await change('es','#language20-sys12-dialog');await snapshot('09-es-systems');
  await click('#sys12-dialog [data-e=close]');
  await click('#moon-intro');await page.waitForSelector('#moon19:not([hidden])');
  await snapshot('10-es-lunar');
  await change('zh-Hans','#language20-moon19');await snapshot('11-zh-lunar');
  await load('?q=low','zh-Hans');
  await click('#port-intro');await snapshot('12-zh-freight');
  await change('es');await snapshot('13-es-freight');
  await load('?q=low&lang=zh-CN','zh-Hans');
  await click('#language20');await click('[data-browser]');await checkLanguage('es');await click('.l20done');
  assert.equal(await page.evaluate(()=>localStorage.getItem('runway-to-ring.ui.language.v1')),null);
  assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
  console.log('PASS Desktop language changes, saved choices, input releases, handbook mapping and local assets');
}finally{await b.close();server.close()}
