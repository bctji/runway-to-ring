// Original procedural silhouettes in a building's local street frame.
// x and y lie in the street grid, z points up. Each grouped set of three
// vertices is a face. The aircraft uses these same faces at every tier. MIT.
export const SKIN15 = Object.freeze({
  glass:0, outline:1, cross:2, ribbon:3, metal:4, lamp:5, truss:6, fins:7, gold:8,
});
const M=SKIN15, TAU=2*Math.PI;
const steel=[.25,.32,.36],silver=[.57,.62,.63],cream=[.69,.54,.39],dark=[.07,.10,.14];
const gold=[1,.58,.18],pearl=[1,.91,.72],teal=[.075,.32,.34];
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const scale=(a,s)=>a.map(x=>x*s);
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
const unit=p=>scale(p,1/Math.hypot(...p));
const corners=(w,d,z,x=0,y=0)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[x+w*a/2,y+d*b/2,z]);
const ring=(n,r,z,x=0,y=0,aspect=1)=>Array.from({length:n},(_,i)=>{
  const a=TAU*i/n;
  return [x+r*Math.cos(a),y+aspect*r*Math.sin(a),z];
});

class Hull {
  constructor(){
    this.positions=[]; this.uv=[]; this.finish=[]; this.tint=[]; this.lights=[];
  }
  face(a,b,c,d,kind,color){
    const w=Math.hypot(...sub(b,a)), h=Math.hypot(...sub(d??c,a));
    const point=(p,u,v)=>{
      this.positions.push(...p);
      this.uv.push(u,v);
      this.finish.push(w,h,kind);
      this.tint.push(...color);
    };
    point(a,0,0);point(b,1,0);point(c,1,1);
    if(d){point(a,0,0);point(c,1,1);point(d,0,1);}
  }
  cap(points,color){
    for(let i=2;i<points.length;i++)this.face(points[0],points[i-1],points[i],null,M.metal,color);
  }
  shell(lower,upper,kind,color,cap=true){
    for(let i=0;i<lower.length;i++){
      const j=(i+1)%lower.length;
      this.face(lower[i],lower[j],upper[j],upper[i],kind,color);
    }
    if(cap){this.cap(lower.slice().reverse(),dark);this.cap(upper,steel);}
  }
  box(w,d,a,b,kind,color,x=0,y=0){
    this.shell(corners(w,d,a,x,y),corners(w,d,b,x,y),kind,color);
  }
  tube(r,a,b,color,x=0,y=0,n=10,kind=M.metal){
    this.shell(ring(n,r,a,x,y),ring(n,r,b,x,y),kind,color);
  }
  strut(a,b,r,color,kind=M.truss){
    const v=unit(sub(b,a)),u=scale(unit(cross(Math.abs(v[2])>.93?[1,0,0]:[0,0,1],v)),r);
    const z=cross(v,u);
    const offsets=[u,add(scale(u,-.5),scale(z,.8660254)),sub(scale(u,-.5),scale(z,.8660254))];
    this.shell(offsets.map(p=>add(a,p)),offsets.map(p=>add(b,p)),kind,color,false);
  }
}

// A triangulated shell surrounds a smaller drum. Successive latitude rings
// have different counts. Join them by walking both longitudes in order,
// including the last seam. Every LED sits on an actual junction.
function reunion(g,h){
  const radius=18.6,center=h-radius-.17;
  g.tube(9.7,-.55,3.9,steel,0,0,16);
  g.tube(2.7,3.9,center-7,dark);
  for(let i=0;i<3;i++){
    const a=TAU*i/3,x=4*Math.cos(a),y=4*Math.sin(a);
    g.tube(1.98,3.9,center-6,silver,x,y,12);
    g.tube(.24,4,center-7,pearl,x*1.46,y*1.46,6,M.lamp);
  }
  g.shell(ring(24,6.6,center-13),ring(24,13.3,center-7.8),M.metal,steel);
  g.tube(13.3,center-7.8,center+5.8,[.10,.22,.26],0,0,32,M.glass);
  for(const z of [-7.7,-3.2,1.35,5.8]){
    g.tube(13.66,center+z-.34,center+z+.2,silver,0,0,32);
    g.tube(13.68,center+z+.2,center+z+.38,pearl,0,0,32,M.lamp);
  }
  g.shell(ring(24,13,center+6.18),ring(24,8.9,center+8.5),M.metal,dark);
  g.tube(3,center+8.5,center+11.5,steel);
  const counts=[1,6,12,17,22,26,29,33,29,26,22,17,12,6,1];
  let prev;
  const join=(a,b)=>g.strut(a,b,.155,silver);
  for(const [k,n] of counts.entries()){
    const phi=Math.PI*(k/(counts.length-1)-.5),z=center+radius*Math.sin(phi);
    const row=ring(n,radius*Math.cos(phi),z);
    for(const [j,p] of row.entries()){
      g.lights.push({p,color:[1,.95,.84],type:1});
      if(n>1)join(p,row[(j+1)%n]);
    }
    if(prev){
      const m=prev.length;
      if(m===1)for(const p of row)join(prev[0],p);
      else if(n===1)for(const p of prev)join(p,row[0]);
      else {
        let i=0,j=0;
        while(i<m||j<n){
          join(prev[i%m],row[j%n]);
          if((i+1)*n<=(j+1)*m)i++;
          else j++;
        }
      }
    }
    prev=row;
  }
}

