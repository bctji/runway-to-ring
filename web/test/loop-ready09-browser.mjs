// Isolated loop input and DOM. No renderer or game startup. MIT.
// node.exe web/test/loop-ready09-browser.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(new URL('../../qa/package.json',import.meta.url))('playwright');
const pageSource=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const html=pageSource('../index.html');
const moduleURL=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const src=moduleURL(pageSource('../src/loop-practice.js')
 .replace('./core.js',moduleURL(pageSource('../src/core.js')))
 .replace('./loop-ready09.js',moduleURL(pageSource('../src/loop-ready09.js'))));
const fixture=html.match(/<style>[\s\S]*?<\/style>/)[0]+
 '<div id="view"></div><div id="hud"><div id="top"><div id="statusline">RING LOOP</div><div id="hint">Hold S</div></div>'+
 '<pre id="readouts">RING   4.94 km   2.2 g\nPOWER  100%    propellant 7%</pre>'+
 '<div id="controls-strip"><button id="sound-invite"><span>Enable sound</span></button><button id="btn-controls">Flight controls</button></div>'+
 '<div id="buttons"><div class="group"><button class="quick">Crew</button><button class="quick">View</button>'+
 '<button class="quick">More</button><button class="quick">Gear</button><button class="quick">Brake</button><button class="quick">Time</button></div></div>'+
 '<div id="touch"><div id="stick"></div><div id="throttle"></div></div><div id="help"></div><div id="scenes"></div></div>';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio','--disable-gpu']});
