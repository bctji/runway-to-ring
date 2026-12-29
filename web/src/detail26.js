// Web 26 · a finer look at the same home and hotel. MIT.
import * as T from 'three';
import {Chisel26} from './detail26-mesh.js';
import {court26} from './detail26-court.js';
import {house26} from './detail26-house.js';
import {hotel26} from './detail26-hotel.js';
import {gardens26} from './detail26-gardens.js';
import {surfaces26} from './detail26-material.js';

const header=`
attribute vec4 finish26;
attribute float width26;
uniform vec3 close26;
vec3 finishPoint26(vec3 p){
  float k=smoothstep(.44,1.,width26*close26.z);
  if(k<=0.)return vec3(0.);
  vec3 q=p-finish26.xyz*(1.-k);
  #ifdef BREEZE26
    float a=dot(p.xz,vec2(.79,.56))+p.y*.33;
    float gust=.66*sin(a+close26.y)+.34*sin(2.1*a+close26.y*2.);
    q+=vec3(.92,.12,-.34)*gust*finish26.w*k;
  #endif
  return q;
}
`;
// Keep room hardware under Brookhaven's actual lamp, grain and contact
// uniforms. All other surfaces use the standard site-light hooks installed
// by Property24 on the complete property after this constructor returns.
function finish(name,params,kind,source){
  let m;
  if(kind==='room'){
    const {vertexShader,fragmentShader,uniforms}=source;
    m=new T.ShaderMaterial({uniforms:{...uniforms,close26:{value:params}},
      vertexShader:header+vertexShader.replace('vec4(position,1.)','vec4(finishPoint26(position),1.)'),
      fragmentShader});
  }else{
    const leaf=kind==='leaf';
    m=leaf?new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}):
      new T.MeshPhongMaterial({vertexColors:true,specular:kind==='metal'?0x79736a:0x262322,
        shininess:kind==='metal'?41:16});
    if(leaf)m.defines={...m.defines,BREEZE26:1};
    m.onBeforeCompile=shader=>{
      shader.uniforms.close26={value:params};
      shader.vertexShader=header+shader.vertexShader.replace('#include <begin_vertex>',
        'vec3 transformed = finishPoint26(position);');
    };
    m.customProgramCacheKey=()=>'finish26-v1';
  }
  m.name=name;
  return m;
}

export class Detail26{
  constructor(id,group,compact=false){
    this.id=id;this.compact=compact;
    this.stats={draws:0,triangles:0,full:0,groups:0,total:0};
    this.batches=[];
    this.eye=new T.Vector3();
    this.frames=new Map();
    // Work only in the site's tangent frame. Parentage above the
    // property changes during a visit and the lift and door move below
    // it. Never use a prior render's matrixWorld or an individual eye.
    const eyeOf=owner=>{
      if(!this.frames.has(owner)){
        const chain=[];
        for(let o=owner;o!==group;o=o.parent)chain.unshift(o);
        this.frames.set(owner,{chain,eye:new T.Vector3(),inverse:new T.Quaternion()});
      }
      return this.frames.get(owner).eye;
    };
    const add=(owner,label,width,kind,draw,source=null)=>{
      if(!owner)throw Error('Missing property fitting anchor '+label);
      const tool=new Chisel26(compact,width);
      draw(tool);
      if(!tool.count)return;
      const params=new T.Vector3(),name='Finish 26 · '+label;
      const material=finish(name,params,kind,source);
      const mesh=tool.mesh(name,material,kind==='room');
      mesh.layers.disableAll();
      owner.add(mesh);
      const triangles=mesh.geometry.index.count/3;
      const bands=tool.bands;
      this.batches.push({mesh,bands,width:bands[0].width/2000,params,triangles,source,eye:eyeOf(owner),active:false});
      this.stats.groups++;this.stats.total+=triangles;
    };
    if(id==='homestead'){
      court26(group,add);house26(group,add);
    }else hotel26(group,add);
    gardens26(id,group,add);
    this.surfaces=surfaces26(id,group,{compact,eyeOf});
  }
  update(eyeLocal,seconds,pixelsPerRadian){
    const {eye,stats}=this;
    eye.set(eyeLocal?.x??eyeLocal?.[0],eyeLocal?.y??eyeLocal?.[1],eyeLocal?.z??eyeLocal?.[2]);
    if(!Number.isFinite(eye.x+eye.y+eye.z))eye.set(1e6,1e6,1e6);
    const pix=Number.isFinite(pixelsPerRadian)&&pixelsPerRadian>0?pixelsPerRadian:650;
    const focal=Math.min(this.compact?820:1480,Math.max(360,pix));
    const phase=(Number.isFinite(seconds)?seconds:0)*1.22%(2*Math.PI);
    for(const frame of this.frames.values()){
      const p=frame.eye.copy(eye);
      for(const o of frame.chain)p.sub(o.position).applyQuaternion(frame.inverse.copy(o.quaternion).invert()).divide(o.scale);
    }
    stats.draws=stats.triangles=stats.full=0;
    for(const b of this.batches){
      const {mesh,width,params,source,bands}=b;
      // Use the closest point, including at the ends of long rails and
      // gutters. Taper from full width at 1 px to zero at 0.44 px. The
      // two scheduling thresholds are *outside* this visible band, so a
      // reversal at the boundary does not change either eye's result.
      const d=mesh.geometry.boundingBox.distanceToPoint(b.eye);
      const pixels=focal/Math.max(.05,d),px=pixels*width;
      const u=Math.max(0,Math.min(1,(px-.44)/.56));
      params.set(u*u*(3-2*u),phase,pixels/2000);
      if(source?.color)mesh.material.color.copy(source.color);
      const active=px>(b.active?.34:.42);
      if(active!==b.active){
        b.active=active;
        if(active)mesh.layers.set(0);else{
          mesh.layers.disableAll();mesh.geometry.setDrawRange(0,0);
        }
      }
      if(!active)continue;
      // Retain a stroke on the way out until it passes the lower gate.
      const previous=mesh.geometry.drawRange.count;
      let n=0;
      for(const band of bands){
        if(band.width*params.z<=(band.count<=previous?.34:.42))break;
        n=band.count;
      }
      mesh.geometry.setDrawRange(0,n);
      stats.draws++;stats.triangles+=n/3;
      if(bands.at(-1).width*params.z>=1)stats.full++;
    }
    return stats;
  }
  dispose(){
    this.surfaces.dispose();
    for(const {mesh} of this.batches){
      mesh.removeFromParent();
      mesh.geometry.dispose();mesh.material.dispose();
    }
    this.batches.length=0;this.frames.clear();
    for(const k in this.stats)this.stats[k]=0;
  }
}
