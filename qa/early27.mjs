// node qa/early27.mjs <output> <bundled HTML> en [--direct]
// Leave the water while the aircraft is still inbound. Playwright sends
// ordinary keys, mouse drags and visible button clicks. No write to a game
// object, native API, clock, control state, camera or stored visit.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {path26} from '../web/src/path26.js';
import {STOPS26} from '../web/src/line26-plan.js';
import {USE} from '../web/src/walk-core.js';

const dir=resolve(process.argv[2]||'proof/early27');
const source=process.argv[3]||'build-web/index.html',lang=process.argv[4]||'en';
const direct=process.argv.includes('--direct'),route=direct?'direct':'scenic';
const url=/^https?:/.test(source)?source:pathToFileURL(resolve(source)).href;
const [stop]=path26('gateway'),{gateway:G,riviera:V}=STOPS26;
const viewport={width:1280,height:768};
const report={lang,route,errors:[],shots:{},checks:{},ok:false};
mkdirSync(dir,{recursive:true});
const save=()=>writeFileSync(resolve(dir,'early27.json'),JSON.stringify(report,null,2));
const browser=await chromium.launch({headless:true,channel:'chrome',args:graphicsArgs()});
const page=await browser.newPage({viewport,deviceScaleFactor:1});
page.setDefaultTimeout(90000);
const error=message=>{
  report.errors.push(message.slice(0,1200));console.error(message.slice(0,550));save();
};
page.on('pageerror',e=>error(e.stack||e.message));
page.on('console',m=>{
  if((m.type()==='error'||/error X4532|dynamic vertex executable|CONTEXT_LOST_WEBGL|GL_CONTEXT_LOST_KHR/i.test(m.text()))&&
     !m.location().url.includes('favicon.ico'))error(m.text());
});

