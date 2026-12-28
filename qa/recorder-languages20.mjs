// Runs just the portable reader in offline Chrome. No game, GPU or server.
// node qa/recorder-languages20.mjs
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {fixture,marker} from '../web/test/box-review08-fixture.mjs';
import {reviewHTML} from '../web/src/box-review08.js';
import {fields08,jsonLines08} from '../web/src/flight-tape08.js';
import {systemsFields12,systemsHeader12} from '../web/src/recorder12-systems.js';

const file=name=>fileURLToPath(new URL('../'+name,import.meta.url));
const license=readFileSync(file('web/fonts/OFL.txt'),'utf8');
const glyphs=readFileSync(file('web/fonts/ring-cjk.woff2')).toString('base64');
const css='/* '+license+' */\n@font-face{font-family:"Ring CJK";src:url(data:font/woff2;base64,'+glyphs+') format("woff2")}';
const host={getElementById:id=>id==='ring-cjk-font'?{textContent:css}:null};
function exportReport(clip,lang){
 const previous=globalThis.document;
 try{globalThis.document=host;return reviewHTML(clip,lang);}
 finally{if(previous)globalThis.document=previous;else delete globalThis.document;}
}
function equipment(){
 const c=fixture(1601);
 const fields=[...fields08,...systemsFields12];
 const rows=c.rows.map(row=>{
   const original=Object.fromEntries(c.fields.map((k,j)=>[k,row[j]]));
   const s={sysTick:original.tick,sysGearDown:1,sysNosePos:.43,sysNoseState:4,sysNoseReason:1,sysNoseValid:0,
     sysNoseLocked:0,sysNoseQPa:45500,sysCommand:4096,sysSerial:3,sysDenied:4096,sysFault:8,sysFeedLV:277,
     sysFeedRV:0,sysCurrentLA:87,sysCurrentRA:0,sysBattery:.765,sysLoadKW:24,sysSourceL:.88,sysSensorL:1,
     sysDisplayL:1,sysAuthority:.8,sysControl:1,sysCooling:.8,sysNoseK:402,sysNoseEquipmentK:299,
     sysBellyK:375,sysBellyEquipmentK:291,sysPortK:286,sysDorsalK:291,sysStarboardK:291,
     sysNoseBayK:295,sysPortBayK:294,sysStarboardBayK:296};
   const reading={...original,...s};
   return fields.map(k=>Object.hasOwn(reading,k)?reading[k]:k.startsWith('sys')?0:null);
 });
 return {...c,fields,rows,systems:systemsHeader12(),title:'DFW to Pad 2',
   events:[...c.events,{tick:44302,type:'Gear damage',detail:'Nose · Jammed · 43.0% · Air load · 45.50 kPa · Contact 0 N · Hinge -15 N·m'}]
     .sort((a,b)=>a.tick-b.tick),
   escape13:{version:1,events:[{type:'Separation',tick:44000,detail:'E-01 · P1 · ECI m 1 2 3 · m/s 4 5 6'},
     {type:'Pilot outcome',tick:45650,detail:'Landed · 2.1 m/s contact · Hull lost'}]}};
}
const names={
 en:['Tick','Dry tank','Pilot','Pause','Previous tick','Recorded text','Jammed','Unlocked','denied','Fuel'],
 es:['Paso','Depósito vacío','Piloto','Pausa','Paso anterior','Texto grabado','Atascado','Sin bloquear','rechazada','Combustible'],
 'zh-Hans':['仿真步','燃料耗尽','飞行员','暂停','上一步','记录原文','卡死','未锁定','已拒绝','燃料']
};
const errors=[],requests=[];
const browser=await chromium.launch({headless:true,channel:'chrome',
 args:['--disable-gpu','--disable-background-networking','--disable-extensions','--mute-audio']});
