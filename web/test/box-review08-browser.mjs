// Isolated report only. No game launch, servers, storage or disk output.
// node.exe web/test/box-review08-browser.mjs [optional expanded recorder JSON file]
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {reviewHTML} from '../src/box-review08.js';
import {fixture,marker} from './box-review08-fixture.mjs';
const {chromium}=createRequire(new URL('../../qa/package.json',import.meta.url))('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
try {
 const p=await browser.newPage({viewport:{width:1296,height:688},offline:true});
 const errors=[],external=[];
 p.setDefaultTimeout(15000);
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 p.on('request',r=>{if(!/^(about:|data:|blob:)/.test(r.url()))external.push(r.url());});
 const load=async(clip,sandbox)=>{
   const content=reviewHTML(clip);
   if(sandbox){
     const wrapper='<style>body{margin:0}iframe{width:100vw;height:100vh;border:0}</style><iframe title="Report" sandbox="allow-scripts"></iframe>';
     await p.goto('data:text/html,'+encodeURIComponent(wrapper));
     await p.locator('iframe').evaluate((frame,src)=>frame.srcdoc=src,content);
   }else await p.setContent(content);
   const doc=sandbox?p.frameLocator('iframe'):p;
   await doc.locator('#owner:not(:empty)').waitFor();
   const probe=async fn=>doc.locator('body').evaluate(fn);
   if(sandbox)assert(await probe(()=>{try{return !window.parent.document;}catch{return true;}}));
   // Transfer the JSON once. Returning almost a million individual values
   // through the debugger can swamp its object serializer on a loaded PC.
   const encoded=await probe(()=>document.getElementById('recording').textContent);
   assert.deepEqual(JSON.parse(encoded).rows,clip.rows);
   assert.equal(await doc.locator('#title').textContent(),clip.title);
   assert.equal(await probe(()=>!!window.injected),false);
   assert.equal(await doc.locator('img').count(),0);
   return {doc,probe};
 };
 const checkLayout=async probe=>{
   for(const w of [320,360,390,510,710,840,860,920,1024,1060,1240,1420,1920]){
      await p.setViewportSize({width:w,height:Math.max(550,Math.round(.63*w))});
      await p.waitForTimeout(25);
      const result=await probe(()=>{
        const bad=[...document.querySelectorAll('canvas,button,select,dd,td,#tick,.tag,.readouts b')].filter(el=>{
          const r=el.getBoundingClientRect();
          return r.width>0&&(r.right>innerWidth+1||r.left< -1||el.scrollWidth>el.clientWidth+2);
        }).map(el=>[el.id||el.innerText,el.scrollWidth,el.clientWidth]);
        return {bad,width:innerWidth,scroll:document.documentElement.scrollWidth};
      });
      assert.deepEqual(result.bad,[],'layout at '+w+': '+JSON.stringify(result));
      assert.equal(result.width,result.scroll);
   }
 };
 const synthetic=fixture();
 const frame=synthetic.fields.indexOf('frame');
 for(const [i,r] of synthetic.rows.entries())r[frame]=i<302?0:i<1000?1:2;
 synthetic.events.push({tick:44302,type:'Reference',detail:'Orbit'}, {tick:45000,type:'Reference',detail:'Ring'});
 synthetic.events.sort((a,b)=>a.tick-b.tick);
 for(const sandbox of [false,true]){
   await p.setViewportSize({width:1296,height:688});
   const {doc,probe}=await load(synthetic,sandbox);
   const txt=id=>doc.locator('#'+id).innerText();
   const clicked=id=>doc.locator('#'+id).click();
   assert.equal(await txt('tick'),'Tick 45661');
   assert.equal(await txt('owner'),'City guard');
   assert.equal(await txt('frame'),'Ring');
   assert.equal(await txt('aPitch'),'—');
   assert.equal(await txt('dPitch'),'0.320');
   assert.equal(await txt('pPitch'),'-0.710');
   assert.equal(await txt('device'),'XR');
   assert.equal(await doc.locator('.entry[data-id="1"] small').textContent(),marker);
   await doc.locator('[data-window="30"]').click();
   assert.equal(await txt('tick'),'Tick 44161');
   assert.equal(await txt('frame'),'Earth');
   assert.equal(await txt('position'),'00:03.22');
   assert.equal(await doc.locator('#scrub').getAttribute('min'),'44161');
   await clicked('after');assert.equal(await txt('tick'),'Tick 44162');
   await clicked('before');assert.equal(await txt('tick'),'Tick 44161');
   await doc.locator('[data-window="0"]').click();
   await doc.locator('[data-id="3"]').click();
   assert.equal(await txt('tick'),'Tick 44302');
   assert.equal(await txt('frame'),'Orbit');
   await clicked('nextEvent');assert.equal(await txt('tick'),'Tick 44302');
   await clicked('nextEvent');assert.equal(await txt('tick'),'Tick 44440');
   await clicked('nextEvent');assert.equal(await txt('tick'),'Tick 44440');
   assert.equal(await doc.locator('.entry[aria-current=true] strong').innerText(),'Dry tank');
   await clicked('prevEvent');assert.equal(await doc.locator('.entry[aria-current=true] strong').innerText(),'Handback');
   await doc.locator('#filter').selectOption('Takeover');
   assert.equal(await doc.locator('.entry').count(),3);
   await doc.locator('[data-window="1"]').click();
   assert.equal(await doc.locator('.entry').count(),0);
   await doc.locator('#rate').selectOption('20');
   await clicked('play');
   await doc.locator('#playWord').getByText('Replay').waitFor();
   assert.equal(await txt('tick'),'Tick 44465');
   await doc.locator('#scrub').press('ArrowLeft');
   assert.equal(await txt('tick'),'Tick 44464');
   await doc.locator('[data-window="10"]').click();
   await clicked('plan');assert.match(await txt('axes'),/East/);
   await clicked('side');assert.match(await txt('axes'),/Horizontal/);
   await doc.locator('#raw summary').click();
   assert.equal(await doc.locator('#allvalues dd').count(),synthetic.fields.length);
   await doc.locator('#raw summary').click();
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   console.log('PASS · '+(sandbox?'sandbox allow-scripts':'standalone')+' · keyboard, seek, duplicate events, windows, play to end, raw, injection');
 }
 const single=await load(fixture(1),true);
 assert(await single.doc.locator('#play').isDisabled());
 assert.equal(await single.doc.locator('#m-thrust').innerText(),'—');
 const big=await load(fixture(15001),true);
 await big.doc.locator('[data-window="30"]').click();
 assert.equal(await big.doc.locator('#tick').innerText(),'Tick 57500');
 await big.doc.locator('[data-window="0"]').click();
 await big.doc.locator('#scrub').press('Home');
 assert.equal(await big.doc.locator('#tick').innerText(),'Tick 44000');
 console.log('PASS · one sample and 15,001 samples');
 if(process.argv[2]){
   const real=JSON.parse(readFileSync(process.argv[2],'utf8'));
   const {doc,probe}=await load(real,true);
   const events=real.events.filter(e=>['Takeover','Handback','Impact'].includes(e.type));
   const k=real.fields.indexOf('tick');
   for(const e of events){
     await doc.locator('.entry[data-tick="'+e.tick+'"]').filter({hasText:e.type}).first().click();
     const row=real.rows.find(r=>r[k]===e.tick),v=key=>row[real.fields.indexOf(key)];
     assert.equal(await doc.locator('#tick').innerText(),'Tick '+e.tick);
     assert.equal(await doc.locator('#owner').innerText(),real.owners[v('owner')]);
     if(v('thrust')===0)assert.equal(await doc.locator('#m-thrust').innerText(),'0.0');
     assert.equal(await doc.locator('#request').innerText(),v('demand')==null?'—':(v('demand')*100).toFixed(1)+'%');
     if(v('aPitch')===null)assert.equal(await doc.locator('#aPitch').innerText(),'—');
     console.log(e.tick,e.type,real.owners[v('owner')],v('fuel'),v('demand'),v('thrust'));
   }
   await doc.locator('[data-window="30"]').click();
   const first=real.rows.find(r=>r[k]>=real.rows.at(-1)[k]-30*real.hz)[k];
   assert.equal(await doc.locator('#tick').innerText(),'Tick '+first);
   await checkLayout(probe);
   console.log('PASS · '+real.rows.length+' observations, '+events.length+' events and 13 screen widths');
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
}finally{await browser.close();}
