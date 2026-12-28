// World queries for a pedestrian. The flight and its recorder stay frozen.
// Only the geometry caches used by the flight are populated on demand.
import {RE,add,bodyAxes,cross,dot,heightOf,latLonOf,scale,siteAxes,sub,unit} from './frames.js';
import {START} from './core.js';
import {WALK} from './walk-core.js';
import {MOUTH,NOSE,TAIL,halfSpan,GEAR} from './craft-shape.js';
import {boards,within} from './airfield-plan.js';
import {LAKES,RIVERS} from '../data/country.js';
import {linesOf,eased,REACH} from './earth-country.js';
import {readGrid} from './earth-map.js';
import {mapFrom,RANGE} from './range-land.js';
import {builtFrom} from './range-shape.js';
import {alongShore,ecefOf,onLevel,LEVEL} from './sea-level.js';
import {SHORE} from './shore-level.js';
import {RIG,boxesOf,KIND} from './rig-shape.js';
import {CELL_RADIUS14} from './xr-earth14-cell.js';

const CENTER=[0,0,-RE],valid=Number.isFinite;
const WATER='Water or no footing here',SLOPE='Ground too steep or uneven';
const WALL='No clear path',CELL='E-01 is in the way',HULL='Aircraft in the way';
const UNKNOWN='No surface data here';
const SPACING=.10,MAX_GRADE=.60;
const sole=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)]);

// Azimuth comes from the cell, vertical comes from gravity. The cell's
// attitude damper can still have a small residual tilt when it touches.
// s and c are metres in the tangent plane through that touchdown alone.
export function tangent14(cell){
  const radius=RE+heightOf(cell.eye)-cell.height;
  const up=unit(sub(cell.eye,CENTER));
  const side=cross(cell.forward,up);
  if(!(Math.hypot(...side)>.05&&radius>RE-500&&radius<RE+12000))return null;
  const right=unit(side),forward=cross(up,right);
  const normal=(s,c)=>unit(add(scale(up,radius),add(scale(forward,s),scale(right,c))));
  const at=(s,c,h)=>add(CENTER,scale(normal(s,c),RE+h));
  return {radius,up,right,forward,normal,at};
}

// The local lakes and river reaches are the same vectors as the overhead
// map. Only a few faces near the walker need point-in-polygon tests.
let country,signs;
function northTexas(){
  if(country)return country;
  const lakes=linesOf(LAKES,START.lat).map(({line})=>{
    const xs=line.map(p=>p[0]),ys=line.map(p=>p[1]);
    return {line,x0:Math.min(...xs),x1:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys)};
  });
  const rivers=[];
  for(const r of linesOf(RIVERS,START.lat)){
    const line=eased(r.line),w=r.kind<.5?46:13;
    for(let i=1;i<line.length;i++){
      const [x,y]=line[i-1],[u,v]=line[i],d=Math.hypot(u-x,v-y);
      if(d<1)continue;
      rivers.push({x,y,dx:(u-x)/d,dy:(v-y)/d,d,w,x0:Math.min(x,u)-2*w,x1:Math.max(x,u)+2*w,
        y0:Math.min(y,v)-2*w,y1:Math.max(y,v)+2*w});
    }
  }
  return country={lakes,rivers};
}
function waterways(){
  let near=[],bx=NaN,by=NaN;
  return (x,y)=>{
    if(!(Math.abs(x-bx)<128&&Math.abs(y-by)<128)){
      bx=x;by=y;
      const here=b=>x+128>=b.x0&&x-128<=b.x1&&y+128>=b.y0&&y-128<=b.y1;
      const map=northTexas();
      near=[...map.lakes.filter(here),...map.rivers.filter(here)];
    }
    for(const b of near){
      if(x<b.x0||x>b.x1||y<b.y0||y>b.y1)continue;
      if(b.line){
        let inside=false;
        for(let i=0,j=b.line.length-1;i<b.line.length;j=i++){
          const [a,c]=b.line[i],[u,v]=b.line[j];
          if((c>y)!==(v>y)&&x<a+(u-a)*(y-c)/(v-c))inside=!inside;
        }
        if(inside)return true;
      }else{
        const u=x-b.x,v=y-b.y,along=u*b.dx+v*b.dy,across=v*b.dx-u*b.dy;
        if(along< -b.w||along>b.d+b.w)continue;
        // Match the bends and variable width in earth-country's river shader.
        const reach=.74+.20*Math.sin(x*.0041+1.7*Math.sin(y*.0023))+.10*Math.sin(y*.011+x*.007);
        if(Math.abs(across+.28*b.w*Math.sin(x*.0063+y*.0047))<b.w*reach)return true;
      }
    }
    return false;
  };
}

