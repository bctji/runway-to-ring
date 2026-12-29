// The native walker already knows the fuselage, wings, ladder and legs.
// Add only the hanging doors to its existing tile plan. Use the same
// hinges, panel profile, thickness and actuator pose as the airframe.
// No rendering resources, flight controls or additional simulation steps.
import {RING} from './core.js';
import {BONE,DOORS,lowY,pose,REST} from './craft-shape.js';
import {heightfield,moved} from './craft-mesh.js';
import {bodyAxes,scale,sub} from './frames.js';
import {ringFrame,siteDirToRing} from './walk-math.js';

const R=RING.floor;
const {sin,cos,atan2,hypot,abs,min,max}=Math;
const underside=heightfield(lowY,-1);
const names=['noseDoor','innerDoor','legDoor','jetLow','post'];
const outlines=new Map();
const sections=12;
const tolerance=.012;

// Follow both faces of the same 50 mm laminate as craft-parts.hull. The
// nose door has two corner chamfers. Sample the rim and internal curvature
// independent of graphics quality or whether the craft is on screen.
function outline(name){
  if(outlines.has(name))return outlines.get(name);
  const d=DOORS[name.replace('Door','')];
  const [a,b]=d.x,[u,v]=Array.isArray(d.z)?d.z:[0,d.z];
  const rows=[];
  for(let i=0;i<=sections;i++){
    const z=u+(v-u)*i/sections,points=[];
    const bevel=name==='noseDoor'?.15*max(0,1-(v-z)/.12):0;
    for(let j=0;j<=sections;j++){
      const x=a+bevel+(b-a-2*bevel)*j/sections;
      const p=underside.at(x,z),n=underside.normal(x,z);
      points.push(p,[x-.05*n[0],p[1]-.05*n[1],z-.05*n[2]]);
    }
    rows.push(points);
  }
  outlines.set(name,rows);
  return rows;
}

// In the same rotating frame as OpenStage.place. Local coordinates x, y,
// z are forward, inward, right. Include strut compression, lean and floor
// curvature. Tests without a flight host use native standCraft's level pose.
function frame(o,core){
  const a=o.craftS/R,co=cos(a),sn=sin(a),ch=cos(o.craftTurn),sh=sin(o.craftTurn);
  const d=core?.deck,s=core?.s;
  const level={at:[0,3,0],X:[ch,0,sh],Y:[0,1,0],Z:[-sh,0,ch]};
  if(!d?.onDeck||!s||![s.qw,s.qx,s.qy,s.qz,s.siteE,s.siteN,s.siteU].every(Number.isFinite))return level;
  const F=ringFrame(s),axes=bodyAxes([s.qw,s.qx,s.qy,s.qz]);
  const turn=v=>{
    const [x,y,z]=siteDirToRing(F,v);
    return [x*co-z*sn,-x*sn-z*co,y];
  };
  const at=turn(sub([s.siteE,s.siteN,s.siteU],F.centre));
  at[1]+=R;at[2]-=o.craftC;
  const X=turn(axes.fwd),Y=turn(scale(axes.down,-1)),Z=turn(axes.right);
  if(!(hypot(at[0],at[2])<.3&&at[1]>1&&at[1]<4&&X[0]*ch+X[2]*sh>.98))return level;
  return {at,X,Y,Z};
}

function envelope(o,state,basis){
  const {X,Y,Z,at}=basis,turn=o.craftTurn,ch=cos(turn),sh=sin(turn);
  const matrices=pose({...REST,gear:state.gear,jet:state.jet,legs:state.legs});
  const parts=[];
  for(const name of names)for(const side of [-1,1]){
    const leaf=name+(side<0?'L':'R'),m=matrices[BONE[leaf]];
    // A lost leaf has a collapsed bone. A shut leaf is flush with the
    // underside, which is already in the native collision plan.
    if(!m||!m.every(Number.isFinite)||!m[0]||abs(m[6])<1e-7)continue;
    const rows=outline(name);
    // Narrow fully deployed panels need only one footprint. Split oblique
    // leaves across the hinge to keep open space under the higher edge.
    const bins=abs(m[5])>.24&&abs(m[6])>.24?4:1;
    for(let k=0;k<bins;k++){
      let left=Infinity,right=-Infinity,front=Infinity,back=-Infinity,low=Infinity,high=-Infinity;
      for(let r=k*sections/bins;r<=(k+1)*sections/bins;r++)for(const p of rows[r]){
        const [x,y,z]=moved(m,[p[0],p[1],p[2]*side]);
        const s=at[0]+x*X[0]+y*Y[0]+z*Z[0],c=at[2]+x*X[2]+y*Y[2]+z*Z[2];
        const radius=R-at[1]-x*X[1]-y*Y[1]-z*Z[1];
        const arc=R*atan2(s,radius),h=R-hypot(s,radius);
        const u=arc*ch+c*sh,v=c*ch-arc*sh;
        front=min(front,u);back=max(back,u);left=min(left,v);right=max(right,v);
        low=min(low,h);high=max(high,h);
      }
      const x=(front+back)*.5,z=(left+right)*.5;
      parts.push({kind:'craft-door',leaf,s:o.craftS+x*ch-z*sh,c:o.craftC+x*sh+z*ch,turn,
        l:back-front+2*tolerance,w:right-left+2*tolerance,h0:low-tolerance,h1:high+tolerance});
    }
  }
  return parts;
}

const parked=(o,state)=>o?.craft>.5&&!!o.open&&!state?.wreck&&!!state&&
  [o.craftS,o.craftC,o.craftTurn,state.gear,state.jet].every(Number.isFinite)&&
  (!state.legs||state.legs.length===3&&[0,1,2].every(i=>!!state.legs[i]));
export function doorSolids26(o,state,core){
  return parked(o,state)?envelope(o,state,frame(o,core)):[];
}

// The recorder temporarily borrows the visual craft, never its parking
// clearance. Rebuild only when a real door moves or the parked frame
// departs from its previous millimetre-scale tolerance.
export function withClearance26(plan,walk,craft,ctx=null){
  if(!plan)return null;
  let old=null,parts=[];
  function sync26(land){
    const o=walk.o;
    const state=ctx?.walk?.v?.stage?.arrival?.savedPose??craft?.state;
    if(!parked(o,state)){
      const stale=parts.length>0;
      old=null;parts=[];
      if(stale)land?.invalidate18?.();
      return stale;
    }
    const basis=frame(o,ctx?.core);
    const key=[o.craftS,o.craftC,o.craftTurn,state.gear,state.jet];
    for(const leg of state.legs??[])key.push(leg.door,leg.inner,leg.doorLost);
    const unchanged=old&&old.key.length===key.length&&key.every((n,i)=>n===old.key[i])&&
      ['at','X','Y','Z'].every(k=>basis[k].every((v,i)=>abs(v-old.basis[k][i])<(k==='at'?.002:.00012)));
    if(unchanged)return false;
    parts=envelope(o,state,basis);
    old={key,basis};
    land?.invalidate18?.();
    return true;
  }
  sync26();
  return {...plan,sync26,solids(lo,hi){
    const list=plan.solids(lo,hi);
    if(!parts.length||walk.o.craftS<lo-14||walk.o.craftS>hi+14)return list;
    return list.concat(parts.filter(q=>{
      const half=(abs(q.l*cos(q.turn))+abs(q.w*sin(q.turn)))/2;
      return q.s+half>=lo&&q.s-half<=hi;
    }));
  }};
}
