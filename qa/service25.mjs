// node qa/service25.mjs ../XR25A play/runway-to-ring.html en [--departure]
// One unbroken player visit. Only tracked controllers and head movement
// after the XR entry button. The page owns all clocks, actions and reports.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import {PANEL,tile,VR_MENU} from '../web/src/xr-seat.js';
import {instrument25,inspectStereo25} from './service25-rig.mjs';
import {browser,enter,dest,errors,frames,lang,page,press,stick} from './lunar-rig22.mjs';

const departure=process.argv.includes('--departure');
const trace={lang,departure,shots:{},actions:[],checks:{},errors,ok:false};
const save=()=>writeFileSync(resolve(dest,'service25.json'),JSON.stringify(trace,null,2));
const png=(name,url)=>writeFileSync(resolve(dest,name+'.png'),Buffer.from(url.split(',')[1],'base64'));
const read=()=>page.evaluate(()=>rig.read25());
const close=(a,b,epsilon=.00001)=>assert.ok(Math.abs(a-b)<epsilon,a+' vs '+b);
const watch=(event,limit=45,options={})=>
  page.evaluate(opts=>rig.observe25(opts),{event,limit,...options});
const wait=async(event,limit,op)=>(await watch(event,limit,{op})).state;
const point=async(button,side='R')=>{
  await page.evaluate(([side,b])=>rig.point25(side,b),[side,button]);
  await frames(2);
};
const target=(s,id,disabled=false)=>{
  const b=s.targets?.find(t=>t.id===id);
  assert.ok(b&&b.disabled===disabled,id+' not '+(disabled?'disabled':'available')+' on '+(s.goal||s.camera));
  assert.ok(b.label&&b.w>0&&b.h>0&&b.x>=0&&b.y>=0&&b.x+b.w<=PANEL.pixelsX&&b.y+b.h<=PANEL.pixelsY);
  return b;
};
// The guide promises different words for the first and repeat tests,
// taking and stowing the kit, and bringing each actor home. Keep this
// oracle independent from the application's translations and dispatch.
const column=['en','zh-Hans','es'].indexOf(lang),labels={
  'tab-4':['Review','复核','Revisión'],
  'topic-service':['Inspect the ship','检查飞船','Inspeccionar la nave'],
  service:['Open inspection','打开检查面板','Abrir inspección'],
  'start-3':['Both faults','两处故障','Ambos fallos'],
  'start-blind':['Blind inspection','盲检','Inspección a ciegas'],
  drone:['Send drone','派出无人机','Enviar dron'],
  walk:['Walk to marker','走向标记','Ir a la marca'],
  kit:['Take kit','领取工具包','Tomar equipo'],
  stow:['Stow kit','放回工具包','Guardar equipo'],
  camera:['Switch camera','切换视角','Cambiar vista'],
  aim:['Align view','对准目标','Alinear vista'],
  cancel:['Stop task','停止任务','Detener tarea'],
  scan:['Scan seam','扫描接缝','Escanear junta'],
  probe:['Test lead','测试导线','Probar cable'],
  seal:['Seal tile','密封隔热瓦','Sellar loseta'],
  calibrate:['Calibrate lead','重接并校准','Calibrar sensor'],
  rescan:['Rescan seam','复查接缝','Revisar junta'],
  retest:['Retest lead','复测导线','Revisar cable'],
  recall:['Recall drone','召回无人机','Recuperar dron'],
  home:['Return to ship','返回飞船','Volver a la nave'],
  resume:['Resume','继续','Continuar'],
  exit:['Back to cockpit','返回座舱','Volver a la cabina'],
};
function checkLabels(s){
  const h=s.hull;
  const role={home:s.actor===1?'recall':'home',kit:s.tech?.kit?'stow':'kit',
    scan:h.sealTick&&!h.tileReport?'rescan':'scan',probe:h.calTick&&!h.sensorReport?'retest':'probe'};
  for(const {id,label} of s.targets||[]){
    const expected=labels[role[id]||id]?.[column];
    if(expected)assert.equal(label,expected,lang+' · '+id+' · '+label);
  }
}
async function locate(id,side='R',disabled=false){
  const s=await read(),b=target(s,id,disabled);
  checkLabels(s);
  trace.actions.push({frame:s.n,side,id,label:b.label,disabled});
  await point(b,side);
}
async function choose(id,side='R',disabled=false){
  await locate(id,side,disabled);
  await press(0,side);
  await point(null,side);
}
async function seat(id){
  const i=VR_MENU.findIndex(([key])=>key===id);
  assert.ok(i>=0,'Missing seat action '+id);
  if(id==='copilot25')assert.equal(i,35);
  const s=await wait('seat');
  trace.actions.push({frame:s.n,side:'R',id,index:i});
  await point(tile(i));await press(0);await point(null);
}
async function menu(){
  const s=await read();
  assert.ok(s.service&&!s.copilot);
  if(!s.paused)await press(5);
  return wait('panel');
}
function safe(s){
  assert.ok(s.xr&&s.drawn&&s.ready&&!s.hit&&!s.other&&s.same,'flight changed or playback active');
  assert.deepEqual(s.eyes,['left','right']);
  close(s.ipd,.064);
  if(s.copilot||s.service){
    assert.equal(s.lang,lang);assert.ok(s.desk);
    checkLabels(s);
    assert.ok(!(s.copilot&&s.service));
    if(s.left.tracked)assert.ok(s.left.shown);
    if(s.right.tracked)assert.ok(s.right.shown);
  }
  if(s.service){
    assert.ok(s.scene.walk,'service lost its live walk renderer');
    assert.equal(s.display.panel,s.paused);
    assert.equal(s.display.bar,!s.paused);
    assert.ok(s.tech&&!s.tech.blocked);
    if(s.hull.enabled){
      assert.ok(s.scene.installed&&s.scene.marker,'R-25 missing from the ship');
      assert.equal(s.scene.drone,s.actor===1&&s.camera==='external');
      assert.equal(s.scene.tools,Number(s.actor===2&&s.hull.op>=2&&s.hull.elapsedMs>0));
      if(s.actor){
        assert.ok(s.scene.visible&&s.scene.stage,'work must stay on the visible parked ship');
        if(s.camera==='external')assert.ok(s.scene.offset>2,'external camera still at the lens');
        else {
          close(s.scene.offset,0,.002);close(s.scene.pointing,1,.0001);
          close(s.scene.range,s.tech.range,.009);
          if(s.display.aligned)assert.ok(s.scene.aim>.89,'displayed marker off axis');
        }
      }
      assert.equal(s.hull.tick-s.hull.startedTick,s.tech.tick,'one technician step per aircraft step');
      assert.equal(s.hull.tick,Math.round(s.station*50));
    }
  }else assert.ok(!s.scene.walk&&!s.scene.installed,'walk or inspection hardware left mounted');
}
function parked(s){
  const p=trace.shots.Pad2;
  assert.ok(s.onDeck&&s.pad===1&&!s.auto&&!s.throttle&&!s.hit,'not parked on Pad 2');
  close(s.fuel,p.fuel);assert.equal(s.tank,p.tank);
  assert.equal(s.gear,p.gear);assert.equal(s.guard,p.guard);
  assert.deepEqual(s.controls,p.controls);
}
function frozen(a,b){
  assert.equal(b.station,a.station);
  assert.deepEqual(b.hull,a.hull);
  if(a.tech&&b.tech){
    for(const k of ['tick','actor','droneJ','kitJ','kit'])assert.equal(b.tech[k],a.tech[k],k);
  }
}
async function shot(name,event='frame',limit=45,options={}){
  const {img,stats,state:s,panel,cut}=await watch(event,limit,{...options,shot:true});
  png(name,img);
  if(panel)png(name+'Panel',panel);
  const pixels=await page.evaluate(inspectStereo25);
  trace.shots[name]={...s,stats,pixels};
  if(cut)trace.checks.interrupted=cut;
  save();
  console.log(name,s.n,s.station,s.camera,s.actor,s.hull?.spentMs,s.card?.code||'');
  assert.deepEqual(errors,[]);
  assert.equal(stats.gl,0);
  assert.ok(stats.lo>0&&stats.hi>0&&stats.diff>7000,'stereo GL content required');
  assert.deepEqual([pixels.width,pixels.height],[1280,640]);
  assert.ok(pixels.delta>80&&pixels.colours.every(n=>n>=12),'both eyes need distinct visible content');
  if(name==='Lens')assert.ok(pixels.bands.every(b=>b.tones>15&&b.warm>4),
    'missing R-25 under the sight in the actual stereo framebuffer '+JSON.stringify(pixels.bands));
  safe(s);
  if(name!=='Departure'&&name!=='Airborne')parked(s);
  return s;
}
async function start(){
  assert.ok(column>=0,'Use en, zh-Hans or es');
  await enter();
  await page.evaluate(instrument25,PANEL);
  await wait('seat');
  const initial=await read();
  if(!(initial.onDeck&&initial.pad===1&&!initial.auto))await seat('scene-deck');
  // B takes and relinquishes the controls before inspection. Wait through
  // any scene load, then pin the parked flight by reference and generation.
  await wait('seat');await press(5);await frames(3);
  assert.equal((await read()).menu,false);
  await press(5);await wait('seat');await page.evaluate(()=>rig.lock25());
  const gate=await shot('Pad2');
  assert.equal(gate.hull.enabled,0);assert.equal(gate.hull.version,1);
  await seat('copilot25');await wait('advice');
  const desk=await shot('Copilot');
  assert.ok(desk.copilot&&!desk.service&&desk.goal==='brief');
  await choose('tab-4','L');await wait('advice');
  await choose('topic-service');await wait('advice');
  const help=await shot('Inspection');
  assert.equal(help.card.id,'service');assert.equal(help.card.code,'service');
  assert.ok(!help.service&&!help.hull.enabled);
  frozen(gate,help);
  // Hold the trigger through the handoff and move it onto a case. The
  // original press must never install the case under the pointer.
  await locate('service');
  await page.evaluate(()=>rig.R.gamepad.buttons[0].pressed=true);
  await frames(5);
  await page.waitForFunction(()=>orbitSketch.ctx.service25?.ui?.targets?.some(t=>t.id==='start-3'),
    null,{timeout:60000});
  await point(target(await read(),'start-3'));await frames(3);
  const held=trace.checks.held=await read();
  assert.ok(held.service&&held.paused&&held.neutral&&!held.hull.enabled);
  await page.evaluate(()=>rig.R.gamepad.buttons[0].pressed=false);
  await point(null);await wait('panel');
  const cases=await shot('Cases');frozen(help,cases);
  for(const id of ['start-0','start-1','start-2','start-3','start-blind'])target(cases,id);
  await choose('start-3');await wait('panel');
  const warning=await shot('Warning');
  assert.equal(warning.station,cases.station);
  const h=warning.hull;
  assert.deepEqual([h.enabled,h.alert,h.tileReport,h.sensorReport,h.seals,h.calKits,h.spentMs],[1,1,0,0,1,1,0]);
  assert.equal(warning.actor,0);
  assert.equal(warning.display.choice,'drone');
  assert.ok(!warning.targets.some(t=>t.id.startsWith('start-')));
}
async function drone(){
  await choose('drone');await wait('live');
  const lens=await shot('Lens','aligned',185);
  assert.ok(lens.camera==='drone'&&lens.actor===1&&lens.tech.atPatch&&lens.tech.canScan&&!lens.tech.canTool);
  assert.ok(lens.tech.droneJ<lens.tech.droneMaxJ&&lens.display.reticle);
  close(lens.tech.range,.94,.01);
  await menu();await choose('camera');await wait('live');
  const drone=await shot('Drone');
  assert.ok(drone.camera==='external'&&!drone.display.reticle&&!drone.tech.canScan);
  await press(0);await frames(4);
  const blocked=trace.checks.observer=await menu();
  assert.equal(blocked.hull.spentMs,0);assert.equal(blocked.pending,0);
  target(blocked,'scan',true);target(blocked,'probe',true);target(blocked,'exit',true);
  await choose('exit','L',true);frozen(blocked,await wait('panel'));
  await choose('camera');await wait('aligned');
  // Looking through a remote lens should rotate with the viewer but
  // translation inside the headset must not move the optical centre.
  await page.evaluate(()=>rig.back=.12);await frames(3);
  const optics=trace.checks.optics=await read();
  safe(optics);assert.ok(optics.tech.canScan);
  for(const k of ['x','y','z'])close(optics.tech.eye[k],lens.tech.eye[k]);
  await page.evaluate(()=>rig.back=0);await frames(2);
  // Neither a physical head turn nor the guide's stationary eye alone
  // should allow the tool to collect a report while looking away.
  await page.evaluate(()=>rig.heading=.71);await frames(3);await press(0);
  const away=trace.checks.gaze=await read();
  assert.ok(away.tech.aim<.9&&!away.tech.canScan&&!away.pending&&!away.hull.spentMs);
  await page.evaluate(()=>rig.heading=0);await wait('aligned');
  await press(4,'L');await press(0);
  const dark=trace.checks.dark=await read();
  assert.ok(!dark.tech.lamp&&!dark.tech.canScan&&!dark.pending&&!dark.hull.spentMs);
  await press(4,'L');await wait('aligned');
  const lost=await shot('TrackingLoss','loss',45,{start:true});
  const cut=trace.checks.interrupted;
  assert.ok(cut.hull.elapsedMs>=300&&cut.hull.elapsedMs<1200);
  assert.ok(lost.paused&&!lost.left.tracked&&!lost.left.shown&&lost.neutral);
  assert.deepEqual([lost.pending,lost.hull.op,lost.hull.elapsedMs,lost.hull.tileReport],[0,0,0,0]);
  assert.equal(lost.hull.spentMs,cut.hull.elapsedMs);
  assert.equal(lost.tech.droneJ,cut.tech.droneJ);
  await page.evaluate(()=>{rig.L.gamepad.axes=[0,0,0,-1];rig.loss=null});
  await frames(3);await press(5);
  const held=trace.checks.stick=await read();
  assert.ok(held.paused&&held.neutral&&held.left.tracked&&held.lock==='sticks');
  frozen(lost,held);
  await page.evaluate(()=>rig.L.gamepad.axes=[0,0,0,0]);await wait('panel');
  await press(5);await wait('aligned');
  await press(0);
  const scan=await shot('Optical','done',55,{op:1});
  assert.equal(scan.hull.spentMs,lost.hull.spentMs+1200);
  assert.deepEqual([scan.hull.tileReport,scan.hull.tileActor,scan.hull.sensorReport],[2,1,0]);
  await menu();await choose('home');
  const dock=trace.checks.docked=await wait('aboard',185);
  assert.ok(dock.tech.droneJ<scan.tech.droneJ&&dock.tech.droneJ>dock.tech.reserveJ&&!dock.tech.kit);
  await menu();await choose('kit','L');await wait('panel');
  const equipped=await read();assert.ok(equipped.tech.kit);
  await choose('walk');await wait('live');
  const tech=await shot('Technician','aligned',540);
  assert.ok(tech.actor===2&&tech.camera==='human'&&tech.tech.atPatch&&tech.tech.canTool&&tech.display.reticle);
  assert.ok(tech.tech.kitJ<equipped.tech.kitJ&&tech.tech.droneJ===dock.tech.droneJ);
  close(tech.tech.range,1.375,.015);
}
const tools=['','scan','probe','seal','calibrate'],cost=[0,1200,1600,4800,2600];
async function work(name,op){
  const start=await menu(),id=tools[op];
  await locate(id);
  const doing=await shot(name,'work',90,{op,start:true});
  assert.ok(doing.hull.op===op&&doing.hull.actor===2&&doing.pending===op);
  assert.ok(doing.display.reticle&&doing.display.fraction>0&&doing.display.fraction<1);
  assert.equal(doing.hull.targetMs,cost[op]);
  assert.equal(doing.hull.spentMs,start.hull.spentMs+doing.hull.elapsedMs);
  assert.equal(doing.hull.seals,start.hull.seals);assert.equal(doing.hull.calKits,start.hull.calKits);
  await point(null);
  const end=await wait('done',155,op);
  assert.equal(end.hull.spentMs,start.hull.spentMs+cost[op]);
  assert.ok(end.tech.kitJ<start.tech.kitJ&&end.tech.kitJ>0);
  return end.hull;
}
async function repair(){
  // A helmet recoiling beyond 25 cm must lose the work sightline even
  // when the renderer constrains its view to a smaller displacement.
  const marker=await read();
  await page.evaluate(()=>rig.back=.31);await frames(3);await press(0);
  const recoil=trace.checks.recoil=await read();
  assert.ok(!recoil.paused&&!recoil.tech.sight&&!recoil.tech.canTool&&!recoil.pending);
  assert.equal(recoil.hull.spentMs,marker.hull.spentMs);
  close(recoil.scene.offset,.22,.002);
  await page.evaluate(()=>rig.back=0);await wait('aligned');
  // A snap causes a visible heading change without moving the real feet.
  // Release, use A to align, then attempt a repair lacking its own report.
  const before=await read();await stick(.98,0,4,'R');
  const turn=trace.checks.turn=await read();
  close(turn.tech.eye.yaw-before.tech.eye.yaw,Math.PI/6,.001);
  close(turn.tech.range,before.tech.range);
  await press(4);await wait('aligned');await frames(5);
  const untested=await menu();target(untested,'calibrate',true);
  await choose('calibrate','L',true);frozen(untested,await wait('panel'));
  const probe=await work('Probe',2);
  assert.deepEqual([probe.tileReport,probe.sensorReport,probe.alert],[2,2,1]);
  await menu();const findings=await shot('Findings');
  assert.ok(findings.display.help&&findings.display.choice==='seal');
  const seal=await work('Seal',3);
  assert.deepEqual([seal.tileReport,seal.sensorReport,seal.alert,seal.seals,seal.calKits],[0,2,1,0,1]);
  const scan=await work('Rescan',1);
  assert.deepEqual([scan.tileReport,scan.tileActor,scan.sensorReport],[1,2,2]);
  const cal=await work('Calibrate',4);
  assert.deepEqual([cal.tileReport,cal.sensorReport,cal.alert,cal.calKits],[1,0,0,0]);
  const retest=await work('Retest',2);
  assert.ok(probe.sensorTick<seal.sealTick&&seal.sealTick<scan.tileTick&&
    scan.tileTick<cal.calTick&&cal.calTick<retest.sensorTick);
  assert.deepEqual([retest.alert,retest.tileReport,retest.sensorReport,retest.seals,retest.calKits],[0,1,1,0,0]);
  assert.equal(retest.spentMs,13000+trace.shots.TrackingLoss.hull.spentMs);
  await menu();const checked=await shot('Verified');
  assert.ok(checked.display.choice==='home');
  target(checked,'seal',true);target(checked,'calibrate',true);
  await choose('home');await wait('aboard',540);await menu();
  const aboard=await shot('Aboard');
  assert.ok(!aboard.actor&&aboard.tech.kit&&aboard.tech.kitJ<checked.tech.kitJ);
  assert.equal(aboard.display.choice,'exit');
  await choose('exit');await wait('seat');
  const cockpit=await shot('Cockpit');
  assert.ok(!cockpit.service&&!cockpit.copilot&&cockpit.menu);
  frozen(aboard,cockpit);
  return aboard;
}
async function review(aboard){
  await seat('copilot25');await wait('advice');
  await choose('tab-4','L');await wait('advice');
  const history=await shot('History');assert.equal(history.goal,'history');
  await choose('topic-service');await wait('advice');
  const report=await shot('Readings');
  assert.equal(report.card.code,'service.checked');
  assert.equal(report.rows.length,3);
  for(const [i,k] of ['tileTick','sensorTick'].entries()){
    assert.equal(report.advice[k],aboard.hull[k]);
    assert.ok(report.rows[i+1].includes((aboard.hull[k]/50).toFixed(2)));
  }
  frozen(aboard,report);
  await choose('service','L');await wait('panel');
  const again=await shot('Reopen');frozen(aboard,again);
  assert.ok(!again.targets.some(t=>t.id.startsWith('start-')));
  assert.equal(again.branch,aboard.branch);
  const log=trace.events=await page.evaluate(()=>orbitSketch.ctx.service25.events);
  assert.deepEqual(log.filter(e=>e.id.endsWith('-complete')).map(e=>[e.id,e.actor]),
    [['scan-complete',1],['probe-complete',2],['seal-complete',2],['scan-complete',2],['calibrate-complete',2],['probe-complete',2]]);
  assert.ok(log.some(e=>e.id==='cancel')&&log.some(e=>e.id==='docked')&&log.some(e=>e.id==='board'));
  await choose('exit');const end=await wait('seat');frozen(aboard,end);
}
async function depart(aboard){
  // On the deck the existing Approach tile explicitly requests takeoff.
  await seat('approach');await press(5);
  const flight=await shot('Departure','air',190);
  assert.ok(!flight.onDeck&&flight.height>10&&flight.fuel<aboard.fuel);
  await press(5);await seat('copilot25');await wait('advice');
  await choose('tab-4');await choose('topic-service');await wait('advice');
  const blocked=await shot('Airborne');
  assert.ok(!blocked.onDeck&&blocked.reason&&blocked.hull.eligible<0);
  await choose('service','L',true);
  const same=await wait('advice');
  assert.ok(!same.service&&same.copilot);frozen(blocked,same);
  for(const k of ['tileTick','sensorTick','calTick','sealTick','spentMs','seals','calKits'])
    assert.equal(blocked.hull[k],aboard.hull[k],k);
}
try{
  await start();await drone();
  const aboard=await repair();await review(aboard);
  if(departure)await depart(aboard);
  assert.deepEqual(errors,[]);
  trace.frames=(await read()).n;trace.ok=true;
  console.log('PASS XR25',lang,trace.frames,'frames',Object.keys(trace.shots).length,'stereo captures');
}catch(e){
  trace.issue=String(e.stack||e).slice(0,1600);
  trace.last=await read().catch(()=>null);
  console.error(trace.issue,JSON.stringify(trace.last)?.slice(0,3500));
  if(trace.last?.xr)await shot('Issue','frame',12).catch(()=>{});
  process.exitCode=1;
}finally{save();await browser.close()}
