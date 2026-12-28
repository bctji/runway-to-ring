// Terrain centred on the selected equatorial landing site. The guide flies
// over a sphere, so preserve that datum at the wheels. Elsewhere the local
// relief is scenery only. X west, Y up, Z north, distances in metres. MIT.
import * as THREE from 'three';
import { RM } from './lunar-dynamics19.js';
import { drawing } from './selenography19-paint.js';

const TAU = Math.PI*2, SECTORS = 128, STEP = TAU/SECTORS;
const CLEAR = 25;
const mix = (a,b,t) => a + (b-a)*t;
const ease = t => t*t*(3-2*t);
const fade = (a,b,t) => ease(Math.min(1,Math.max(0,(t-a)/(b-a))));
function noiseTable(rand) {
  const data = new Float32Array(64*64);
  for (let i=0; i<data.length; i++) data[i] = 2*rand()-1;
  return (x,z) => {
    const i = Math.floor(x), j = Math.floor(z), a = (j&63)*64, b = ((j+1)&63)*64;
    const l = i&63, r = (i+1)&63, s = ease(x-i);
    return mix(mix(data[a+l],data[a+r],s),mix(data[b+l],data[b+r],s),ease(z-j));
  };
}

function formation(rand) {
  const noise = noiseTable(rand);
  // Foothills of an old basin rim. Break their outlines with smaller ridges.
  const ridges = [
    [2950,-2350,3900,1350,452], [6350,-1150,2130,2420,560],
    [8700,4240,4700,3380,1220], [1700,3150,3440,1590,300],
    [-4500,2150,2020,3220,740], [-7400,-1980,5200,1700,473],
    [-2470,-4200,2200,2100,760], [-460,940,980,460,68],
  ];
  const scars = [
    [81,-47,24], [-92,52,32], [212,95,76], [-294,-398,176],
    [540,-480,246], [-990,358,373], [1250,880,530], [-3810,-2650,1350],
  ];
  for (let range=56; range<60000; range*=1.82) {
    for (let j=0; j<6; j++) {
      const a = TAU*(j+rand())/6, distance = range*(1+.8*rand());
      scars.push([distance*Math.cos(a),distance*Math.sin(a),distance*(.13+.21*rand())]);
    }
  }
  const craters = scars.map(([x,z,r]) => ({x,z,r,d:Math.hypot(x,z),depth:r*(.12+.17*rand())}));
  const bands = [7,23,81,270,920,3300,11200,39000];
  // Bound the work by culling entire height bands and impact bowls per ring.
  return r => {
    if (r <= CLEAR || r > 92000) return () => 0;
    const near = craters.filter(c => Math.abs(c.d-r)<2*c.r);
    const scales = bands.filter(b => r>.3*b && r<14*b).map(b => ({
      size:b, shift:Math.log(b)*7.139,
      amplitude:fade(.3*b,1.4*b,r)*(1-fade(6*b,14*b,r))*Math.min(b,13200),
    }));
    const blend = fade(CLEAR,61,r)*(1-fade(23000,92000,r));
    return (x,z) => {
      let h = 0;
      for (const {size,shift,amplitude} of scales) {
        const v = noise((x-.71*z)/size+shift,(z+.71*x)/size-.38*shift);
        h += amplitude*(.070*v+.027*(.44-Math.abs(v)));
      }
      if (r>350 && r<16000) {
        const warp = noise(x/386,z/386), ridge = noise(z/1070,x/1070);
        for (const [cx,cz,rx,rz,peak] of ridges) {
          const u = (x-cx)/rx, v = (z-cz)/rz;
          const strength = Math.max(0,1-u*u-v*v+.12*warp+.1*ridge);
          h += peak*strength*strength*(1-.21*Math.abs(ridge));
        }
      }
      for (const {x:cx,z:cz,r:radius,depth} of near) {
        const u = (x-cx)/radius, v = (z-cz)/radius;
        let q = u*u+v*v;
        if (q >= 4) continue;
        q *= 1+.07*noise(6*u,6*v);
        if (q<1) {
          const bowl = radius>280 ? q*q+.25*Math.exp(-24*q) : q;
          h += depth*(1.24*bowl-1);
        } else {
          const d = Math.sqrt(q);
          h += .24*depth*(2-d)*(2-d)/(d*d);
        }
      }
      return blend*Math.max(-.18*r,Math.min(.19*r,h));
    };
  };
}

