import { words20 } from './i18n/canvas20.js';
import { revision } from './i18n/index.js';
// Ring Line, an on-foot scenic ride. These three meshes are only mounted in
// the walk's OpenStage. The glazing is open to the actual rendered city; no
// separate backdrop or second copy of the world is used.
import * as THREE from 'three';
import { CIRCUIT } from './districts.js';
import { RingLine } from './transit-run.js';
import { LINE, rideEye, rideAt } from './transit-plan.js';

const radius=LINE.radius-LINE.eye, interval=CIRCUIT/512;
const graphite=0x192832, steel=0x526775, silver=0xacbac0, linen=0xe5decf, brass=0xf4b86e;
const tones=new Map();
function rgb(hex) {
  if (!tones.has(hex)) tones.set(hex,new THREE.Color(hex));
  return tones.get(hex);
}

// Batched flat-shaded panels. Warm light on the trim, soft falls on the
// undersides, including while the street below passes into night.
class Trim {
  p=[]; color=[]; ix=[];
  panel(a,b,c,d,hex,light=1) {
    const i=this.p.length/3, col=rgb(hex);
    this.p.push(...a,...b,...c,...d);
    for (const p of [a,b,c,d]) {
      const k = light * (p[1] < -3 ? 1 : .87 + .11*p[1]);
      this.color.push(col.r*k,col.g*k,col.b*k);
    }
    this.ix.push(i,i+1,i+2,i,i+2,i+3);
  }
  block(x,y,z,w,h,d,hex) {
    const a=x-w/2,b=x+w/2,c=y-h/2,e=y+h/2,k=z-d/2,j=z+d/2;
    this.panel([a,c,j],[b,c,j],[b,e,j],[a,e,j],hex,.88);
    this.panel([a,c,k],[a,e,k],[b,e,k],[b,c,k],hex,.8);
    this.panel([a,e,k],[a,e,j],[b,e,j],[b,e,k],hex,1.1);
    this.panel([a,c,k],[b,c,k],[b,c,j],[a,c,j],hex,.54);
    this.panel([a,c,k],[a,c,j],[a,e,j],[a,e,k],hex,.64);
    this.panel([b,c,j],[b,c,k],[b,e,k],[b,e,j],hex,.75);
  }
  geometry() {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.color,3));
    return g.setIndex(this.ix);
  }
}
const plain = () => new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
function cabin(colour,direction) {
  const m=new Trim();
  m.block(0,-1.63,0,6.48,.12,3.72,graphite);
  m.block(0,1,0,6.48,.12,3.72,linen);
  for (let q=-9;q<=9;q++) {
    m.block(q*.336,-1.565,0,.327,.018,3.55,0x2b3e48);
    m.block(q*.336,.93,0,.032,.022,3.55,steel);
  }
  for (const i of [-1,1]) {
    // A deep panoramic side light. No centre mullion in the passenger's view.
    const z=i*1.83;
    m.block(0,.816,z,6.46,.342,.11,graphite);
    m.block(0,.663,z*.985,6.46,.033,.105,colour);
    m.block(0,.898,z*.954,6.46,.035,.064,0xffefce);
    m.block(0,-1.386,z,6.46,.49,.115,graphite);
    m.block(0,-1.13,z*.976,6.46,.078,.18,steel);
    m.block(0,-1.087,z*.957,6.46,.018,.16,brass);
    // Brushed sill with inset ventilation and a rubber glazing gasket.
    m.block(0,-1.071,z*.975,6.46,.012,.026,graphite);
    m.block(0,-1.097,z*.915,6.46,.02,.018,linen);
    for(let k=-28;k<=28;k++) m.block(k*.102,-1.072,z*.948,.058,.005,.022,steel);
    m.block(0,.672,z*.944,6.46,.012,.04,silver);
    m.block(0,.863,z*.937,6.46,.014,.028,steel);
    for(let k=-4;k<=4;k++) m.block(k*.66,.865,z*.924,.21,.022,.014,0xffefcf);
    m.block(0,-1.285,z*.964,6.46,.048,.022,colour);
    const x=i*3.16;
    m.block(x,.82,0,.125,.38,3.57,graphite);
    m.block(x,-1.39,0,.12,.47,3.57,graphite);
    m.block(x,-1.145,0,.18,.04,3.57,silver);
    // The posts stop short of each corner, leaving wraparound windows.
    for (const j of [-1,1]) {
      m.block(x,-.32,j*1.79,.18,2.52,.18,steel);
      m.block(x*.99,-.2,j*1.67,.085,2.21,.11,linen);
      m.block(x*.91,-.17,j*1.826,.11,2.06,.09,graphite);
      m.block(x*.91,-.17,j*1.764,.034,2.06,.029,silver);
    }
    // Satin grab rails recessed into the end posts. Open centre glass.
    for(const k of [-1,1]) {
      const x=k*2.73;
      m.block(x,-.19,i*1.61,.041,1.86,.042,silver);
      m.block(x-.008,-.19,i*1.585,.014,1.86,.012,linen);
      for (const h of [-.81,.52]) m.block(x,h,i*1.69,.07,.062,.18,graphite);
    }
    // A narrow bench at the wall-facing side. Keep the view down the line free.
    m.block(i*1.65,-1.34,1.27,2.4,.45,.77,steel);
    m.block(i*1.65,-1.106,1.23,2.47,.17,.77,0x377273);
    m.block(i*1.65,-.83,1.6,2.47,.54,.15,0x2c5b62);
    m.block(i*.4,-.91,1.31,.07,.32,.61,silver);
    m.block(i*2.66,-.11,1.23,.042,2.04,.042,brass);
    m.block(0,.898,i*.67,6.25,.053,.24,0xffecd3);
  }
  m.block(.645*direction,.618,-1.734,1.087,.173,.06,graphite);
  m.block(.645*direction,.535,-1.727,1.083,.009,.045,silver);
  const mesh=new THREE.Mesh(m.geometry(),plain());
  mesh.name='ring-line.cabin';
  return mesh;
}

