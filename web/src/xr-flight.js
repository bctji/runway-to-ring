// Browser edition. Keep the same 50 Hz flight, with a single pose and input sample
// per headset frame. A native layer lets us keep all the game's separate depth
// ranges. Three's automatic XR camera would replace their projections. MIT.
import * as THREE from 'three';
import { XRHands } from './xr-hands.js';
import { XRConsole } from './xr-console.js';
import { VR_MENU, inSeat, seatOrigin, pointerHit, pointing, xrButtons, pressEdges, layerDepth } from './xr-seat.js';

const springs = ['pitch','roll','yaw','tx','ty','tz'];
const word = (s) => String(s || '').replace(/\s+/g,' ').trim().slice(0,112);

export class XRFlight {
  constructor(ctx, hooks) {
    this.ctx=ctx;
    this.hooks=hooks;
    this.hands=new XRHands();
    this.active=this.busy=false;
    this.left=this.right=this.session=null;
    this.eye=new THREE.PerspectiveCamera();
    this.hudEye=new THREE.PerspectiveCamera();
    this.blocked=new Set();
    this.frames=0;
    this.note='';
    this.slot=document.getElementById('xr-entry-slot');
    this.asked=new URLSearchParams(location.search).has('vr');
    this.detect();
    navigator.xr?.addEventListener?.('devicechange',()=>this.detect());
  }

  async detect() {
    if(!this.slot || this.busy || this.active)return;
    let ok=false;
    try {ok=!!(window.isSecureContext && window.XRWebGLLayer && await navigator.xr?.isSessionSupported('immersive-vr'));} catch {}
    if(this.active||this.busy)return;
    if(!ok&&!this.asked){this.slot.replaceChildren();return;}
    const b=this.button=document.createElement('button');
    b.id='enter-vr'; b.type='button';
    b.textContent=ok?'Enter VR':'VR unavailable';
    b.title=ok?'Experimental seated cockpit with two tracked controllers':'Use a headset browser with immersive WebXR over HTTPS';
    b.disabled=!ok;
    this.slot.replaceChildren(b);
    if(ok)b.addEventListener('click',e=>{e.stopPropagation();this.start();});
  }

  async start(){
    if(this.active||this.busy)return;
    this.busy=true;
    this.button.disabled=true;
    this.button.textContent='Starting VR…';
    const {renderer}=this.ctx,gl=renderer.getContext();
    let session;
    try {
      // Request directly from the click. No XR prompt or claim on a device at startup.
      session=await navigator.xr.requestSession('immersive-vr');
      this.session=session;
      session.addEventListener('end',()=>this.finish(session),{once:true});
      if(gl.makeXRCompatible)await gl.makeXRCompatible();
      const ref=await session.requestReferenceSpace('local');
      if(this.session!==session)return;
      const layer=new XRWebGLLayer(session,gl,{alpha:false,antialias:false,depth:true,stencil:false,ignoreDepthValues:true,framebufferScaleFactor:.73});
      session.updateRenderState({baseLayer:layer,depthNear:.04,depthFar:1e8});
      this.layer=layer;
      this.space=ref;
      const target=this.target=new THREE.WebGLRenderTarget(layer.framebufferWidth,layer.framebufferHeight,{depthBuffer:true,stencilBuffer:false});
      target.isXRRenderTarget=true;
      target.texture.colorSpace=renderer.outputColorSpace;
      target.scissorTest=true;
      this.panel=new XRConsole();
      this.origin=null;
      this.active=true;
      this.frames=0;
      this.exiting=false;
      this.lastSource={};
      this.hooks.enter();
      this.ctx.front.leave();
      this.ctx.command('world-open');
      this.ctx.command('scene-deck');
      this.reset('Pad 2  /  Look ahead, then press Y to center your seat.');
      ref.addEventListener('reset',()=>{if(this.session===session){this.origin=null;this.reset('Tracking reset. Look ahead and press Y.');}});
      session.addEventListener('visibilitychange',()=>{
        if(this.session===session && session.visibilityState!=='visible')this.reset('Paused. Choose Fly to continue.');
      });
      session.addEventListener('inputsourceschange',e=>{
        if(this.session===session && Array.from(e.removed||[]).some(s=>s===this.left?.source||s===this.right?.source))
          this.reset('Controller disconnected. Check grips before resuming.');
      });
      const pump=(now,frame)=>{
        if(this.session!==session||this.exiting)return;
        try{
          session.requestAnimationFrame(pump);
          if(session.visibilityState && session.visibilityState!=='visible'){this.ctx.state.last=now;return;}
          const pose=frame.getViewerPose(ref);
          if(!pose||!pose.views.length){this.reset('Head tracking interrupted. Choose Fly when ready.');this.ctx.state.last=now;return;}
          if(!this.origin)this.origin=seatOrigin(pose.transform);
          this.pose=pose;
          this.viewFov=2*Math.atan(1/pose.views[0].projectionMatrix[5])*180/Math.PI;
          this.drawn=false;
          this.read(frame,now);
          if(this.exiting||this.session!==session)return;
          this.hooks.frame(now,true);
          if(!this.drawn)this.draw(null,[],null,now,'Preparing the view…');
          this.frames++;
        }catch(error){
          console.error('VR frame',error);
          this.error='VR interrupted';
          this.end();
        }
      };
      session.requestAnimationFrame(pump);
    }catch(error){
      if(session){
        try {await session.end();}catch {}
        this.finish(session);
      }
      this.button.textContent=error?.name==='NotAllowedError'?'VR declined · Retry':'VR unavailable · Retry';
      this.button.title='Check immersive VR permissions and the headset connection.';
    }finally{
      this.busy=false;this.button.disabled=false;
    }
  }

