// The Web 21 pressure envelope opened along two meridians. Each viewport
// joins a cut in the exterior to a cut in the liner, with a flared reveal,
// metal retainers and dark elastomer seals. No drawn backdrop or depth mask.
// The same sites remain visible from the seats and the lock. MIT.
import * as T from 'three';
import {Batch23,palette as p,X,Y,Z,H,sides,plus,ellipse,around,
  METAL,CLOTH,OUT,ALLOY,LAMP,GUIDE,STATUS,ASSEMBLY} from './quarters23-material.js';
const {PI,sin,cos,min,max,abs}=Math;
const back=-2.105,front=2.085,tail=-5.845,door=.96;
const polar=.255,opening=.334;
const lin=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
const arc=[...lin(-PI/2,polar-opening,8).slice(0,-1),
  ...lin(polar-opening,polar+opening,6),...lin(polar+opening,PI/2,6).slice(1)];
const mainPorts=[[-.81,.436],[.211,.436],[1.503,.321]],annexPorts=[[-4.713,.525],[-3.23,.525]];
export const windows23=Object.freeze([...mainPorts,...annexPorts].map(([x,w])=>
  Object.freeze({x,y:1.43,halfWidth:w*.70,annex:x<back})));

function radius(x,inner,lab){
  const low=lab?tail:back,high=lab?back:front;
  const clearance=min(high-x,x-low);
  const f=min(1,max(0,clearance/.655));
  if(inner)return 1.207+f*.102;
  return 1.337+f*(.104+.047*cos(x*5*PI));
}
const radial=(x,a,r,s)=>[x,H+r*sin(a),s*r*cos(a)];
const sideAt=(lab,inner,s)=>(x,a,d=0)=>radial(x,a,radius(x,inner,lab)+d,s);

function port(a,s,lab,x,w){
  const out=sideAt(lab,false,s),lin=sideAt(lab,true,s);
  // Machine the outer rings to a common radius across the soft ridges.
  const seat=(x,t,d)=>radial(x,t,1.48+d,s);
  const square=f=>{
    const edge=[];
    for(let i=0;i<6;i++)edge.push(f(x+w*(i/3-1),polar-opening));
    for(let i=0;i<6;i++)edge.push(f(x+w,polar+opening*(i/3-1)));
    for(let i=0;i<6;i++)edge.push(f(x+w*(1-i/3),polar+opening));
    for(let i=0;i<6;i++)edge.push(f(x-w,polar+opening*(1-i/3)));
    return edge;
  };
  const ring=(f,k,d)=>around(24,t=>{
    t-=3*PI/4;
    return f(x+k*w*cos(t),polar+k*opening*sin(t),d);
  });
  let last=square(out);
  const band=(next,color,kind)=>{a.band(last,next,color,kind);last=next};
  band(ring(out,.967,0),p.ivory,OUT);
  band(ring(seat,.931,.033),p.slate,ALLOY);
  band(ring(seat,.822,.035),p.steel,ALLOY);
  band(ring(seat,.757,.008),p.black,OUT);
  band(ring(lin,.71,.031),p.blue,METAL);
  band(ring(lin,.716,-.014),p.seal);
  band(ring(lin,.752,-.019),p.chrome,METAL);
  band(ring(lin,.88,-.049),p.ivory);
  band(ring(lin,.915,-.046),p.brass,METAL);
  band(ring(lin,.974,0),p.steel,METAL);
  band(square(lin),p.pearl,CLOTH);
  // A fine witness at the sill gives the eye the plane of the clear pane.
  const strip=(d,k)=>around(7,(t,i)=>lin(x+w*k*sin(.09*(i-3)),polar-opening*.715*cos(.09*(i-3)),d));
  a.band(strip(.004,.72),strip(.011,.72),p.ice,GUIDE,false);
}

