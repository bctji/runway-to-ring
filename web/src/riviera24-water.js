// Riviera · shallow walk-in, deep mosaic and a moving free surface.
// The wave field is shared by the pool bed and surface, in local metres.
// Both eyes see the same geometry and get their own specular directions.
import {T,tex24,rng24,tau} from './riviera24-kit.js';
import {pool24 as P,poolGrade24,swimRiviera24} from './riviera24-plan.js';
const {sin,cos,floor,min,max,sqrt}=Math;
function waves(){
  const n=192,r=rng24(192737),a=new Uint8ClampedArray(n*n*4);
  const f=9,p=Array.from({length:f*f},()=>[.13+.74*r(),.13+.74*r()]);
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k+=4){
    const u=i/n,v=j/n,s=u*tau,t=v*tau;
    const x=u*f+.192*sin(t*2+sin(s*3))+.067*sin(7*t+s);
    const z=v*f+.252*sin(s*3+cos(t*2))+.071*sin(6*s-t);
    let nearest=8,next=8;
    for(let y=floor(z)-1;y<=floor(z)+1;y++)for(let b=floor(x)-1;b<=floor(x)+1;b++){
      const [dx,dz]=p[(y+f)%f*f+(b+f)%f],d=(x-b-dx)**2+(z-y-dz)**2;
      if(d<nearest){next=nearest;nearest=d}else next=min(next,d);
    }
    a[k]=127+45*sin(s*3+t*2+.451*cos(t*3))+22*cos(7*s+6*t)+13*sin(14*t+s*7)+7*cos(27*s-21*t);
    a[k+1]=127+44*cos(t*4-s+sin(t*3+s))+21*sin(t*9+s*5)+11*cos(17*s+11*t)+7*sin(21*s+28*t);
    a[k+2]=255*max(0,1-6.97*(sqrt(next)-sqrt(nearest)))**2;
    a[k+3]=127+60*sin(3*s+2*t)+38*cos(4*t-s)+12*sin(9*t+5*s);
  }
  return tex24(a,n,{linear:true});
}
const vertex=`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 local,viewRay;
uniform float time24;
uniform vec3 swimmer24;
void main(){
  vec3 p=position;
  #ifdef FREE_SURFACE
   float w=smoothstep(.0,.84,-1.76-p.z);
   float radius=length(p.xz-swimmer24.xy);
   float wake=swimmer24.z*.015*exp(-radius*.786)*sin(radius*9.67-time24*4.04);
   p.y+=w*(wake+.0142*sin(dot(p.xz,vec2(2.82,1.58))+time24*1.56)
          +.0105*cos(dot(p.xz,vec2(.94,-4.4))-time24*1.83)
          +.0049*sin(p.x*6.423+time24*2.17));
  #endif
  vec4 mv=modelViewMatrix*vec4(p,1.);
  viewRay=(-mv.xyz)*mat3(modelViewMatrix);
  local=p;
  gl_Position=projectionMatrix*mv;
  #include <logdepthbuf_vertex>
}`;
const header=`
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 local,viewRay;
uniform sampler2D ripple24;
uniform float time24;
float grout24(vec2 p){
  vec2 tile=p*6.25;
  vec2 edge=abs(fract(tile)-.5);
  vec2 w=clamp(fwidth(tile)*.512,vec2(.008),vec2(.47));
  vec2 line=smoothstep(vec2(.468)-w,vec2(.494)+w,edge);
  return max(line.x,line.y)*(1.-smoothstep(.16,.47,max(w.x,w.y)));
}
float inlay24(vec2 p){
  vec2 v=(p-vec2(4.25,-9.46))*vec2(.552,.83);
  float d=length(v);
  float roundel=1.-smoothstep(.018,.057,abs(d-1.));
  vec2 t=v/max(d,.0001);
  float c=t.x*t.x-t.y*t.y;
  float w=abs(2.*c*c-1.);
  float star=1.-smoothstep(.117,.151,d-.62*w*w*w*w*w);
  return max(star,roundel);
}
`;
const end=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const bottom=header+`
void main(){
  #include <logdepthbuf_fragment>
  vec2 p=local.xz;
  float depth=clamp((-.122-local.y)/1.8,0.,1.);
  vec4 a=texture2D(ripple24,p*.258+vec2(.022,-.031)*time24);
  vec2 q=p+(.022+.042*depth)*(a.rg-.5);
  vec3 base=mix(vec3(.211,.704,.651),vec3(.018,.288,.351),sqrt(depth));
  base=mix(base,vec3(.699,.827,.754),inlay24(q)*.46);
  base=mix(base,vec3(.45,.77,.744),(.167-.108*depth)*grout24(q));
  base+=a.b*(.032+.132*depth)*vec3(.56,.92,1.);
  gl_FragColor=vec4(base,1.);
`+end;
const free=header+`
uniform vec3 sun24;
uniform vec3 swimmer24;
uniform vec4 edges24;
uniform vec2 depth24;
// A reflected ray rises into the planted band, a glass flank or the
// open sky. This angular colour field needs no second view or cube map.
vec3 panorama24(vec3 r,float light){
  float h=clamp(r.y,.0,1.);
  float x=(r.x<0.?300.:700.)/max(abs(r.x),.023);
  vec2 yz=vec2(4928.-x*h,x*r.z);
  float wall=5000.-length(yz);
  float flank=smoothstep(-33.,30.,wall)*(1.-smoothstep(319.,414.,wall));
  float open=smoothstep(300.,442.,wall);
  float line=.5+.5*sin(68.*h+12.*r.z+5.*light);
  vec3 district=mix(vec3(.044,.188,.18),vec3(.494,.744,.684),light);
  vec3 flankTint=mix(vec3(.095,.231,.351),vec3(.798,.884,.926),.63*line+.32*light);
  vec3 haze=mix(vec3(.411,.727,.905),vec3(.081,.174,.349),smoothstep(.24,.94,h));
  vec3 reflection=mix(mix(district,haze,open),flankTint,flank);
  return reflection+vec3(.178,.241,.228)*(1.-smoothstep(.016,.151,h));
}
void main(){
  #include <logdepthbuf_fragment>
  vec2 p=local.xz;
  float d=smoothstep(.0,.43,edges24.w-.313-p.y);
  // Two filtered samples carry surface slopes, small caustics and grain.
  vec4 a=texture2D(ripple24,p*.293+vec2(-.047,.028)*time24);
  vec2 fine=mat2(.571,.328,-.328,.571)*p+vec2(.027,-.082)*time24;
  vec4 b=texture2D(ripple24,fine+.167*(a.rg-.5));
  vec2 n=(a.rg-.5)*.348+(b.gr-.5)*.208;
  vec2 delta=p-swimmer24.xy;
  float radius=max(.028,length(delta));
  float wake=swimmer24.z*exp(-radius*.876);
  float band=cos(radius*9.67-time24*4.04);
  n-=.164*wake*band*delta/radius;
  vec3 N=normalize(vec3(n.x,1.,n.y));
  vec3 V=normalize(viewRay),R=reflect(-V,N);
  // Snell refraction against the actual sloped entry, bottom and sides.
  // The bed-wall join should bend with a ripple, even at swimming height.
  vec3 D=refract(-V,N,.7504);
  float down=max(.001,-D.y);
  vec2 side=mix(p-edges24.xy,edges24.zw-p,step(vec2(0.),D.xz));
  vec2 span=side/max(abs(D.xz),vec2(.0001));
  float ramp=(local.y-(p.y-edges24.w)*depth24.y)/max(.001,down+D.z*depth24.y);
  float bed=min((local.y+depth24.x)/down,max(.0,ramp));
  float wall=min(span.x,span.y),path=min(wall,bed);
  vec3 hit=local+path*D;
  float cheek=1.-smoothstep(-.027,.035,wall-bed);
  vec2 seam=mix(hit.xz,vec2(mix(hit.z,hit.x,step(span.y,span.x)),hit.y),cheek);
  float deep=smoothstep(.02,1.95,path);
  float undulation=.6*a.a+.4*b.a;
  vec3 pool=mix(vec3(.179,.715,.677),vec3(.006,.329,.39),deep);
  pool*=1.+.29*(undulation-.5)-.23*cheek;
  pool=mix(pool,vec3(.579,.856,.827),.138*grout24(seam)+.514*inlay24(hit.xz)*(1.-cheek));
  float caustic=a.b*(.29+b.g)+b.b*(.11+.47*a.a);
  pool+=vec3(.529,.937,.953)*(.08+.158*deep)*caustic;
  float angle=1.-clamp(dot(V,N),0.,1.);
  float f=.026+.974*angle*angle*angle*angle*angle;
  float glint=max(0.,dot(R,sun24));
  float shine=pow(glint,73.)*.314+pow(glint,323.)*2.25;
  float low=1.-smoothstep(.046,.69,V.y);
  vec3 reflected=panorama24(R,undulation);
  vec3 c=mix(pool,reflected,min(.928,.05+.09*low+.87*f));
  c+=shine*vec3(1.,.907,.642);
  c+=vec3(.66,.967,.988)*(.272*wake*pow(max(0.,band),4.)+.346*f*b.b*undulation);
  float alpha=.533+.191*deep+.114*low+.148*f+.291*shine-.101*undulation;
  gl_FragColor=vec4(c,d*clamp(alpha,.352,.984));
`+end;
export function water24(group,{compact=false,sunDirection=[-31,37,40]}={}){
  const uniforms={ripple24:{value:waves()},time24:{value:0},sun24:{value:new T.Vector3(...sunDirection).normalize()},
    swimmer24:{value:new T.Vector3()},
    edges24:{value:new T.Vector4(P.left,P.far,P.right,P.lip)},
    depth24:{value:new T.Vector2(72-P.bottom,(72-P.bottom)/(P.lip-P.deep))}};
  for(const top of [false,true]){
    const near=top?P.lip-(72-P.water)*(P.lip-P.deep)/(72-P.bottom):P.lip;
    const width=P.right-P.left,depth=near-P.far;
    const segments=compact?58:94;
    const g=new T.PlaneGeometry(width,depth,top?segments:1,top?Math.floor(segments*.62):2);
    g.rotateX(-Math.PI/2);g.translate(P.left+width*.5,0,P.far+depth*.5);
    const pos=g.getAttribute('position');
    for(let i=0;i<pos.count;i++){
      if(!top&&i>=2&&i<4)pos.setZ(i,P.deep);
      pos.setY(i,top?P.water-72:poolGrade24(pos.getZ(i))-72);
    }
    g.computeBoundingSphere();g.boundingSphere.radius+=.06;
    const m=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:top?free:bottom,
      uniforms,defines:top?{FREE_SURFACE:1}:{},transparent:top,depthWrite:!top});
    const mesh=new T.Mesh(g,m);
    mesh.name=top?'Riviera · moving water':'Riviera · pool mosaic';
    if(top)mesh.renderOrder=3;
    group.add(mesh);
  }
  return {update:(t,p,h)=>{
    uniforms.time24.value=t;
    const immersion=p&&Number.isFinite(p.y)?swimRiviera24(p,h):0;
    if(immersion)uniforms.swimmer24.value.set(p.x,p.z,immersion);
    else uniforms.swimmer24.value.set(0,0,0);
  },dispose:()=>uniforms.ripple24.value.dispose()};
}
