// Original profile lofts and articulated parts for scheduled traffic. MIT.
// Lengths in metres. Local FRD coordinates throughout, including attachment points.
import * as THREE from 'three';

export const PI = Math.PI, TAU = PI*2, DEG = PI/180;
export const clamp = x => Math.max(0,Math.min(1,x));
export const mix = (a,b,t) => a+(b-a)*t;
const rgb = new Map();
function linear(color) {
  if (!rgb.has(color)) rgb.set(color, new THREE.Color(color).toArray());
  return rgb.get(color);
}

// All panels and solids in one batch. Share vertices around smooth rings.
// Separate sheets at hard creases, cut lines and changes of paint.
export class Batch15 {
  constructor() {
    this.pos=[]; this.colors=[]; this.index=[]; this.parts=[];
  }
  vertex(p,color) {
    this.pos.push(...p);
    this.colors.push(...linear(color));
    return this.pos.length/3-1;
  }
  quad(a,b,c,d,color) {
    const i=this.vertex(a,color);
    this.vertex(b,color);this.vertex(c,color);this.vertex(d,color);
    this.index.push(i,i+1,i+2,i,i+2,i+3);
  }
  panel(points,color) {
    const n=points.length, start=this.pos.length/3;
    for (const p of points) this.vertex(p,color);
    for(let i=1;i<n-1;i++) this.index.push(start,start+i,start+i+1);
  }
  // Adjacent stations need the same number of points. Either clockwise or
  // anticlockwise around the tube is fine, all materials are double sided.
  sheet(rings,color,loop=true) {
    const n=rings[0].length;
    for(let j=0;j<rings.length;j++) {
      const o=this.pos.length/3;
      for (const p of rings[j]) this.vertex(p,color);
      if(!j)continue;
      for(let k=0;k<(loop?n:n-1);k++){
        const a=o+k,b=o+(k+1)%n;
        this.index.push(a-n,b-n,b, a-n,b,a);
      }
    }
  }
  loft(rows,sides,color,map=(x,y,z)=>[x,y,z],cap=false) {
    const rings=rows.map(([x,ry,rz=ry,mid=0]) => Array.from({length:sides},(_,i)=>{
      const a=TAU*i/sides;
      return map(x,ry*Math.sin(a),mid-rz*Math.cos(a));
    }));
    this.sheet(rings,color);
    if(cap) {
      this.panel(rings[0].slice().reverse(),color);
      this.panel(rings.at(-1),color);
    }
  }
  box(x,y,z,l,w,h,color) {
    const sides=[-1,1].map(s=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([b,c])=>
      [x+s*l/2,y+b*w/2,z+c*h/2]));
    this.sheet(sides,color);
    this.panel(sides[0].slice().reverse(),color);this.panel(sides[1],color);
  }
  rod(a,b,r,color,sides=6) {
    const axis=new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize();
    const u=new THREE.Vector3(Math.abs(axis.x)<.9?1:0,Math.abs(axis.x)<.9?0:1,0);
    u.cross(axis).normalize().multiplyScalar(r);
    const v=new THREE.Vector3().crossVectors(axis,u);
    this.sheet([a,b].map(p=>Array.from({length:sides},(_,i)=>{
      const q=TAU*i/sides;
      return new THREE.Vector3(...p).addScaledVector(u,Math.cos(q)).addScaledVector(v,Math.sin(q)).toArray();
    })),color);
  }
  // Only articulated solids need a mutable copy. A single draw covers all
  // wheels, struts and control surfaces irrespective of bogie count.
  joint(channel,pivot,axis,angle,draw) {
    const start=this.pos.length;
    draw();
    this.parts.push({channel,pivot,axis,angle,start,end:this.pos.length});
  }
  geometry() {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    g.setIndex(this.index);g.computeVertexNormals();g.computeBoundingSphere();
    return g;
  }
}

// Pose from the immutable rest vertices, never by integrating frame deltas.
// Hinge axes use an orthogonal pair (Y,Z), (Z,X) or (X,Y).
export function moveParts15(mesh,rest,joints,state) {
  const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal;
  const xyz=p.array,nrm=n.array,src=rest.attributes.position.array,n0=rest.attributes.normal.array;
  for(const {channel,pivot,axis,angle,start,end} of joints){
    const a=(axis+1)%3,b=(axis+2)%3,r=angle*state[channel],c=Math.cos(r),s=Math.sin(r);
    for(let i=start;i<end;i+=3){
      const u=src[i+a]-pivot[a],v=src[i+b]-pivot[b];
      xyz[i+a]=pivot[a]+u*c-v*s;xyz[i+b]=pivot[b]+u*s+v*c;
      nrm[i+a]=n0[i+a]*c-n0[i+b]*s;nrm[i+b]=n0[i+a]*s+n0[i+b]*c;
    }
  }
  p.needsUpdate=n.needsUpdate=true;
  g.boundingBox=null;
  // Keep a fixed conservative frustum bound for moving gear and flight surfaces.
}