// Observe every presented step of the handoff, not just the screenshots.
// Keep references to the initially installed aircraft, then the first
// native walker admitted through the lobby. Never author a replacement.
function survey({board,line}){
  const {ctx:c,core}=orbitSketch,ship=c.craft.group,mod=core.m,freight=core.depot17;
  const f=c.ferry27,job=f.d,level=freight.generation,home=c.home24,a=home.area;
  const j=c.journey26,v=c.walk.v;
  let walker=null,previous=null;
  const proof={frames:0,guarded:0,moving:0,rail:0,maxBodies:0,unloaded:0,prop:core.s.prop,
    before:null,touch:null,after:null,problems:[]};
  const same=()=>f.d===job&&c.core===core&&mod===core.m&&freight===core.depot17&&
    freight.generation===level&&c.craft.group===ship&&home.area===a;
  const rail=()=>!!v.stage?.hold27?.group?.parent&&v.stage.hold27.group.visible;
  const bodies=()=>v.stage?.scene.getObjectsByProperty('name','craft.body').length||0;
  const point=o=>({t:core.s.t,tick:job.tick,walk:o.t,s:o.s,c:o.c,h:o.h,craft:o.craft,
    rail:rail(),deck:core.deck.onDeck,attached:f.attachment,walked:o.walked,use:o.use});
  const problem=why=>{
    if(proof.problems.length<8&&!proof.problems.some(q=>q.why===why))proof.problems.push({why,t:core.s.t});
  };
  function sample(){
    proof.frames++;
    const {s,deck}=core,actual=v.on&&!home.active,o=v.core?.o;
    if(!same())problem('flight or visitor replaced');
    if(s.crashed||c.cityGuard.hit||job.failed)problem('flight failed '+job.issue);
    if(f.active&&s.prop>proof.prop+.000001)problem('unexpected fuel increase');
    proof.prop=s.prop;
    if(actual&&o){
      walker??=v.core;
      if(v.core!==walker||walker.m!==mod)problem('native walker replaced');
      if(Math.abs(s.t-j.lastEdge.t-o.t)>.021)problem('flight and walk clocks separated');
      if(v.land.left)problem('walking tile overflow');
      if(f.gate){
        proof.guarded++;
        if(o.craft||o.aboard||o.use===board||f.attachment)problem('boarding or parked hull before release');
        if(rail())proof.rail++;
        if(j.route==='gateway'&&!j.busy&&o.c<line-.005)problem('visitor crossed the safety line');
        if(ship.visible&&ship.parent===v.stage?.scene){
          proof.moving++;
          const at=f.beacon?.pose?.at,p=ship.position;
          if(!at||Math.hypot(p.x-at[0],p.y-at[1],p.z-at[2])>.02)problem('rendered hull left live flight');
        }
        if(deck.onDeck){
          if(!rail())problem('rail released at first contact');
          proof.touch??=point(o);proof.unloaded++;
        }
        previous=point(o);
      }
      if(f.settled&&!proof.after){
        proof.before=previous;
        proof.after=point(o);
        if(!o.craft||!f.attachment||rail())problem('missing aircraft or stale interlock at acceptance');
      }
      if(proof.frames%20===0||deck.onDeck&&!proof.after){
        proof.maxBodies=Math.max(proof.maxBodies,bodies());
        if(proof.maxBodies>1)problem('duplicate spacecraft skin');
      }
    }
    if(f.active)requestAnimationFrame(sample);
  }
  window.early27={
    proof,
    read(){
      const o=v.core?.o,g=v.on&&!home.active?j.guide(v):null,l=j.line;
      const b=f.beacon,t=job.tower.status(),gl=c.renderer.getContext(),s=core.s;
      return {lang:document.documentElement.lang,same:same(),sameWalker:!walker||walker===v.core,
        t:s.t,tick:job.tick,systems:core.systems.tick,phase:job.phase,route:job.route,plan:job.plan,
        active:f.active,ready:f.ready,settled:f.settled,gate:f.gate,attached:f.attachment,slow:f.slowWalk,
        boarded:f.boarded,issue:f.reason||job.issue,id:job.id,tower:t,rate:f.rate,
        fuel:s.prop,power:s.throttle,auto:s.auto,deck:core.deck.onDeck,pad:core.deck.pad,
        td:core.deck.tdVerdict,guard:core.guard.on,hash:core.hash(),events:job.events,
        home:home.active,pause:home.paused,location:a.s.location,p:{...a.p},swimming:a.swimming,
        lift:a.inLift,floor:a.s.hotel.level,target:a.s.hotel.target,localActions:home.active&&a.actions(),
        walk:v.on,edge:j.lastEdge,blocked:j.blocked,foot:o&&point(o),speed:o?.speed,
        craft:o?.craft,craftS:o?.craftS,craftC:o?.craftC,craftTurn:o?.craftTurn,
        page:j.page,guide:g,look:v.look,trip:l.destination,warp:v.warp,car:l.trip?.car,
        cabin:l.pose&&{s:l.pose.s,c:l.pose.c,h:l.pose.h,stage:l.pose.stage,door:l.pose.open},
        ship:ship.uuid,shown:ship.visible,bodies:v.on?bodies():0,rail:rail(),track:b?.track,
        doors:c.craft.state?.legs?.map(q=>q.door),action:o?.use,
        other:!!(home.pass?.playing||v.arrival?.clock?.playing||v.eva?.active||v.rescue14||c.walk.ringLine.active),
        width:document.documentElement.scrollWidth,calls:c.renderer.info.render.calls,
        contextLost:gl.isContextLost(),gl:gl.getError(),problems:proof.problems};
    }
  };
  requestAnimationFrame(sample);
}

const read=()=>page.evaluate(()=>early27.read());
const near=(x,y,tolerance=.00001)=>assert.ok(Math.abs(x-y)<tolerance,x+' vs '+y);
const key=k=>page.keyboard.press(k);
const tap=id=>page.locator('[data-home24="'+id+'"]:visible').first().click();
const wait=(fn,arg=null,timeout=100000)=>page.waitForFunction(fn,arg,{polling:'raf',timeout});
const frames=n=>page.evaluate(n=>new Promise(ok=>{
  function frame(){if(--n<=0)ok();else requestAnimationFrame(frame);}
  requestAnimationFrame(frame);
}),n);
async function capture(name){
  const s=report.shots[name]=await read();
  console.log(name,s.t,s.phase,s.issue||'',s.trip||'',s.foot?.c?.toFixed(2),s.guide?.line||'');
  save();await page.screenshot({path:resolve(dir,name+'.png')});
  assert.deepEqual(report.errors,[]);
  assert.deepEqual(s.problems,[]);
  assert.equal(s.gl,0);assert.ok(!s.contextLost&&s.calls>0);
  assert.ok(s.width<=viewport.width&&s.same&&s.sameWalker&&!s.other);
  assert.equal(s.lang,lang);assert.equal(s.guard,1);near(s.systems,s.t*50);
  return s;
}