// The C++ Range gives a wetness value at every ground triangle vertex.
// Keep our own tiny cache. The following call reuses the module's scratch.
function rangeWater(m){
  const cache=new Map(),n=RANGE.tile,side=n+1;
  return (x,y)=>{
    if(!m?._oc_range_tile)return false;
    const u=(x+RANGE.half)/RANGE.net,v=(y+RANGE.half)/RANGE.net;
    const i=Math.floor(u),j=Math.floor(v),a=Math.floor(i/n),b=Math.floor(j/n),key=a+1024*b;
    let w=cache.get(key);
    if(!w){
      const at=m._oc_range_tile(a,b);
      const g=new Float32Array(m.HEAPF64.buffer,at,side*side*RANGE.told);
      w=new Float32Array(side*side);
      for(let k=0;k<w.length;k++)w[k]=g[k*RANGE.told+2];
      if(cache.size>=9)cache.delete(cache.keys().next().value);
      cache.set(key,w);
    }
    const k=i%n+(j%n)*side,s=u-i,t=v-j;
    return (s>=t?w[k]*(1-s)+w[k+1]*(s-t)+w[k+1+side]*t:
      w[k]*(1-t)+w[k+side]*(t-s)+w[k+1+side]*s)>=0;
  };
}

// Sources used by skyline.cpp. The downtown table is separate from the
// KDFW flat index. Heights here are metres above the globe.
function boxes(m,id){
  const read=m?.['_oc_'+id+'_boxes_out'];
  if(!read)return [];
  const a=read()/8,n=m['_oc_'+id+'_boxes_out_len']();
  return boxesOf(m.HEAPF64.subarray(a,a+n));
}
const inside=(boxes,x,y,h,top,r)=>boxes.some(b=>b.y1>h+.03&&b.y0<top&&
  b.x0-r<x&&x<b.x1+r&&b.z0-r<y&&y<b.z1+r);
function downtown(m){
  const list=[];
  if(m?._oc_towers_out){
    const a=m._oc_towers_out()/8,n=m._oc_towers_out_len(),g=m.HEAPF64;
    for(let i=a;i<a+n;i+=7){
      list.push({x:g[i],y:g[i+1],half:g[i+2]/2,wide:g[i+3]/2,h:g[i+4],
        cs:Math.cos(g[i+5]),sn:Math.sin(g[i+5])});
    }
  }
  let cx=NaN,cy=NaN,near=[];
  return (x,y,h,r)=>{
    if(!(Math.abs(x-cx)<100&&Math.abs(y-cy)<100)){
      cx=x;cy=y;near=list.filter(b=>Math.abs(x-b.x)+Math.abs(y-b.y)<300+b.half+b.wide);
    }
    for(const b of near){
      const u=x-b.x,v=y-b.y;
      if(h<b.h&&Math.abs(u*b.cs+v*b.sn)<b.half+r&&Math.abs(v*b.cs-u*b.sn)<b.wide+r)return true;
    }
    return false;
  };
}