// Physical dimensions agreed with the world model. Height includes deployed
// wheels. Gear Z is down from the centerline to the pavement at rest.
const type=(length,span,height,center,radius,halfDepth,main,track,nose,tyre,axles) =>
  Object.freeze({length,span,height,center,radius,halfDepth,main,track,nose,tyre,axles});
export const FLEET_DIMENSIONS15=Object.freeze({
  regional:type(30,27,9,2.5,1.42,1.43,-1.65,5.6,10.55,.41,1),
  jet:type(39,36,12,3,1.9,1.97,-2.05,7.4,13.7,.54,1),
  heavy:type(64,61,18,4.8,3.1,3.22,-4.25,11.6,22,.68,3),
  transfer:type(33,20,9,2.9,2.85,1.94,-3.8,7.5,10.8,.46,1),
  cargo:type(36,24,11,3.5,3.32,2.55,-3.4,13.6,11.7,.58,2)
});
export function dimensions15(kind) {
  if(!Object.hasOwn(FLEET_DIMENSIONS15,kind))throw new RangeError('Unknown fleet type '+kind);
  return FLEET_DIMENSIONS15[kind];
}
export const sides15=[-1,1];
export function fleetAnchors15(kind) {
  const d=dimensions15(kind), {length:L,span:W,center:H,radius:R,main,track,nose,tyre,axles}=d;
  const cargo=kind==='cargo',transfer=kind==='transfer',regional=kind==='regional';
  const drives=transfer||cargo;
  const gear=[[nose,0,H],...sides15.map(j=>[main,j*track/2,H])];
  const wheels=[];
  for(const [i,[x,y]] of gear.entries()) {
    const count=i?axles:1, r=i?tyre:.72*tyre;
    for(let a=0;a<count;a++) for(const j of sides15)
      wheels.push([x+(a-(count-1)*.5)*2.32*r,y+j*.43*r,H]);
  }
  const pod=regional?[-.298*L,2.32,-.40,.81,3.8]:
    cargo?[-.24*L,6.8,-.30,1.76,16.9]:
    transfer?[-.302*L,2.24,-.28,1.13,9.3]:
    kind==='heavy'?[.058*L,10.65,2.27,1.86,7.5]:[.062*L,6.26,1.38,1.14,4.65];
  const engines=sides15.map(j=>({at:[pod[0],j*pod[1],pod[2]],radius:pod[3],length:pod[4],
    exhaust:[pod[0]-.5*pod[4],j*pod[1],pod[2]],direction:[-1,0,0]}));
  const tipX=L*(cargo?-.34:transfer?-.351:regional?-.168:-.219);
  const tipZ=drives?-.2:-W*.019;
  const nav=sides15.map(j=>[tipX,j*W*.5,tipZ]);
  const hatch=[L*(cargo?.246:transfer?.274:.324),-R,0];
  return {gear,wheels,engines,nav,hatch};
}

// One wing plan for the visual loft and the moving collision profile.
// Rows are span, leading/trailing edge, downward offset and half-depth.
export function wingPlan15(kind){
  const {length:L,span:W,center:H}=dimensions15(kind);
  const tip=fleetAnchors15(kind).nav[1], region=kind==='regional';
  const stations=kind==='transfer'||kind==='cargo'?
    [[.05,.245,-.385,.26,.54],[.40,.085,-.39,.06,.39],[.76,-.12,-.40,0,.23],
     [1,tip[0]/L+.023,tip[0]/L-.043,tip[2],.09]]:
    [[.035,.145,-.154,H*.247,.14*H],[.303,.056,-.143,H*.192,.101*H],
     [.685,region?-.042:-.081,region?-.151:-.191,H*.037,.057*H],
     [1,tip[0]/L+.011,tip[0]/L-.049,tip[2],.044*H]];
  return stations.map(([u,f,a,z,r])=>[u*W/2,f*L,a*L,z,r]);
}
