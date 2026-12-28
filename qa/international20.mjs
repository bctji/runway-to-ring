// Controller-only language and in-session tests in a real stereo renderer.
// Only the WebXR runtime and controller poses are simulated. MIT.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {graphicsArgs} from './graphics.mjs';
import {rig} from './xr-runtime.mjs';
import {tile,PANEL,VR_MENU} from '../web/src/xr-seat.js';
import {bookURL} from '../web/src/i18n/registry.js';
import {options20,entry20,pageButtons20} from '../web/src/xr-language20.js';
const out=resolve('proof',process.argv[2]||'languages20');
mkdirSync(out,{recursive:true});
const arg=process.argv[3]||'build-web/index.html';
const url=/^https?:/.test(arg)?new URL(arg):pathToFileURL(resolve(arg));
url.search='?vr&q=low&lang=en';
const b=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs(true)});
const page=await b.newPage({viewport:{width:1460,height:930}});
const errors=[];
page.setDefaultTimeout(52000);
const limit=setTimeout(()=>b.close(),150000);
page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack?.slice(0,450))});
page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('404'))errors.push(m.text().slice(0,200))});
const step=(n=2)=>page.evaluate(n=>new Promise(done=>{let goal=rig.n+n;function wait(){if(rig.n>=goal||rig.s?.ended)done();else requestAnimationFrame(wait)}wait()}),n);
const info=()=>page.evaluate(()=>{
 const {ctx,core}=orbitSketch,x=ctx.xr;
 return {locale:document.documentElement.lang,menu:!!x.menu,language:!!x.languagePage,active:!!x.active,flight:ctx.direct07?.active,stage:ctx.direct07?.j?.phase,hash:core.hash(),fuel:core.s.prop,t:core.s.t,held:!!x.languageRelease};
});
const still=(s,u)=>{for(const k of ['hash','t','fuel','stage','active','flight'])assert.equal(s[k],u[k],k)};
const visit=async(name)=>{
 await step();
 await page.evaluate(()=>{rig.grab=true;rig.img=null;});
 await page.waitForFunction(()=>rig.img);
 const {img,stats}=await page.evaluate(()=>({img:rig.img,stats:rig.stats}));
 const state=await info();
 console.log(name,JSON.stringify(state),JSON.stringify(stats));
 assert.equal(stats.gl,0);assert(stats.diff>7000);assert.deepEqual(errors,[]);
 writeFileSync(resolve(out,name+'.png'),Buffer.from(img.split(',')[1],'base64'));
 return state;
};
const click=async (a,hand='R',button=0,hold=2)=>{
 const x=PANEL.x+((a.x+a.w/2)/PANEL.pixelsX-.5)*PANEL.width,y=PANEL.y+(.5-(a.y+a.h/2)/PANEL.pixelsY)*PANEL.height;
 await page.evaluate(({hand,x,y})=>{rig[hand].targetRaySpace={position:{x,y,z:-.3},orientation:{x:0,y:0,z:0,w:1}};},{hand,x,y});await step();
 for(const v of [true,false]){await page.evaluate(({hand,button,v})=>{rig[hand].gamepad.buttons[button].pressed=v;},{hand,button,v});await step(v?hold:3);}
};
const button=id=>tile(VR_MENU.findIndex(e=>e[0]===id));
const option=id=>options20.find(o=>o.id===id);
const setting=async(lang,style)=>{
 let s=await info();assert(s.menu&&s.active);
 await click(entry20.seat,'L',0,5);assert((await info()).language);
 await click(option('lang-'+lang),'R',0,4);assert.equal((await info()).locale,lang);
 await click(option('style-'+style),'L');
 await visit(lang+'-'+style);
 await click(option('reference'));
 assert.equal(await page.evaluate(()=>orbitSketch.ctx.xr.languagePage),1);
 await visit('card-'+lang);
 await click(pageButtons20[2],'L');
 assert.equal(await page.evaluate(()=>orbitSketch.ctx.xr.languagePage),2);
 await click(pageButtons20[0]);
 assert.equal(await page.evaluate(()=>orbitSketch.ctx.xr.languagePage),1);
 await click(pageButtons20[1]);
 assert.equal(await page.evaluate(()=>orbitSketch.ctx.xr.languagePage),true);
 await click(option('back'));const after=await info();assert(!after.language&&after.menu);still(s,after);
 await visit('menu-'+lang);
};
try{
 await page.addInitScript(rig);
 await page.addInitScript(()=>{window.missed=new Set();window.__rtrUntranslated20=(s,c,v)=>{if(c.startsWith('xr')&&s.length>2&&missed.size<2500)missed.add(s+' @ '+v)}});
 await page.goto(url.href);await page.waitForFunction(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held);
 await page.evaluate(()=>{rig.deny=false;rig.stepMS=50;});
 await page.click('#enter-vr');await page.waitForFunction(()=>rig.n>3&&orbitSketch.ctx.xr.drawn&&orbitSketch.ctx.xr.menu);
 await visit('seat-en');
 await setting('zh-Hans','native');
 await click(button('guide-start'));
 await visit('guide-zh');
 assert((await info()).flight);
 await click(button('resume'),'R',5);
 await step(12);
 let f=await visit('inflight-zh');assert(f.active&&!f.menu);
 await click(button('resume'),'R',5);
 await setting('es','bilingual');
 await click(button('resume'),'R',5);
 await step(12);
 let g=await visit('inflight-es');assert(g.active&&!g.menu&&g.t>f.t);
 await click(button('resume'),'R',5);
 await setting('en','aviation');
 const ok=await info();
 assert(ok.active&&ok.menu&&ok.flight);assert.deepEqual(errors,[]);
 await page.evaluate(()=>rig.s.end());
 await page.waitForSelector('#exit-handbook20');
 assert.equal(await page.getAttribute('#exit-handbook20','href'),bookURL('en'));
 writeFileSync(resolve(out,'receipt.json'),JSON.stringify({immersive:true,simulated:true,ok,errors},null,2));
}finally{
 try{writeFileSync(resolve(out,'unmatched.json'),JSON.stringify(await page.evaluate(()=>Array.from(missed)),null,2))}catch{}
 clearTimeout(limit);await b.close();
}