function barrel(a,lab){
  const ports=lab?annexPorts:mainPorts;
  const x=lab?[tail,-5.66,-5.55,-5.45,-5.31,-4.07,-3.93,-2.63,-2.52,-2.39,-2.25,back]:
    [back,-1.933,-1.752,-1.649,-1.47,-1.342,-.295,-.251,.777,.907,1.02,1.094,1.855,2,front];
  for(const [c,w] of ports)x.push(...lin(c-w,c+w,6));
  x.sort((a,b)=>a-b);
  for(const s of sides){
    for(const inner of [false,true]){
      const point=sideAt(lab,inner,s);
      for(let i=1;i<x.length;i++){
        const m=(x[i-1]+x[i])/2;
        const port=ports.some(([c,w])=>abs(m-c)<w);
        const band=lab?(m> -5.45&&m< -5.31)||(m> -2.63&&m< -2.52):
          (m> -1.47&&m< -1.342)||(m>.907&&m<1.02);
        const copper=lab?m< -5.66||m> -2.25:m>1.855||m< -1.752;
        const hull=band?p.slate:copper?p.rust:p.ivory;
        for(let j=1;j<arc.length;j++){
          if(port&&j>8&&j<=14)continue;
          const low=arc[j-1],high=arc[j];
          const shade=j<=6?p.slate:j>16?p.ivory:p.pearl;
          a.face([point(x[i-1],low),point(x[i],low),point(x[i],high),point(x[i-1],high)],
            inner?shade:hull,inner?CLOTH:band?ALLOY:OUT);
        }
      }
    }
    for(const [c,w] of ports)port(a,s,lab,c,w);
  }
}

// A flat deck, with a centre service duct, brass scuff strips and removable
// traction tiles. No steps between rooms, including across the centre seal.
function deck(a,start,end){
  const L=end-start,m=(start+end)/2,tiles=Math.ceil(L/.535),len=L/tiles;
  a.block([m,-.032,0],[L,.051,1.265],p.seal);
  for(let i=0;i<tiles;i++){
    const x=start+len*(i+.5);
    a.block([x,-.003,0],[len-.008,.006,.878],i%2?p.slate:p.blue);
    for(const s of sides){
      a.block([x,.0007,.399*s],[len*.75,.001,.012],p.steel,METAL);
      for(let j=0;j<4;j++)a.block([x+(j-1.5)*.038,.001,.328*s],[.017,.002,.048],p.black);
    }
  }
  for(const s of sides){
    a.block([m,-.002,.475*s],[L,.008,.046],p.steel,METAL);
    a.block([m,.003,.476*s],[L,.003,.014],p.sun,GUIDE);
    a.block([m,-.001,.56*s],[L,.012,.11],p.seal);
  }
}

