// Run on the local build with an empty disposable Chrome profile.
// node qa/branch29.mjs <out> <index.html> en [--gate]
// All game actions are buttons, keys or a drag on the displayed canvas.
// --gate also interrupts a moving train, meets the landing and boards.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {USE} from '../web/src/walk-core.js';
import {path26} from '../web/src/path26.js';

const dir=resolve(process.argv[2]||'proof/branch29'),file=pathToFileURL(resolve(process.argv[3]||'build-web/index.html')).href;
const lang=process.argv[4]||'en',gate=process.argv.includes('--gate');
mkdirSync(dir,{recursive:true});
const report={lang,gate,shots:{},errors:[],ok:false};
const save=()=>writeFileSync(resolve(dir,'branch29.json'),JSON.stringify(report,null,2));
const browser=await chromium.launch({headless:true,channel:'chrome',args:graphicsArgs()});
const p=await browser.newPage({viewport:{width:1280,height:768},deviceScaleFactor:1});
p.setDefaultTimeout(40000);
p.on('pageerror',e=>report.errors.push(String(e.stack||e).slice(0,750)));
p.on('console',m=>{if(m.type()==='error'&&!m.location().url.includes('favicon.ico'))report.errors.push(m.text().slice(0,500))});
const wait=(fn,arg=null,timeout=180000)=>p.waitForFunction(fn,arg,{polling:'raf',timeout});
const key=k=>p.keyboard.press(k);
const button=k=>p.locator('[data-home24="'+k+'"]:visible').first();
const tap=k=>button(k).click();
const frames=n=>p.evaluate(n=>new Promise(ok=>{
  function step(){if(--n<=0)ok();else requestAnimationFrame(step)}
  requestAnimationFrame(step)
}),n);
const primary=()=>p.evaluate(()=>['runway-to-ring.dispatch.v27','runway-to-ring.home.v24'].map(k=>localStorage.getItem(k)));
const stored=id=>p.evaluate(id=>[1,2,3].map(i=>JSON.parse(localStorage.getItem('runway-to-ring.branch.v29.'+i))).find(x=>x?.id===id),id);
const read=()=>p.evaluate(()=>{
  const {ctx:c,core}=orbitSketch,h=c.home24,a=h.area,f=c.ferry27,b=f.branch,d=f.d,v=c.walk.v,j=c.journey26;
  const q=v.on?v.core.o:null,r=core.recorder,u=core.depot17,g=c.renderer.getContext();
  return {id:d?.id,phase:d?.phase,tick:Math.round(core.s.t*50),hash:core.hash(),hull:core.m._oc_systems_hash(),
    prop:core.s.prop,stock:u.stock,received:u.received,pumped:u.pumped,cargo:u.cargo,guard:core.guard.on,
    airborne:f.airborne,gate:f.gate,settled:f.settled,park:d?.handback,boarded:f.boarded,loaded:f.loaded,
    tower:d?.tower.status(),events:d?.events.map(e=>[e.tick,e.kind]),reason:f.reason||d?.issue||b.issue||f.ledger.issue,
    branch:b.active,slots:b.slots(),recorder:r?.flight||null,clips:c.blackbox.list().map(x=>x.id),
    home:h.active,paused:h.paused,tab:h.tab,location:a.s.location,level:a.s.hotel.level,swim:a.swimming,
    pose:{...a.p},walker:q&&{s:q.s,c:q.c,craft:q.craft,turn:q.craftTurn,use:q.use,t:q.t},
    cars:j.line.cars,train:j.line.trip?.tick,destination:j.line.destination,footPause:!!j.paused,
    rail:!!v.stage?.hold27?.group?.parent&&!!v.stage.hold27.group.visible,
    bodies:v.on?v.stage?.scene.getObjectsByProperty('name','craft.body').length:0,
    points:b.points(h.album.photos[0]),photos:h.album.photos.map(x=>x.id),
    buttons:Array.from(document.querySelectorAll('button[data-home24]')).filter(el=>el.getClientRects().length).map(el=>el.dataset.home24),
    gl:g.getError(),lost:g.isContextLost()}
});
async function shot(name){
  await frames(2);
  const s=report.shots[name]=await read();
  save();await p.screenshot({path:resolve(dir,name+'.png')});
  console.log(name,s.tick,s.phase,s.branch?.name||'Original',s.level,s.train||'',s.reason);
  assert.deepEqual(report.errors,[]);
  assert.ok(!s.gl&&!s.lost);assert.ok(s.bodies<=1);
  return s
}
const check=(live,wanted)=>{
  for(const k of ['tick','hash','hull','prop','stock'])assert.equal(live[k],wanted[k],k)
};
const ready=()=>wait(()=>window.orbitSketch?.ctx.ferry27&&orbitSketch.state.whole&&orbitSketch.ctx.home24?.active&&!orbitSketch.ctx.home24.album.opening);
const enter=async part=>{
  await p.goto(file+'?'+part+'&lang='+encodeURIComponent(lang)+'&q=low&res=fixed');
  await ready()
};
async function loaded(alt=true){
  await wait(alt=>{
    const f=orbitSketch.ctx.ferry27;
    return !!f.branch.active===alt&&!f.rebuilding&&(f.loaded||f.retired||f.d?.failed)
  },alt,360000);
  const q=await read();
  assert.ok(q.loaded&&!q.reason,JSON.stringify(q))
}
async function reload(id){
  await enter('memories');
  const saved=await stored(id);
  assert.ok(saved);
  await tap('m29-slots');await tap('m29-resume');await loaded();
  const q=await shot(saved.away?'Train-restored':'Room-restored');
  check(q,saved.state);assert.equal(q.id,id);
  assert.equal(q.recorder,null);
  if(saved.away){
    const r=saved.path.foot.ride;
    assert.ok(q.walker&&q.footPause&&!q.home);assert.equal(q.train,r.tick);
    assert.equal(q.destination,r.to);assert.deepEqual(q.cars,saved.path.cars);
    for(const k of ['s','c'])assert.ok(Math.abs(q.walker[k]-saved.path.foot[k])<.0001)
  }else{
    assert.ok(q.home&&q.paused);assert.deepEqual(q.pose,saved.visitor.p);assert.equal(q.level,'lobby')
  }
}
async function drag(dx,dy){
  if(Math.abs(dx)+Math.abs(dy)<5)return;
  const [x,y]=await p.evaluate(([dx,dy])=>{
    const el=orbitSketch.ctx.renderer.domElement;
    for(const v of [.42,.5,.35,.57])for(const u of [.5,.42,.58,.62,.38]){
      const x=Math.round(innerWidth*u),y=Math.round(innerHeight*v);
      if(x+dx>3&&x+dx<innerWidth-3&&y+dy>3&&y+dy<innerHeight-3&&document.elementFromPoint(x,y)===el)return [x,y]
    }
    throw Error('Canvas covered')
  },[dx,dy]);
  await p.mouse.move(x,y);await p.mouse.down();
  try{await p.mouse.move(x+dx,y+dy)}finally{await p.mouse.up()}
}
async function look(heading,pitch=0){
  for(let i=0;i<14;i++){
    const [yaw,tilt,gain]=await p.evaluate(()=>{
      const c=orbitSketch.ctx,h=c.home24;
      return h.active?[h.area.p.yaw,h.area.p.pitch,.004]:[c.walk.v.look.heading,c.walk.v.look.pitch,.005]
    });
    const d=heading-yaw;
    const x=Math.round(Math.max(-455,Math.min(455,Math.atan2(Math.sin(d),Math.cos(d))/gain)));
    const y=Math.round(Math.max(-200,Math.min(200,(tilt-pitch)/gain)));
    if(Math.abs(x)+Math.abs(y)<5)return;
    await drag(x,y);await frames(3)
  }
  throw Error('Mouse turn did not converge')
}
const rest=()=>wait(()=>orbitSketch.ctx.walk.v.core.o.speed<.025,null,9000);
async function follow(goal){
  const sample=()=>p.evaluate(({goal,board})=>{
    const c=orbitSketch.ctx,v=c.walk.v,j=c.journey26,o=v.core.o,g=j.guide(v);
    if(!g||!v.on||c.home24.active||c.ferry27.d.failed)throw Error('Walk lost guidance');
    const wing=Math.hypot(o.s-o.craftS+9.6*Math.cos(o.craftTurn)-6.65*Math.sin(o.craftTurn),
      o.c-o.craftC+9.6*Math.sin(o.craftTurn)+6.65*Math.cos(o.craftTurn));
    const done=goal==='car'?g.platform:goal==='stop'?g.range<.32:
      goal==='wing'?g.inspect&&wing<1.22:o.use===board&&g.action;
    return {done,range:g.range,bearing:g.bearing,yaw:v.look.heading,t:o.t}
  },{goal,board:USE.board});
  let q=await sample();if(q.done)return;
  await look(q.yaw+q.bearing*Math.PI/180,-.065);
  let best=Infinity,changed=q.t;
  await p.keyboard.down('w');
  try{
    for(;;){
      q=await sample();if(q.done)break;
      if(q.range<best-.03){best=q.range;changed=q.t}
      if(q.t-changed>6)throw Error('Stalled before '+goal+' at '+q.range+' m');
      const pixels=Math.round(q.bearing*Math.PI/180/.005);
      if(Math.abs(pixels)>=5)await drag(Math.max(-400,Math.min(400,pixels)),0);
      await p.waitForTimeout(42)
    }
  }finally{await p.keyboard.up('w')}
  await rest()
}
async function gateway(id){
  await key('b');
  // Key acceptance precedes the next painted frame. Drag only when the
  // paused panel has left and the first-person canvas is actually visible.
  await wait(()=>!orbitSketch.ctx.home24.paused&&document.querySelector('#district24 .d24-panel')?.hidden&&
    document.elementFromPoint(innerWidth*.5,innerHeight*.42)===orbitSketch.ctx.renderer.domElement,null,12500);
  await look(0,.015);
  await p.keyboard.down('Shift');await p.keyboard.down('w');
  try{await wait(()=>!orbitSketch.ctx.home24.active,null,25000)}
  finally{await p.keyboard.up('w');await p.keyboard.up('Shift')}
  await rest();await follow('car');await key('e');
  await wait(()=>orbitSketch.ctx.journey26.line.destination==='gateway',null,8000);
  await key('.');await key('.');
  await wait(()=>orbitSketch.ctx.journey26.line.pose?.stage==='rail');
  await shot('Train');await reload(id);
  assert.ok(await p.locator('[data-branch29="original"]:visible').count());
  await key('e');await wait(()=>!orbitSketch.ctx.journey26.paused,null,8000);
  for(let i=0;i<5;i++)await key('.');
  await wait(()=>!orbitSketch.ctx.journey26.busy);
  await follow('stop');await look(-Math.PI/2,.07);
  const line=path26('gateway')[0].c;
  await p.keyboard.down('w');
  try{await wait(line=>orbitSketch.ctx.walk.v.core.o.c<=line+.003,line,15000)}
  finally{await p.keyboard.up('w')}
  await rest();const hold=await shot('Gateway');
  assert.ok(hold.rail&&hold.gate&&!hold.walker.craft);
  await key('b');await wait(()=>orbitSketch.ctx.journey26.paused,null,6000);
  const paused=await shot('Walk-paused');
  assert.ok(await p.locator('[data-branch29="original"]:visible').count());
  assert.equal((await read()).tick,paused.tick);
  await key('b');await wait(()=>!orbitSketch.ctx.journey26.paused,null,6000);
  for(let i=0;i<4;i++)await key('.');
  await wait(()=>orbitSketch.ctx.ferry27.d.failed||orbitSketch.ctx.ferry27.slowWalk,null,300000);
  const final=await shot('Approach');
  assert.ok(final.gate&&final.rail&&final.bodies===1);
  await wait(()=>orbitSketch.core.deck.onDeck,null,40000);
  const touchdown=await shot('Touchdown');
  assert.ok(touchdown.gate&&touchdown.rail&&!touchdown.walker.craft);
  await wait(()=>orbitSketch.ctx.ferry27.settled,null,22000);
  const parked=await shot('Accepted');
  assert.equal(parked.park.hash,2216954123);
  assert.ok(parked.walker.craft&&!parked.gate&&!parked.rail&&parked.tower.stable===150);
  assert.equal(parked.clips.length,0);
  await follow('wing');await look(parked.walker.turn+.53,.15);await shot('Inspect');
  await follow('ladder');await look(parked.walker.turn+.95,.36);
  const ladder=await shot('Ladder');assert.equal(ladder.walker.use,USE.board);
  await key('e');await wait(()=>orbitSketch.ctx.ferry27.branch.active?.finished,null,12000);
  const end=await shot('Boarded');
  assert.ok(end.boarded&&end.home&&end.paused&&!end.walker);
  assert.equal(end.slots[0].status,'ended');assert.equal(end.clips.length,0)
}