const errors=[];
async function open(touch=false){
 const p=await browser.newPage({offline:true,hasTouch:touch,viewport:touch?{width:390,height:844}:{width:1216,height:684}});
 p.setDefaultTimeout(5500);
 p.on('pageerror',e=>errors.push(e.message));
 await p.setContent(fixture);
 await p.evaluate(async src=>{
   const {LoopPractice}=await import(src);
   window.start=(repeat=false,power=1)=>{
     window.c?.loopPractice.dispose();
     const core={s:{auto:0,sas:0,crashed:0,t:1210,prop:2200},
      deck:{vertical:0,along:-32,height:repeat?74:59},guard:{flying:0,on:1},
      tv:{hands:1,flying:0,on:0},ringAir:{inside:1,pitch:20,bank:0}};
     window.c={core,cityGuard:{hit:null,active:false},loopPractice:new LoopPractice(core,repeat),
       state:{warp:1,skipping:false},input:{hands:{pitch:0,roll:0,yaw:0,throttle:power},commands:[]}};
     c.loopPractice.poll(c);
   };
   window.step=(pitch=0,roll=0,yaw=0)=>{
     const h=c.input.hands;
     Object.assign(h,{pitch,roll,yaw});
     for (const cmd of c.input.commands.splice(0)) {
       if(cmd!=='full')throw Error('Unexpected command');
       h.throttle=1;
     }
     c.loopPractice.poll(c);
     const waits=c.loopPractice.waiting(c);
     return {pitch:h.pitch,roll:h.roll,yaw:h.yaw,throttle:h.throttle,waits,t:c.core.s.t};
   };
   window.start();
 },src);
 return p;
}
const ready=p=>p.locator('#loop-ready09');
const pull=p=>p.locator('#loop-pull09');
const hold=async p=>{
 const {x,y,width:w,height:h}=await pull(p).boundingBox();
 await p.mouse.move(x+w/2,y+h/2);
 await p.mouse.down();
};
async function geometry(p,width,height){
 await p.setViewportSize({width,height});
 const report=await p.evaluate(()=>{
   const box=e=>e.getBoundingClientRect();
   const r=box(document.getElementById('loop-ready09')),btn=box(document.getElementById('loop-pull09'));
   const hit=['top','controls-strip','btn-controls','sound-invite','stick','throttle','readouts','buttons'].filter(id=>{
     const b=box(document.getElementById(id));
     return b.width&&b.height&&b.left<r.right&&b.right>r.left&&b.bottom>r.top&&b.top<r.bottom;
   });
   return {visible:r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&btn.width>60&&btn.height>=40,hit,
     frame:[r.x,r.y,r.width,r.height].map(Math.round)};
 });
 console.log(width+'×'+height,JSON.stringify(report));
 assert(report.visible);
 assert.deepEqual(report.hit,[]);
}
try {
 const p=await open();
 assert(await ready(p).isVisible());
 assert.match(await ready(p).innerText(),/READY/i);
 assert.equal((await p.evaluate(()=>step())).waits,true);
 await hold(p);
 const first=await p.evaluate(()=>step());
 assert.equal(first.pitch,1);
 assert.equal(first.waits,false);
 assert.equal(first.t,1210);
 assert(!await ready(p).isVisible());
 await p.mouse.move(5,5);
 assert.equal((await p.evaluate(()=>step())).pitch,1);
 await p.mouse.up();
 assert.equal(await p.evaluate(()=>c.input.hands.pitch),0);
 assert.equal(await ready(p).count(),0);
 console.log('PASS mouse held after prompt disappears, then released outside');
 for(const mode of ['blur','capture','cancel','pagehide','recorder','guard','pause','replay','xr','help','reset']){
   await p.evaluate(()=>start(true));await hold(p);
   assert.equal((await p.evaluate(()=>step())).pitch,1);
   await p.evaluate(mode=>{
     const id=c.loopPractice.prompt.press.id;
     if(mode==='blur'||mode==='pagehide')window.dispatchEvent(new Event(mode));
     else if(mode==='capture')document.getElementById('hud').dispatchEvent(new PointerEvent('lostpointercapture',{pointerId:id}));
     else if(mode==='cancel')window.dispatchEvent(new PointerEvent('pointercancel',{pointerId:id}));
     else if(mode==='recorder')c.loopPractice.suspend();
     else if(mode==='reset')c.loopPractice.dispose();
     else {
       if(mode==='guard')c.core.guard.flying=1;
       if(mode==='pause')c.state.warp=0;
       if(mode==='replay')c.replay={playing:true};
       if(mode==='xr')c.xr={active:true};
       if(mode==='help')document.getElementById('help').classList.add('shown');
       step();
       document.getElementById('help').classList.remove('shown');
     }
   },mode);
   assert.equal(await p.evaluate(()=>c.input.hands.pitch),0,mode);
   assert.equal(await ready(p).count(),0,mode);
   await p.mouse.up();
 }
 console.log('PASS blur, capture, cancel, pagehide, recorder, guard, pause, replay, XR, help, reset');
 await p.evaluate(()=>start(false,.62));
 assert(!await pull(p).isVisible());
 await p.locator('#loop-power09').click();
 const power=await p.evaluate(()=>step());
 assert.equal(power.waits,true);assert.equal(power.throttle,1);assert.equal(power.pitch,0);
 await pull(p).focus();await p.keyboard.down('Enter');
 assert.equal((await p.evaluate(()=>step())).pitch,1);
 await p.keyboard.up('Enter');
 assert.equal(await p.evaluate(()=>c.input.hands.pitch),0);
 await p.evaluate(()=>start(true));
 assert.match(await ready(p).innerText(),/Assisted loops/i);
 await hold(p);
 const rolled=await p.evaluate(()=>step(0,.6));
 assert.equal(rolled.pitch,0);assert.equal(rolled.roll,.6);assert(!rolled.waits);
 await p.mouse.up();await p.evaluate(()=>start());
 await p.evaluate(()=>{document.body.classList.add('clear');step();});
 assert(!await ready(p).isVisible());
 await p.evaluate(()=>{document.body.classList.remove('clear');step();});
 assert(await ready(p).isVisible());
 console.log('PASS explicit power action, held Enter, roll, clean view');
 for(const [w,h] of [[1216,684],[1920,1080],[980,650],[800,480],[400,750]])await geometry(p,w,h);
 const m=await open(true),cdp=await m.context().newCDPSession(m);
 for(const type of ['touchEnd','touchCancel']){
   await m.evaluate(()=>start(true));
   const {x,y,width:w,height:h}=await pull(m).boundingBox();
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+w/2,y:y+h/2}]});
   assert.equal((await m.evaluate(()=>step())).pitch,1);
   assert(!await ready(m).isVisible());
   assert.equal((await m.evaluate(()=>step())).pitch,1);
   await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:[]});
   assert.equal(await m.evaluate(()=>c.input.hands.pitch),0);
 }
 console.log('PASS held touch, release and cancellation');
 await m.evaluate(()=>start());
 for(const [w,h] of [[390,844],[375,667],[320,568],[844,390],[640,360],[568,320]])await geometry(m,w,h);
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
