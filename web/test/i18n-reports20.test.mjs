// Portable review in an isolated, network-free JS context. The lightweight
// DOM below exercises the emitted script, not a second reader implementation.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';
import {reviewHTML} from '../src/box-review08.js';
import {fields08,jsonLines08} from '../src/flight-tape08.js';
import {systemsFields12,systemsHeader12} from '../src/recorder12-systems.js';
import {recorder20,recorderDynamic,report20,recorderProjection20} from '../src/i18n/recorder20.js';
import {fixture,marker} from './box-review08-fixture.mjs';

const vocabulary=[...recorder20,...report20];
const language=id=>recorderProjection20(vocabulary,id);
const unwrap=html=>html.split('id="recording">')[1].split('</script>')[0];
const script=html=>html.split('<script>')[1].split('</script>')[0];

test('localized labels, diagnostic codes and placeholders cover the complete v1 schema',()=>{
 const keys=new Set();
 for(const [key,zh,es] of vocabulary){
   assert(!keys.has(key),'duplicate reader label '+key);keys.add(key);
   for(const value of [zh,es]){
     assert(value?.trim(),'absent translation '+key);
     assert.deepEqual((value.match(/\{\d+\}/g)||[]).sort(),(key.match(/\{\d+\}/g)||[]).sort(),key);
   }
 }
 const h=systemsHeader12();
 for(const key of [...h.states,...h.reasons,...h.inhibits,...h.zones,...h.legs,...h.faultBits,...h.eventBits,...Object.values(h.commands)])assert(keys.has(key),key);
 for(const id of ['es','zh-Hans']){
   const {fieldLabel,detail,tr}=language(id);
   for(const key of [...fields08,...systemsFields12]){
     const label=fieldLabel(key);
     assert(label.endsWith('('+key+')'),key);
     assert(!label.includes('undefined'),key);
   }
   assert.equal(fieldLabel('future'), 'future');
   for(const text of ['Flight guard → Pilot','Flight guard · pull','Pad 2 · 1.50 m/s sink · 3.00 m from center',
     'Nose downlock engaged','Left · Jammed · 15.0% · Air load · 45.50 kPa · Contact 2 N · Hinge -37 N·m',
     'Reset gear motors · #3 · denied','E-01 · P1 · ECI m 2.00 3.00 4.00 · m/s -5.00 6.00 7.00',
     'Landed · 2.1 m/s contact · Hull lost','Thrust authority limited · >99.9%','Nose gear indication invalid',
     'Tanker hose connected','16,000 kg propellant received','3.1 m/s ground · 826 N suction']){
     const label=detail(text);assert(!label.includes(tr('Recorded text')),text);
     assert.deepEqual(label.match(/[<>-]?\d+(?:[.,]\d+)*%?/g),text.match(/[<>-]?\d+(?:[.,]\d+)*%?/g),label);
   }
   assert.equal(detail(marker),tr('Recorded text')+' · '+marker);
   assert.notEqual(detail('Extend requested'),detail('Left downlock engaged'));
   assert.notEqual(detail('Guard armed'),detail('Guard in control'));
   assert.match(recorderDynamic('Replay the final 13.4 seconds in the game',id),/13\.4/);
 }
});

function testClip(equipped){
 const clip=fixture(502);
 clip.title='DFW to Pad 2';
 clip.escape13={version:1,events:[
   {type:'Separation',tick:44000,detail:'E-01 · P1 · ECI m 1 2 3 · m/s 4 5 6'},
   {type:'Pilot outcome',tick:45600,detail:'Landed · 2.1 m/s contact · Hull lost'}
 ]};
 if(equipped){
   clip.fields=['tick',...clip.fields.filter(k=>k!=='tick'),...systemsFields12];
   clip.systems=systemsHeader12();
   clip.rows=clip.rows.map(row=>{
     const tick=row.pop();
     const v={sysTick:tick,sysGearDown:1,sysNoseLocked:0,sysNoseValid:0,sysNoseState:4,sysNoseReason:1,
       sysNosePos:.43,sysCommand:4096,sysDenied:4096,sysSerial:3,sysFault:8,sysNoseK:402,sysNoseEquipmentK:299,sysNoseQPa:45500};
     return [tick,...row,...systemsFields12.map(k=>v[k]??0)];
   });
 }
 return clip;
}

