// node qa/pilot-xr30.mjs <out> <bundled game> en [--pass] [--sonic]
// The compositor supplies only poses, timing and real controller input.
// All shutter, control, verification and replay transitions are the game's.
import {strict as assert} from 'node:assert';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {rig as runtime} from './xr-runtime.mjs';
import {browser,page,frames,press,aim,errors,dest,source,lang} from './lunar-rig22.mjs';
import {tileHome24} from '../web/src/district24-controls.js';
import {tile} from '../web/src/xr-seat.js';
import {inspectStereo25} from './service25-rig.mjs';
const url=/^https?:/.test(source)?source:pathToFileURL(resolve(source)).href;
const scenic=process.argv.includes('--pass'),sonic=process.argv.includes('--sonic'),long=scenic||sonic;
const report={simulatedXR:true,lang,scenic,sonic,errors,shots:{},ok:false};
const file=name=>resolve(dest,name);
const save=()=>writeFileSync(file('pilot-xr30.json'),JSON.stringify(report,null,2));
const wait=(f,t=60000)=>page.waitForFunction(f,null,{polling:'raf',timeout:t});
const read=()=>page.evaluate(()=>{
 const c=orbitSketch.ctx,x=c.xr,h=c.home24,a=h.album,f=c.ferry27,b=f.branch,p=b.pilot,
   s=c.core.s,m=c.mem29.viewer,gl=c.renderer.getContext(),v=x.pose?.views||[],[l,r]=v.map(o=>o.transform.position);
 return {n:rig.n,lang:document.documentElement.lang,xr:x.active,drawn:x.drawn,menu:x.menu,recovery:x.recoveryReason,message:x.note,dt:c.dt,skew:c.state.last-c.now,eyes:v.map(o=>o.eye),
   ipd:l&&r&&Math.hypot(l.x-r.x,l.y-r.y,l.z-r.z),read:x.readCount,bar:h.ui?.glass?.bar.mesh.visible,
   panel:h.ui?.glass?.panel.mesh.visible,site:h.area?.s.location,pos:h.area?.p,swim:h.area?.swimming,
   id:f.d?.id,tick:Math.round(s.t*50),gear:s.gear,prop:s.prop,station:s.t,guard:c.core.guard?.on,
   tick12:c.core.systems?.tick,hash:c.core.hash(),hit:s.crashed||!!c.cityGuard.hit,airborne:f.airborne,
   active:h.active,paused:h.paused,tab:h.tab,held:!!c.state.held,whole:c.state.whole,branch:b.active?.id,
   ready:p.ready,at:p.at,shot:p.shot,status:p.status,hold:p.paused,issue:p.issue||f.reason||f.d?.issue,
   screen:c.gallery30?.page,alert:c.gallery30?.issue,pending:c.gallery30?.pending,armed:c.pilotHost30?.armed,
   take:c.pilotHost30?.camera?.error,frameCount:c.pilotHost30?.camera?.recorder?.sampleCount,
   topic:c.pilotHost30?.note,lock:h.ui?.controls?.lock,requested:h.ui?.controls?.require,ended:!!x.exiting,
   origin:p.active?.source,transfers:p.events?.map(k=>k.kind),command:p.held,view:c.VIEWS[c.state.view],
   auto:s.auto,brake:c.input.hands.brake,lever:c.input.hands.throttle,rebuilding:f.rebuilding,
   handoff:p.handoff,group:c.craft.group.uuid,ring:c.ring.group.uuid,gl:gl.getError(),lost:gl.isContextLost(),
   shots:a.photos.map(o=>({id:o.id,source:o.pair30?.source,at:o.seconds,tick:o.pair30?.tick,
     kind:o.memory?.kind,eye:o.eye,bytes:o.bytes,match:o.pair30?.framed})),
   viewer:m?.scene.valid30,controls:!!m?.controls30,then:m?.then,atFilm:m?.at,mark:m?.scene.mark,
   camera:m?.scene.camera30,mode:m?.scene.source30,pace:m?.rate30,shown:!!m?.render?.trace30?.mesh.visible,
   options:h.active?h.ui.fields().buttons.map(k=>k.disabled?null:k.id):[]}
});
const button=async id=>{
 const q=await read(),i=q.options.indexOf(id);
 assert.ok(i>=0&&i<17,'Missing '+id+' in '+q.options.join(', '));
 await aim(tileHome24(i));await frames(5)
};
const menu=async n=>{await aim(tile(n));await frames(5)};
const shot=async name=>{
 await frames(4);
 await page.evaluate(()=>{rig.img=null;rig.grab=true});
 await wait(()=>!!rig.img);
 const {img,stats}=await page.evaluate(()=>({img:rig.img,stats:rig.stats}));
 const pixels=await page.evaluate(inspectStereo25);
 const q=report.shots[name]={...await read(),pixels,stats};
 writeFileSync(file(name+'.png'),Buffer.from(img.split(',')[1],'base64'));
 save();console.log(name,q.n,q.tick,q.hash,q.shots.length,q.view,q.issue,q.mode,q.camera);
 assert.equal(stats.gl,0);assert.ok(stats.lo>0&&stats.hi>0&&stats.diff>6000);
 assert.equal(pixels.width,1280);assert.equal(pixels.height,640);assert(pixels.colours.every(v=>v>16)&&pixels.delta>60);
 assert.deepEqual(q.eyes,['left','right']);assert(Math.abs(q.ipd-.064)<1e-7);
 assert(q.drawn&&q.xr&&!q.gl&&!q.lost);assert.equal(q.lang,lang);assert.equal(q.tick12,q.tick);
 assert.deepEqual(errors,[]);
 if(report.shots.Pool){assert.equal(q.group,report.shots.Pool.group);assert.equal(q.ring,report.shots.Pool.ring)}
 return q
};
const store=()=>page.evaluate(()=>['runway-to-ring.dispatch.v27','runway-to-ring.home.v24'].map(k=>localStorage.getItem(k)));
const head=async(heading=0,pitch=0,lean=0)=>{
 await page.evaluate(([a,b,c])=>{rig.heading=a;rig.pitch=b;rig.lean=c},[heading,pitch,lean]);await frames(4)
};
const equalFlight=(a,b)=>{
 for(const k of ['tick','hash','prop','tick12','group','ring','id'])assert.equal(a[k],b[k],k)
};
async function setup(){
 await page.addInitScript(runtime);
 await page.goto(url+'?homecoming='+(sonic?'sonic':'scenic')+'&vr&q=low&res=fixed&lang='+encodeURIComponent(lang));
 await wait(()=>window.orbitSketch?.ctx.ferry27?.ready&&orbitSketch.state.whole&&orbitSketch.ctx.home24.area.s.time>.2&&
   orbitSketch.ctx.xr.button&&!orbitSketch.ctx.xr.button.disabled,180000);
 await page.evaluate(()=>{rig.deny=false;rig.stepMS=100;rig.pitch=0});
 await page.locator('.d24-live [data-home24="enter"]:visible').click();
 await wait(()=>rig.n>10&&orbitSketch.ctx.xr.drawn&&orbitSketch.ctx.home24.active&&
   !orbitSketch.ring.stale&&orbitSketch.state.whole&&!orbitSketch.state.held,180000);
 await frames(6);if((await read()).paused)await press(5);
 const pool=await shot('Pool');
 assert.equal(pool.station,0);assert(pool.swim>.7&&!pool.hit&&pool.guard);
 await press(4);await wait(()=>orbitSketch.ctx.ferry27.airborne);
 if(long){
   await press(4);await wait(()=>orbitSketch.ctx.ferry27.rate>1);
   await wait(()=>orbitSketch.ctx.ferry27.rate===1&&orbitSketch.core.s.t>=orbitSketch.ctx.ferry27.spec.look,580000);
   // Continue following the surveyed bearing as a person would, sampling
   // only the headset. Release before opening the menu in the neutral pose.
   await page.evaluate(()=>{rig.before=()=>{
     const c=orbitSketch.ctx,h=c.home24,q=c.ferry27.beacon.track;
     if(!q?.visible)return;
     const n=h.area.p.yaw-q.bearing*Math.PI/180;
     rig.heading=Math.atan2(Math.sin(n),Math.cos(n));rig.pitch=q.elevation*Math.PI/180;
   }});
   await wait(()=>orbitSketch.core.s.t>=orbitSketch.ctx.ferry27.spec.pass-.45,100000)
 }else{
   await head(.13,.15,.09);
   await wait(()=>orbitSketch.core.s.t>=13)
 }
 await press(0,'L');
 await wait(()=>orbitSketch.ctx.home24.album.photos.length===1&&!orbitSketch.ctx.home24.album.busy);
 await page.evaluate(()=>{rig.before=null});
 await shot('Captured');
 await head();await press(5);await frames(4);
 await button('settingsTab');await button('a28-open');await button('m29-open');await button('p30-pilot');
 const parent=await shot('Choose');
 assert(parent.paused&&parent.swim>.7&&parent.airborne&&!parent.branch&&parent.shots.length===1);
 const source=await page.evaluate(()=>{
   const c=orbitSketch.ctx,g=c.gallery30,r=c.home24.album.photos[0];
   const entry=r.branch.points.find(o=>o.key==='near');
   return {id:r.id,tick:r.branch.shot,desired:g.points[g.choice].tick,prior:entry?.data.state,eye:r.eye}
 });
 assert(source.prior);assert.equal(source.eye,'left');assert.equal(source.desired,source.prior.tick);
 const before=await store();
 await button('p30-start');
 const transition=await read();report.takeover=transition;save();
 console.log('After selection',transition.ready,transition.branch,transition.rebuilding,transition.active,transition.pending,transition.tick,transition.lock,transition.issue,transition.alert,transition.recovery,transition.message,transition.skew,transition.requested);
 await wait(()=>{
   const c=orbitSketch.ctx,f=c.ferry27,p=f.branch.pilot;
   return p.ready||p.status==='invalid'||!!f.d?.failed||!!c.gallery30.issue
 },long?600000:35000);
 const owner=await read();assert(owner.ready,JSON.stringify(owner).slice(0,980));
 const handoff=await shot('YourControls');
 assert(handoff.hold&&handoff.ready&&!handoff.active&&!handoff.hit&&handoff.guard);
 assert.equal(handoff.tick,source.desired);assert.equal(handoff.at,source.desired);
 assert.equal(handoff.shot,source.tick);assert.equal(handoff.handoff.hash,source.prior.hash);
 assert.equal(handoff.prop,source.prior.prop);assert.equal(handoff.origin,parent.id);
 assert.equal(handoff.view,'cockpit');assert.equal(handoff.auto,0);
 assert.deepEqual(await store(),before);
 return {before,parent,handoff,source}
}
async function receipts(source){
 const check=await page.evaluate(async id=>{
   const c=orbitSketch.ctx,a=c.home24.album,p=a.photos.find(q=>q.pair30?.source===id);
   if(!p)return null;
   const [m,n,first,last]=await Promise.all([a.library.memory(id),a.library.memory(p.id),a.library.read(id),a.library.read(p.id)]);
   async function jpeg(blob){
     const img=await createImageBitmap(blob);
     const g=new OffscreenCanvas(img.width,img.height).getContext('2d');
     g.drawImage(img,0,0);
     const raw=await blob.arrayBuffer(),codes=new Uint8Array(raw);
     let str='';for(let i=0;i<codes.length;i+=8192)str+=String.fromCharCode(...codes.subarray(i,i+8192));
     const out={src:btoa(str),w:img.width,h:img.height,pixels:g.getImageData(0,0,img.width,img.height).data};
     img.close();return out
   }
   const a0=await jpeg(first),a1=await jpeg(last),w=a0.w,h=a0.h;
   let diff=0,sum=0,count=0;
   for(let i=0;i<a0.pixels.length;i+=4){
      diff+=Math.abs(a0.pixels[i]-a1.pixels[i])+Math.abs(a0.pixels[i+1]-a1.pixels[i+1])+Math.abs(a0.pixels[i+2]-a1.pixels[i+2]);
      sum+=a1.pixels[i]+a1.pixels[i+1]+a1.pixels[i+2];count++
   }
   return {plate:a0.src,alternate:a1.src,time:p.seconds,first:[w,h],last:[a1.w,a1.h],
    delta:diff/(3*count),light:sum/(3*count),original:m.lens,retake:n.lens,recorded:n.alternate30.count,
    anchor:m.rows.at(-1).s.p,camera:n.rows.at(-1).s.p,source:n.alternate30.source,originalId:id,
    originalStamp:m.t,copyStamp:n.t,at:n.alternate30.shot,framed:p.pair30.framed}
 },source.id);
 assert(check);
 const {plate,alternate,...result}=check;
 for(const [name,b] of [['Original',plate],['Alternate',alternate]])writeFileSync(file(name+'.jpg'),Buffer.from(b,'base64'));
 report.capture=result;save();
 assert.deepEqual(result.first,[640,640]);assert.deepEqual(result.last,result.first);
 assert.deepEqual(result.original,result.retake);assert.deepEqual(result.anchor,result.camera);
 assert.equal(result.originalStamp,result.copyStamp);assert.equal(result.source,result.originalId);
 assert.equal(result.at,source.tick);assert(Math.abs(result.time*50-source.tick)<1e-5);
 assert(result.original.optics30.length===11&&Math.abs(result.original.optics30[9])>0);
 assert(result.light>1&&result.light<254&&result.recorded>=290);
 if(!long)assert.equal(result.framed,false);
 return result
}
async function fly(q){
 const {before,handoff,source}=q;
 await press(5);await frames(4);
 assert(!(await read()).hold);
 await page.evaluate(()=>{rig.R.gamepad.buttons[1].pressed=true});await frames(4);
 await page.evaluate(()=>{
   const tilt=.056;rig.R.gripSpace.orientation={x:0,y:0,z:-Math.sin(tilt),w:Math.cos(tilt)}
 });
 await frames(4);const grip=await read();report.grip=grip;
 assert(grip.tick>handoff.tick&&Math.abs(grip.command.roll)>.001,'A tilted grip must actually reach the pilot');
 await page.evaluate(()=>{rig.R.gamepad.buttons[1].pressed=false;rig.R.gripSpace.orientation={x:0,y:0,z:0,w:1}});
 await frames(4);
 await page.evaluate(()=>{rig.loss=rig.L.gripSpace});await frames(5);
 const paused=await shot('TrackingLoss');assert(paused.hold);
 await page.evaluate(()=>{rig.loss=null;rig.L.gamepad.buttons[1].pressed=true});
 await frames(5);equalFlight(paused,await read());
 await page.evaluate(()=>{rig.L.gamepad.buttons[1].pressed=false});await frames(7);
 await press(5);await frames(7);
 const back=await read();assert(back.tick>paused.tick&&!back.hold);
 await wait(()=>{
    const c=orbitSketch.ctx,p=c.ferry27.branch.pilot;
    return p.done||p.issue||p.tick>=p.shot
 },60000);
 await wait(()=>orbitSketch.ctx.home24.album.photos.some(r=>r.pair30)&&!orbitSketch.ctx.home24.album.busy,48000);
 await frames(5);if(!(await read()).hold)await press(5);
 const retake=await shot('Photographed');
 assert(retake.hold&&retake.ready&&retake.shots.length===2);
 assert(!retake.issue&&retake.tick>=source.tick&&retake.guard);
 assert.deepEqual(await store(),before);
 await receipts(source);
 await menu(28);
 const returning=await read();report.returning=returning;save();
 console.log('After compare',returning.ready,returning.branch,returning.screen,returning.topic,returning.issue,returning.recovery,returning.lock,returning.skew);
 for(let batch=0;batch<(long?40:5);batch++){
   const ready=await wait(()=>orbitSketch.ctx.home24.active&&!orbitSketch.ctx.ferry27.rebuilding&&
     orbitSketch.ctx.home24.paused&&orbitSketch.ctx.gallery30.page==='pair',12000).then(()=>true,e=>{
       if(e.name!=='TimeoutError')throw e;return false
   });
   if(ready)break;
   const z=await read();console.log('Return progress',z.tick,z.rebuilding,z.paused,z.issue,z.whole,z.recovery,z.lock,z.skew,z.n);
   if(z.rebuilding&&z.paused&&z.whole&&!z.lock)throw Error('Reconstruction lost its owner')
 }
 const pair=await shot('Pair');equalFlight(pair,q.parent);
 assert(!pair.branch&&pair.shots.length===2&&pair.swim>.7);
 assert.deepEqual(await store(),before)
}
async function review(q){
 await button('p30-replay');await wait(()=>orbitSketch.ctx.mem29.viewer?.scene?.valid30);
 const pilot=await shot('Review');assert(pilot.then&&pilot.viewer&&pilot.mode==='pilot');
 equalFlight(q.parent,pilot);
 await press(4,'L');await frames(6);
 const bar=await shot('Transport');assert(bar.controls&&bar.panel);
 await button('p30-source-both');await button('p30-mark');await button('p30-speed');
 const mark=await read();assert.equal(mark.mode,'both');assert.equal(mark.pace,.5);
 assert(Math.abs(mark.atFilm-mark.mark)<1e-5);
 await button('p30-prev');const step=await read();
 assert(Math.abs(step.atFilm-mark.mark+.02)<1e-5);
 await button('p30-close');const trace=await shot('Reference');
 equalFlight(q.parent,trace);if(long)assert(trace.shown);
 await head(.19,.08,.1);const lean=await shot('Lean');
 equalFlight(q.parent,lean);assert.deepEqual(lean.pos,q.parent.pos);
 await head();await press(4);const now=await shot('Current');
 assert(!now.then&&!now.shown);equalFlight(q.parent,now);
 await press(5);await frames(5);const finish=await shot('Back');
 equalFlight(q.parent,finish);assert(finish.paused&&!finish.viewer);assert.deepEqual(await store(),q.before)
}
try{
 const q=await setup();await fly(q);await review(q);
 report.ok=true;console.log('PASS pilot XR camera, handoff, grip, loss, paired shots, replay and return',lang)
}catch(e){
 report.failure=String(e.stack||e).slice(0,1100);report.last=await read().catch(()=>null);
 console.error(report.failure,JSON.stringify(report.last)?.slice(-1200));
 if(report.last?.drawn)await shot('Issue').catch(()=>{});
 process.exitCode=1
}finally{save();await browser.close()}