  neutral() {
    const {input}=this.ctx;
    this.hands.reset();
    this.user=null;
    input.held.clear();
    input.commands.length=0;
    input.pads.letGo();
    input.look.dragging=false;
    input.throttleHeld=input.throttleDrag=input.throttleOnScreen=false;
    input.throttleBy=null;
    for(const k of springs)input.hands[k]=0;
    this.blocked=new Set(['left','right']);
  }
  reset(note){
    this.neutral();
    this.left=this.right=null;
    this.menu=true;
    this.note=note;
    this.until=Infinity;
    Object.assign(this.ctx.state,{warp:0,skipping:false,debt:0,view:1,last:performance.now()});
  }
  dispatch(id,now){
    const ctx=this.ctx;
    if(id==='approach'&&ctx.core.deck?.onDeck>.5)id='takeoff';
    if(id==='leave'){this.end();return;}
    if(id==='center'){
      this.origin=seatOrigin(this.pose.transform);
      this.neutral();
      this.left=this.right=null;
      this.note='Seat centered. Release both grips before grabbing again.';
    }else if(id==='resume' || id==='panel'){
      this.menu=id==='panel';
      this.neutral();
      this.note=this.menu?'Paused. Aim at a switch and press the index trigger.':'';
    }else if(id.startsWith('scene-')){
      ctx.command(id);
      this.neutral();
      this.menu=false;
      this.note=id==='scene-approach'?'PAD 2   /   Crew on final':VR_MENU.find(row=>row[0]===id)?.[1]||'';
    }else{
      const say=document.getElementById('say');
      if(say)say.textContent='';
      ctx.command(id);
      if(id==='crew')this.neutral();
      this.note=word(say?.textContent)||'';
    }
    this.until=this.menu?Infinity:now+2300;
    ctx.state.debt=0;
  }

  read(frame,now) {
    const oldL=this.left, oldR=this.right;
    this.left=this.right=null;
    for(const source of frame.session.inputSources){
      const k=source.handedness;
      if(!['left','right'].includes(k)||!source.gripSpace||!source.gamepad||this[k])continue;
      const grip=frame.getPose(source.gripSpace,this.space);
      if(!grip)continue;
      const t=source.targetRaySpace && frame.getPose(source.targetRaySpace,this.space);
      const ray=t && inSeat(t.transform,this.origin);
      const sample=this[k]={...inSeat(grip.transform,this.origin),...xrButtons(source.gamepad),source,ray,
                            hit:ray && pointerHit(ray.pos,pointing(ray.quat))};
      if(this.lastSource[k]!==source)this.blocked.add(k);
      this.lastSource[k]=source;
      if(!sample.squeeze)this.blocked.delete(k);
      if(this.blocked.has(k))sample.squeeze=false;
    }
    const lost=(a,b)=>a&&a.source!==b?.source;
    if(!this.menu && (lost(oldL,this.left)||lost(oldR,this.right))){
      this.reset('Controller tracking interrupted. Recenter if needed, then choose Fly.');
      return;
    }
    const delta=(a,b)=>pressEdges(a?.source===b?.source?a:null,b);
    const L=delta(oldL,this.left),R=delta(oldR,this.right);
    if(now>this.until)this.note='';
    // One discrete action per frame. Returning with a trigger down cannot click a switch.
    if(R.secondary)this.dispatch(this.menu?'resume':'panel',now);
    else if(L.secondary)this.dispatch('center',now);
    else if(this.menu){
      const tile=(R.trigger?this.right:L.trigger?this.left:null)?.hit?.index;
      if(tile>=0)this.dispatch(VR_MENU[tile][0],now);
    }else if(R.primary)this.dispatch('crew',now);
    else if(L.primary)this.dispatch('gear',now);
  }

