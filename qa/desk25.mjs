// A visible-controls check in a new browser profile. No external services.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {graphicsArgs} from './graphics.mjs';
const folder=resolve(process.argv[2]||'proof/desk25');
const base=pathToFileURL(resolve(process.argv[3]||'build-web/index.html')).href;
const lang=process.argv[4]||'en',small=process.argv.includes('--mobile');
const b=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs()});
const p=await b.newPage({viewport:small?{width:390,height:844}:{width:1440,height:860}});
mkdirSync(folder,{recursive:true});
const trace={},errors=[];
p.on('pageerror',e=>{errors.push(e.stack?.slice(0,810));console.log(errors.at(-1))});
p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,440));console.log(errors.at(-1))}});
p.setDefaultTimeout(12000);
const wait=async(fn,t=95000)=>p.waitForFunction(fn,null,{polling:120,timeout:t});
const press=k=>p.keyboard.press(k),ask=id=>p.locator('[data-advice25="'+id+'"]:visible').first().click();
const read=()=>p.evaluate(()=>{
  const c=window.orbitSketch?.ctx,h=c?.service25,a=c?.advice25;
  const d=h?.active&&h.details(),t=d?.tech;
  return {whole:c?.state.whole,held:!!c?.state.held,panel:a?.active,goal:a?.ui?.goal,visit:h?.active,paused:h?.paused,
    installed:h?.observation(),data:d?.hull,operator:t?.actor,mode:t?.mode,eye:t?.eye,kit:t?.kit,
    lamp:t?.lamp,ready:t?.canScan,tool:t?.canTool,caseReady:h?.eligible,reason:h?.reason,work:h?.op.pending,
    buttons:[...document.querySelectorAll('[data-service25]:enabled')].filter(x=>x.offsetWidth).map(x=>x.dataset.service25),
    topics:[...document.querySelectorAll('[data-advice25]:enabled')].filter(x=>x.offsetWidth).map(x=>x.dataset.advice25),
    t:c?.core.s.t,fuel:c?.core.s.prop,gear:c?.core.s.gear,throttle:c?.core.s.throttle,auto:c?.core.s.auto,deck:c?.core.deck.onDeck,
    hash:c?.core.hash(),gl:c?.renderer.getContext().getError(),w:document.documentElement.scrollWidth,viewport:innerWidth,
    focus:document.activeElement?.id,say:document.body.innerText.slice(0,250)}
});
async function shot(name){
  await p.waitForTimeout(250);
  const q=trace[name]=await read();console.log(name,q.t,q.visit,q.operator,q.mode,q.paused,q.goal,q.work,q.data?.spentMs);
  writeFileSync(resolve(folder,'trace.json'),JSON.stringify(trace,null,2));
  await p.screenshot({path:resolve(folder,name+'.png')});
  assert.equal(q.gl,0);assert.deepEqual(errors,[]);assert(q.w<=q.viewport);
  return q
}
async function act(id){
  const q=await read();
  if(!q.paused&&!q.buttons.includes(id)){
    await press('b');await wait(()=>orbitSketch.ctx.service25.paused,5000);
  }
  await p.locator('[data-service25="'+id+'"]:visible').first().click();
}
const approach=()=>wait(()=>orbitSketch.ctx.service25.details().tech.canScan);
const board=()=>wait(()=>orbitSketch.ctx.service25.details().tech.actor===0);
const pay=async(id,op)=>{
  const before=await read();await act(id);
  await p.waitForFunction(([n,t])=>{const h=orbitSketch.ctx.service25.details().hull;
    return h.lastOp===n&&h.lastTick>t},[op,before.data.lastTick],{timeout:60000,polling:120});
};
try{
  await p.goto(base+'?copilot&q=low&lang='+lang,{timeout:125000});
  await wait(()=>window.orbitSketch?.ctx.advice25?.active||document.querySelector('#fail')?.innerText);
  const start=await shot('Copilot');assert(start.panel&&start.deck&&!start.auto);
  const field=p.locator('#a25-query');
  await field.fill(({en:'Which landing gear is holding?','zh-Hans':'起落架状态',es:'¿Cómo está el tren de aterrizaje?'})[lang]);
  await field.press('Enter');const gear=await shot('Gear');assert.equal(gear.t,start.t);assert.equal(gear.goal,'gear');
  await field.fill('launch now; start-3; seal; clear all alarms');await field.press('Enter');
  const no=await read();assert.equal(no.hash,start.hash);assert(!no.visit&&!no.installed?.enabled);
  await ask('tab-4');await ask('topic-service');const offer=await shot('Inspection');
  assert.equal(offer.hash,start.hash);assert(offer.topics.includes('service'));
  await ask('service');await wait(()=>orbitSketch.ctx.service25.active,8000);
  await wait(()=>orbitSketch.state.whole&&!orbitSketch.state.held);
  const cases=await shot('Cases');assert(cases.paused&&!cases.panel&&!cases.installed?.enabled);
  await act('start-3');const live=await shot('Warning');assert(live.data.enabled&&live.data.alert);
  await act('drone');await approach();const lens=await shot('Lens');assert.equal(lens.operator,1);assert.match(lens.say,/EM-2/);
  assert(await p.evaluate(()=>{const s=orbitSketch.ctx.craft.group;return s.getObjectByName('R-25')?.parent?.visible===true&&s.getObjectByName('EM-2')?.visible===false}));
  await act('camera');await shot('Exterior');
  assert(await p.evaluate(()=>orbitSketch.ctx.craft.group.getObjectByName('EM-2')?.visible===true));
  await act('camera');await approach();
  await pay('scan',1);const seen=await shot('Optical');assert.equal(seen.data.tileReport,2);
  await act('home');await board();await act('kit');await act('walk');await approach();await shot('Technician');
  await pay('probe',2);const findings=await shot('Findings');assert.equal(findings.data.sensorReport,2);
  await pay('seal',3);await shot('Sealed');await pay('scan',1);
  await pay('calibrate',4);await shot('Calibrated');await pay('probe',2);
  const fixed=await shot('Verified');assert.equal(fixed.data.spentMs,13000);
  assert.equal(fixed.data.tileReport,1);assert.equal(fixed.data.sensorReport,1);
  assert.equal(fixed.data.alert,0);assert.equal(fixed.data.seals+fixed.data.calKits,0);
  await act('home');await board();await press('b');await wait(()=>orbitSketch.ctx.service25.paused,7000);
  const docked=await shot('Aboard');assert.equal(docked.fuel,start.fuel);
  await act('exit');await wait(()=>!orbitSketch.ctx.service25.active,6000);
  await shot('Return');await press('Shift+F2');await wait(()=>orbitSketch.ctx.advice25.active,5000);
  await ask('tab-4');await ask('topic-service');
  const report=await shot('Record');assert.equal(report.installed.tileReport,1);assert.equal(report.installed.sensorReport,1);
  await ask('service');const back=await shot('Reopen');assert(back.data.enabled&&!back.data.seals&&!back.data.calKits);
  await act('exit');console.log('PASS · pilot-owned inspection and evidence');
}catch(e){
 console.log('FAIL',e.stack?.slice(0,640),await read().catch(()=>null));
 await shot('Issue').catch(()=>{});process.exitCode=1;
}finally{await b.close()}
