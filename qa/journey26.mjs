// Real desktop WebGL trip. Only the gaze is aimed by the survey camera.
// All displacement comes from ordinary key / panel and native walking
// inputs. No position, station time, energy or trip state is written. MIT.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFileSync,mkdirSync} from 'node:fs';
import {strict as assert} from 'node:assert';
const dir=resolve(process.argv[2]||'proof/journey26'),file=process.argv[3]||'build-web/index.html';
const url=/^https?:/.test(file)?file:pathToFileURL(resolve(file)).href;
const lang=process.argv[4]||'en',quality=process.argv[5]||'low';
const large=process.env.RING_BOOK==='1',direct=process.argv.includes('--direct');
const viewport=large?{width:1728,height:1035}:{width:960,height:574};
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs()});
const page=await browser.newPage({viewport,deviceScaleFactor:1});
const log={quality,lang,errors:[],records:{},ok:false};
const save=()=>writeFileSync(resolve(dir,'states.json'),JSON.stringify(log,null,2));
page.on('pageerror',e=>{log.errors.push(e.stack.slice(0,800));console.log('Error',e.message.slice(0,330))});
page.on('console',m=>{if((m.type()==='error'||/error X4532|dynamic vertex executable|CONTEXT_LOST_WEBGL|GL_CONTEXT_LOST_KHR/i.test(m.text()))&&!m.location().url.includes('favicon.ico')){
  log.errors.push(m.text().slice(0,1600));console.log(m.text().slice(0,330))
}});
const wait=(fn,arg=null,timeout=78000)=>page.waitForFunction(fn,arg,{polling:62,timeout});
const read=()=>page.evaluate(()=>{
 const c=orbitSketch.ctx,j=c.journey26,v=c.walk.v,h=c.home24,a=h.area,o=v.core?.o,l=j.line;
 return {pose:v.on&&c.craft.state?{jet:c.craft.state.jet,gear:c.craft.state.gear,
    compression:c.craft.state.compress,legs:c.craft.state.legs?.map(g=>g.door)}:null,
  page:j.page,pressure:j.rider?.outsidePa,cabin:j.rider?.pressure,systems:c.core.systems?.tick,t:c.core.s.t,fuel:c.core.s.prop,throttle:c.core.s.throttle,deck:c.core.deck.onDeck,door:a?.s.house.doors.front,
  walk:v.on,place:h.active?a.s.location:l.active?'rail':v.on?'outside':'seat',
  p:h.active&&a.p,view:h.active&&a.view,save:h.lastSaved,pause:h.paused,act:h.active&&a.actions(),
  s:o?.s,across:o?.c,ship:o?.craftS,theta:o?.craftTurn,use:o?.use,speed:o?.speed,warp:v.warp,look:v.look,
  path:j.route,guide:j.guide(v),crossing:j.lastEdge,blocked:j.blocked,car:l.trip?.to.id,elapsed:l.elapsed,
  at:o?.t,immersive:c.xr?.active,station:c.ring.open?.sites24?.stations.map(q=>[q.id,q.detail?.group.uuid,q.detail?.detail.stats]),
  text:document.body.innerText.slice(0,360),gl:c.renderer.getContext().getError(),width:document.documentElement.scrollWidth,
  nearWorld:!!v.world?.near?.group?.visible,floatSurface:!!c.pipeline.canFloat,
  contextLost:c.renderer.getContext().isContextLost(),calls:c.renderer.info.render.calls,triangles:c.renderer.info.render.triangles,wet:a?.swimming,floor:a?.s.hotel.level}
});
const key=k=>page.keyboard.press(k);
const look=async(yaw,pitch=0)=>{
 await page.evaluate(([yaw,pitch])=>{
   const c=orbitSketch.ctx,a=c.home24;
   if(a.active)Object.assign(a.area.p,{yaw,pitch});else Object.assign(c.walk.v.look,{heading:yaw,pitch})
 },[yaw,pitch])
};
const pause=ms=>page.waitForTimeout(ms);
const capture=async(id,yaw,pitch=0,clean=false)=>{
 if(yaw!==undefined)await look(yaw,pitch);
 if(clean&&large)await key(await page.evaluate(()=>orbitSketch.ctx.home24.active)?'h':']');
 await pause(large?720:400);
 const x=log.records[id]=await read();save();
 console.log(id,x.place,Math.round(x.t),x.s?.toFixed(2),x.across?.toFixed(2),x.guide?.line||x.act);
 await page.screenshot({path:resolve(dir,id+'.png')});
 if(clean&&large)await key(x.p?'h':']');
 assert.equal(x.gl,0);assert(!x.contextLost);assert(x.calls>0);assert(x.width<=viewport.width);
 assert.deepEqual(log.errors,[]);return x
};
async function walk(fn,arg=null,run=true){
 if(run)await page.keyboard.down('Shift');
 await page.keyboard.down('w');
 try{await wait(fn,arg,150000)}finally{
   await page.keyboard.up('w');
   if(run)await page.keyboard.up('Shift');
 }
}
const local=(axis,dest,sign=1)=>walk(([axis,dest,sign])=>sign*(orbitSketch.ctx.home24.area.p[axis]-dest)>=0,[axis,dest,sign]);
const rail=()=>wait(()=>orbitSketch.ctx.walk.v.on&&!orbitSketch.ctx.home24.active);
const settled=()=>wait(()=>orbitSketch.ctx.walk.v.core.o.speed<.08);
// Follow the bearing published to a person at the current location.
// The instrument uses the current look direction, including on bends.
async function follow(goal,n=0){
 await page.evaluate(()=>{window.follow26=true});
 try{
   await walk(([goal,n])=>{
     const c=orbitSketch.ctx,v=c.walk.v,h=c.home24,j=c.journey26,g=j.guide(v);
     if(h.active||!v.on)return goal==='property';
     if(!g)return false;
     if(goal==='wing'&&g.inspect)return true;
     if(goal==='under'){
       const o=v.core.o,t=o.craftTurn;
       return Math.hypot(o.s-o.craftS+9.6*Math.cos(t)-6.65*Math.sin(t),o.c-o.craftC+9.6*Math.sin(t)+6.65*Math.cos(t))<1.24
     }
     if(goal==='ladder'&&g.action)return true;
     if(goal==='car'&&g.platform)return true;
     return goal==='range'&&g.range<n
   },[goal,n],false)
 }finally{await page.evaluate(()=>{window.follow26=false})}
 if(goal!=='property')await settled();
}
async function ride(to,index=0){
 const x=await read();assert(x.guide?.platform);
 assert.equal(x.guide.choices[index],to);
 await key(index?'q':'e');await wait(id=>orbitSketch.ctx.journey26.line.destination===id,to,8000);
 await key('p');await key('t');await key('e');
 assert(await page.evaluate(()=>{
   const c=orbitSketch.ctx;
   return !c.atlas?.box.open&&c.journey26.busy&&!c.walk.v.eva.active&&!c.walk.ringLine.active&&!c.home24.visitable
 }));
 for(let i=0;i<5;i++)await key('.');
 await wait(()=>orbitSketch.ctx.walk.v.warp===50,null,8000);
 await wait(()=>orbitSketch.ctx.journey26.line.elapsed>40);
 await key(',');await key(',');await key(',');
 await wait(()=>orbitSketch.ctx.walk.v.warp===5,null,7000);await pause(3700);
 const transit=await capture(to+'-Rail',-.94,-.21,true);
 assert(transit.pressure<transit.cabin&&transit.cabin>70000);
 assert(!transit.text.includes('your breath is going'));
 await key('.');await key('.');await key('.');
 await wait(()=>!orbitSketch.ctx.journey26.busy);
 assert.equal((await read()).guide.exit!==undefined,true);
}
try{
 await page.addInitScript(gap=>{
   window.addEventListener('webglcontextlost',e=>console.error('WebGL context lost: '+e.statusMessage),true);
   const raf=requestAnimationFrame.bind(window);
   window.requestAnimationFrame=fn=>raf(()=>{
     const turn=()=>{
       if(window.follow26){
         const c=window.orbitSketch?.ctx,v=c?.walk?.v;
         if(c&&v?.on&&!c.home24.active){
           const g=c.journey26.guide(v);
           if(g){
             const next=v.look.heading+g.bearing*Math.PI/180;
             v.look.heading=Math.atan2(Math.sin(next),Math.cos(next));v.look.pitch=-.061
           }
         }
       }
       fn(performance.now())
     };
     if(gap)setTimeout(turn,gap);else turn()
   })
 },Number(process.env.RING_THROTTLE||0));
 await page.goto(url+'?lang='+lang+'&q='+quality+'&res=fixed');
 await wait(()=>!!window.orbitSketch?.ctx?.journey26);
 await page.locator('#journey-intro').click();
 await wait(()=>orbitSketch.ctx.home24?.active&&orbitSketch.ctx.home24.area.s.time>.1);
 const start=await capture('Foyer');assert.equal(start.place,'homestead');
 if(!start.door)await key('e');
 await wait(()=>orbitSketch.ctx.home24.area.s.house.travel.front===1,null,9000);
 await capture('Door',-2.852,-.07,true);
 await local('z',-26.94);
 await capture('Bike',-2.05,-.231,true);
 await look(-2.85,-.021);await local('z',-19.63);
 await look(-2.905,-.035);await local('z',-10.64);
 await capture('Street',.26,.186,true);
 await look(-Math.PI/2,0);
 await local('x',-45.7,-1);
 await capture('PlatformPath',-1.47,-.018,true);
 await look(-Math.PI/2,0);
 await walk(()=>!orbitSketch.ctx.home24.active&&orbitSketch.ctx.walk.v.core.o.c<247);
 await rail();await settled();
 const edge=await capture('Boundary',1.48,.12,true);
 assert(edge.crossing?.way==='out'&&edge.save);
 await capture('LineApproach',-1.483,0,true);
 await follow('range',13);
 if(quality!=='low'&&edge.floatSurface){
   await wait(()=>orbitSketch.ctx.walk.v.world.near?.group.visible||orbitSketch.renderer.getContext().isContextLost());
   // Cover real draws after the first use of near trees and grass.
   await page.evaluate(()=>new Promise(r=>{let n=12;const step=()=>--n?requestAnimationFrame(step):r();step()}))
 }
 const station=await capture('Station',-1.696,.054,true);
 if(quality!=='low'&&edge.floatSurface)assert(station.nearWorld);
 await follow('car');
 await capture('Choices',-1.45,.12);
 await key('h');await wait(()=>document.querySelector('#help.shown'),null,5500);
 await key('q');await key('e');
 await pause(460);
 assert(await page.evaluate(()=>!orbitSketch.ctx.journey26.busy&&!document.querySelector('#choice26').offsetWidth));
 await key('h');await wait(()=>!document.querySelector('#help.shown')&&document.querySelector('#choice26').offsetWidth,null,5500);
 if(direct)await ride('gateway',1);
 else{
 await ride('riviera');
 await capture('RivieraExit',-1.57,-.03,true);
 await follow('property');
 await wait(()=>orbitSketch.ctx.home24.active);
 const entrance=await capture('Hotel',Math.PI,.075,true);assert.equal(entrance.place,'riviera');
 await look(Math.PI,0);await local('z',-4.75);
 await capture('Lobby',Math.PI,.04,true);
 await look(Math.PI,0);await local('z',9.04);
 await key('e');
 await wait(()=>orbitSketch.ctx.home24.area.s.hotel.level==='roof');
 await capture('Lift',0,.037,true);
 await look(0,0);await local('z',2.46,-1);
 await capture('Terrace',.32,.096,true);
 await look(0,0);await local('z',-5.48,-1);
 const pool=await capture('Water',.38,.25,true);assert(pool.wet>.7);
 await look(Math.PI,0);await local('z',9.08);
 await key('b');
 await page.locator('[data-home24="lobby"]:visible').first().click();
 await wait(()=>orbitSketch.ctx.home24.area.s.hotel.level==='lobby');
 await look(0,0);await walk(()=>!orbitSketch.ctx.home24.active);await rail();
 await follow('car');
 await capture('RivieraBoard',Math.PI,0);
 await ride('gateway');
 }
 await capture('GatewayExit',-1.73,.018,true);
 await follow('range',54);
 await capture('Aircraft',2.57,.110,true);
 await follow('wing');
 const wing=await capture('Wing',2.11,.115);
 assert.match(wing.guide.inspect,/3\/3/);
 assert.equal(wing.pose.jet,1);assert.equal(wing.pose.gear,1);
 assert.deepEqual(wing.pose.legs,[1,1,1]);assert(wing.pose.compression.every(x=>x>0));
 await follow('under');
 await capture('WingClose',.58,-.042,true);
 await capture('Belly',1.48,.843,true);
 for(let k=1;k<=5;k++){
   await key('q');
   const detail=await capture('Inspect'+k,.48,-.045);
   assert.equal(detail.page,k%5);assert(detail.guide.inspect)
 }
 await follow('ladder');
 const board=await capture('Ladder',.95,.41);
 assert(board.guide.action);await key('e');
 await wait(()=>!orbitSketch.ctx.walk.v.on,null,8000);
 const seat=await capture('Returned');
 assert(seat.deck);assert.equal(seat.fuel,start.fuel);assert.equal(seat.throttle,0);
 assert.equal(start.station[0][1],edge.station[0][1]);
 assert.deepEqual(log.errors,[]);log.ok=true;save();console.log('PASS');
}catch(e){
 console.log('FAIL',e.stack.slice(0,600));log.failure=e.message;
 await capture('Check').catch(()=>{});console.log(log.records.Check);save();process.exitCode=1
}finally{await browser.close()}