  poll(dt) {
    const {state,s,AUTO,input}=this.ctx;
    state.view=1;
    state.skipping=false;
    state.warp=this.menu?0:1;
    if(this.menu)state.debt=0;
    input.commands.length=0;
    input.held.clear();
    const manual=Math.round(s.auto)===AUTO.off;
    if(manual!==this.manual){this.hands.reset();this.manual=manual;}
    const h=input.hands;
    const user=this.user=this.hands.update({left:this.left,right:this.right,dt,throttle:h.throttle,enabled:manual&&!this.menu});
    for(const k of springs)h[k]=user[k];
    if(user.throttleMoved){
      input.pads.letGo();
      input.throttleBy='xr';
      h.throttle=input.throttleWas=user.throttle;
    }
    input.throttleHeld=user.gripL||input.throttleBy==='xr';
  }

  draw(far,slices,camera,now,waiting='') {
    const {renderer}=this.ctx, {layer,target,panel}=this;
    let eye=this.eye;
    const old=renderer.getRenderTarget();
    const render=(scene,n,f)=>{
      eye.near=n;eye.far=f;
      layerDepth(eye.projectionMatrix.elements,n,f);
      eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
      renderer.render(scene,eye);
    };
    panel.draw(this.ctx,this,now,waiting);
    try {
      renderer.setRenderTargetFramebuffer(target,layer.framebuffer);
      for(const view of this.pose.views){
        const v=layer.getViewport(view);
        if(!v)continue;
        target.viewport.set(v.x,v.y,v.width,v.height);
        target.scissor.copy(target.viewport);
        renderer.setRenderTarget(target);
        renderer.clear(true,true,false);
        eye=this.eye;
        const local=inSeat(view.transform,this.origin);
        eye.projectionMatrix.fromArray(view.projectionMatrix);
        eye.fov=2*Math.atan(1/eye.projectionMatrix.elements[5])*180/Math.PI;
        eye.aspect=v.width/v.height;
        if(far){
          eye.position.fromArray(local.pos).applyQuaternion(camera.quaternion);
          eye.quaternion.fromArray(local.quat).premultiply(camera.quaternion);
          this.ctx.earth.viewportHeight=v.height;
          eye.updateMatrixWorld(true);
          if(this.ctx.ring.open)this.ctx.ring.open.camera=eye;
          render(far,1e4,1e8);
          for(const slice of slices){
            renderer.clearDepth();
            render(slice.scene,slice.near,slice.far);
          }
        }
        // An instrument fixed to the seat, never stuck to the face.
        eye=this.hudEye;eye.projectionMatrix.fromArray(view.projectionMatrix);
        eye.position.fromArray(local.pos);eye.quaternion.fromArray(local.quat);
        renderer.clearDepth();
        render(panel.scene,.02,5);
      }
      this.drawn=true;
    }finally{renderer.setRenderTarget(old);}
  }

  end(){
    const session=this.session;
    if(!session||this.exiting)return;
    this.exiting=true;
    session.end().catch(()=>{this.finish(session);});
  }
  finish(session){
    if(this.session!==session)return;
    this.session=null;
    if(this.ctx.ring.open?.camera===this.eye)this.ctx.ring.open.camera=this.ctx.camera;
    const started=this.active;
    this.active=false;this.exiting=false;
    this.button.textContent='Enter VR';
    this.panel?.dispose();
    // XR owns the framebuffer. Never ask Three to free it.
    if(this.target)this.ctx.renderer.properties.remove(this.target);
    this.panel=this.target=this.layer=this.pose=this.space=null;
    this.left=this.right=null;
    this.lastSource={};
    if(started){
      this.neutral();
      this.hooks.exit(this.error);
      this.error='';
    }
  }
}