// A small rooftop emblem assembled in steel and red tubing. It has its
// own supports and silhouette from either side of the street.
function pegasus(g,h){
  const path=[[-8,4],[-5,7],[0,7],[-4,14],[1,12],[4,8],[5,11],[9,10],[7,9],
    [6,6],[8,3],[7,2],[4,5],[1,5],[-2,2],[-5,1],[-3,4],[-5,5],[-8,4]];
  const foot=h-14.2;
  for(const x of [-3,3])g.tube(.26,foot-2,foot+6,dark,x);
  for(let i=1;i<path.length;i++){
    const p=([x,z])=>[x,-.32,z+foot];
    g.strut(p(path[i-1]),p(path[i]),.19,[1,.09,.025],M.lamp);
  }
}

function building(g,q){
  const {w,d,h,style,roof}=q;
  const glass=[.13,.28,.35],bronze=[.32,.19,.13];
  const wall=(top,kind=M.glass,color=glass)=>g.box(w*.985,d*.985,4.4,top,kind,color);
  g.box(w,d,-.55,4.4,M.metal,style==='outline'?dark:steel);
  switch(style){
    case 'outline':
      // Dark graphite glazing. All four long edges and the top return
      // are traced on the faces themselves to avoid distant z-fighting.
      wall(h,M.outline,[.012,.024,.027]);
      break;
    case 'cross':
      wall(roof,M.cross,[.15,.23,.27]);
      for(const [x,y,top] of [[0,0,h],[15,9,245],[-15,9,249],[15,-9,238],[-15,-9,242]]){
        g.tube(1.3,roof,roof+5.8,silver,x,y,8);
        g.tube(.56,roof+5.8,top,pearl,x,y,6,M.lamp);
        for(const side of [-1,1])g.strut([x+side*4,y,roof],[x,y,roof+(top-roof)*.57],.33,silver);
      }
      break;
    case 'gable':
      wall(h-27,M.fins,cream);
      for(let i=0;i<4;i++) {
        const z=h-27+i*4;
        g.box(w*(.94-i*.068),d*(.94-i*.076),z,z+4,M.glass,bronze);
      }
      g.shell(corners(w*.72,d*.66,h-11),corners(w*.69,d*.05,h),M.metal,cream);
      break;
    case 'keyhole': {
      const a=h-39;
      wall(a,M.fins,[.17,.34,.42]);
      // Real opening below the crown. The observer can see sky through it.
      for(const sign of [-1,1])g.box(.305*w,d*.9,a,h-9,M.glass,glass,sign*w*.326);
      g.shell(corners(.957*w,.9*d,h-9),corners(.89*w,.26*d,h),M.metal,silver);
      break;
    }
    case 'prism':
    case 'sail': {
      const base=corners(.986*w,.986*d,h*.54);
      const peak=[-.29*w,.18*d,h];
      wall(h*.54,M.glass,style==='prism'?teal:glass);
      for(let i=0;i<4;i++)g.face(base[i],base[(i+1)%4],peak,null,M.glass,
        i%2?[.095,.42,.4]:[.12,.27,.33]);
      break;
    }
    case 'crown':
    case 'lantern': {
      const tube=style==='lantern',light=tube?gold:pearl;
      wall(h-24,M.fins,tube?bronze:cream);
      g.box(w,d,h-24,h-22,M.lamp,light);
      g.box(w*.82,d*.82,h-22,h-13,M.fins,tube?cream:glass);
      if(tube){
        g.shell(ring(8,17,h-13),ring(8,12,h-3),M.glass,bronze);
        g.tube(12.2,h-3,h,light,0,0,8,M.lamp);
      }else g.shell(corners(w*.78,d*.78,h-13),corners(w*.31,d*.31,h),M.metal,bronze);
      break;
    }
    case 'steps':
      wall(.67*h,M.fins,cream);
      for(let i=0;i<3;i++){
        const z=h*(.67+.11*i),a=w*(.88-i*.16);
        g.box(a,.83*d,z,z+.11*h,M.glass,bronze);
        g.box(a+.6,.85*d,z+.11*h-1,z+.11*h,M.lamp,gold);
      }
      break;
    case 'pegasus':
      wall(h-21,M.fins,cream);
      g.box(.8*w,.8*d,h-21,h-15,M.metal,cream);
      pegasus(g,h);break;
    case 'omni':
      for(let i=0;i<9;i++){
        const x=(i-4)*w/9;
        g.box(w/9,d*.64,4.4,h,M.ribbon,glass,x,.0028*x*x-.06*d);
      }
      break;
    default:
      wall(h-3,style==='gold'?M.gold:M.glass,style==='gold'?[.45,.30,.16]:style==='bronze'?bronze:glass);
      g.box(w,d,h-3,h-2,M.metal,silver);
      g.box(w*.35,d*.36,h-2,h,M.metal,dark);
  }
  if(h>=150)g.lights.push({p:[0,0,h+.12],color:[1,.065,.018],type:2});
}

const cache=new WeakMap();
export function makeLandmark15(q){
  if(cache.has(q))return cache.get(q);
  const g=new Hull();
  if(q.style==='reunion')reunion(g,q.h);
  else building(g,q);
  const shape={positions:new Float32Array(g.positions),uv:new Float32Array(g.uv),
    finish:new Float32Array(g.finish),tint:new Float32Array(g.tint),lights:g.lights};
  cache.set(q,shape);
  return shape;
}