// Frozen abandoned hull. Work in the live body's actual forward/right/down
// frame even after a crash. This conservative envelope follows the wing plan,
// tail, wheels and swivel area without depending on draw order or a GPU skin.
function aircraft(s){
  if(!s||![s.siteE,s.siteN,s.siteU,s.qw,s.qx,s.qy,s.qz].every(valid))return ()=>false;
  const at=[s.siteE,s.siteN,s.siteU],a=bodyAxes([s.qw,s.qx,s.qy,s.qz]);
  const gear=!!s.gear||s.gearTravel>0;
  return (foot,up,top,r)=>{
    const d=sub(foot,at);
    if(dot(d,d)>26*26)return false;
    const count=Math.ceil(top/.24);
    for(let i=0;i<=count;i++){
      const p=add(d,scale(up,i*top/count));
      const x=dot(p,a.fwd),z=Math.abs(dot(p,a.right)),y=-dot(p,a.down);
      if(x<MOUTH-r||x>NOSE+r||y< -3.1-r||y>5.6+r)continue;
      if(gear&&y<r&&GEAR.some(g=>Math.abs(x-g.x)<g.wheel+r&&Math.abs(z-Math.abs(g.z))<g.wheel+r))return true;
      if(x< -14.4+r&&z<2.52+r&&y<1.25+r)return true;
      if(x<TAIL-r)continue;
      if(x< -6&&z<4.6+r&&y>0)return true;
      if(y>=-1.08-r&&y<=1.85+r&&z<halfSpan(x-r)+r)return true;
    }
    return false;
  };
}

