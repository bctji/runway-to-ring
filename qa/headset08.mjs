// Real Chrome / WebGL2 / two views on an external framebuffer. Only the physical
// WebXR runtime and poses are simulated. No edits to the game or its WASM.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {VR_MENU,PANEL,tile} from '../web/src/xr-seat.js';
const out=resolve(import.meta.dirname,'../proof',process.argv[2]||'stereo');
mkdirSync(out,{recursive:true});
const url=pathToFileURL(resolve(process.argv[3]||'build-web/index.html')).href;
function rig(){
  const I={x:0,y:0,z:0,w:1}, t=(x=0,y=0,z=0)=>({position:{x,y,z},orientation:{...I}});
  const hand=(handedness,x)=>({handedness,gripSpace:t(x,-.28,-.35),targetRaySpace:t(x,0,-.3),
    gamepad:{mapping:'xr-standard',buttons:Array.from({length:6},()=>({pressed:false,value:0})),axes:[0,0,0,0]}});
  const L=hand('left',-.27),R=hand('right',.27);
  const data=window.rig={L,R,deny:true,n:0,see:true,heading:0,lean:0,loss:null,paused:false,grab:false};
  // Native framebuffer and depth attachment owned by this test compositor.
  window.XRWebGLLayer=class{
    constructor(s,g){
      const w=this.framebufferWidth=1280,h=this.framebufferHeight=640;
      this.framebuffer=g.createFramebuffer();this.gl=g;
      const f=g.getParameter(g.FRAMEBUFFER_BINDING),r=g.getParameter(g.RENDERBUFFER_BINDING);
      g.bindFramebuffer(g.FRAMEBUFFER,this.framebuffer);
      for(const [format,attach] of [[g.RGBA8,g.COLOR_ATTACHMENT0],[g.DEPTH_COMPONENT24,g.DEPTH_ATTACHMENT]]){
        const buffer=g.createRenderbuffer();
        g.bindRenderbuffer(g.RENDERBUFFER,buffer);
        g.renderbufferStorage(g.RENDERBUFFER,format,w,h);
        g.framebufferRenderbuffer(g.FRAMEBUFFER,attach,g.RENDERBUFFER,buffer);
      }
      if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('XR layer invalid');
      g.bindRenderbuffer(g.RENDERBUFFER,r);
      g.bindFramebuffer(g.FRAMEBUFFER,f);
    }
    getViewport(v){return {x:v.eye==='left'?0:640,y:0,width:640,height:640}}
    copy(){
      const g=this.gl,w=this.framebufferWidth,h=this.framebufferHeight;
      const pixels=new Uint8Array(4*w*h);
      const f=g.getParameter(g.FRAMEBUFFER_BINDING);
      g.bindFramebuffer(g.FRAMEBUFFER,this.framebuffer);
      g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,pixels);
      g.bindFramebuffer(g.FRAMEBUFFER,f);
      const dest=document.createElement('canvas');
      dest.width=w;dest.height=h;
      const gc=dest.getContext('2d'),image=gc.createImageData(w,h);
      for(let y=0;y<h;y++)image.data.set(pixels.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);
      gc.putImageData(image,0,0);
      let diff=0,lo=0,hi=0;
      for(let i=0;i<w*h;i+=11)if((i%w)<w/2){
        const a=pixels[4*i],b=pixels[4*i+2*w];lo+=a;hi+=b;diff+=Math.abs(a-b);
      }
      data.stats={lo,hi,diff,gl:g.getError()};
      data.img=dest.toDataURL();
    }
  };
  WebGL2RenderingContext.prototype.makeXRCompatible=async()=>{};
  class Session extends EventTarget{
    visibilityState='visible'; inputSources=[L,R];ref=new EventTarget();
    updateRenderState(a){this.layer=a.baseLayer}
    async requestReferenceSpace(){return this.ref;}
    async end(){this.ended=true;this.dispatchEvent(new Event('end'))}
    requestAnimationFrame(fn){
      return requestAnimationFrame(now=>{
        if(this.ended)return;
        const h=data.heading,head=t(data.lean,0,0);
        head.orientation={x:0,y:Math.sin(h/2),z:0,w:Math.cos(h/2)};
        const pose={transform:head,views:[-.032,.032].map(dx=>({
          eye:dx<0?'left':'right',
          transform:{position:{x:data.lean+dx*Math.cos(h),y:0,z:-dx*Math.sin(h)},orientation:head.orientation},
          projectionMatrix:[1.1,0,0,0,0,1.1,0,0,dx*.45,0,-1,-1,0,0,-.08,0]
        }))};
        const frame={session:this,getViewerPose:()=>data.see?pose:null,getPose:s=>s===data.loss?null:{transform:s}};
        // Fixed virtual frame spacing. Software GPU frame time is not a
        // controller dropout. A real tracking gap is injected separately.
        data.clock=(data.clock??now)+40;fn(data.clock,frame);
        if(data.grab&&window.orbitSketch.state.whole&&!window.orbitSketch.state.held&&orbitSketch.ctx.xr.drawn){
          this.layer.copy();data.grab=false;
        }
        data.n++;
      });
    }
  }
  Object.defineProperty(navigator,'xr',{configurable:true,value:{
    async isSessionSupported(type){return type==='immersive-vr'},
    async requestSession(){
      if(data.deny)throw new DOMException('Denied by user','NotAllowedError');
      return data.s=new Session();
    }
  }});
}
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--mute-audio','--disable-background-networking']});
try{
 const p=await browser.newPage({viewport:{width:860,height:520}});
 const errors=[];
 p.setDefaultTimeout(140000);
 p.on('pageerror',e=>{console.log(String(e));errors.push(String(e));});
 p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|shader error/i.test(m.text())){console.log(m.text().slice(0,420));errors.push(m.text());}});
 await p.addInitScript(rig);
 await p.goto(url+'?q=low&vr');
 const wait=(f,a)=>p.waitForFunction(f,a,{polling:105,timeout:140000});
 await wait(()=>window.orbitSketch?.state.whole&&document.querySelector('#enter-vr'));
 const btn=p.locator('#enter-vr');
 await btn.click();
 await wait(()=>document.querySelector('#enter-vr').textContent.includes('Retry'));
 assert(await p.evaluate(()=>!!orbitSketch.ctx.front.first&&!orbitSketch.ctx.xr.active));
 console.log('Denied request leaves title playable.');
 await p.evaluate(()=>rig.deny=false);
 await btn.click();
 const step=async(f=()=>{},num=2)=>{
   await p.evaluate(f);
   const n=await p.evaluate(()=>rig.n);
   await wait(count=>rig.n>=count||!orbitSketch.ctx.xr.active,n+num);
   const rec=await p.evaluate(()=>({n:rig.n,stage:orbitSketch.ctx.direct07.j?.phase,guide:orbitSketch.ctx.direct07.active,demo:orbitSketch.ctx.direct07.demo,ready:orbitSketch.ctx.direct07.ready,why:orbitSketch.ctx.xr.note,mode:orbitSketch.ctx.xr.panel?.mode,rec:orbitSketch.ctx.blackbox.tape.count,menu:orbitSketch.ctx.xr.menu,active:orbitSketch.ctx.xr.active,auto:orbitSketch.core.s.auto,
     t:orbitSketch.core.s.t,onDeck:orbitSketch.core.deck?.onDeck,al:orbitSketch.core.autoland?.phase,
     h:{...orbitSketch.ctx.input.hands},L:orbitSketch.ctx.xr.user?.gripL,R:orbitSketch.ctx.xr.user?.gripR}));
   assert(rec.active,JSON.stringify(rec));
   return rec;
 };
 const shot=async label=>{
   await p.evaluate(()=>{rig.img=null;rig.grab=true});
   await wait(()=>!!rig.img);
   const {stats,img}=await p.evaluate(()=>({img:rig.img,stats:rig.stats}));
   writeFileSync(out+'/'+label+'.png',Buffer.from(img.split(',')[1],'base64'));
   console.log(label,stats);
   assert(stats.lo>100000&&stats.hi>100000&&stats.diff>10000&&stats.gl===0);
 };
 await wait(()=>rig.n>1&&orbitSketch.state.whole&&!orbitSketch.state.held);
 const pad=await step();
 console.log('Pad',pad);assert(pad.menu&&pad.onDeck===1);
 await shot('panel');
 const point=async id=>{
   const i=VR_MENU.findIndex(v=>v[0]===id);assert(i>=0);
   const t=tile(i),x=PANEL.x+((t.x+t.w/2)/PANEL.pixelsX-.5)*PANEL.width,y=PANEL.y+(.5-(t.y+t.h/2)/PANEL.pixelsY)*PANEL.height;
   await p.evaluate(({x,y})=>{Object.assign(rig.R.targetRaySpace.position,{x,y,z:-.3})},{x,y});
   await step(()=>rig.R.gamepad.buttons[0].pressed=false);
   assert.equal(await p.evaluate(()=>orbitSketch.ctx.xr.right.hit?.index),i);
   await step(()=>rig.R.gamepad.buttons[0].pressed=true);
   const r=await step(()=>rig.R.gamepad.buttons[0].pressed=false);
   console.log(id,r.stage,r.menu,r.mode,r.t,r.why);
   return r;
 };
 const B=async()=>{await step(()=>rig.R.gamepad.buttons[5].pressed=true);return step(()=>rig.R.gamepad.buttons[5].pressed=false)};
 const A=async()=>{await step(()=>rig.R.gamepad.buttons[4].pressed=true);return step(()=>rig.R.gamepad.buttons[4].pressed=false)};
 const loaded=()=>wait(()=>orbitSketch.state.whole&&!orbitSketch.state.held);
 const selected=await point('guide-start');assert(selected.ready&&selected.menu&&selected.guide&&!selected.demo);
 await loaded();await shot('brief');
 const flight=await B();assert(!flight.menu&&flight.guide&&!flight.ready&&!flight.demo&&flight.auto===0);
 await wait(()=>orbitSketch.ctx.xr.panel.mode==='guide');
 await shot('17c');
 await step(()=>{rig.L.gamepad.buttons[1].pressed=rig.R.gamepad.buttons[1].pressed=true;});
 const m=await step(()=>{
   rig.R.gripSpace.orientation={x:.142,y:0,z:0,w:Math.sqrt(1-.142*.142)};
   rig.L.gripSpace.position.z-=.06;
 });
 console.log('Tilt and slide',m);
 assert(m.R&&m.L&&m.h.pitch>.12&&m.h.throttle>.2);
 const head=await step(()=>{rig.heading=.5;rig.lean=.04});
 assert(Math.abs(head.h.throttle-m.h.throttle)<.002&&head.h.pitch>.12);
 await step(()=>{rig.heading=rig.lean=0;rig.L.gamepad.buttons[1].pressed=rig.R.gamepad.buttons[1].pressed=false});
 const lost=await step(()=>rig.loss=rig.L.gripSpace);
 const restored=await step(()=>rig.loss=null);assert(lost.menu&&restored.t===lost.t);
 const mark=await point('bookmark');assert(mark.rec>2);
 await p.evaluate(()=>orbitSketch.ctx.blackbox.requests);
 assert(await p.evaluate(()=>orbitSketch.ctx.blackbox.list().some(x=>x.cause==='Bookmark')));
 const orbit=await point('guide-orbit');assert(orbit.stage==='transfer'&&orbit.menu);
 await loaded();assert(!(await B()).menu);
 await shot('arm');
 const rel=await A();console.log('arm via A',rel);assert.equal(rel.stage,'intercept');assert(!rel.demo);
 await shot('trim');
 assert((await B()).menu);
 const demo=await point('guide-watch');assert(demo.demo&&demo.menu);
 assert(!(await B()).menu);
 await shot('demo');
 const ret=await A();assert(!ret.demo&&!ret.menu&&ret.auto===0);
 const gap=await step(()=>rig.clock+=620);assert(gap.menu);
 const sonic=await point('sonic');assert(sonic.menu&&!sonic.guide);
 await loaded();assert(!(await B()).menu);
 await step(()=>{rig.L.gripSpace.position.z=-.26;rig.L.gamepad.buttons[1].pressed=true;});
 const thrust=await step(()=>rig.L.gripSpace.position.z-=.22);
 assert(thrust.h.throttle>.95);
 await step(()=>{rig.L.gamepad.buttons[1].pressed=false;});
 await p.evaluate(()=>{const {ctx}=orbitSketch;const target=ctx.sonic.at+14.5;
   while(ctx.sonic.active&&!ctx.sonic.ready&&ctx.core.s.t<target)ctx.sonic.step(ctx,1);
 });
 await shot('sonic');
 assert(await p.evaluate(()=>orbitSketch.ctx.sonic.active&&orbitSketch.core.s.mach>=1&&orbitSketch.ctx.blackbox.tape.events.some(e=>e.type==='Mach 1')));
 assert(!(await A()).auto);assert(!await p.evaluate(()=>orbitSketch.ctx.sonic.active));
 assert((await B()).menu);
 const final=await point('scene-approach');assert(final.menu&&final.al===4&&!final.guide);
 await loaded();assert(!(await B()).menu);await shot('strip');
 const pilot=await A();assert.equal(pilot.auto,0);
 assert((await B()).menu);
 const center=await step(()=>{rig.heading=.54;rig.L.gamepad.buttons[5].pressed=true;});
 assert(center.menu&&Math.abs(await p.evaluate(()=>orbitSketch.ctx.xr.origin.s))>.2);
 await step(()=>{rig.L.gamepad.buttons[5].pressed=false;rig.heading=0;rig.s.ref.dispatchEvent(new Event('reset'))});
 await step(()=>rig.see=false);await step(()=>rig.see=true);
 const t=tile(VR_MENU.findIndex(x=>x[0]==='leave'));
 await p.evaluate(x=>Object.assign(rig.R.targetRaySpace.position,x),{x:PANEL.x+((t.x+t.w/2)/PANEL.pixelsX-.5)*PANEL.width,y:PANEL.y+(.5-(t.y+t.h/2)/PANEL.pixelsY)*PANEL.height,z:-.32});
 await step();
 await p.evaluate(()=>rig.R.gamepad.buttons[0].pressed=true);
 await p.waitForSelector('dialog[open]');
 await p.locator('dialog[open] button').last().click();
 await wait(()=>!orbitSketch.ctx.xr.active&&orbitSketch.ctx.front.first&&orbitSketch.state.whole);
 assert.deepEqual(errors,[]);
 console.log('PASS WebXR simulation, real stereo framebuffer, menu rays, controllers, hand flight, arming, pause, tracking loss, recenter, bookmark, exit');
}finally{await browser.close()}
