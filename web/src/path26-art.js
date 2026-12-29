// One floor ribbon per stop. Coordinates are local to the same tangent
// frame as the visit, so the close pass can borrow the exact mesh. MIT.
import * as T from 'three';
import {RING} from './core.js';
import {PAD} from './visit-plan.js';
import {siteFrame24,sites24} from './site24-plan.js';
import {path26,atPad26} from './path26.js';
import {vertex26,fragment26} from './path26-paint.js';

const R=RING.floor;
const {cos,sin,hypot,ceil,max,min}=Math;
const smooth=t=>(t=max(0,min(1,t)),t*t*(3-2*t));
const unit=(a,b)=>{
  const s=b.s-a.s,c=b.c-a.c,l=hypot(s,c);
  return {s:s/l,c:c/l};
};
const basis=id=>{
  if(id!=='gateway')return siteFrame24(id);
  const a=PAD/R,s=sin(a),c=cos(a);
  return {O:[R*s,0,R*c],X:[0,1,0],Y:[-s,0,-c],Z:[-c,0,s]};
};

// Accumulate real arc lengths. A cross section follows the bisector
// through a turn, so the two sides meet even at the taxi lane.
function stations(points,spacing){
  const rows=[];
  let d=0;
  for(let j=1;j<points.length;j++){
    const a=points[j-1],b=points[j],len=hypot(a.s-b.s,a.c-b.c);
    const n=ceil(len/spacing);
    for(let i=0;i<n;i++){
      rows.push({s:a.s+(b.s-a.s)*i/n,c:a.c+(b.c-a.c)*i/n,d:d+len*i/n});
    }
    d+=len;
  }
  rows.push({...points.at(-1),d});
  for(const [i,p] of rows.entries()){
    const u=unit(rows[i-1]??p,rows[i-1]?p:rows[1]);
    const v=rows[i+1]?unit(p,rows[i+1]):u;
    const den=max(.54,1+u.s*v.s+u.c*v.c);
    p.ns=-(v.c+u.c)/den;p.nc=(v.s+u.s)/den;
  }
  return rows;
}

// The asphalt and slabs are tangent, while the walker's feet follow the
// cylinder. Continue the existing surfaces to the last metre of their
// plots and bring the way up to the platform's 35 mm bevel.
function level(kind,p,left){
  if(kind===2)return .012+.023*smooth(1-left);
  if(kind===0)return -.056+.091*smooth((p.d-24.6)/3.55);
  return -.035+.070*smooth((p.d-.2)/4.2);
}
function geometry(id,kind,o){
  // The existing platform supplies the final walk from toe to board.
  const rows=stations(path26(id,o).slice(0,-1),kind===2?1.25:.53),length=rows.at(-1).d;
  const at=sites24[id]??{s:PAD,c:0};
  const pos=[],ring=[],ink=[],idx=[];
  for(const [j,p] of rows.entries()){
    const left=length-p.d,h=level(kind,p,left);
    const width=kind!==2?1.2:.39+.81*smooth((p.c-46)/8);
    // Recessed outside edges where a paver meets unpaved ground.
    // The white route on the apron is flush paint on the deck itself.
    for(const [side,depth] of [[-1,.31],[-1,.016],[-.97,0],[.97,0],[1,.016],[1,.31]]){
      const u=width*side,s=p.s+u*p.ns,c=p.c+u*p.nc;
      const r=R-h+(kind===2?0:depth),a=s/R,b=(s-at.s)/R;
      pos.push(c-at.c,R-r*cos(b),-r*sin(b));
      ring.push(r*sin(a),c,r*cos(a));
      ink.push(side,p.d,left,kind);
    }
    if(!j)continue;
    for(let k=kind===2?2:0;k<=(kind===2?2:4);k++){
      const b=j*6+k,a=b-6;
      idx.push(a,a+1,b,b,a+1,b+1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('ring26',new T.Float32BufferAttribute(ring,3));
  g.setAttribute('paving26',new T.Float32BufferAttribute(ink,4));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

function route(id,kind,material){
  const {O,X,Y,Z}=basis(id);
  const matrix=new T.Matrix4().makeBasis(new T.Vector3(...X),new T.Vector3(...Y),new T.Vector3(...Z));
  matrix.setPosition(...O);
  const mesh=new T.Mesh(geometry(id,kind,null),material);
  mesh.name='Ring Line · '+id+' walk';
  mesh.matrixAutoUpdate=false;mesh.matrix.copy(matrix);mesh.matrixWorldNeedsUpdate=true;
  mesh.visible=false;
  const centre=mesh.geometry.boundingSphere.center.clone().applyMatrix4(matrix);
  return {id,kind,mesh,matrix,centre};
}

export class PathArt26{
  constructor(tier,light){
    this.group=new T.Group();this.group.name='Ring Line · pedestrian approaches';
    this.material=new T.ShaderMaterial({uniforms:light,defines:{TIER:tier},
      side:T.DoubleSide,vertexShader:vertex26,fragmentShader:fragment26});
    this.material.userData.must=true;
    this.routes=['homestead','riviera','gateway'].map((id,k)=>route(id,k,this.material));
    this.group.add(...this.routes.map(r=>r.mesh));
    this.borrowed=null;
    this.ship=null;
  }
  borrow(id,parent){
    const r=this.routes.find(q=>q.id===id&&q.kind!==2);
    if(this.borrowed&&this.borrowed!==r)this.returnVisit();
    if(!r)return null;
    if(r.mesh.parent!==parent)parent.add(r.mesh);
    this.borrowed=r;
    r.mesh.matrix.identity();r.mesh.matrixWorldNeedsUpdate=true;r.mesh.visible=true;
    return r.mesh;
  }
  returnVisit(){
    const r=this.borrowed;
    if(!r)return;
    this.group.add(r.mesh);
    r.mesh.matrix.copy(r.matrix);r.mesh.matrixWorldNeedsUpdate=true;
    this.borrowed=null;
  }
  refresh(eye,t,walker){
    // The public route terminates at the painted hold bar. Only an
    // on-foot visit to the live parked craft enables the extra strip.
    const o=walker?.open>.5&&walker.where===2&&!(walker.aboard>.5)&&atPad26(walker)?walker:null;
    const was=this.ship;
    if(o?(!was||was.s!==o.craftS||was.c!==o.craftC||was.turn!==o.craftTurn):was){
      const r=this.routes[2];
      const old=r.mesh.geometry;
      r.mesh.geometry=geometry(r.id,r.kind,o);
      old.dispose();
      this.ship=o?{s:o.craftS,c:o.craftC,turn:o.craftTurn}:null;
    }
    // One centre eye for the scheduling decision. No per-eye LOD,
    // flashing markers or time-driven movement in the paving.
    for(const r of this.routes){
      if(r===this.borrowed)continue;
      const m=r.mesh;
      m.visible=eye.distanceToSquared(r.centre)<(m.visible?2450:2120)**2;
      if(m.visible&&m.matrixWorldNeedsUpdate)m.updateMatrixWorld(true);
    }
  }
  dispose(){
    this.returnVisit();
    for(const {mesh} of this.routes){mesh.removeFromParent();mesh.geometry.dispose()}
    this.routes.length=0;
    this.material.dispose();this.group.removeFromParent();
  }
}