function fixtures(a,lab){
  const start=lab?-5.51:-1.768,end=lab?-2.44:.775;
  const mid=(start+end)/2,L=end-start;
  for(const s of sides){
    // Twin ceiling battens and overhead ducts follow the cylinder crown.
    const axes=[X,[0,.841,.541*s],[0,-.541*s,.841]];
    a.block([mid,2.142,.666*s],[L,.106,.224],p.slate,METAL,axes);
    a.block([mid,2.091,.633*s],[L-.045,.024,.114],p.brass,METAL,axes);
    a.block([mid,2.074,.622*s],[L-.094,.014,.091],p.sun,LAMP,axes);
    for(const x of [start+.18,mid,end-.18]){
      a.block([x,2.066,.614*s],[.026,.016,.179],p.chrome,METAL,axes);
      a.tube([x,2.21,.153*s],[x,2.336,.153*s],.022,p.steel);
    }
    a.tube([start,2.219,.153*s],[end,2.219,.153*s],.035,s<0?p.steel:p.brass);
    for(const x of lab?[-5.4,-4,-2.575]:[-1.406,-.302,.787,1.065,1.903]){
      // Internal stiffening hoops are separated from the sight lines.
      const r=radius(x,true,lab);
      const rim=(d,t)=>arc.map(angle=>radial(x+d,angle,r+t,s));
      a.band(rim(-.033,.016),rim(-.033,-.048),p.steel,METAL,false);
      a.band(rim(-.033,-.048),rim(.033,-.048),p.pearl,METAL,false);
      a.band(rim(.033,-.048),rim(.033,.016),p.steel,METAL,false);
    }
    // Ground pads and the same lower radiator as the original survey shell.
    const centre=lab?-4:0;
    for(const sign of sides){
      const x=centre+sign*(lab?1.25:1.42),z=1.105*s;
      a.tube([x,-.775,z],[x,-.625,z],.163,p.steel,ALLOY,8,.113);
      a.tube([x,-.637,z],[x,.404,z],.084,p.chrome,ALLOY);
      a.tube([x,-.396,z],[x-sign*.396,.473,z],.042,p.slate,ALLOY);
      a.tube([x,-.36,z],[x,-.296,z],.096,p.orange,OUT);
    }
    a.block([centre,.26,s*1.19],[2.294,.489,.146],p.pearl,OUT);
    for(let j=0;j<6;j++)a.block([centre,.075+.067*j,s*1.268],[2.174,.026,.105],p.steel,ALLOY);
  }
  // Short lock light inside its own pressure zone.
  if(!lab){
    a.block([1.52,2.266,0],[.684,.093,.306],p.slate,METAL);
    a.block([1.52,2.21,0],[.561,.022,.172],p.ice,LAMP);
  }
}

const rimAt=(x,r,s)=>arc.map(k=>radial(x,k,r,s));
// Intersect a ray from the pressure centre with a clipped rectangular
// opening. Frame coordinates and travel are reused by the two split doors.
function gate(x,s,w=.49,low=.001,high=2.067,cut=.156){
  return arc.map(t=>{
    const z=cos(t),y=sin(t),h=y>0?high-H:H-low;
    const r=min(w/max(z,1e-6),h/max(abs(y),1e-6),(w+h-cut)/(z+abs(y)));
    return radial(x,t,r,s);
  });
}

function collar(a,x,face,ext=false){
  const edge=x+face*.079,wall=x+face*.052;
  for(const s of sides){
    const style=ext?ALLOY:METAL,finish=ext?OUT:0;
    const ring=rimAt(wall,1.346,s), bevel=gate(wall,s,.624,-.055,2.162,.193);
    const trim=gate(edge,s,.579,-.034,2.129,.177);
    const seal=gate(edge,s,.526,-.013,2.092,.157);
    const passage=gate(edge,s);
    a.band(ring,bevel,ext?p.slate:p.pearl,finish,false);
    a.band(bevel,trim,p.steel,style,false);
    a.band(trim,seal,ext?p.orange:p.brass,style,false);
    a.band(seal,passage,p.seal,finish,false);
    a.band(passage,gate(x+face*.031,s),p.blue,style,false);
    // The light and handgrip stay clear of the pocket between the two walls.
    a.block([edge+face*.027,1.121,s*.739],[.044,.497,.069],p.orange,style);
    for(const y of [.89,1.352])
      a.block([edge,y,s*.739],[.114,.051,.086],p.slate,style);
    a.block([edge-.014,1.841,s*.536],[.043,.157,.047],p.ice,STATUS);
    for(const y of [.526,.799,1.521])
      a.block([edge+.009,y,s*.57],[.021,.056,.049],p.chrome,style);
  }
}

