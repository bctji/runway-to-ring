// Illuminated enamel and glazing for the Ring Line. Geometry stays in a
// small tangent frame, even when the whole structure moves to an indoor pass.
import * as T from 'three';
import {fontStack,revision} from './i18n/registry.js';
import {RING_LIGHT} from './ring-light.js';
import {stops26} from './line26-plan.js';
import {lineWords26} from './line26-words.js';

export const colors={
  carbon:0x142b35,steel:0x436073,blue:0x286273,ink:0x0e202c,aluminum:0xc0d0d3,
  gold:0xffb958,cream:0xffefd0,teal:0x82f7dd,porcelain:0xf1e7d8,oak:0xe2a96d,
  stone:0x879fa7,cloth:0x24767b,light:0xfef4d9
};
export const metal=1,timber=2,tile=3,glass=4,sign=5,cloth=6,rubber=7;
const vertexShader=/* glsl */`
  ${RING_LIGHT}
  attribute vec3 aRGB;
  attribute vec2 aLayer;
  uniform vec3 uAt;
  uniform mat3 uAxes;
  varying vec3 vBase,vRoom,vRay,vN;
  varying vec2 vSurface,vUV;
  varying float vDay;
  void main(){
    vec3 ring=uAt+uAxes*position;
    vN=uAxes*normal;
    vDay=sunReach(ring,EDGE);
    vRoom=position;
    vRay=uEye-ring;
    vBase=aRGB;
    vSurface=aLayer;
    vUV=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;
const fragmentShader=/* glsl */`
  uniform vec3 uSun,uSunLight,uEarthLight,uLamp;
  uniform float uInterior;
  uniform sampler2D uPrint;
  varying vec3 vBase,vRoom,vRay,vN;
  varying vec2 vSurface,vUV;
  varying float vDay;
  void main(){
    vec3 p=vRoom,n=normalize(vN)*(gl_FrontFacing?1.:-1.),view=normalize(vRay);
    float f=pow(clamp(1.-abs(dot(view,n)),0.,1.),3.);
    float kind=vSurface.x;
    vec3 sun=uSunLight*(vDay*max(0.,dot(n,uSun)));
    float ceiling=smoothstep(.27,2.7,p.y);
    vec3 fill=1.7*uLamp+.58*uEarthLight+vec3(.135,.157,.19);
    fill+=uInterior*(.6+.4*ceiling)*vec3(.49,.395,.31);
    float nearDetail=1.-smoothstep(6.,28.,length(vRay));
    vec3 base=vBase;
    if(kind>1.5&&kind<2.5){
      float u=dot(p,vec3(.17,1.1,2.57));
      base*=1.+nearDetail*(.083*sin(u*32.+sin(7.*u))+.046*sin(u*66.));
    }else if(kind>2.5&&kind<3.5){
      vec2 uv=(p.xz+vec2(.375,.18))/vec2(.75,.58);
      vec2 gap=min(fract(uv),1.-fract(uv));
      vec2 edge=smoothstep(vec2(0.),vec2(.012)+fwidth(uv),gap);
      float speck=fract(dot(floor(uv),vec2(.717,.683)))-.5;
      base*=1.-nearDetail*(.34*(1.-edge.x*edge.y)+.12*speck);
      fill+=vec3(.24,.16,.07)*exp(-2.6*abs(abs(p.z)-2.5));
      base*=.76+.24*smoothstep(0.,.75,abs(abs(p.z)-2.05));
    }else if(kind>5.5){
      float weave=sin(p.x*350.)*sin((p.y+p.z)*407.);
      float grooves=smoothstep(.42,.5,abs(fract(p.z*9.)-.5));
      base*=1.+nearDetail*(kind<6.5?.12*weave:-.14*grooves);
    }
    vec3 rgb=base*(fill+sun*(1.-.52*uInterior)+vSurface.y);
    float alpha=1.;
    if(kind>.5&&kind<1.5){
      float glint=pow(max(0.,dot(reflect(-uSun,n),view)),36.);
      rgb+=.28*uSunLight*vDay*glint+vec3(.078,.095,.121)*f;
    }else if(kind>3.5&&kind<4.5){
      // Keep deliberate, clear sight lines while restrained edge reflections
      // and a band of frit low on the moving doors reveal the glass.
      float band=(1.-smoothstep(.016,.022,abs(p.y-.94)))*
        (1.-smoothstep(.12,.24,abs(fract(p.x*8.)-.5)));
      rgb=vec3(.135,.33,.42)+.27*sun+vec3(.48,.41,.38)*f+.42*band;
      alpha=.041+.26*f+.42*band;
    }else if(kind>4.5&&kind<5.5){
      rgb=texture2D(uPrint,vUV).rgb*(1.42+.14*uSunLight.x);
    }
    float haze=.83*smoothstep(290.,4900.,length(vRay));
    rgb=mix(rgb,vec3(.17,.225,.29)*(.38+.62*uSunLight.r),haze);
    gl_FragColor=vec4(rgb,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const vec=(...a)=>new T.Vector3(...a);
function globe(g,x,y,r,accent){
  g.save();g.translate(x,y);g.rotate(-.32);
  g.lineWidth=r*.062;g.strokeStyle=accent;
  g.beginPath();g.arc(0,0,r,0,2*Math.PI);g.fillStyle='#184d5d';g.fill();g.stroke();
  g.beginPath();g.ellipse(0,0,r*.48,r,0,0,2*Math.PI);g.stroke();
  for(const d of [-.48,0,.48]){
    g.beginPath();g.ellipse(0,d*r,r*Math.sqrt(1-d*d),r*.117,0,0,Math.PI);g.stroke();
  }
  g.strokeStyle='#fff1ca';g.lineWidth=r*.084;
  g.beginPath();g.ellipse(0,0,r*1.49,r*.33,0,-.88,Math.PI+.88);g.stroke();
  g.fillStyle='#fff9e8';g.beginPath();g.arc(r*1.43,-.1*r,r*.129,0,2*Math.PI);g.fill();
  g.restore();
}
function drawPrint(g,b,stage,to,car){
  const w=lineWords26(),accent=b.color;
  const bg=g.createLinearGradient(0,0,0,192);
  bg.addColorStop(0,'#143c48');bg.addColorStop(1,'#071821');
  g.fillStyle=bg;g.fillRect(0,0,1024,192);
  const text=(s,x,y,h,color,max,weight=700)=>{
    g.font=weight+' '+h+'px '+fontStack('"Segoe UI",Arial,sans-serif');
    g.fillStyle=color;g.textBaseline='middle';g.fillText(s,x,y,max);
  };
  const index=stops26.indexOf(b)+1;
  globe(g,92,94,48,accent);
  g.fillStyle=accent;g.fillRect(0,184,1024,8);
  if(car===null){
    text(w.line.toUpperCase(),202,43,41,accent,604);
    text(w[b.id],197,121,95,'#fff6de',606);
    g.fillStyle='#50727c';g.fillRect(828,31,3,125);
    text('0'+index,861,102,101,accent,134);
  }else{
    const idle=stage==='idle',top=idle?w.line:w[stage],title=idle?w.inside:w[to];
    text(top.toUpperCase(),195,44,44,accent,766);
    text(title,192,126,77,'#fff8e8',780);
  }
}

export class Paint26{
  constructor(light,interior=false,signage=false){
    this.at=vec();
    this.axes=new T.Matrix3();
    if(signage&&typeof document!=='undefined'){
      const c=document.createElement('canvas');
      c.width=1024;c.height=192;this.pen=c.getContext('2d');
      if(this.pen){
        this.print=new T.CanvasTexture(c);
        this.print.colorSpace=T.SRGBColorSpace;
        this.print.anisotropy=4;
      }
    }
    const uniforms={...light,uPrint:{value:this.print??null},uAt:{value:this.at},
      uAxes:{value:this.axes},uInterior:{value:interior?1:0}};
    const args={uniforms,vertexShader,fragmentShader,side:T.DoubleSide};
    this.opaque=new T.ShaderMaterial(args);
    this.clear=new T.ShaderMaterial({...args,transparent:true,depthWrite:false,forceSinglePass:true});
  }
  words(b,stage='idle',to=b.id,car=null){
    const key=[b.id,stage,to,revision()].join('-');
    if(this.key===key||!this.pen)return;
    this.key=key;
    drawPrint(this.pen,b,stage,to,car);
    this.print.needsUpdate=true;
  }
  frame(m){
    this.at.setFromMatrixPosition(m);
    this.axes.setFromMatrix4(m);
  }
  dispose(){this.print?.dispose();this.opaque.dispose();this.clear.dispose();}
}

const faces=[[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3]];
const rgb=new Map();
export class Trim26{
  position=[];color=[];uv=[];layers=[];index=[];
  panel(a,b,c,d,hex,kind=0,glow=0){
    if(!rgb.has(hex))rgb.set(hex,new T.Color(hex).toArray());
    const i=this.position.length/3,col=rgb.get(hex);
    for(const p of [a,b,c,d]){
      this.position.push(...p);this.color.push(...col);this.layers.push(kind,glow);
    }
    this.uv.push(0,0,1,0,1,1,0,1);
    this.index.push(i,i+1,i+2,i,i+2,i+3);
  }
  block(p,X,Y,Z,...material){
    const corners=[];
    for(const k of [-1,1])for(const j of [-1,1])for(const i of [-1,1])
      corners.push(p.clone().addScaledVector(X,i).addScaledVector(Y,j).addScaledVector(Z,k).toArray());
    for(const face of faces)this.panel(...face.map(i=>corners[i]),...material);
  }
  box(x,y,z,l,h,w,...material){
    this.block(vec(x,y,z),vec(l/2,0,0),vec(0,h/2,0),vec(0,0,w/2),...material);
  }
  beam(a,b,width,depth,...material){
    const p=vec(...a),X=vec(...b).sub(p).multiplyScalar(.5);
    const Y=(Math.abs(X.y)<.9*X.length()?vec(0,1,0):vec(0,0,1)).cross(X).setLength(width/2);
    const Z=X.clone().cross(Y).setLength(depth/2);
    this.block(p.add(X),X,Y,Z,...material);
  }
  board(x,y,z,w,face){
    const a=w/2*face,h=w*192/2048;
    this.panel([x-a,y-h,z],[x+a,y-h,z],[x+a,y+h,z],[x-a,y+h,z],0xffffff,sign);
  }
  mesh(material,name){
    const g=new T.BufferGeometry();
    for(const [id,data,n] of [['position',this.position,3],['aRGB',this.color,3],
      ['aLayer',this.layers,2],['uv',this.uv,2]])g.setAttribute(id,new T.Float32BufferAttribute(data,n));
    g.setIndex(this.index);g.computeVertexNormals();g.computeBoundingSphere();
    const m=new T.Mesh(g,material);m.name='line26.'+name;
    return m;
  }
}