test('all language exports preserve JSONL and the exact same public record, including two independent terminal times',()=>{
 for(const clip of [testClip(false),testClip(true)]){
   const before=jsonLines08(clip),reference=unwrap(reviewHTML(clip));
   for(const lang of ['zh-Hans','es','en']){
     const html=reviewHTML(clip,lang);
     assert(html.includes('<html lang="'+lang+'">'));
     assert(html.includes('id="reportLanguage"'));
     assert.equal(unwrap(html),reference);
     assert.equal(jsonLines08(clip),before);
     assert.equal(JSON.parse(reference).rescue.at(-1).tick,45600);
     assert(!html.includes(marker)&&!html.includes(clip.privateKey));
     assert.doesNotMatch(script(html),/innerHTML|postMessage|window\.parent|\bfetch\(|localStorage|indexedDB|XMLHttpRequest/);
     assert.equal(html.match(/<script[ >]/g).length,2);
     assert.match(html,/connect-src 'none'/);
   }
   assert.equal(reviewHTML(clip,'"><script>'),reviewHTML(clip,'en'));
 }
});

test('the game’s embedded WOFF2 and license travel together without active URLs or extra CSS',()=>{
 const notice=readFileSync(new URL('../fonts/OFL.txt',import.meta.url),'utf8');
 const bytes=readFileSync(new URL('../fonts/ring-cjk.woff2',import.meta.url)).toString('base64');
 const css='/* '+notice+' */\n@font-face{font-family:"Ring CJK";src:url(data:font/woff2;base64,'+bytes+') format("woff2")}';
 const old=globalThis.document;
 try{
   globalThis.document={getElementById:id=>id==='ring-cjk-font'?{textContent:css+'body{background:url(https://invalid.test/)}'}:null};
   const html=reviewHTML(fixture(2),'zh-Hans');
   assert(html.includes(notice)&&html.includes(bytes));
   assert(!html.includes('invalid.test'));
   assert.match(html,/font-src data:/);
 }finally{if(old===undefined)delete globalThis.document;else globalThis.document=old;}
});

function open(html){
 const ids=new Map(),calls=[],frames=new Map();
 let serial=0;
 const ctx=new Proxy({measureText:s=>({width:6*s.length}),fillText:s=>calls.push(s)},{
   get:(o,k)=>o[k]||(()=>{})
 });
 class Element{
   constructor(tag='div'){
     Object.assign(this,{tagName:tag.toUpperCase(),children:[],dataset:{},attrs:{},style:{setProperty(){}},
       scrollTop:0,value:'',clientWidth:600,clientHeight:338,offsetHeight:30,textContent:''});
   }
   set id(key){ids.set(key,this);}
   get firstElementChild(){return this.children[0];}
   get lastElementChild(){return this.children.at(-1);}
   append(...items){for(const x of items){x.parentElement=this;this.children.push(x);}}
   replaceChildren(...items){this.children=[];this.append(...items);}
   setAttribute(k,v){this.attrs[k]=v;}
   getAttribute(k){return this.attrs[k]??null;}
   removeAttribute(k){delete this.attrs[k];}
   getBoundingClientRect(){return {top:0,left:0,width:600,bottom:300,height:300};}
   getContext(){return ctx;}
   querySelector(s){
     const id=s.match(/data-id="(\d+)"/)?.[1];
     return this.children.map(li=>li.firstElementChild).find(b=>b?.dataset.id===id);
   }
 }
 const el=id=>{assert(ids.has(id),'reader references '+id);return ids.get(id);};
 for(const match of html.split('<script')[0].matchAll(/<(\w+)[^>]*\bid="([^"]+)"[^>]*>/g)){
   const node=new Element(match[1]);node.id=match[2];
   for(const a of match[0].matchAll(/(aria-label|title)="([^"]+)"/g))node.setAttribute(a[1],a[2]);
 }
 el('values').append(new Element());el('scales').append(new Element());
 ids.set('recording',new Element('script'));
 el('recording').textContent=unwrap(html);el('rate').value='1';
 const labels=[{nodeValue:'Events '},{nodeValue:'Previous tick'}];
 const document={
   documentElement:{lang:html.match(/<html lang="([^"]+)"/)[1]},getElementById:el,
   createElement:name=>new Element(name),createTextNode:t=>({textContent:t}),
   querySelector:()=>new Element(),querySelectorAll:s=>s==='[data-window]'?[]:[...ids.values()],
   createTreeWalker(){let n=0;return {nextNode(){this.currentNode=labels[n++];return this.currentNode;}};},
   addEventListener(){}
 };
 runInNewContext(script(html),{document,window:{devicePixelRatio:1},performance:{now:()=>100},
   requestAnimationFrame(fn){frames.set(++serial,fn);return serial;},cancelAnimationFrame(n){frames.delete(n);},
   ResizeObserver:class{observe(){}},Option:class{constructor(text,value){this.textContent=text;this.value=value;}}
 },{timeout:3000});
 const select=(id,value)=>{const target=el(id);target.value=value;target.onchange({target});};
 return {el,select,labels,calls,frames};
}