function flightLock(a){
  // Two pocket doors. The outside face includes an orange flange, the
  // serial, the split inspection port and a four-rung approach.
  for(const f of sides){
    collar(a,door,f);
    collar(a,2.16,f,f>0);
  }
  for(const s of sides){
    a.band(rimAt(front,1.337,s),rimAt(2.215,1.353,s),p.slate,ALLOY,false);
    a.band(rimAt(2.215,1.353,s),rimAt(2.212,1.342,s),p.orange,OUT,false);
    a.tube([2.613,-.432,s*.513],[2.245,.18,s*.513],.043,p.chrome,ALLOY);
    a.tube([2.608,-.4,s*.528],[2.608,.265,s*.528],.026,p.steel,ALLOY);
    a.tube([2.608,.265,s*.528],[2.22,.645,s*.528],.029,p.orange,ALLOY);
  }
  for(let i=0;i<4;i++){
    const x=2.557-i*.11, y=-.39+i*.13;
    a.block([x,y-.025,0],[.145,.05,.943],i?p.steel:p.orange,ALLOY);
    a.block([x+.053,y+.001,0],[.018,.003,.886],p.ivory,OUT);
  }
}

export function wheel23(a,x,y,z,r,ink,kind=METAL){
  a.band(ellipse([x,y,z],Z,Y,r,r,24),ellipse([x,y,z],Z,Y,r*.861,r*.861,24),ink,kind);
  for(let i=0;i<6;i++){
    const t=i*PI/3,u=[0,sin(t),cos(t)],v=[0,cos(t),-sin(t)];
    a.block(plus([x,y,z],u,.497*r),[.011,.825*r,.091*r],ink,kind,[X,u,v]);
  }
  a.tube([x-.008,y,z],[x+.008,y,z],r*.218,ink,kind);
}

export function leaf23(x,s,outer){
  const a=new Batch23();
  for(const f of sides){
    const u=x+f*.024,ext=f===1&&outer,style=ext?ALLOY:METAL;
    const face=pairs=>pairs.map(([z,y])=>[u,y,z*s]);
    const hole=lin(-PI/2,PI/2,12).map(t=>[.207*cos(t),1.47+.207*sin(t)]);
    const trim=lin(-PI/2,PI/2,12).map(t=>[.252*cos(t),1.47+.252*sin(t)]);
    // Two half-circles meet in the closed position.
    const edge=hole.map(([,y])=>[.513,y]);
    a.band(face(hole),face(edge),p.ivory,ext?OUT:0,false);
    a.band(face(hole),face(hole).map(v=>[x,v[1],v[2]]),p.black,style,false);
    const rim=face(hole).map(v=>plus(v,X,.008*f));
    a.band(rim,face(trim).map(v=>plus(v,X,.008*f)),p.steel,style,false);
    a.band(rim,face(hole),p.chrome,style,false);
    a.face(face([[0,0],[.284,0],[.513,.218],[.513,1.263],[0,1.263]]),p.ivory,ext?OUT:0);
    a.face(face([[0,1.677],[.513,1.677],[.513,1.91],[.322,2.094],[0,2.094]]),p.ivory,ext?OUT:0);
    a.block([u+f*.01,.85,.367*s],[.021,.31,.069],p.orange,style);
    a.block([u+f*.007,1.821,.244*s],[.012,.031,.316],p.ice,STATUS);
    a.block([u+f*.005,.633,.166*s],[.011,.026,.289],p.blue,style);
    a.block([u+f*.005,1.126,.166*s],[.011,.026,.289],p.blue,style);
    // Number 01. The zero is an open ring on the viewer's left.
    if(f===s){
      const c=[u+f*.003,.415,s*.143];
      a.band(ellipse(c,Z,Y,.071,.103,12),ellipse(c,Z,Y,.043,.078,12),p.slate,style);
    }else{
      a.block([u+f*.003,.415,s*.083],[.007,.206,.03],p.slate,style);
      a.block([u+f*.003,.505,s*.061],[.007,.025,.038],p.slate,style);
    }
  }
  for(const [l,h] of [[0,1.263],[1.677,2.094]]){
    a.block([x,(h+l)/2,s*.004],[.052,h-l,.008],p.seal);
  }
  return a;
}

