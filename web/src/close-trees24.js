// Detailed foreground trees for an OpenRing without a nearby walking renderer.
// Same seeds, turning floor, species, bend and leaf sheets as the walking trees.
// Geometry is per species. Only the transforms change on a change of roots. MIT.
import * as T from 'three';
import {RF,ROUND,along,wrapS} from './ring-land.js';
import {CELL,CELLS,SPECIES,STRIDE,treesIn} from './ring-wood.js';
import {siteTrees24} from './site24-plan.js';
import {parcelAt24} from './city-plan.js';
import {growTree,paintLeaves,SHEETS} from './ground-tree-shape.js';
import {manyGeometry,putMany} from './ground-mesh.js';
import {closeMaterial24} from './close-trees24-light.js';

const LIMIT=7,ENTER=14,LEAVE=18,APRON=32;
export const closeLeafSize24=128;
// Keep only the seeded bytes across quality changes. Each live OpenRing owns
// its own texture, buffer geometries and program, and can dispose them.
let sheets;
export function closeTreeSheets24(){
  return sheets??=paintLeaves(closeLeafSize24);
}

function rank(a,b){
  return a.rank-b.rank||a.s-b.s||a.c-b.c;
}

export class CloseTrees24{
  constructor(light,prepared=null){
    this.light=light;
    this.prepared=prepared;
    this.group=new T.Group();
    this.group.name='open.close.trees';
    this.group.visible=false;
    this.batches=new Map();
    this.roots=[];
    this.active=false;
    this.courtOwned=false;
    this.avenueOwned=false;
    this.disposed=false;
  }
  has(s,c){
    for(let i=0;i<this.roots.length;i++){
      const t=this.roots[i];
      if(t.s===s&&t.c===c)return true;
    }
    return false;
  }
  // Keep a surveyed billboard in the approach band even on a tier that
  // normally samples a fraction of the cell. The winner still owns its shade.
  keep(s,c){
    if(!this.active||Math.abs(c-this.c)>APRON)return false;
    const d=along(s,this.s);
    return d*d+(c-this.c)**2<=APRON*APRON;
  }
  batch(kind){
    let m=this.batches.get(kind);
    if(m)return m;
    if(!this.material){
      const size=closeLeafSize24,data=this.prepared??closeTreeSheets24();
      const atlas=this.atlas=new T.DataArrayTexture(data,size,size,SHEETS.length);
      atlas.minFilter=T.LinearMipmapLinearFilter;
      atlas.magFilter=T.LinearFilter;
      atlas.generateMipmaps=true;
      atlas.needsUpdate=true;
      this.material=closeMaterial24(this.light,atlas);
      this.material.userData.must=true;
    }
    // Retain the high-detail limb topology and flared roots. A smaller
    // card budget than the desktop walk still covers the same crown.
    const kit=growTree(SPECIES[kind],900+37*kind,0,400);
    m=new T.Mesh(manyGeometry(kit,LIMIT),this.material);
    m.name='open.close.'+SPECIES[kind];
    m.frustumCulled=false; // the CPU limits distance, no orientation cut between eyes
    m.matrixAutoUpdate=false;
    this.group.add(m);
    this.batches.set(kind,m);
    return m;
  }
  update(roots){
    if(roots.length===this.roots.length&&roots.every(t=>this.has(t.s,t.c)))return false;
    this.roots=roots;
    const byKind=new Map();
    for(const t of roots){
      let list=byKind.get(t.kind);
      if(!list)byKind.set(t.kind,list=[]);
      list.push([t.x,t.c,t.z,t.own*6.283,t.h,t.h,t.h,t.own]);
    }
    for(const m of this.batches.values()){
      m.visible=false;
      m.geometry.instanceCount=0;
    }
    for(const [kind,list] of byKind){
      const m=this.batch(kind);
      m.visible=putMany(m.geometry,list)>0;
    }
    this.group.visible=roots.length>0;
    return true;
  }
  // Returns true when the caller must invalidate its cached billboard list.
  // No camera heading, random stream, simulation commands or wall time.
  refresh(eye,visitor24=null){
    if(this.disposed)return false;
    if(this.material)this.material.uniforms.uWind.value.w=this.light.uTime.value;
    const r=Math.hypot(eye.x,eye.z),near=this.light.uNear.value,reach=this.light.uNearM.value.z;
    // A visit only owns specific trees. The court includes its original
    // grove. Riviera owns the avenue, leaving any other surveyed roots
    // to the Ring. Keep this same exclusion in the billboard pass.
    const courtOwned=visitor24==='homestead'||!!this.light.uVisit24?.value.x;
    const avenueOwned=visitor24==='riviera'||!!this.light.uVisit24?.value.y;
    const active=Math.abs(eye.y)<=470+APRON&&r>=RF-85&&r<=RF+APRON&&
      !(reach>0&&eye.distanceTo(near)<reach-42);
    const changed=active!==this.active||courtOwned!==this.courtOwned||avenueOwned!==this.avenueOwned;
    this.courtOwned=courtOwned;
    this.avenueOwned=avenueOwned;
    this.active=active;
    if(!active)return this.update([])||changed;
    const s0=this.s=wrapS(Math.atan2(eye.x,eye.z)*RF),c0=this.c=eye.y;
    const picks=[];
    const consider=(s,c,g,h,kind,own)=>{
      if(Math.abs(c-c0)>LEAVE||Math.abs(along(s,s0))>LEAVE+1)return;
      const a=s/RF,sn=Math.sin(a),cs=Math.cos(a);
      const rr=RF-Math.max(0,g)+.06,x=rr*sn,z=rr*cs;
      if(reach>0){
        // Match the outgoing billboard's own exclusion plane.
        const rb=RF-g+.25;
        if((rb*sn-near.x)**2+(c-near.y)**2+(rb*cs-near.z)**2<reach*reach)return;
      }
      // Distance to the vertical stem segment. Flight past the treetop
      // deserves the same detail as walking past its foot.
      const radial=rr-eye.x*sn-eye.z*cs;
      const heightGap=Math.max(0,-radial,radial-h);
      const distance=Math.hypot(eye.x*cs-eye.z*sn,c-c0,heightGap);
      const retained=this.has(s,c);
      if(distance>(retained?LEAVE:ENTER))return;
      const score=distance-(retained?1.6:0);
      picks.push({s,c,x,z,h,kind,own,rank:score});
    };
    const i0=Math.floor(s0/CELL);
    for(let j=-1;j<=1;j++){
      const k=(i0+j+CELLS)%CELLS;
      const start=k*CELL,end=Math.min(ROUND,start+CELL);
      if(Math.abs(along((start+end)/2,s0))>(end-start)/2+LEAVE+1)continue;
      const {data}=treesIn(k);
      for(let i=0;i<data.length;i+=STRIDE){
        if(Math.abs(data[i+1]-c0)>LEAVE)continue;
        if(courtOwned&&parcelAt24(data[i],data[i+1])?.id==='brookhaven')continue;
        consider(data[i],data[i+1],data[i+2],data[i+3],data[i+4],data[i+5]);
      }
    }
    for(const t of siteTrees24){
      if(t.zone==='homestead'?courtOwned:avenueOwned)continue;
      consider(t.s,t.c,t.g,t.h,t.kind,t.own);
    }
    picks.sort(rank);
    if(picks.length>LIMIT)picks.length=LIMIT;
    return this.update(picks)||changed;
  }
  dispose(){
    if(this.disposed)return;
    this.disposed=true;
    this.active=false;
    this.group.removeFromParent();
    this.group.clear();
    for(const mesh of this.batches.values())mesh.geometry.dispose();
    this.batches.clear();
    this.atlas?.dispose();
    this.material?.dispose();
    this.atlas=this.material=this.prepared=null;
    this.roots=[];
  }
}
