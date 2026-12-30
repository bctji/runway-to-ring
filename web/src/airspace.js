// The native flight model is unchanged. The second WASM instance has no
// flight-state pointers, only terrain, public kinematics and steering requests.
import { nearbyShuttles } from './shuttle-motion.js';
import { instantiate } from './airspace-plain.js';
import { AIRSPACE_B64 } from './airspace-module.js';
import { OBSTACLES } from './city-plan.js';
import { Block } from './city-render-mesh.js';
import { buildSite } from './city-render-sites.js';
import { DT, RING, SAS } from './core.js';
import { bodyAxes, cross, dot } from './frames.js';
import { land, DECK_S, ROUND, RF } from './ring-land.js';
import { wallVolumes, houseVolumes, civicVolumes } from './ring-edges.js';
import { standing } from './ring-deck-plan.js';
import { CELL, CELLS, treesIn, STRIDE } from './ring-wood.js';

const limit=(x,a,b)=>Math.max(a,Math.min(b,x));
const dims=['pitch','roll','yaw','throttle','tx','ty','tz'];
const wrap=x=>x-Math.floor(x/ROUND)*ROUND;
const at=p=>wrap(Math.atan2(p[0],p[2])*RF);
const crown=[.45,.38,.175,.25,.32,.39,.43,.3];
const rad=Math.PI/180;
const treeKey=1000000;
const sky=2*Math.PI*RING.floor;
let binary=null;
export function makeAirspace({rails18=[],sites=OBSTACLES,landscape=true,plain=false,flat=false,traffic=landscape&&!flat?nearbyShuttles:null}={}){
  if(typeof WebAssembly!=='object')plain=true;
  let lastMesh=-1,triCount=0;
  const lots=[],trees=new Set();
  let legacy=false, previous=null, accel=[0,0,0], low=false, lastPitch=-Infinity;
  const world={forms:0,trees:0,loaded:trees,meshReads:0,lastPrediction:null,lastContact:null,native:true};
  // Resolve fine static geometry on first potential contact only, independent
  // of which LOD, camera or draw batch happened to be visible.
  function triangles(id){
    if(id===lastMesh)return triCount;
    const b=lots[id];
    if(!b||b.kind==='wheel'||b.id==='gateway-lookout')return 0;
    if(b.triangles){
      if(b.triangles.length>mesh.length || b.triangles.length%9)throw Error('Invalid obstacle triangles');
      mesh.set(b.triangles);
      lastMesh=id;world.meshReads++;return triCount=b.triangles.length/9;
    }
    const g=new Block(2);
    buildSite(g,b);
    const n=g.index.length;
    if(n>mesh.length/3)throw Error('Architecture collision budget exceeded: '+b.id);
    for(let j=0;j<n;j++){
      const k=g.index[j]*3;
      mesh[3*j]=g.position[k];mesh[3*j+1]=g.position[k+1];mesh[3*j+2]=g.position[k+2];
    }
    lastMesh=id;world.meshReads++;return triCount=n/3;
  }
  const imports={env:{sin:Math.sin,cos:Math.cos,tan:Math.tan,atan2:Math.atan2,exp:Math.exp,triangles}};
  let engine;
  if(!plain){
    try{
      if(!binary)binary=new WebAssembly.Module(Uint8Array.from(atob(AIRSPACE_B64),c=>c.charCodeAt(0)));
      engine=new WebAssembly.Instance(binary,imports).exports;
    }catch(error){
      console.warn('City airspace uses the generated JS version', error);
    }
  }
  if(!engine){engine=instantiate(imports);world.native=false;}
  if(flat)engine.flatFrame();
  const out=new Float64Array(engine.memory.buffer,engine.output(),48);
  const rollPath=new Float64Array(engine.memory.buffer,engine.rollPath(),61*3);
  const axesPath=new Float64Array(engine.memory.buffer,engine.pathAxes(),61*3);
  const mesh=new Float32Array(engine.memory.buffer,engine.detail(),24576*9);
  function register(b,shape=0){
    // Allow for the thickness of roof struts above nominal building height.
    // The highest measured overshoot is 5.87 cm at the academy museum.
    // Fine contact still requires a real mesh facet in this extra margin.
    const top=shape===1&&!b.triangles?b.h+.10:b.h;
    if(!engine.addForm(lots.length,shape,b.s,b.c,b.l,b.w,b.bottom??-4,top,b.angle||0))throw Error('Invalid airspace volume '+b.id);
    lots.push(b);world.forms++;
  }
  if(flat)world.addSite=b=>register(b,b.tree?2:0);
  for(const b of sites)register(b,b.tree?2:b.kind==='wheel'||b.id==='gateway-lookout'||b.proxy?0:1);
  if(landscape)for(const b of rails18)register(b);
  if(landscape)for(const b of standing()){
    if(b.h1<=b.h0)continue;
    register({id:'ramp-'+lots.length,zone:'gateway',kind:b.what,s:DECK_S+(b.s0+b.s1)/2,c:(b.c0+b.c1)/2,l:Math.max(.2,b.s1-b.s0),w:Math.max(.2,b.c1-b.c0),bottom:b.h0,h:b.h1});
  }
  // Only once we reach the Ring. The same seed and the exact same plan as the renderer.
  function houses(){
    if(legacy||!landscape)return;
    const L=land();
    for(const b of houseVolumes(L))register(b,b.kind==='roof'?5:0);
    for(const b of civicVolumes(L))register(b,1);
    for(const b of wallVolumes())register(b,3);
    legacy=true;
  }
  // Generate all trees in each requested band. Graphic tier and viewing direction
  // never decide whether a trunk can be hit. Packed cell/slot IDs avoid 100k JS objects.
  function plant(k){
    k=(k%CELLS+CELLS)%CELLS;
    if(trees.has(k))return;
    const {data:D,count}=treesIn(k);
    if(count>=4096)throw Error('Tree cell exceeds ID range');
    for(let i=0;i<count;i++){
      const j=i*STRIDE,H=D[j+3];
      if(!(H>0))continue;
      const width=2*H*crown[D[j+4]];
      if(!engine.addForm(treeKey+k*4096+i,D[j+4]===7?4:2,D[j],D[j+1],width,width,D[j+2],D[j+2]+H,0))throw Error('Tree capacity exceeded');
      world.trees++;
    }
    trees.add(k);
  }
  function prepare(s,radius=320){
    if(!landscape)return;
    houses();
    const slot=Math.floor(wrap(s)/CELL),n=Math.min(Math.ceil(CELLS/2),Math.ceil(radius/CELL)+1);
    for(let x=-n;x<=n;x++)plant(slot+x);
  }
  // A source only reports observed motion at this simulated instant. Radius
  // and velocities use station metres. No camera or future route is exposed.
  const movingKey=4_000_000;
  let moving=new Map(),atTime=NaN,scanReach=0,atS,atC,atH;
  function sense(d,t,reach,core){
    if(!traffic||!d||!Number.isFinite(t))return;
    const s=flat?d.siteE:DECK_S+d.sectorS,c=flat?d.siteN:d.c,h=flat?d.siteU:d.height;
    if(t===atTime&&s===atS&&c===atC&&h===atH&&scanReach>=reach)return;
    const previousFrame=t-atTime>0&&Math.abs(t-atTime-.02)<1e-6;
    const old=moving;moving=new Map();engine.clearTraffic();
    const again=t===atTime;
    atTime=t;atS=s;atC=c;atH=h;scanReach=reach;
    traffic(s,c,h,t,reach,(id,u,v,z,vs,vc,vh,r,kind)=>{
      if(!Number.isInteger(id)||id<0||id>=1e6||!(r>0)||
         ![u,v,z,vs,vc,vh,r].every(Number.isFinite)||moving.has(id))throw Error('Invalid traffic observation');
      const before=old.get(id);
      const prev=before&&(previousFrame?before:again?before.previous:null);
      const track={id:'traffic-'+id,zone:'traffic',kind:kind??(traffic===nearbyShuttles?'shuttle':'vehicle'),moving:true,
        s:u,c:v,centre:z,bottom:z-r,h:z+r,w:2*r,l:2*r,angle:0,vs,vc,vh,
        previous:prev&&{s:prev.s,c:prev.c,centre:prev.centre}};
      if(!engine.insertTraffic(id,u,v,z,vs,vc,vh,r,prev?.s??u,prev?.c??v,prev?.centre??z))throw Error('Traffic observation capacity exceeded');
      moving.set(id,track);
    },core);
    world.tracked=moving.size;
  }
  function describe(id){
    if(id>=movingKey)return moving.get(id-movingKey);
    if(id<treeKey)return lots[id];
    const k=(id-treeKey)>>>12,idx=(id-treeKey)%4096,j=idx*STRIDE,D=treesIn(k).data;
    const w=2*D[j+3]*crown[D[j+4]];
    return {id:'tree-'+id,zone:'woodland',kind:D[j+4]===7?'shrub':'tree',s:D[j],c:D[j+1],l:w,w,bottom:D[j+2],h:D[j+2]+D[j+3]};
  }
  function result(id){if(id<0)return null;const b=describe(id);return {id:b.id,zone:b.zone,object:b.kind,fraction:out[0]};}
  function reset(){
    previous=null;accel=[0,0,0];low=false;lastPitch=-Infinity;world.lastPrediction=world.lastContact=null;
    moving.clear();atTime=NaN;scanReach=0;engine.clearTraffic();world.tracked=0;world.lastEvasion=null;world.rollReview=null;
  }
  function sweep(p,q,r=22){
    const u=at(p),v=at(q),ds=Math.min(Math.abs(u-v),sky-Math.abs(u-v));
    prepare(u,ds+Math.max(40,r));
    const id=engine.ray(...p,...q,r);
    if(id<0)return null;
    const b=describe(id);
    return {id:b.id,zone:b.zone,object:b.kind,fraction:out[0],bottom:b.bottom??-4};
  }
  function cellSweep(p,q,r,t0=0,t1=0){
    const u=at(p),v=at(q),ds=Math.min(Math.abs(u-v),sky-Math.abs(u-v));
    prepare(u,ds+Math.max(40,r));
    const fixed=result(engine.cellCast(...p,...q,r));
    const live=trafficSweep(p,q,r,t0,t1);
    return live&&(!fixed||live.fraction<fixed.fraction)?live:fixed;
  }
  function senseCell(core,p){
    if(!traffic||!core?.s)return;
    const t=core.s.t;
    const d=flat?{siteE:p[0],siteN:p[1],siteU:p[2]}:
      {sectorS:at(p)-DECK_S,c:p[1],height:RF-Math.hypot(p[0],p[2])};
    sense(d,t,1000,core);
  }
  function trafficSweep(p,q,r,t0,t1){
    return moving.size?result(engine.trackCast(...p,...q,r,t0,t1)):null;
  }
  function nearest(p,range=250){
    prepare(at(p),range+32);
    const id=engine.nearSite(...p,range);
    if(id<0)return null;
    const b=describe(id);
    return {id:b.id,zone:b.zone,metres:out[0]};
  }
  function contact(core,p,prior){
    prepare(at(p),prior?Math.hypot(p[0]-prior[0],p[1]-prior[1],p[2]-prior[2])+50:50);
    if(traffic){
      const hop=prior?Math.hypot(p[0]-prior[0],p[1]-prior[1],p[2]-prior[2]):0;
      // The highest road is under four metres. Skip route queries far above
      // the road, but retain static hull checks and all other traffic sources.
      if(flat) sense(core.s,core.s.t,Math.max(1500,hop+50,4*(core.s.tas||0)+500),core);
      else if(traffic!==nearbyShuttles||core.deck?.height<=32+hop||moving.size)sense(core.deck,core.s.t,26+hop,core);
    }
    const {s}=core,axes=bodyAxes([s.qw,s.qx,s.qy,s.qz]);
    const X=flat?[1,0,0]:[s.ringRefE,s.ringRefN,s.ringRefU],Y=flat?[0,1,0]:[s.ringAxE,s.ringAxN,s.ringAxU],Z=cross(X,Y);
    let j=8;
    for(const a of [axes.fwd,axes.right,axes.down]){out[j++]=dot(X,a);out[j++]=dot(Y,a);out[j++]=dot(Z,a);}
    const id=engine.contact(...(prior||p),...p,prior?1:0,s.gear>.5?1:0);
    if(id<0)return null;
    return world.lastContact={...result(id),part:out[1]};
  }
  function remember(h,heading){
    const f=-10*(h.pitch||0)+(h.tx||0),r=10*(h.roll||0)+(h.ty||0);
    previous.ts=f*Math.cos(heading)-r*Math.sin(heading);
    previous.tc=f*Math.sin(heading)+r*Math.cos(heading);
  }
  function threat(d,a,pilot,hold,core){
    const s=core.s,vel=[d.along,d.across,d.vertical],dt=s.t-(previous?.t??-1);
    const speed=Math.hypot(...vel);
    world.rollReview=world.lastPrediction=null;
    if(!Number.isFinite(speed)||d.height>510||Math.abs(d.c)>750){previous=null;return null;}
    if(previous&&dt>0&&dt<=.081){
      const alpha=-Math.expm1(-dt/.18);
      for(let j=0;j<3;j++)accel[j]+=alpha*(limit((vel[j]-previous.v[j])/dt,-35,35)-accel[j]);
    }else if(dt!==0)accel=[0,0,0];
    const heading=(d.heading||0)*rad;
    const deck=hold&&Number.isFinite(d.setAlong)&&Number.isFinite(d.setAcross);
    // The public set speeds include the previous direct stick command.
    // Remove it before predicting a new command so it isn't counted twice.
    const old=dt>0&&dt<=.081&&previous?.deck?previous:null;
    const retainedS=deck?d.setAlong-(old?.ts||0):0;
    const retainedC=deck?d.setAcross-(old?.tc||0):0;
    previous={t:s.t,v:vel,deck,ts:0,tc:0};
    if(deck)remember(pilot,heading);
    const start=DECK_S+d.sectorS;
    const hover=hold||d.along>=-55||core.tv?.flying>.5||Math.abs(d.across)>Math.abs(d.along);
    const horizon=hover?limit(2.2+speed/3.5,3,26):6;
    let treeReach=Math.min(sky*.5,Math.abs(d.along)*horizon*1.12+Math.abs(accel[0])*2*horizon+150);
    let trafficReach=Math.min(6500,150+4*speed);
    prepare(start,treeReach);
    if(traffic)sense(d,s.t,trafficReach);
    let id=engine.predict(start,d.c,d.height,...vel,...accel,a.bank||0,d.apparentG||0,pilot.pitch||0,pilot.roll||0,pilot.yaw||0,pilot.tx||0,pilot.ty||0,heading,hover?1:0,
      deck?1:0,Number.isFinite(pilot.throttle)?pilot.throttle:.5,retainedS,retainedC);
    // The native guard still checks its own recoveries every flight step.
    // A control forecast constructed for a fixed bank does not describe
    // a rolling wing. Use the actual rotating trajectory when available.
    // Keep urgent velocity and traffic warnings. On a sustained pitch
    // command also check distant traffic against the same real curve. The
    // C++ segment scan tests movers too, including each reversal.
    // In a pitch reversal the craft can climb straight up and pass through
    // zero along-track speed twice. Predict the actual path even there. A deck
    // translation or a long tangent from the apex is the wrong motion.
    if(hold || a.inside<.5 || core.tv?.hands!==1 || core.tv.on || s.t<lastPitch || dt>.081)lastPitch=-Infinity;
    if(s.ringPitch || (!hold && Math.abs(pilot.pitch)>.50 && Math.abs(pilot.roll)<.2))lastPitch=s.t;
    // The path can still be curving up after the stick has centered.
    const pitching=s.t-lastPitch<=3;
    if(!hold && (!hover || pitching) && a.inside>.5 && core.tv?.hands===1 && !core.tv.on &&
       // Include the spin-down and a knife-edge release: the held-bank
       // forecast cannot anticipate which side of the horizon will settle.
       (pitching || Math.abs(pilot.roll)>.20 || (s.ringRoll && Math.abs(pilot.roll)<.02 &&
        (Math.abs(a.bank)>78 || Math.abs(core.tv.rollRate)>15))) && core.m?._oc_roll_path &&
       (id<0 || (!out[6] && (out[1]!==4 || (pitching && out[0]>1.25))))){
      const inputs=[...dims.map(k=>pilot[k]||0),pilot.gear?1:0,pilot.brake||0];
      const hasAxes=core.m._oc_path_axes?.()===1;
      // Check the pilot AND the prospective escape. A vertical reversal or
      // recovery can run outside the band estimated from current velocity.
      // This uses the craft's path to widen a present-time observation only.
      function scanCopy(ptr,count){
        const offset=ptr/8,n=3*(count+1),heap=core.m.HEAPF64;
        const knots=heap.subarray(offset,offset+n);
        const axes=hasAxes?heap.subarray(offset+184,offset+184+n):null;
        if(knots.length!==n||!knots.every(Number.isFinite)||
           (hasAxes&&(axes.length!==n||!axes.every(Number.isFinite))))return null;
        let reach=0,range2=0;
        for(let j=0;j<n;j+=3){
          if(hasAxes&&Math.abs(axes[j]**2+axes[j+1]**2+axes[j+2]**2-1)>.001)return null;
          const diff=Math.atan2(knots[j],knots[j+2])*RF-start;
          reach=Math.max(reach,Math.abs(diff-sky*Math.round(diff/sky)));
          if(traffic&&j<=3*40){
            const dx=knots[j]-knots[0],dy=knots[j+1]-knots[1],dz=knots[j+2]-knots[2];
            range2=Math.max(range2,dx*dx+dy*dy+dz*dz);
          }
        }
        if(reach+60>treeReach){treeReach=reach+60;prepare(start,treeReach);}
        if(traffic&&Math.sqrt(range2)+150>trafficReach){
          trafficReach=Math.min(6500,Math.sqrt(range2)+150);
          sense(d,s.t,trafficReach);
        }
        rollPath.set(knots);
        if(hasAxes)axesPath.set(axes);
        return engine.scanRoll(count,hasAxes?1:0);
      }
      const ptr=core.m._oc_roll_path(...inputs,0);
      if(ptr){
        const count=core.m.HEAPF64[ptr/8+rollPath.length];
        if(Number.isInteger(count)&&count>0&&count<=60){
          const time=out[0],path=out[1],height=out[2];
          const refined=scanCopy(ptr,count);
          if(refined!==null){
            // Incomplete forecasts may add protection, never revoke it.
            if(count===60||(refined>=0&&(id<0||out[0]<time)))id=refined;
            else {out[0]=time;out[1]=path;out[2]=height;}
            // Can the pilot keep this tick and still fly the actual bank
            // recovery? Permit it only on a complete, obstruction-free plan.
            // Recheck on every tick. Never overrule a moving-object warning.
            if(id>=0 && out[1]===5 && out[0]>DT && !core.guard?.flying){
              const saved=[out[0],out[1],out[2]];
              const crossing=out[3],movingTime=out[4],movingTop=out[5];
              const capture=hover && pitching && d.height<300;
              const recover=core.m._oc_roll_path(...inputs,(capture?2:0)+(saved[2]<35?1:2));
              let obstruction=null;
              if(recover && core.m.HEAPF64[recover/8+rollPath.length]===60){
                obstruction=scanCopy(recover,60);
              }
              out.set(saved);
              const room=obstruction===-1;
              world.rollReview={time:s.t,object:describe(id).id,impactSeconds:saved[0],
                canWait:room&&crossing<0,complete:obstruction!==null,
                blockedBy:obstruction!==null&&obstruction>=0?describe(obstruction).id:null,
                crossing:crossing>=0?describe(crossing).id:null};
              if(room){
                id=crossing;
                if(id>=0){out[0]=movingTime;out[1]=4;out[2]=movingTop;}
              }
            }
          }
        }
      }
    }
    if(id<0){world.lastPrediction=null;return null;}
    low=out[2]<35;
    return world.lastPrediction={b:describe(id),seconds:out[0],path:['velocity','curve','control','deck','traffic','roll'][out[1]],hover};
  }
  function steer(d,a,h,hold,core){
    if(!hold&&world.lastPrediction?.hover&&d.height<300&&core.s.ringRange<7000){
      core.sas(SAS.deck);
      hold=Math.round(core.s.sas)===SAS.deck;
    }
    world.lastEvasion=null;
    if(hold&&world.lastPrediction?.b?.moving&&moving.size){
      const chosen=engine.evasive(DECK_S+d.sectorS,d.c,d.height,d.along,d.across,d.vertical,(d.heading||0)*rad,a.pitch||0,a.bank||0);
      if(chosen>=0){
        const o={...h};dims.forEach((k,j)=>o[k]=out[j]);
        world.lastEvasion={candidate:chosen,clearance:out[7],t:core.s.t};
        if(previous?.deck)remember(o,(d.heading||0)*rad);
        return o;
      }
    }
    dims.forEach((k,j)=>out[j]=h[k]||0);
    engine.steer(d.c,d.height,d.along,d.across,d.vertical,a.airspeed,a.pitch,a.bank,d.heading,hold?1:0,low?1:0,Math.abs(d.c)>50?1:0);
    const o={...h};
    dims.forEach((k,j)=>o[k]=out[j]);
    if(previous?.deck)remember(o,(d.heading||0)*rad);
    return o;
  }
  // The static index stays local. Only the predictor history and the last
  // observed moving hulls belong to a recorded flight.
  world.history31=()=>({previous,accel,low,lastPitch,moving,atTime});
  world.continue31=data=>{
    if(!data)return;
    previous=data.previous;accel=data.accel;low=data.low;lastPitch=data.lastPitch;
    moving=data.moving;atTime=data.atTime;scanReach=-1;
  };
  return Object.assign(world,{sweep,cellSweep,senseCell,trafficSweep,nearest,contact,threat,steer,reset,prepare});
}