try{
 const legacy=fixture(1601),equipped=equipment();
 assert.notEqual(legacy.fields[0],'tick','legacy fixture deliberately has reversed columns');
 for(const [clip,initial,sandbox,width] of [[legacy,'es',true,390],[legacy,'zh-Hans',false,320],
                                          [equipped,'es',false,1360],[equipped,'zh-Hans',true,1440]]){
   const context=await browser.newContext({offline:true,serviceWorkers:'block',viewport:{width,height:1024},hasTouch:width<500});
   await context.route('**/*',route=>{
     const url=route.request().url();
     if(/^(about|data|blob):/.test(url))return route.continue();
     requests.push(url);return route.abort();
   });
   const p=await context.newPage();
   p.setDefaultTimeout(7000);
   p.on('pageerror',e=>errors.push(e.message));
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240));});
   p.on('request',r=>{if(!/^(about|data|blob):/.test(r.url()))requests.push(r.url());});
   const before=jsonLines08(clip),html=exportReport(clip,initial);
   assert(!html.includes(marker)&&!html.includes(clip.privateKey));
   assert(html.includes(license)&&html.includes(glyphs));
   assert.equal(jsonLines08(clip),before);
   if(sandbox){
     const wrapper='<style>body{margin:0}iframe{display:block;width:100vw;height:100vh;border:0}</style><iframe sandbox="allow-scripts"></iframe>';
     await p.goto('data:text/html,'+encodeURIComponent(wrapper));
     await p.locator('iframe').evaluate((el,bytes)=>{el.srcdoc=bytes;},html);
   }else await p.setContent(html);
   const doc=sandbox?p.frameLocator('iframe'):p;
   const find=selector=>doc.locator(selector),get=id=>find('#'+id);
   const select=(id,value)=>get(id).selectOption(value);
   const probe=fn=>find('body').evaluate(fn);
   const tap=locator=>width<500?locator.tap():locator.click();
   await find('#owner:not(:empty)').waitFor();
   if(sandbox)assert(await probe(()=>{try{return !window.parent.document;}catch{return true;}}));
   assert.equal(await get('reportLanguage').inputValue(),initial);
   assert.equal(await probe(()=>document.documentElement.lang),initial);
   assert.equal(await probe(()=>!!window.injected),false);
   assert.equal(await find('img').count(),0);
   const bytes=await get('recording').textContent(),data=JSON.parse(bytes);
   for(const key of ['fields','rows','events','owners','phases','frames','title'])assert.deepEqual(data[key],clip[key]);
   const loaded=await probe(async()=>{
     const fonts=await document.fonts.load('16px "Ring CJK"','飞行记录器');
     await document.fonts.ready;
     return fonts.map(f=>f.status);
   });
   assert.deepEqual(loaded,['loaded']);
   const injection=await find('.entry[data-id="1"] small').textContent();
   assert(injection.includes(marker)&&injection.includes(names[initial][5]));
   if(clip.systems){
     assert.equal(data.rescue.at(-1).tick,45650);
     assert.match(await get('cell13-list').textContent(),/33\.00 s/);
     await select('sysChart','Nose');
   }
   await tap(find('[data-window="30"]'));
   assert.equal(await get('scrub').getAttribute('min'),'44100');
   await tap(find('.entry[data-tick="44440"]').last());
   const current=await find('.entry[aria-current="true"]').getAttribute('data-id');
   await tap(get('plan'));await tap(find('#raw summary'));
   await select('rate','.5');
   for(const lang of [initial,'en',initial==='es'?'zh-Hans':'es',initial]){
     await select('reportLanguage',lang);
     const [tick,dry,owner,,back,,jam,unlocked,denied,fuel]=names[lang];
     assert.equal(await get('tick').textContent(),tick+' 44440');
     assert.equal(await get('owner').textContent(),owner);
     assert.equal(await get('scrub').inputValue(),'44440');
     assert.equal(await get('rate').inputValue(),'.5');
     assert.equal(await get('plan').getAttribute('aria-pressed'),'true');
     assert.equal(await get('before').getAttribute('aria-label'),back);
     assert.equal(await find('.entry[aria-current="true"]').getAttribute('data-id'),current);
     assert.equal(await find('.entry[aria-current="true"] strong').textContent(),dry);
     assert.equal(await get('raw').evaluate(n=>n.open),true);
     assert.equal(await find('#allvalues dd').count(),clip.fields.length);
     if(lang!=='en')assert((await get('allvalues').textContent()).includes(fuel+' (fuel)'));
     if(clip.systems){
       assert.equal(await get('sysChart').inputValue(),'Nose');
       const leg=await find('#sysLegs .sys-leg').first().textContent();
       assert(leg.includes(jam)&&leg.includes(unlocked));
       assert((await get('sysReceipt').textContent()).includes(denied));
       assert.equal(await get('m-sysNoseQPa').textContent(),'45.50');
       assert.equal(await find('#m-sysNoseQPa + small').textContent(),'kPa');
       assert.equal(await find('#sysLegs .sys-leg').count(),3);
     }
     assert(await probe(()=>['traces','cursor','track','beacon'].every(id=>{
       const el=document.getElementById(id),g=el.getContext('2d');
       return el.width&&el.height&&g.getImageData(0,0,el.width,el.height).data.some((v,i)=>i%4===3&&v);
     })));
     for(const w of width<500?[width,360]:[width,320,390,820,1051]){
       await p.setViewportSize({width:w,height:1024});
       const layout=await probe(async()=>{
         await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
         const bad=[...document.querySelectorAll('canvas,button,select,dd,td,#tick,.tag,.readouts b')].filter(el=>{
           const b=el.getBoundingClientRect();
           return b.width>0&&(b.left< -1||b.right>innerWidth+1||el.scrollWidth>el.clientWidth+2);
         }).map(e=>[e.id||e.textContent.slice(0,40),e.scrollWidth,e.clientWidth]);
         return {bad,width:innerWidth,scroll:document.documentElement.scrollWidth};
       });
       assert.deepEqual(layout.bad,[],lang+' '+w+' px '+JSON.stringify(layout));
       assert.equal(layout.width,layout.scroll);
     }
     await p.setViewportSize({width,height:1024});
   }
   await tap(find('#raw summary'));
   await select('filter','Takeover');
   await tap(get('play'));
   await select('reportLanguage',initial==='es'?'zh-Hans':'es');
   assert.equal(await get('playWord').textContent(),names[initial==='es'?'zh-Hans':'es'][3]);
   assert.equal(await get('filter').inputValue(),'Takeover');
   await p.waitForTimeout(200);
   await tap(get('play'));
   assert(Number(await get('scrub').inputValue())>44440);
   assert.equal(await get('recording').textContent(),bytes);
   if(sandbox&&clip.systems){
     await select('reportLanguage','zh-Hans');await select('sysChart','flight');
     // The earlier hostile-text fixture is checked above. Keep the proof
     // focused on the damaged leg and the two events sharing the same tick.
     await select('filter','');await tap(find('[data-window="30"]'));
     await tap(find('.entry[data-tick="44302"]').last());
     await probe(()=>window.scrollTo(0,0));
     assert(!(await get('events').textContent()).includes(marker));
     mkdirSync(file('proof'),{recursive:true});
     await p.screenshot({path:file('proof/recorder-languages20.png')});
   }
   await context.close();
   console.log('PASS',sandbox?'sandbox':'standalone',clip.systems?'equipment':'reordered v1',initial,width+' px');
 }
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 console.log('PASS · no network, injection or script errors · embedded CJK · chart and playback preserved');
}finally{await browser.close();}
