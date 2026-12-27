// Flight contact geometry from the same source as the open-wall and ground meshes.
// Positions are in the rotating station, metres from spoke 0. No camera or draw tier. MIT.
import { RF, LAND, STEP_W, wrapS, groundUnder } from './ring-land.js';
import { STYLE, WALL_FOOT, wallCells } from './ring-wall-plan.js';
import { shapesOf } from './ring-civic-shapes.js';

// Each visible facade is a chord, including the one crossing s=0. A half-angle
// converts the actual endpoints to the tangent-frame box. Native shape 3 then
// clips its two end faces by the radial planes. The inset crowns are independent.
export function* wallVolumes(){
  for(const side of [-1,1]){
    const row=wallCells()[side];
    for(const [i,b] of row.entries()){
      if(!(b.depth>0))continue;
      const s=wrapS((b.s0+b.s1)/2);
      for(const crown of [false,true]){
        if(crown&&!b.crown)continue;
        const panel=crown?b.crown:b;
        const foot=crown?b.top:b.style===STYLE.gate?0:WALL_FOOT;
        const half=((b.s1-b.s0)/2-(crown?panel.inset:0))/RF;
        const l=2*(RF-foot)*Math.sin(half);
        yield {id:'rim-'+side+'-'+i+(crown?'-crown':''),zone:'rim',kind:crown?'roof terrace':b.style===STYLE.gate?'gate tower':'wall projection',
          s,c:side*(b.plane-panel.depth/2),l,w:panel.depth,angle:0,
          bottom:RF-(RF-foot)*Math.cos(half),h:RF-(RF-panel.top)*Math.cos(half),rim:true};
      }
    }
  }
}

// Use the actual high-detail civil mesh for final contact with bridge rails,
// piers, projections of the falls and civic buildings. In particular preserve
// the empty space beneath the arch. Generate just one site on demand.
function sourceMesh(group,item){
  const parts={bridges:[],civic:[],piers:[],falls:[]};
  parts[group]=[item];
  const mesh=shapesOf(parts,24,2);
  const xyz=new Float32Array(mesh.idx.length*3);
  for(let i=0;i<mesh.idx.length;i++){
    const k=3*mesh.idx[i];for(let a=0;a<3;a++)xyz[3*i+a]=mesh.pos[k+a];
  }
  return xyz;
}
export function* civicVolumes(L){
  for(const [group,kind] of [['bridges','bridge'],['piers','pier'],['falls','spillway'],['civic','building']]){
    for(const [i,b] of L[group].entries()){
      const long=group==='bridges'||group==='piers';
      const s=wrapS(long?(b.s0+b.s1)*.5:b.s);
      const c=long?(b.c0+b.c1)*.5:group==='falls'?b.side*(LAND+STEP_W/2-.25):b.c;
      const a=long?Math.atan2(b.c1-b.c0,b.s1-b.s0):(b.a||0);
      const ca=Math.cos(a),sa=Math.sin(a),sn=Math.sin(s/RF),cs=Math.cos(s/RF);
      // The coarse envelope and final sweep share the same vertex samples.
      const tri=sourceMesh(group,b);
      let lo=Infinity,hi=-Infinity,x=0,y=0;
      for(let j=0;j<tri.length;j+=3){
        const u=cs*tri[j]-sn*tri[j+2],v=tri[j+1]-c,h=RF-sn*tri[j]-cs*tri[j+2];
        x=Math.max(x,Math.abs(u*ca+v*sa));y=Math.max(y,Math.abs(v*ca-u*sa));
        lo=Math.min(lo,h);hi=Math.max(hi,h);
      }
      yield {id:group+'-'+i,zone:group==='civic'?'town':'waterfront',kind:b.type||kind,s,c,angle:a,
        l:2*x+.02,w:2*y+.02,bottom:lo-.01,h:hi+.01,triangles:tri};
    }
  }
}

export function* houseVolumes(L){
  for(const [i,b] of L.houses.entries()){
    const g=groundUnder(b),ridge=b.ridge||0;
    // Same eaves, turned roof, overhang and chimney origin as ring-built.js.
    const base={zone:'town',kind:'house',s:b.s,c:b.c,angle:b.a||0};
    yield {...base,id:'house-'+i,l:b.l,w:b.w,bottom:g-1.5,h:g+b.h};
    const roof=g+b.h+ridge;
    yield {...base,id:'roof-'+i,kind:'roof',l:b.l+.9,w:b.w+1.1,
           bottom:g+b.h-Math.max(.15,1.1*ridge/b.w),h:roof};
    if(ridge>.1){
      const offset=((b.seed*61.7)%1-.5)*.72*b.l;
      const u=offset*Math.cos(base.angle),v=offset*Math.sin(base.angle);
      yield {...base,id:'chimney-'+i,kind:'chimney',s:wrapS(b.s+RF*Math.atan2(u,RF-roof)),c:b.c+v,
             l:1.03,w:.78,bottom:roof-.24,h:roof+.97};
    }
  }
}
