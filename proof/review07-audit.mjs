import {chromium} from '../qa/node_modules/playwright/index.mjs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const file=process.argv[2]??'review07.html',route=process.argv[3]??'route2.json',source=JSON.parse(readFileSync(route,'utf8'));
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
try{
 const p=await browser.newPage({viewport:{width:1280,height:760},offline:true});
 const errors=[],bad=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 p.on('request',r=>{if(!r.url().startsWith('file:')) bad.push(r.url());});
 p.setDefaultTimeout(5000);
 await p.goto(pathToFileURL(resolve(file)).href);
 const data=await p.evaluate(()=>JSON.parse(document.querySelector('#data').textContent));
 assert.deepEqual(data.rows,source.rows);
 let maxError=0,range=Infinity;
 for(const r of data.rows){
  if(['sweep','final','parked'].includes(r[1])) {
    const residual=Math.atan2(r[2],r[4])-Math.PI/6-.0443*r[0]-r[9]/5000;
    maxError=Math.max(maxError,Math.abs(Math.sin(residual)*5000));
    range=Math.min(range,Math.hypot(r[2],r[3],r[4]));
  }
 }
 assert(maxError<.01);
 console.log('Recorded pad error (m)',maxError,'min local range',range);
 await p.click('#all');
 const result=await p.evaluate(()=>{
   const $=q=>document.getElementById(q),d=JSON.parse($('data').textContent),errors=[];
   const picks=[0,d.rows.length-1, ...d.rows.map((_,i)=>i).filter(i=>i%97===0||d.rows[i][1]!==d.rows[i-1][1])];
   for(const i of picks) {
     let r=d.rows[i];$('slider').value=r[0];$('slider').dispatchEvent(new Event('input'));
     const read=name=>Number.parseFloat($(name).textContent.replaceAll(',',''));
     const v=Math.hypot(...r.slice(5,8));
     if(Math.abs(v-read('speed'))>.51 || Math.abs(r[8]-read('fuel'))>.51 || Math.abs(r[12]-read('jet'))>.051)errors.push(i);
     if(r[1]==='parked' && (read('deckSpeed')>.02 || !($('claim').textContent.includes('Stopped'))))errors.push('parked');
   }
   return {checks:picks.length,errors};
 });
 console.log('sampled',result);assert.deepEqual(result.errors,[]);
 await p.click('#arrival');
 await p.click('#pad');await p.getByRole('button',{name:'Join final'}).click();
 const getStamp=()=>p.locator('#stamp').innerText();
 const before=await getStamp();await p.locator('#slider').press('ArrowRight');
 assert.notEqual(before,await getStamp());
 await p.locator('#rate').selectOption('40');await p.click('#play');
 await p.getByRole('button',{name:'Replay'}).waitFor({state:'visible'});
 console.log('After playing to end', await getStamp(), await p.locator('#speed').innerText(), await p.locator('#deckSpeed').innerText());
 const widths=[];
 for(const [width,height] of [[320,660],[360,780],[390,844],[430,932],[640,420],[820,480],[850,570],[920,690],[1024,720],[1280,720],[1366,768],[1440,900],[1920,1080]]){
   await p.setViewportSize({width,height});
   await p.waitForTimeout(50);
   widths.push(await p.evaluate(()=>({w:innerWidth,actual:document.documentElement.scrollWidth,h:innerHeight,total:document.documentElement.scrollHeight,over:[...document.querySelectorAll('button,dd,.claim,.left,.legend,.mode,canvas,.time,input,span')].filter(e=>e.scrollWidth>e.clientWidth+2||e.getBoundingClientRect().right>innerWidth||e.getBoundingClientRect().left<0).map(e=>e.innerText)})));
 }
 console.table(widths);
 assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
 assert(widths.every(r=>r.w>=r.actual&&!r.over.length));
}finally{await browser.close()}