function paintDestination(g,trip) {
  g.fillStyle='#10212a'; g.fillRect(0,0,1024,128);
  g.textBaseline='middle';
  g.fillStyle=trip.to.color;
  g.beginPath();g.arc(48,64,19,0,Math.PI*2);g.fill();
  g.font='600 39px "Segoe UI",sans-serif';
  words20(g,'fillText','RING  LINE',86,63,238);
  g.fillStyle='#819099';g.fillRect(340,25,2,78);
  g.font='600 64px "Segoe UI",sans-serif';g.fillStyle='#fff8e8';
  words20(g,'fillText',trip.to.name,382,60,604);
}
function sign(trip) {
  if (typeof document==='undefined') return null;
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=128;
  const g=canvas.getContext('2d');
  if (!g) return null;
  paintDestination(g,trip);
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  const board=new THREE.Mesh(new THREE.PlaneGeometry(1.04,.13),new THREE.MeshBasicMaterial({map:texture}));
  let stamp=revision();
  board.onBeforeRender=()=>{
    if(stamp===revision())return;
    paintDestination(g,trip);
    texture.needsUpdate=true;
    stamp=revision();
  };
  board.name='ring-line.destination';
  board.position.set(.645*trip.direction,.618,-1.697);
  return board;
}

// A short section of guideway, curved to the same radius as the course. Its
// physical joins and signal spacing are integral divisors of the circumference.
// A moving rider sees them pass at fixed points even through the zero meridian.
function track() {
  const m=new Trim(), step=interval/4, count=72;
  const at=(s,z,y) => {
    const a=s/LINE.radius,r=radius-y;
    return [r*Math.sin(a),-r*Math.cos(a),z];
  };
  const ribbon=(s,t,z0,z1,y,c) => m.panel(at(s,z0,y),at(t,z0,y),at(t,z1,y),at(s,z1,y),c);
  for (let i=-count;i<=count;i++) {
    const s=i*step,t=s+step;
    ribbon(s,t,-2.38,2.38,-2.21,0x23323b);
    ribbon(s,s+.56,-2.38,2.38,-2.17,0x4f6068);
    for (const side of [-1,1]) {
      const z=side*.95;
      ribbon(s,t,z-.10,z+.10,-2.04,silver);
      ribbon(s,t,side*2.24,side*2.38,-1.92,steel);
      if(i%2===0) ribbon(s,s+3,side*2.24,side*2.38,-1.91,brass);
    }
    if (i%4===0) {
      m.panel(at(s,2.28,-2.2),at(s+.19,2.28,-2.2),at(s+.19,2.28,1.95),at(s,2.28,1.95),steel);
      m.panel(at(s,2.26,1.54),at(s+.19,2.26,1.54),at(s+.19,2.26,1.86),at(s,2.26,1.86),linen);
    }
  }
  const material=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,vertexColors:true,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:`varying vec4 vInk;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vInk=vec4(color,1.-smoothstep(400.,980.,length(p.xyz)));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec4 vInk;
      void main(){
        gl_FragColor=vInk;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new THREE.Mesh(m.geometry(),material);
  mesh.position.y=radius;
  mesh.name='ring-line.track';
  return mesh;
}

export class RingCar {
  constructor(v,trip) {
    this.group=new THREE.Group();
    this.group.name='Ring Line';
    this.group.matrixAutoUpdate=false;
    this.guide=track();
    this.guide.visible=!v.ctx26?.ring?.open?.line26;
    const marker=sign(trip);
    this.group.add(cabin(trip.to.color,trip.direction),this.guide);
    if(marker)this.group.add(marker);
    v.stage.scene.add(this.group);
    this.place(rideAt(trip,0));
  }
  place(p) {
    const [x,y,z]=rideEye(p), c=Math.cos(p.theta), s=Math.sin(p.theta);
    this.group.matrix.set(c,-s,0,x, 0,0,1,y, -s,-c,0,z, 0,0,0,1);
    this.group.matrixWorldNeedsUpdate=true;
    this.guide.rotation.z=-(p.s%interval)/LINE.radius;
  }
  dispose(){
    this.group.parent?.remove(this.group);
    for(const m of this.group.children) {
      m.geometry.dispose();
      m.material.map?.dispose();
      m.material.dispose();
    }
  }
}

export const ringLine=new RingLine((v,trip)=>new RingCar(v,trip));
