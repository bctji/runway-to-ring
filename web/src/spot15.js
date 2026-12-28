// Optional desktop spectator lenses. Positions are metres east, north and
// up at the 17C threshold. This module owns no clock or controller. MIT.
import {RE} from './frames.js';
import {ringAxes} from './ring-view.js';
import {SKYLINE15} from './skyline15-plan.js';

const reunion=SKYLINE15.find(q=>q.style==='reunion');
const fort=SKYLINE15.find(q=>q.city==='Fort Worth'&&q.style==='lantern');
function pose(eye,target){
  const [e,n,h]=eye,r=Math.hypot(e,n,h+RE);
  return {eye,target,up:[e/r,n/r,(h+RE)/r]};
}
function from(q,x,y,z){return [q.x+x,q.y+y,q.base+z];}
function runway(){return pose([-156,285,65],[-100,-335,5]);}

// Follow the opening 17R departure by its stable identity. Sorting by
// current range could cut from a departing aircraft to a passing taxi jet.
// If the renderer has not sampled the current tick yet, use the traffic
// controller's private preview. Never advance its live decision queue.
function apron(ctx){
  const traffic=ctx?.traffic15,s=ctx?.s;
  if(!traffic?.enabled||!Number.isFinite(s?.t)||s.t<0)return runway();
  const actors=traffic.et===s.t?traffic.air:traffic.airport?.preview(s.t,s);
  const a=actors?.find(q=>q.id===1501&&q.runway==='17R');
  if(!a||![a.e,a.n,a.h,a.heading].every(Number.isFinite))return runway();
  const yaw=a.heading*Math.PI/180,x=Math.sin(yaw),y=Math.cos(yaw);
  const eye=[a.e-64*y+31*x,a.n+64*x+31*y,a.h+13];
  const target=[a.e+5*x,a.n+5*y,a.h+1.3];
  return pose(eye,target);
}
// A tracking camera in the rotating frame. No change to controls, simulation
// speed or the personal-replay camera. The two pilots remain independently flown.
function shipView(ctx,id){
  const s=ctx?.s,m=ctx?.traffic15;
  if(!s||s.ringRange>18000||!m?.enabled||!ctx.core.ringAir?.open)return null;
  const a=(m.rt===s.t?m.ships:m.station.preview(s.t,ctx.core.deck,s)).find(a=>a.id===id);
  if(!a)return null;
  const u=a.s/5000,sn=Math.sin(u),cs=Math.cos(u),ax=ringAxes(s);
  const center=[s.ringE,s.ringN,s.ringU];
  const up=center.map((_,i)=>-sn*ax.x[i]-cs*ax.z[i]);
  const along=center.map((_,i)=>cs*ax.x[i]-sn*ax.z[i]);
  const local=(f,r,h)=>center.map((v,i)=>v+along[i]*f+ax.y[i]*(a.c+r)+up[i]*(a.h+h-5000));
  return {eye:local(-36,45,12),target:local(-3,0,.1),up};
}
export function spotPose15(name,ctx){
  switch(name){
    case 'freight':return ctx?.port17?.freight?.pose(ctx.s)??null;
    case 'gateway':return shipView(ctx,31);
    case 'atlas':return shipView(ctx,8);
    case 'dallas':return pose(from(reunion,-248,-25,121),from(reunion,240,180,78));
    case 'fort-worth':return pose(from(fort,103,-320,143),from(fort,-42,-40,80));
    case '17c':return runway();
    case 'apron':return apron(ctx);
    default:return null;
  }
}