// Use the canvas itself to turn. Leave room for the desktop HUD and never
// send the short click that captures the mouse in the native walking view.
async function drag(dx,dy){
  if(Math.abs(dx)+Math.abs(dy)<5)return;
  const [x,y]=await page.evaluate(([dx,dy])=>{
    const surface=orbitSketch.ctx.renderer.domElement;
    for(const v of [.42,.5,.35,.57])for(const u of [.5,.42,.58,.62,.38]){
      const x=Math.round(innerWidth*u),y=Math.round(innerHeight*v);
      if(x+dx>3&&x+dx<innerWidth-3&&y+dy>3&&y+dy<innerHeight-3&&
         document.elementFromPoint(x,y)===surface)return [x,y];
    }
    throw Error('No unobstructed canvas for the walking view');
  },[dx,dy]);
  await page.mouse.move(x,y);await page.mouse.down();
  try{await page.mouse.move(x+dx,y+dy);}finally{await page.mouse.up();}
}
async function look(heading,pitch=0){
  for(let i=0;i<12;i++){
    const [yaw,tilt,gain]=await page.evaluate(()=>{
      const c=orbitSketch.ctx,h=c.home24;
      return h.active?[h.area.p.yaw,h.area.p.pitch,.004]:[c.walk.v.look.heading,c.walk.v.look.pitch,.005];
    });
    const d=heading-yaw;
    const x=Math.round(Math.max(-455,Math.min(455,Math.atan2(Math.sin(d),Math.cos(d))/gain)));
    const y=Math.round(Math.max(-200,Math.min(200,(tilt-pitch)/gain)));
    if(Math.abs(x)+Math.abs(y)<5)return;
    await drag(x,y);await frames(3);
  }
  throw Error('Mouse turn did not converge');
}

async function run(fn,arg){
  await page.keyboard.down('Shift');await page.keyboard.down('w');
  try{await wait(fn,arg);}finally{await page.keyboard.up('w');await page.keyboard.up('Shift');}
}
const rest=()=>wait(()=>orbitSketch.ctx.walk.v.core.o.speed<.025);
async function follow(goal){
  const sample=()=>page.evaluate(({goal,board})=>{
    const c=orbitSketch.ctx,v=c.walk.v,j=c.journey26,o=v.core.o,g=j.guide(v);
    if(!g||!v.on||c.home24.active||c.ferry27.d.failed)throw Error('Walk lost its live guidance');
    const wing=Math.hypot(o.s-o.craftS+9.6*Math.cos(o.craftTurn)-6.65*Math.sin(o.craftTurn),
      o.c-o.craftC+9.6*Math.sin(o.craftTurn)+6.65*Math.cos(o.craftTurn));
    const done=goal==='car'?g.platform:goal==='stop'?g.range<.32:
      goal==='wing'?g.inspect&&wing<1.22:o.use===board&&g.action;
    return {done,range:g.range,bearing:g.bearing,yaw:v.look.heading,t:o.t};
  },{goal,board:USE.board});
  let current=await sample();
  if(current.done)return;
  await look(current.yaw+current.bearing*Math.PI/180,-.065);
  let best=Infinity,changed=current.t;
  await page.keyboard.down('w');
  try{
    for(;;){
      current=await sample();
      if(current.done)break;
      if(current.range<best-.03){best=current.range;changed=current.t;}
      if(current.t-changed>6)throw Error('No progress toward '+goal+' at '+current.range+' m');
      const pixels=Math.round(current.bearing*Math.PI/180/.005);
      if(Math.abs(pixels)>=5)await drag(Math.max(-400,Math.min(400,pixels)),0);
      await page.waitForTimeout(42);
    }
  }finally{await page.keyboard.up('w');}
  await rest();
}

async function leave(){
  const start=await capture('Pool');
  assert.ok(start.ready&&start.swimming>.75&&start.t===0&&!start.deck);
  assert.equal(start.route,route);
  await tap('mission27');
  await wait(()=>orbitSketch.ctx.ferry27.airborne||orbitSketch.ctx.ferry27.reason,null,9000);
  const called=await capture('Dispatched');
  assert.ok(called.gate&&!called.ready);
  await key('e');await wait(()=>orbitSketch.ctx.ferry27.rate>1,null,8000);
  // Leave a margin for the 142 s train trip, both walks and the hotel lift.
  await wait(()=>orbitSketch.ctx.ferry27.d.failed||
    orbitSketch.core.s.t>orbitSketch.ctx.ferry27.spec.touch-390,null,420000);
  await key(',');await wait(()=>orbitSketch.ctx.ferry27.rate===1);
  const flying=await capture('Inbound');
  assert.ok(flying.events.some(e=>e.kind==='atc-request')&&flying.gate&&!flying.deck&&flying.fuel<start.fuel);
  await look(-Math.PI/2,-.03);
  await run(()=>orbitSketch.ctx.home24.area.p.x<=-1.26);
  const {p}=await read();
  await look(Math.atan2(-1.4-p.x,p.z-9.42),-.035);
  await run(()=>orbitSketch.ctx.home24.area.p.z>=9.04);
  await key('b');await wait(()=>orbitSketch.ctx.home24.paused);
  const menu=await capture('LiftChoice');
  assert.ok(menu.localActions.includes('lobby'));
  await tap('lobby');
  await wait(()=>orbitSketch.ctx.home24.area.inLift);
  const lift=await capture('Lift');
  assert.equal(lift.target,'lobby');
  await wait(()=>orbitSketch.ctx.home24.area.s.hotel.level==='lobby');
  await look(0,.015);
  await run(()=>!orbitSketch.ctx.home24.active);
  await wait(()=>orbitSketch.ctx.walk.v.on);await rest();await frames(5);
  const exit=await capture('LobbyExit');
  assert.ok(exit.edge.way==='out'&&exit.edge.id==='riviera'&&exit.walk&&!exit.craft&&exit.gate);
}

