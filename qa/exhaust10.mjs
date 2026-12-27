// The aircraft, the hidden lift jet and roll posts all come from the same
// frozen replay sample. Isolate actual WebGL draws to count pixels where
// a hidden underbody jet changed the opaque airframe. MIT.
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

export async function exhaust10(page,dir,baseline){
  const cases=[];
  for(const [name,heading,lean] of [['center',0,0],['look',.18,.065],['exposed',0,0]]){
    const result=await page.evaluate(async ({heading,lean,name})=>{
      const {renderer:r,craft,ctx}=orbitSketch,x=ctx.xr,fx=ctx.fx;
      const p=x.review.player,layer=rig.s.layer,gl=layer.gl;
      const w=layer.framebufferWidth,h=layer.framebufferHeight;
      const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      const mount=x.review.mount;
      if(name==='exposed'){
        // Positive control only. Look up at the same three open nozzles.
        // Correct occlusion must retain the thrust when the hull is behind it.
        x.review.mount=({core:{s}})=>{
          const {add,scale,bodyAxes}=ctx.frames;
          const P=[s.siteE,s.siteN,s.siteU],a=bodyAxes([s.qw,s.qx,s.qy,s.qz]);
          return {eye:add(P,add(scale(a.down,37),scale(a.right,22))),target:P,up:a.fwd};
        };
      }
      p.paused=true;p.seek(.28);
      rig.heading=heading;rig.lean=lean;
      await frame();await frame();
      const plume=fx.parts.plumes.mesh,rcs=fx.parts.ports.mesh;
      const draw=r.renderBufferDirect;
      let mode='';
      r.renderBufferDirect=function(camera,scene,g,m,o,group){
        if(this.getRenderTarget()!==x.target)return draw.apply(this,arguments);
        if(mode==='body' && o!==craft.mesh || mode==='blank')return;
        if(mode==='no-small' && o===rcs)return;
        if(o===plume && mode==='no-lift'){
          const count=g.instanceCount;
          try{g.instanceCount=Math.min(count,2);return draw.apply(this,arguments);}
          finally{g.instanceCount=count;}
        }
        return draw.apply(this,arguments);
      };
      const grab=async next=>{
        mode=next;await frame();await frame();
        const data=new Uint8Array(w*h*4);
        const prev=gl.getParameter(gl.FRAMEBUFFER_BINDING);
        gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
        gl.bindFramebuffer(gl.FRAMEBUFFER,prev);return data;
      };
      try{
        const blank=await grab('blank'),body=await grab('body'),normal=await grab('');
        layer.copy();const picture=rig.img;
        const ducts=await grab('no-lift'),small=await grab('no-small'),repeat=await grab('');
        const change=(a,b,j)=>Math.max(Math.abs(a[j]-b[j]),Math.abs(a[j+1]-b[j+1]),Math.abs(a[j+2]-b[j+2]))>6;
        const eyes=[];
        for(let eye=0;eye<2;eye++){
          let hull=0,under=0,smallJet=0,outside=0,noise=0;
          for(let y=0;y<h;y++)for(let x=eye*w/2;x<(eye+1)*w/2;x++){
            const j=(x+y*w)*4,visible=change(body,blank,j);
            if(visible)hull++;
            if(change(normal,repeat,j)){if(visible)noise++;continue;}
            if(change(normal,ducts,j)){if(visible)under++;else outside++;}
            if(visible&&change(normal,small,j))smallJet++;
          }
          eyes.push({hull,under,smallJet,outside,noise});
        }
        return {eyes,picture,portsVisible:rcs.visible,instances:plume.geometry.instanceCount,
          h:p.core.deck.height,throttle:p.core.s.throttle,gl:gl.getError(),depth:fx.depth.uniforms.uCraftOn.value};
      }finally{r.renderBufferDirect=draw;x.review.mount=mount;rig.heading=rig.lean=0;}
    },{heading,lean,name});
    const {picture,...stats}=result;
    cases.push({name,...stats});console.log(name,JSON.stringify(stats));
    writeFileSync(resolve(dir,name+'.png'),Buffer.from(picture.split(',')[1],'base64'));
    assert(stats.gl===0&&stats.instances===5);
    for(const v of stats.eyes)assert(v.hull>1200&&v.noise<v.hull*.01);
  }
  writeFileSync(resolve(dir,'exhaust.json'),JSON.stringify(cases,null,2));
  for(const v of cases)for(const x of v.eyes){
    if(v.name==='exposed')assert(x.under+x.outside>150,'Visible lift jets were lost');
    else if(baseline)assert(x.under>50,'Did not reproduce the Web 09 artifact');
    else assert(x.under<=2,'A downward jet intersects the ship in the image');
  }
}