export function basin19() {
  const rim = formation(drawing(190401));
  // Dense within walking distance, then logarithmic. One stitched cap reaches
  // past the visible limb even 372 km uptrack at 100 km altitude. There is no
  // tile streaming or geometry replacement when the pilot changes time warp.
  const radii = [0];
  for (let r=CLEAR; r<1260000; r*=r<75000 ? 1.066 : 1.047) radii.push(r);
  const count = 1 + (radii.length-1)*SECTORS;
  const positions = new Float32Array(3*count), uv = new Float32Array(2*count);
  const index = new Uint16Array(3*SECTORS*(2*radii.length-3));
  const id = (i,j) => i ? 1 + (i-1)*SECTORS + j%SECTORS : 0;
  let k = 0;
  for (let i=1; i<radii.length; i++) {
    const r = radii[i], profile = rim(r);
    for (let j=0; j<SECTORS; j++) {
      const x = r*Math.cos(j*STEP), z = r*Math.sin(j*STEP), h = profile(x,z);
      // Avoid losing the centimetres under the wheels to a large subtraction.
      const up = Math.sqrt((RM+h)*(RM+h)-r*r);
      const y = (h*(2*RM+h)-r*r)/(RM+up);
      const v = id(i,j);
      positions[3*v] = x;
      positions[3*v+1] = y;
      positions[3*v+2] = z;
      // Offsets from the target meridian, unsplit even at the antimeridian.
      uv[2*v] = -Math.atan2(x,up)/TAU;
      uv[2*v+1] = -Math.asin(z/(RM+h))/Math.PI;
      const a = id(i-1,j), b = id(i-1,j+1), d = id(i,j+1);
      if (i>1) { index[k++] = a; index[k++] = b; index[k++] = d; }
      index[k++] = a; index[k++] = d; index[k++] = v;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions,3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv,2));
  geometry.setIndex(new THREE.BufferAttribute(index,1));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  // Drop stones and contact shading on the actual triangles, not the higher
  // resolution generating function. Interpolate in the two radial edge axes.
  const y = (i,j) => positions[3*id(i,j)+1];
  function heightAt(x,z) {
    const angle = (TAU+Math.atan2(z,x))%TAU, j = Math.floor(angle/STEP), a = angle-j*STEP;
    const d = Math.hypot(x,z), right = d*Math.sin(a)/Math.sin(STEP);
    const spoke = d*Math.sin(STEP-a)/Math.sin(STEP)+right;
    let lo = 0, hi = radii.length-1;
    while (hi-lo>1) {
      const m = (hi+lo)>>1;
      if (radii[m]<spoke) lo = m; else hi = m;
    }
    const outer = (spoke-radii[lo])/(radii[hi]-radii[lo]);
    const farRight = Math.min(outer,right/radii[hi]);
    const nearRight = lo ? (right-farRight*radii[hi])/radii[lo] : 0;
    return (1-outer-nearRight)*y(lo,j) + nearRight*y(lo,j+1)
      + farRight*y(hi,j+1) + (outer-farRight)*y(hi,j);
  }
  return {geometry,heightAt};
}

// Broken blocks collect around larger ejecta, with chips settling nearby.
// A single draw for all the stones. Contact patches follow the fixed solar
// direction at this site and are hidden together with the stones at altitude.
export function outcrop19(heightAt) {
  const rand = drawing(784913), pos=[], tint=[], index=[], shade=[], alpha=[], darkIndex=[];
  function block(x,z,size) {
    if (x*x+z*z<(CLEAR+size)**2) return;
    const y = heightAt(x,z), yaw = rand()*TAU, sides = rand()<.4 ? 5 : 6;
    const high = size*(.58+.76*rand()), wide = .5+.54*rand();
    const dx = (rand()-.5)*size*.67, dz = (rand()-.5)*size*.62;
    const colour = .15+.31*rand(), start = pos.length/3;
    function corner(a,b,c,f) {
      pos.push(x+a,y+b,z+c);
      tint.push(colour*f,colour*f*.973,colour*f*.925);
    }
    for (let j=0; j<sides; j++) {
      const a = yaw+(j+.28*rand())*TAU/sides, r = size*(.68+.49*rand());
      const u = Math.cos(a)*r, v = Math.sin(a)*r*wide, shrink = .47+.44*rand();
      corner(u,-.47*size,v,.47);
      corner(dx+u*shrink,high*(.46+.47*rand()),dz+v*shrink,.8+.22*rand());
      const a0 = start+2*j, b0 = start+2*((j+1)%sides);
      index.push(a0,a0+1,b0, b0,a0+1,b0+1, start+2*sides,b0+1,a0+1);
    }
    corner(dx,high,dz,1.14);
    const base = shade.length/3;
    function shadow(u,v,opacity) {
      shade.push(u,heightAt(u,v)+.012,v);
      alpha.push(0,0,0,opacity);
    }
    shadow(x-.48*high,z+.34*high,.93);
    for (let j=0; j<9; j++) {
      const a = j*TAU/9, t = Math.max(0,-.82*Math.cos(a)+.58*Math.sin(a));
      shadow(x+1.17*size*Math.cos(a)-1.57*high*t,z+size*Math.sin(a)+1.1*high*t,.28);
      darkIndex.push(base,base+1+(j+1)%9,base+1+j);
    }
  }
  for (let i=0; i<178; i++) {
    const a = rand()*TAU, d = 26+rand()**1.5*170, x = Math.cos(a)*d, z = Math.sin(a)*d;
    const r = .13+(.81+d*.006)*rand()**2;
    block(x,z,r);
    const chips = 1+Math.floor(rand()*5);
    for (let j=0; j<chips; j++) {
      const b = rand()*TAU, range = r*(1+5*rand());
      block(x+range*Math.cos(b),z+range*Math.sin(b),r*(.09+.31*rand()));
    }
  }
  function mesh(p,c,idx,mat,n) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(c,n));
    g.setIndex(idx);
    if (n===3) g.computeVertexNormals();
    return new THREE.Mesh(g,mat);
  }
  const group = new THREE.Group();
  group.name = 'Basin rim • breccia';
  group.add(
    mesh(pos,tint,index,new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true}),3),
    mesh(shade,alpha,darkIndex,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,depthWrite:false}),4),
  );
  return group;
}