function rear(a){
  // The removable blind closes an already flanged opening. The two decks
  // overlap the seal, so the later annexe uses the existing walking plane.
  collar(a,back+.042,1);
  for(const s of sides){
    a.band(rimAt(back,1.337,s),rimAt(back+.094,1.346,s),p.slate,ALLOY,false);
    a.band(rimAt(back,1.337,s),rimAt(back,1.198,s),p.slate,ALLOY,false);
    a.band(gate(back+.073,s),gate(back-.013,s),p.black,METAL,false);
  }
}
export function plug23(){
  const a=new Batch23();
  const disc=(x,r)=>ellipse([x,H,0],Z,Y,r,r,40);
  a.plate(disc(back-.021,1.333),disc(back+.022,1.333),p.slate,ALLOY);
  for(const f of sides){
    const xx=back+f*.026,ext=f<0,style=ext?ALLOY:METAL;
    a.face(disc(xx,1.009),p.ivory,ext?OUT:0);
    wheel23(a,xx+f*.011,1.337,0,ext?.453:.28,p.blue,style);
    a.block([xx+f*.009,.819,0],[.018,.23,.61],p.slate,style);
    for(const s of sides){
      a.block([xx+f*.024,.819,.228*s],[.024,.146,.105],p.orange,style);
      a.block([xx+f*.012,.463,.149*s],[.013,.039,.26],p.ice,GUIDE);
    }
  }
  // Recessed deployment gauge and the hand tools retained on either side
  // of the blind. They leave with it when both decks are connected.
  const xx=back+.052;
  a.block([xx,.819,0],[.023,.102,.315],p.black);
  for(let j=0;j<10;j++)a.block([xx+.014,.819,.031*(4.5-j)],[.009,.074,.026],p.ice,ASSEMBLY);
  for(const s of sides){
    const z=.365*s;
    a.block([xx,1.25,z],[.04,.536,.127],p.pine,CLOTH);
    a.block([xx+.041,1.189,z],[.026,.303,.041],p.orange,METAL);
    for(const y of [1.106,1.258])a.block([xx+.057,y,z],[.013,.036,.112],p.blue);
    if(s>0){
      // Socket driver and its captive socket.
      a.tube([xx+.042,1.326,z],[xx+.042,1.447,z],.013,p.chrome);
      a.tube([xx+.042,1.428,z],[xx+.042,1.487,z],.024,p.steel,METAL,6);
    }else{
      a.tube([xx+.041,1.325,z],[xx+.041,1.401,z],.018,p.chrome);
      const c=[xx+.056,1.427,z];
      a.band(ellipse(c,Z,Y,.048,.048,10),ellipse(c,Z,Y,.027,.027,10),p.steel,METAL);
    }
  }
  // Matching serial on the inner face of the second docking station.
  a.band(ellipse([xx,1.794,.074],Z,Y,.053,.081,12),ellipse([xx,1.794,.074],Z,Y,.034,.062,12),p.slate);
  for(const y of [1.724,1.794,1.864])a.block([xx,y,-.065],[.009,.019,.096],p.slate);
  for(const s of sides)a.block([xx,1.794+s*.035,-.065-s*.039],[.009,.058,.018],p.slate);
  return a;
}

function aftPort(a){
  // The laboratory has a larger end window in addition to the side lights.
  for(const s of sides){
    const ring=(x,r)=>arc.map(t=>[x,1.443+r*sin(t),s*r*cos(t)]);
    a.band(rimAt(tail,1.337,s),ring(tail-.039,.709),p.slate,ALLOY,false);
    a.band(ring(tail-.039,.709),ring(tail-.056,.611),p.orange,OUT,false);
    a.band(ring(tail-.056,.611),ring(tail+.051,.547),p.seal,METAL,false);
    a.band(ring(tail+.051,.547),ring(tail+.099,.563),p.chrome,METAL,false);
    a.band(ring(tail+.099,.563),ring(tail+.084,.696),p.ivory,0,false);
    a.band(ring(tail+.084,.696),rimAt(tail,1.207,s),p.pearl,CLOTH,false);
  }
}
export function hull23(a,lab){
  barrel(a,lab);fixtures(a,lab);
  if(lab){
    deck(a,tail+.043,back-.002);aftPort(a);
  }else{
    deck(a,back,2.179);flightLock(a);rear(a);
  }
}

