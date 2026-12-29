// From the actual menu, only key/mouse input, no changes to sim state. Runs offline or on a pinned release.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dest=resolve(process.argv[2]||'proof/desk21'),source=process.argv[3]||'build-web/index.html';
const from=/^https:/.test(source)?source:pathToFileURL(resolve(source)).href;
mkdirSync(dest,{recursive:true});
const b=await chromium.launch({headless:true,channel:'chrome',args:graphicsArgs()});
const p=await b.newPage({viewport:{width:1536,height:864}});
const issues=[];p.setDefaultTimeout(50000);
p.on('pageerror',e=>issues.push(e.message));
p.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,256))});
const wait=n=>p.waitForTimeout(n),press=k=>p.keyboard.press(k),tap=k=>p.click('#moon21 [data-eva21="'+k+'"]:visible',{timeout:4700});
const stats=()=>p.evaluate(()=>{
 const o=orbitSketch,x=o.ctx.moon21,s=x.s;
 const width=innerWidth,height=innerHeight;
 return {active:x.active,paused:x.paused,language:document.documentElement.lang,site:s?.site,clock:s?.elapsed,
  x:s?.x,y:s?.y,z:s?.z,yaw:s?.yaw,mode:s?.mode,power:s?.power,build:s?.builds,rover:s?.rover,rocks:s?.samples,prop:s?.prop,oxygen:s?.oxygen,
  note:s?.note,saved:x.saved,ship:o.core.s.prop,station:o.core.s.t,charge:o.core.depot17.stock,
  controls:[...document.querySelectorAll('#moon21 button')].filter(b=>b.offsetWidth&&
   (b.scrollWidth>b.clientWidth+3||b.getBoundingClientRect().right>width+1)).map(b=>b.innerText),
  audio:o.ctx.sound.state,tip:x.ui?.field?.status}
});
const evidence={};
async function shot(name){
 await wait(165);let q=evidence[name]=await stats();
 await p.screenshot({path:resolve(dest,name+'.png')});
 writeFileSync(resolve(dest,'states.json'),JSON.stringify(evidence,null,2));
 console.log(name,q.site,q.mode,q.note,q.clock,q.saved,q.language,q.controls);
 assert.deepEqual(issues,[]);return q
}
async function openPanel(){if(!(await stats()).paused)await press('b');await wait(170)}
const until=f=>p.waitForFunction(f);
try{
 await p.goto(from+'?q=low&lang=en');
 await until(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held);
 await shot('Welcome');
 await p.click('#surface-intro');await until(()=>orbitSketch.ctx.moon21.active&&orbitSketch.state.whole&&orbitSketch.ctx.moon21.ui.field);
 await wait(800);
 if((await stats()).paused)await tap('resume');
 const launch=await shot('Ladder');assert(launch.active&&launch.saved);
 await press('Shift+K');await press('Shift+M');await press('Shift+E');
 assert.equal(await p.locator('dialog[open]').count(),0);
 await openPanel();await shot('Brief');
 await tap('language');await shot('Brief-zh');await tap('language');await shot('Brief-es');await tap('language');
 await tap('replay');await wait(250);await p.keyboard.down('ArrowUp');await wait(710);await p.keyboard.up('ArrowUp');await shot('Approach');
 await openPanel();await tap('replay');await wait(210);
 await p.keyboard.down('ArrowDown');await wait(770);await p.keyboard.up('ArrowDown');
 await p.keyboard.down('ArrowLeft');await until(()=>orbitSketch.ctx.moon21.s.yaw< -1.02);await p.keyboard.up('ArrowLeft');
 await p.keyboard.down('w');await until(()=>orbitSketch.ctx.moon21.s.z< -11.3);await p.keyboard.up('w');await wait(640);
 await press('e');await wait(240);assert.equal((await shot('Cache')).note,'cache');
 await press('e');await wait(220);assert.equal((await shot('Vehicle')).note,'deploy');
 await press('e');await wait(230);assert.equal((await shot('Seat')).mode,'rover');
 await p.keyboard.down('w');await until(()=>orbitSketch.ctx.moon21.s.z< -55.4);await p.keyboard.up('w');
 await p.keyboard.down('Space');await until(()=>orbitSketch.ctx.moon21.s.rover.speed===0);await p.keyboard.up('Space');
 await shot('Stop');
 for(const note of ['park','sample','science','solar','beacon','habitat']){
  await press('e');await wait(330);const o=await stats();console.log('action',o.note,o.x,o.z);
  assert.equal(o.note,note);assert(o.saved)
 }
 await wait(1030);const v=await shot('Outpost');assert.equal(v.build.length,4);
 await press('j');await wait(350);await p.keyboard.down('Space');await until(()=>orbitSketch.ctx.moon21.s.y>6);await p.keyboard.up('Space');
 await p.keyboard.down('ArrowDown');await wait(580);await p.keyboard.up('ArrowDown');const jet=await shot('Overhead');assert(jet.prop<1);
 await openPanel();await tap('save');await wait(240);
 const dl=p.waitForEvent('download');await tap('export');
 const file=await dl;const backup=resolve(dest,'backup.json');await file.saveAs(backup);
 const before=await stats();await p.reload();
 await until(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held);
 await p.click('#surface-intro');await until(()=>orbitSketch.ctx.moon21.active&&orbitSketch.state.whole);
 const restored=await shot('Reloaded');assert.equal(restored.rocks,1);assert.deepEqual(restored.build,before.build);
 await openPanel();const choose=p.waitForEvent('filechooser');await tap('import');await (await choose).setFiles(backup);await wait(400);
 assert.equal((await stats()).prop,before.prop);
 await tap('recover');await wait(330);await press('e');await wait(420);
 const last=await shot('Aboard');assert(!last.active);assert.equal(last.ship,launch.ship);
 await p.goto(from+'?q=low&surface=far&lang=es');
 await until(()=>window.orbitSketch?.ctx.moon21?.active&&orbitSketch.state.whole&&orbitSketch.ctx.moon21.ui.field);
 const far=await shot('Far-site');assert.equal(far.site,'far');assert.equal(far.build.length,0);
 console.log('PASS real desktop interactions, three languages, local save, backup file, board and opposite site')
} catch(e){console.error(e.stack,issues,await stats().catch(()=>null));await p.screenshot({path:resolve(dest,'error.png')}).catch(()=>{});process.exitCode=1}
finally{await b.close()}