try{
  await enter('homecoming=scenic');
  await wait(()=>orbitSketch.ctx.ferry27.ready&&orbitSketch.ctx.home24.area.s.time>.15);
  await tap('mission27');await wait(()=>orbitSketch.ctx.ferry27.airborne);
  await tap('mission27');await wait(()=>orbitSketch.ctx.ferry27.rate>1,null,8000);
  await wait(()=>orbitSketch.ctx.ferry27.rate===1||orbitSketch.ctx.ferry27.d.failed,null,380000);
  await key('l');await wait(()=>orbitSketch.core.s.t>=orbitSketch.ctx.ferry27.spec.pass-.34);
  await key('c');await wait(()=>!!orbitSketch.ctx.home24.album.photos.length&&!orbitSketch.ctx.home24.album.busy,null,12000);
  await key('g');await tap('m29-open');await tap('m29-branch');
  if(process.argv.includes('--name')){
    await tap('m29-type');
    const input=p.locator('.entry28 input');
    await input.fill('Earlier train');await input.press('Enter');
    await wait(()=>orbitSketch.ctx.mem29.title==='Earlier train',null,5500)
  }
  const before=await shot('Original'),bytes=await primary();
  assert.deepEqual(before.points.map(q=>q.key),['prior','near','launch']);
  assert.ok(before.paused&&before.swim>.65&&before.airborne);
  const row=await p.evaluate(()=>orbitSketch.ctx.home24.album.photos[0].branch);
  const wanted=row.points.find(x=>x.key==='prior').data;
  await tap('m29-start');await loaded();
  const alt=await shot('Earlier'),id=alt.id;
  check(alt,wanted.state);assert.deepEqual(alt.pose,wanted.visitor.p);
  assert.ok(id!==before.id&&alt.branch.name&&alt.branch.source===before.id&&alt.paused);
  assert.equal(alt.recorder,null);assert.deepEqual(await primary(),bytes);
  await tap('train');await wait(()=>!orbitSketch.ctx.home24.paused&&orbitSketch.ctx.home24.area.s.hotel.level==='lobby',null,8000);
  await key('f');await wait(()=>orbitSketch.ctx.home24.paused);
  await shot('Changed');await reload(id);
  if(gate)await gateway(id);
  assert.deepEqual(await primary(),bytes);
  await tap('m29-original');await loaded(false);
  const back=await shot('Returned');
  check(back,before);assert.deepEqual(back.pose,before.pose);
  assert.deepEqual(back.events,before.events);assert.deepEqual(back.photos,before.photos);
  assert.deepEqual(await primary(),bytes);
  assert.ok(back.id===before.id&&back.paused&&back.swim>.65&&!back.branch);
  await tap('m29-slots');await tap('m29-remove');
  assert.ok(await stored(id));await tap('m29-confirm');
  await wait(()=>orbitSketch.ctx.ferry27.branch.slots().length===0,null,8000);
  assert.deepEqual(await primary(),bytes);
  await key('b');await wait(t=>orbitSketch.core.s.t*50>t+5,before.tick,7000);
  const live=await shot('Continued');
  assert.ok(live.id===before.id&&live.tick>before.tick);
  report.primaryBytesIdentical=true;report.ok=true;save();
  console.log('PASS independent named continuation',lang,gate)
}catch(error){
  report.failure=String(error.stack||error).slice(0,900);
  report.state=await read().catch(()=>null);save();
  await p.screenshot({path:resolve(dir,'Issue.png')}).catch(()=>{});
  console.error(report.failure,report.state?.buttons);process.exitCode=1
}finally{await browser.close()}