// One transparent draw for all the pressure panes, with no depth write, sky
// texture or screen-space copy. The moving half panes share the measured
// offsets of the shutters. This also keeps both eye rays and CPU picks true.
export function glazing23(leaves,lamp23){
  const a=new Batch23();
  const mobile=leaves.map(({mesh,id,side})=>{
    const start=a.points.length/3;
    const x=id==='outer'?2.16:.96;
    const pane=lin(-PI/2,PI/2,12).map(t=>[x,1.47+.213*sin(t),side*.213*cos(t)]);
    a.face(pane,p.ice);
    return {mesh,start,z:pane.map(v=>v[2]),shift:0};
  });
  function pairs(ports){
    for(const [x,w] of ports)for(const s of sides){
      const point=(u,t)=>radial(u,t,1.355,s);
      const c=point(x,polar);
      const rim=around(24,t=>point(x+w*.76*cos(t),polar+opening*.76*sin(t)));
      for(let i=0;i<rim.length;i++)a.face([c,rim[i],rim[(i+1)%rim.length]],p.ice);
    }
  }
  pairs(mainPorts);
  const mainCount=a.idx.length;
  pairs(annexPorts);
  a.face(ellipse([tail,1.443,0],Z,Y,.604,.604,32),p.ice);
  const mat=new T.ShaderMaterial({
    name:'Homestead · pressure panes',side:T.DoubleSide,transparent:true,
    depthWrite:false,uniforms:{lamp23},
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vPaneN,vPaneEye,vReflection;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vPaneEye=-p.xyz;
        vPaneN=normalMatrix*normal;
        vReflection=reflect(normalize(p.xyz),normalize(vPaneN))*mat3(modelViewMatrix);
        gl_Position=projectionMatrix*p;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float lamp23;
      varying vec3 vPaneN,vPaneEye,vReflection;
      void main(){
        #include <logdepthbuf_fragment>
        float t=clamp(abs(dot(normalize(vPaneN),normalize(vPaneEye))),0.,1.);
        float rim=pow(1.-t,3.);
        float stripe=1.-smoothstep(.0,.047,abs(vReflection.y-.437));
        float rail=stripe*lamp23;
        gl_FragColor=vec4(mix(vec3(.09,.19,.22),vec3(1.,.79,.48),rail),
          .018+.134*rim+.055*rail);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  mat.forceSinglePass=true;
  const mesh=a.mesh('Pressure glazing',mat),g=mesh.geometry,pos=g.attributes.position;
  pos.setUsage(T.DynamicDrawUsage);
  g.boundingSphere.radius+=.5;
  function update(expanded){
    g.setDrawRange(0,expanded?g.index.count:mainCount);
    for(const pane of mobile){
      const shift=pane.mesh.position.z;
      if(pane.shift===shift)continue;
      pane.shift=shift;
      for(let i=0;i<pane.z.length;i++)pos.setZ(pane.start+i,pane.z[i]+shift);
      pos.needsUpdate=true;
    }
  }
  update(false);
  return {mesh,update};
}

// Stamp only the compact pressure body and feet, without furniture, in the
// host's original shade pass. Its local y starts at ground, not at the deck.
export function shadow23(expanded){
  const a=new Batch23();
  for(const lab of expanded?[true,false]:[false]){
    const c=lab?-4:0;
    const left=lab?tail:back,right=lab?back:2.226;
    a.tube([left,1.653,0],[right,1.653,0],1.442,p.ivory,OUT,16);
    for(const i of sides)for(const j of sides){
      a.block([c+i*(lab?1.25:1.42),.39,j*1.105],[.226,.78,.226],p.slate);
    }
  }
  a.block([2.39,.244,0],[.484,.444,1.054],p.slate);
  const proxy=new T.Object3D();proxy.geometry=a.geometry();
  return proxy;
}