async function travel(){
  await follow('car');
  const car=await capture('RivieraCar');
  assert.equal(car.guide.choices[0],'gateway');
  assert.ok(car.gate&&!car.craft&&!car.deck);
  await key('e');await wait(()=>orbitSketch.ctx.journey26.line.destination==='gateway',null,8000);
  for(let i=0;i<5;i++)await key('.');
  await wait(()=>orbitSketch.ctx.walk.v.warp===50,null,8000);
  await wait(()=>orbitSketch.ctx.journey26.line.pose?.stage==='rail');
  const inbound=await capture('Train');
  assert.equal(inbound.trip,'gateway');assert.ok(!inbound.craft&&!inbound.deck);
  near(inbound.cabin.c,411);near(inbound.cabin.h,61.3);near(inbound.cabin.door,0);
  await wait(()=>!orbitSketch.ctx.journey26.busy);await frames(5);
  const end=await capture('Gateway');
  assert.ok(end.guide.platform&&end.gate&&!end.craft&&!end.deck&&end.warp===1);
  near(end.foot.s-G.s,car.foot.s-V.s,.03);near(end.foot.c-G.c,car.foot.c-V.c,.03);
  near(end.t-car.t,end.foot.t-car.foot.t);
  await follow('stop');await look(-Math.PI/2,.07);
  await page.keyboard.down('w');
  try{
    await wait(line=>orbitSketch.ctx.walk.v.core.o.c<=line+.002,stop.c,15000);
    await key('e');await frames(8);
  }finally{await page.keyboard.up('w');}
  await rest();
  for(const chord of ['Shift+g','Shift+f'])await key(chord);
  await frames(4);
  const hold=await capture('StopLine');
  assert.ok(hold.guard&&!hold.issue);
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  await frames(2);
  const held=await read();await frames(6);near((await read()).t,held.t);
  await key('e');await wait(t=>orbitSketch.core.s.t>t,held.t,6000);
  near(hold.foot.c,stop.c,.006);
  assert.ok(hold.gate&&hold.rail&&!hold.deck&&!hold.craft&&!hold.guide.action);
  assert.notEqual(hold.action,USE.board);
}