export function ground14(ctx,frame){
  const m=ctx.core?.m,dfw=ctx.cityGuard?.dfw,towers=downtown(m),hull=aircraft(ctx.core?.s);
  const start=ctx.START||START,site=siteAxes(start.lat,start.lon),map=mapFrom(start.lat,start.lon);
  const wet=waterways(),stream=rangeWater(m);
  let rangeBoxes,shore,rig;
  const point=(up,h)=>add(CENTER,scale(up,RE+h));
  const sample=(s,c)=>{
    const up=frame.normal(s,c),p=point(up,frame.radius-RE+1.2);
    // The deck query needs a probe near its actual vertical level. Keep
    // that level even when the pilot is jumping or leaning.
    const h=m?._oc_surface14?.(...p);
    if(!valid(h))return null;
    const flat=scale(up,RE),x=flat[0],y=flat[1],at=point(up,h);
    const distance=up[2]>0?Math.hypot(x,y):Infinity;
    if(distance<REACH.none&&wet(x,y))return null;
    let region,xy;
    if(distance>REACH.full){
      const e=ecefOf(p,site);
      if(dot(e,LEVEL.up)>RE-40){
        xy=alongShore(...onLevel(e));
        if(Math.abs(xy[0]-RIG.along)<RIG.side&&Math.abs(xy[1])<RIG.side&&Math.abs(h-RIG.deck)<.02)region='deck';
        else if(Math.abs(xy[0]-SHORE.at)<SHORE.wide*1.5&&Math.abs(xy[1])<SHORE.wide)region='shore';
      }
      if(!region){
        const [u,v,,near]=map.of(at);
        if(near&&Math.hypot(u,v)<RANGE.out){
          if(stream(u,v))return null;
          region='range';xy=[u,v];
        }else{
          // Beyond the authored 3D shore and the local hydrography,
          // sample the very land mask used by the globe's renderer.
          const mask=ctx.earth?.uniforms?.uLand?.value?.image;
          if(mask?.data){
            const [lat,lon]=latLonOf(at,start.lat,start.lon);
            if(readGrid(mask.data,mask.width,mask.height,.5+lon/360,.5-lat/180)<128)return null;
          }
        }
      }
    }
    return {s,c,h,up,at,region,xy};
  };
  function obstruction(q,r,top){
    const p=q.at,high=q.h+top;
    if(hull(p,q.up,top,r))return HULL;
    if(q.up[2]>0&&towers(p[0],p[1],q.h,r))return 'Tower in the way';
    // The runway's numbered boards are low enough to miss an aircraft
    // probe, but their 1.6 m wide backs can obstruct somebody on foot.
    if(q.up[2]>0&&Math.abs(p[0])<500&&Math.abs(p[1])<6000){
      signs??=boards(START.lat,START.lon);
      for(const sign of signs){
        const dx=p[0]-sign.e,dy=p[1]-sign.n;
        if(Math.abs(dx*sign.face[0]+dy*sign.face[1])<.08+r&&
           Math.abs(dx*sign.face[1]-dy*sign.face[0])<.8+r)return 'Runway sign in the way';
      }
    }
    if(q.region==='range'){
      rangeBoxes??=m?._oc_range_built_out?builtFrom(m):[];
      for(const b of rangeBoxes){
        const dx=q.xy[0]-b.x,dy=q.xy[1]-b.y;
        if(b.top>q.h+.03&&b.low<high&&Math.abs(dx*b.hx+dy*b.hy)<b.long/2+r&&
           Math.abs(dy*b.hx-dx*b.hy)<b.wide/2+r)return WALL;
      }
    }else if(q.region==='shore'){
      shore??=boxes(m,'shore');
      if(inside(shore,q.xy[0]-SHORE.at,q.xy[1],q.h,high,r))return WALL;
    }else if(q.region==='deck'){
      rig??=boxes(m,'rig').filter(b=>b.kind!==KIND.left&&b.kind!==KIND.landing);
      if(inside(rig,q.xy[0],q.xy[1],q.h,high,r))return WALL;
    }
    if(q.up[2]>0&&Math.hypot(p[0],p[1])<70000&&!dfw?.near)return 'Local contacts unavailable';
    if(!dfw?.near?.({siteE:p[0],siteN:p[1],siteU:p[2],alt:q.h,tas:0},1))return '';
    const world=dfw.ready();
    const a=add(p,scale(q.up,.13)),b=add(p,scale(q.up,top-.1));
    dfw.tracts?.prepare?.(a,b,r);
    if(!world?.cellSweep)return 'Local contacts unavailable';
    const hit=world.cellSweep(a,b,r);
    return hit?.object?'Blocked by '+hit.object:hit?WALL:'';
  }
  function support(s,c,r=WALK.radius,top=WALK.tall+.18){
    const q=sample(s,c);
    if(!q)return {reason:WATER};
    let tiltS=0,tiltC=0;
    for(const [x,y] of sole){
      const edge=sample(s+r*x,c+r*y);
      if(!edge)return {reason:WATER};
      if(Math.abs(edge.h-q.h)>MAX_GRADE*r+.004)return {reason:SLOPE};
      tiltS+=x*(edge.h-q.h);
      tiltC+=y*(edge.h-q.h);
    }
    q.tiltS=tiltS/(4*r);q.tiltC=tiltC/(4*r);
    // Sweep vertically rather than checking only the head or feet. At
    // 10 cm spacing a 32 cm probe overlaps its neighbours throughout the
    // 30 cm walker's footprint, including at the midpoint of a thin wall.
    const reason=obstruction(q,r+.02,top);
    return reason?{reason}:q;
  }
  function path(from,ds,dc,{leaving=false,rise=0}={}){
    const length=Math.hypot(ds,dc);
    if(![ds,dc,length,rise,from.s,from.c,from.h].every(valid)||length>4)return {reason:WALL};
    if(!leaving){
      const t=length?Math.min(1,Math.max(0,-(from.s*ds+from.c*dc)/(length*length))):0;
      if(Math.hypot(from.s+t*ds,from.c+t*dc)<CELL_RADIUS14+WALK.radius)return {reason:CELL};
    }
    const steps=Math.max(1,Math.ceil(length/SPACING)),step=length/steps;
    let q=from;
    for(let i=1;i<=steps;i++){
      const next=support(from.s+ds*i/steps,from.c+dc*i/steps,WALK.radius,WALK.tall+.18+rise);
      if(next.reason)return next;
      if(Math.abs(q.h-next.h)>MAX_GRADE*step+.002)return {reason:SLOPE};
      q=next;
    }
    return q;
  }
  function surface(q){
    if(q.region==='deck')return 'deck';
    if(q.region==='range'||q.region==='shore')return 'gravel';
    const p=q.at;
    if(q.up[2]>0&&Math.hypot(p[0],p[1])<9000&&ctx.airfield?.paved?.some(b=>within(b,p[0],p[1])))return 'tarmac';
    return 'grass';
  }
  return {support,path,frame,sample,surface,ready:!!m?._oc_surface14,unavailable:UNKNOWN};
}