test('bundled offline reader preserves event, rate, filter, chart, raw fields and playback during a language switch',async()=>{
 const bundle=await build({entryPoints:[fileURLToPath(new URL('../src/box-review08.js',import.meta.url))],
   bundle:true,minify:true,format:'iife',globalName:'Report',write:false,target:'es2022'});
 const emit=runInNewContext(bundle.outputFiles[0].text+';Report.reviewHTML');
 for(const equipped of [false,true]){
   const clip=testClip(equipped);
   const {el,select,labels,calls,frames}=open(emit(clip,'en'));
   assert.equal(el('tick').textContent,'Tick 44501');
   assert.equal(el('cell13-list').children.length,2);
   assert.match(el('cell13-list').lastElementChild.firstElementChild.textContent,/32\.00 s/);
   const event=i=>el('events').children[i].firstElementChild;
   const dry=clip.events.findIndex(e=>e.type==='Dry tank');
   event(dry).onclick();assert.equal(event(dry).attrs['aria-current'],'true');
   el('raw').open=true;el('raw').ontoggle();
   select('rate','2');if(equipped)select('sysChart','Nose');
   for(const id of ['zh-Hans','es','en']){
     const {tr}=language(id);select('reportLanguage',id);
     assert.equal(el('tick').textContent,tr('Tick')+' 44440');
     assert.equal(el('scrub').value,'44440');
     assert.equal(el('rate').value,'2');
     assert.equal(el('allvalues').children.length,clip.fields.length);
     assert.equal(el('cell13-list').children.length,2);
     assert.equal(event(dry).attrs['aria-current'],'true');
     assert.equal(event(dry).firstElementChild.textContent,tr('Dry tank'));
     assert.equal(labels[0].nodeValue,tr('Events')+' ');
     assert.equal(el('before').attrs['aria-label'],tr('Previous tick'));
     assert.equal(el('raw').open,true);
     assert.equal(el('owner').textContent,tr('Pilot'));
     assert.equal(el('playWord').textContent,tr('Play'));
     if(equipped){
       assert.equal(el('sysChart').value,'Nose');
       assert.equal(el('sysLegs').children.length,3);
       const leg=el('sysLegs').firstElementChild.firstElementChild;
       assert(leg.firstElementChild.textContent.includes(tr('Jammed')));
       assert(leg.lastElementChild.textContent.includes(tr('Unlocked')));
       assert(el('sysReceipt').textContent.includes(tr('denied')));
       assert.equal(el('m-sysNoseQPa').textContent,'45.50');
       assert.equal(el('m-sysNoseQPa').parentElement.lastElementChild.textContent,'kPa');
     }
   }
   select('filter','Takeover');el('play').onclick();
   const [[handle,step]]=frames.entries();
   select('reportLanguage','es');
   assert.equal(el('filter').value,'Takeover');
   assert.equal(el('playWord').textContent,'Pausa');
   assert.equal(el('events').children.length,2);
   assert.equal(frames.size,1);assert.equal(frames.get(handle),step);
   step(200);
   assert.equal(el('scrub').value,'44450');
   assert(calls.length>0);
 }
});
