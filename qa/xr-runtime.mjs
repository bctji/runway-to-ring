// Real Chrome / WebGL2 / two views on an external framebuffer. Only the physical
// WebXR runtime and poses are simulated. No edits to the game or its WASM.
export function rig(){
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
        const h=data.heading,head=t(data.lean,data.rise||0,data.back||0);
        const p=(data.pitch||0)*.5,c=Math.cos(h/2),s=Math.sin(h/2);
        head.orientation={x:c*Math.sin(p),y:s*Math.cos(p),z:-s*Math.sin(p),w:c*Math.cos(p)};
        const pose={transform:head,views:[-.032,.032].map(dx=>({
          eye:dx<0?'left':'right',
          transform:{position:{x:data.lean+dx*Math.cos(h),y:data.rise||0,z:(data.back||0)-dx*Math.sin(h)},orientation:head.orientation},
          projectionMatrix:[1.1,0,0,0,0,1.1,0,0,dx*.45,0,-1,-1,0,0,-.08,0]
        }))};
        const frame={session:this,getViewerPose:()=>data.see?pose:null,getPose:s=>s===data.loss?null:{transform:s}};
        // Fixed virtual frame spacing. Software GPU frame time is not a
        // controller dropout. A real tracking gap is injected separately.
        data.before?.();
        data.clock=(data.clock??now)+(data.stepMS||40);fn(data.clock,frame);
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