async function accept(){
  const before=report.shots.StopLine;
  if(before.t<before.plan.touch-60){
    for(let i=0;i<4;i++)await key('.');
    await wait(()=>orbitSketch.ctx.walk.v.warp>=10||orbitSketch.ctx.ferry27.d.failed,null,9000);
    await wait(()=>orbitSketch.ctx.ferry27.d.failed||orbitSketch.ctx.walk.v.warp===1||
      orbitSketch.core.s.t>=orbitSketch.ctx.ferry27.spec.touch-5,null,300000);
    const normal=await read();
    assert.ok(normal.slow&&normal.warp===1&&!normal.deck,'automatic walking slowdown before touchdown');
    report.checks.slowAt=normal.t;
  }
  await wait(()=>orbitSketch.core.s.t>=orbitSketch.ctx.ferry27.spec.touch-14||orbitSketch.ctx.ferry27.d.failed);
  const moving=await capture('LowFinal');
  assert.ok(moving.gate&&moving.tower.protected&&moving.shown&&moving.bodies===1);
  assert.ok(!moving.deck&&!moving.craft&&moving.rail);
  await wait(()=>orbitSketch.core.deck.onDeck||orbitSketch.ctx.ferry27.d.failed);
  await key('e');
  const contact=await capture('WheelsDown');
  assert.ok(contact.deck&&contact.gate&&!contact.craft&&contact.tower.occupied&&contact.rail);
  assert.notEqual(contact.action,USE.board);
  // A single uninterrupted W press against the interlock can carry on
  // after the pilot parks. The pedestrian has owned it throughout.
  await page.keyboard.down('w');
  try{
    await wait(line=>orbitSketch.ctx.ferry27.d.failed||
      orbitSketch.ctx.ferry27.settled&&orbitSketch.ctx.walk.v.core.o.c<line-.12,stop.c,30000);
  }finally{await page.keyboard.up('w');}
  await rest();await frames(4);
  const parked=await capture('Accepted');
  assert.ok(parked.walk&&parked.attached&&parked.craft&&!parked.rail&&!parked.gate);
  assert.ok(parked.shown&&parked.bodies===1&&parked.deck&&parked.td===1&&parked.pad===1);
  assert.ok(parked.tower.stable===150&&parked.tower.arrival==='parked'&&!parked.tower.protected);
  assert.equal(parked.power,0);assert.equal(parked.auto,0);
  assert.equal(parked.id,before.id);assert.equal(parked.ship,before.ship);
  assert.ok(parked.foot.c<stop.c-.1&&parked.foot.c>stop.c-1.5);
  near(parked.foot.s,before.foot.s,.25);
  const marks=['contact','loaded','shutdown','parked'].map(kind=>{
    const log=parked.events.filter(q=>q.kind===kind);
    assert.equal(log.length,1,kind);return log[0].tick;
  });
  assert.ok(marks[0]<marks[1]&&marks[1]<marks[2]&&marks[2]+149===marks[3]);
  report.checks.support=marks;
  const p=report.checks.handoff=await page.evaluate(()=>early27.proof);
  assert.deepEqual(p.problems,[]);assert.ok(p.guarded>0&&p.moving>0&&p.rail>0&&p.unloaded>0);
  assert.ok(!p.before.craft&&p.before.rail&&p.after.craft&&!p.after.rail&&p.after.attached);
  const moved=Math.hypot(p.before.s-p.after.s,p.before.c-p.after.c);
  assert.ok(moved<=p.after.walked-p.before.walked+.003&&moved<.18,'no jump at attachment');
  assert.equal(p.maxBodies,1);
}

async function board(){
  await follow('wing');
  const parked=report.shots.Accepted;
  await look(parked.craftTurn+.53,.15);
  const wing=await capture('UnderWing');
  assert.ok(wing.guide.inspect);
  await key('q');await wait(()=>orbitSketch.ctx.journey26.page===1,null,6000);
  const check=await capture('Inspect');
  assert.ok(check.guide.inspect&&check.page===1);
  await follow('ladder');
  await look(parked.craftTurn+.95,.36);
  const ladder=await capture('Ladder');
  assert.ok(ladder.guide.action);assert.equal(ladder.action,USE.board);
  await key('e');await wait(()=>!orbitSketch.ctx.walk.v.on,null,12000);
  // wc.o.aboard can become true one frame before the flight draws again.
  await wait(()=>orbitSketch.renderer.info.render.calls>0&&!orbitSketch.ctx.walk.v.on,null,12000);
  const seat=await capture('Boarded');
  assert.ok(seat.boarded&&!seat.active&&!seat.home&&seat.deck&&seat.pad===1);
  assert.equal(seat.id,parked.id);assert.equal(seat.ship,parked.ship);
  near(seat.fuel,parked.fuel);assert.equal(seat.power,0);
  report.checks.boarded=true;
}

try{
  const ms=Number(process.env.RING_THROTTLE||0);
  if(ms)await page.addInitScript(gap=>{
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>raf(()=>setTimeout(()=>fn(performance.now()),gap));
  },ms);
  await page.goto(url+'?homecoming'+(direct?'=direct':'')+'&q=low&res=fixed&lang='+encodeURIComponent(lang));
  await wait(()=>window.orbitSketch?.ctx?.ferry27?.ready&&orbitSketch.state.whole&&
    orbitSketch.ctx.home24.active&&orbitSketch.ctx.home24.area.s.time>.15);
  await page.evaluate(survey,{board:USE.board,line:stop.c});
  await leave();await travel();await accept();await board();
  assert.deepEqual(report.errors,[]);report.ok=true;
  console.log('PASS Web 27 · early Gateway, physical handoff and boarding');
}catch(e){
  report.failure=String(e.stack||e).slice(0,1800);
  console.error(report.failure);
  report.last=await read().catch(()=>null);
  report.proof=await page.evaluate(()=>early27.proof).catch(()=>null);
  console.log('Last sample',JSON.stringify(report.last)?.slice(0,2400));
  await page.screenshot({path:resolve(dir,'Issue.png')}).catch(()=>{});
  process.exitCode=1;
}finally{save();await browser.close();}
