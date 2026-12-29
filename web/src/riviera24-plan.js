// Riviera · survey, footprint and accepted-time state. No graphics,
// player controls, wall clock, storage or hidden timer dependencies. MIT.
const {PI,sqrt,hypot,abs,max,min,ceil,cos}=Math;
const clip=(v,a=0,b=1)=>max(a,min(b,v));
const smooth=x=>x*x*(3-2*x);
const finite=Number.isFinite;
const radius=.255;
export const levels24=Object.freeze({roof:72,suite:57.6,lobby:0});
export const pool24=Object.freeze({
  left:-5.7,right:14.32,far:-12.864,lip:-1.43,deep:-6.36,water:71.878,bottom:70.08
});
export const elevator24=Object.freeze({x:-1.4,left:-3.2,right:.4,front:7.80,back:10.89,half:1.027,gate:.91});
const E=elevator24,P=pool24;
const validLevel=level=>typeof level==='string'&&Object.hasOwn(levels24,level);
const inPool=(x,z)=>x>=P.left&&x<=P.right&&z>=P.far&&z<=P.lip;
export const poolGrade24=z=>72-(72-P.bottom)*clip((P.lip-z)/(P.lip-P.deep));
// In deep water the feet float above the mosaic instead of walking along
// the tiles. The eye separately rides at a consistent breathing height.
export function roofGrade24(x,z){return inPool(x,z)?max(70.49,poolGrade24(z)):72}
const stations=(x,y,z,yaw=0,pitch=0)=>Object.freeze({x,y,z,yaw,pitch});
export const stationsRiviera24=Object.freeze({
  roof:stations(-4.86,72,1.76,.131,-.035),
  pool:stations(3.86,70.49,-8.43,.146,.123),
  lift:stations(E.x,72,9.4,0,.035),
  suite:stations(-1.4,57.6,5.89,.203,-.026),
  bed:stations(-2.087,57.6,-5.104,1.123,.036),
  window:stations(6.9,57.6,-8.43,.48,.17),
  lobby:stations(E.x,0,5.92,0,.04),
  transit:stations(E.x,0,-18.5,PI,.071),
  lounger:stations(-7.07,72,-4.61,-.48,-.096),
  lounge:stations(3.59,57.6,-3.07,.693,-.084),
  lamp:stations(-3.01,57.6,-3.02,-1.64,-.128)
});
export const umbrellas24=[[-10.04,-6.93,0xd06d48],[10.46,3.62,0x228284]];
export const cots24=[[-11.48,-6.76],[-8.59,-6.76],[9.015,3.64],[11.914,3.64]];
export const pots24={
  roof:[[-14.006,-11.817],[-14.057,-1.818],[-5.305,8.312],[2.587,8.247],[14.115,8.708]],
  suite:[[-4.341,-8.671],[8.747,-8.769],[1.745,6.733],[8.458,1.843]],
  lobby:[[-4.143,-8.433],[4.122,-8.466],[-5.15,6.685],[2.33,6.68],[-5.36,-14.67],[4.67,-14.67]]
};
export const suite24=Object.freeze({x0:-5.55,x1:9.8,z0:-9.96,z1:7.8,ceiling:3.851});
export const lobby24=Object.freeze({x0:-11.4,x1:9.8,z0:-9.96,z1:7.8,ceiling:5.25});
export const roof24=Object.freeze({x0:-15.82,x1:15.82,z0:-14.28,z1:12.56});
const blockers={roof:[],suite:[],lobby:[]};
function solid(k,name,x,z,w,d){blockers[k].push({name,x,z,w,d})}
const roof=(...args)=>solid('roof',...args);
const suite=(...args)=>solid('suite',...args);
const lobby=(...args)=>solid('lobby',...args);
for(const key of Object.keys(levels24)){
  for(const [x,z] of pots24[key])solid(key,'palm',x,z,1.03,1.03);
  for(const s of [-1,1]){
    solid(key,'lift side',E.x+s*1.749,9.345,.124,3.1);
    solid(key,'lift jamb',E.x+s*1.427,7.8,.79,.21);
  }
  solid(key,'lift glass',E.x,E.back,3.62,.165);
}
for(const [x,z] of umbrellas24)roof('drinks',x,z-.046,.77,.885);
for(const [x,z] of cots24)roof('lounger',x,z,1.01,2.19);
roof('towel rail',-6.21,9.922,2.1,.62);
roof('shower',-13.788,4.989,.74,2.229);
roof('lifebuoy',-6.907,-11.75,1.091,.354);
roof('couch',-10.68,9.937,4.083,1.053);
roof('coffee table',-10.68,7.871,2.266,1.229);
roof('towels',4.455,10.146,2.002,1.023);
for(const x of [-14.34,-7.31])for(const z of [5.924,10.899])roof('pergola post',x,z,.24,.24);
suite('headboard',-5.391,-5.104,.279,4.95);
suite('bed',-4.023,-5.104,2.599,2.347);
for(const z of [-6.849,-3.359])suite('nightstand',-4.738,z,.902,.797);
suite('wardrobe',-5.025,4.064,.96,4.6);
suite('screen',1.228,3.446,.333,3.961);
suite('sofa',5.691,-1.428,4.017,1.208);
suite('low table',5.85,-3.773,2.279,1.053);
suite('easy chair',7.775,-5.36,1.367,1.352);
suite('desk',8.997,4.914,1.27,3.276);
suite('chair',7.564,4.81,1.063,1.096);
suite('valet',4.803,7.238,3.07,1.019);
suite('bench',-.414,-8.551,2.31,.665);
lobby('desk',-7.932,-.416,4.988,1.537);
lobby('bank',-8.231,6.837,4.768,.982);
lobby('settee',6.667,-1.909,3.913,1.106);
lobby('table',6.665,-4.117,2.184,1.215);
lobby('cart',3.545,3.841,1.51,.977);
lobby('station',2.56,-18.34,3.513,1.094);
lobby('timetable',-4.783,-18.291,.888,1.525);
for(const x of [-7.985,6.03])lobby('canopy post',x,-13.533,.511,.511);
for(const [x,w] of [[-7.38,8.31],[5.177,9.318]])lobby('glass',x,-9.96,w,.16);
export const obstaclesRiviera24=Object.freeze(blockers);

function collides(b,x,z){
  const dx=max(0,abs(x-b.x)-b.w/2),dz=max(0,abs(z-b.z)-b.d/2);
  return dx*dx+dz*dz<radius*radius;
}
function inCabin(x,z){
  return x>=E.left+.38&&x<=E.right-.38&&z>=E.front+.417&&z<=E.back-.399;
}
function blocked(k,x,z){
  if(k==='roof'){
    if(x<roof24.x0+radius||x>roof24.x1-radius||z<roof24.z0+radius||z>roof24.z1-radius)return true;
    // Entry and exit on the full-width submerged slope only. A player
    // cannot step through a vertical infinity edge or climb its wall.
    if(z<P.lip+.01){
      if(z>P.far-radius&&(abs(x-P.left)<radius||abs(x-P.right)<radius))return true;
      if(x>P.left-radius&&x<P.right+radius&&abs(z-P.far)<radius)return true;
    }
  }else{
    const area=k==='suite'?suite24:lobby24;
    if(x<area.x0+radius||x>area.x1-radius||z<(k==='suite'?area.z0:-21.04)+radius)return true;
    if(z>E.front-radius&&(abs(x-E.x)>E.half-radius&&z<E.front+.285||x<E.left+.316||x>E.right-.316||z>E.back-.34))return true;
    if(k==='lobby'&&z<-10.2&&(x< -9.41||x>7.492))return true;
  }
  return blockers[k].some(b=>collides(b,x,z));
}

export function createRiviera24(level='roof'){
  if(!validLevel(level))level='roof';
  return {version:24,level,target:level,elapsed:0,lights:true,asleep:false,rest:0,returnX:0,returnZ:0};
}
// A cosine acceleration ramp joins constant speed without speed or
// acceleration discontinuities. Gate travel is outside the ride time.
function travel(h){
  const d=abs(levels24[h.level]-levels24[h.target]);
  const ramp=min(2.94,sqrt(d/1.478)),speed=min(5.71,d/ramp);
  const coast=max(0,d/speed-ramp);
  return {d,ramp,speed,coast,duration:2*E.gate+2*ramp+coast};
}
export function rideRiviera24(h){
  const start=levels24[h.level];
  if(h.level===h.target)return {y:start,gate:1,duration:0,velocity:0};
  const {d,ramp,speed,coast,duration}=travel(h);
  const sign=levels24[h.target]>start?1:-1;
  const t=clip(h.elapsed-E.gate,0,2*ramp+coast),rt=2*ramp+coast-t;
  const acc=u=>speed*.5*(u-ramp/PI*Math.sin(u*PI/ramp));
  const dist=t<ramp?acc(t):rt<ramp?d-acc(rt):speed*(t-ramp*.5);
  const v=min(t,rt,ramp);
  return {y:start+dist*sign,duration,velocity:sign*speed*.5*(1-cos(v*PI/ramp)),
    gate:1-smooth(clip(min(h.elapsed,duration-h.elapsed)/E.gate))};
}
function besideBed(x,z){
  return x>=-2.46&&x<=-1.03&&abs(z+5.104)<=1.085;
}
export function restoreRiviera24(raw){
  let h=raw;
  if(typeof raw==='string'){
    if(raw.length>768)return null;
    try{h=JSON.parse(raw)}catch{return null}
  }
  if(!h||typeof h!=='object'||Array.isArray(h)||Object.keys(h).length!==9||
    !Object.keys(createRiviera24()).every(k=>Object.hasOwn(h,k))||h.version!==24||
    !validLevel(h.level)||!validLevel(h.target)||typeof h.lights!=='boolean'||typeof h.asleep!=='boolean'||
    ![h.rest,h.returnX,h.returnZ,h.elapsed].every(finite)||h.rest<0||h.rest>1||h.elapsed<0)return null;
  if(h.level===h.target?h.elapsed!==0:h.elapsed>=travel(h).duration)return null;
  if(h.asleep||h.rest){
    if(h.level!=='suite'||h.target!==h.level||!besideBed(h.returnX,h.returnZ)||blocked('suite',h.returnX,h.returnZ))return null;
  }else if(h.returnX!==0||h.returnZ!==0)return null;
  return {...h};
}
function restPose(h){
  const t=smooth(h.rest);
  return {x:h.returnX*(1-t)-4.694*t,z:h.returnZ*(1-t)-5.104*t,y:levels24.suite+.606*t};
}
export function validRiviera24(p,h){
  if(!p||!h||![p.x,p.y,p.z].every(finite)||!validLevel(h.level)||!validLevel(h.target))return false;
  if(h.asleep||h.rest>0){
    const a=restPose(h);return hypot(p.x-a.x,p.y-a.y,p.z-a.z)<.002;
  }
  if(h.target!==h.level)return inCabin(p.x,p.z)&&abs(p.y-rideRiviera24(h).y)<.003;
  const y=h.level==='roof'?roofGrade24(p.x,p.z):levels24[h.level];
  return abs(p.y-y)<.003&&!blocked(h.level,p.x,p.z);
}
export function swimRiviera24(p,h){
  if(h.level!=='roof'||h.target!=='roof'||!inPool(p.x,p.z))return 0;
  return smooth(clip((P.water-p.y-.15)/1.148));
}
export function eyeRiviera24(p,h,height=1.61){
  const high=finite(height)?clip(height,.35,2.49):1.61;
  if(h.rest>0)return p.y+high+(.438-high)*smooth(h.rest);
  if(h.level==='roof'&&h.target==='roof'&&inPool(p.x,p.z)){
    const t=swimRiviera24(p,h);
    return max(P.water+.201,(p.y+high)*(1-t)+(P.water+.226)*t);
  }
  return p.y+high;
}
export function walkRiviera24(p,dx,dz,h){
  const q={x:p.x,y:p.y,z:p.z};
  const d=hypot(dx,dz);
  if(!finite(d)||!d||h.level!==h.target||h.asleep||h.rest>0||!validRiviera24(p,h))return q;
  const length=min(48,d),count=ceil(length/.04);
  const scale=length/(count*d);
  function tryPoint(x,z){
    const y=h.level==='roof'?roofGrade24(x,z):levels24[h.level];
    if(abs(y-q.y)<.058&&!blocked(h.level,x,z)){q.x=x;q.z=z;q.y=y}
  }
  for(let i=0;i<count;i++){
    const k=scale*(1-.51*swimRiviera24(q,h));
    tryPoint(q.x+dx*k,q.z);tryPoint(q.x,q.z+dz*k);
  }
  return q;
}
export function nearRiviera24(p,h){
  if(!validRiviera24(p,h)||h.level!==h.target)return [];
  if(h.asleep||h.rest>0)return ['bed'];
  if(inCabin(p.x,p.z)){
    return h.level==='roof'?['suite','lobby']:h.level==='suite'?['roof','lobby']:['roof','suite'];
  }
  const a=[];
  if(h.level==='suite'){
    if(besideBed(p.x,p.z))a.push('bed');
    if(hypot(p.x+4.286,p.z+3.363)<1.97||hypot(p.x+.126,p.z-7.537)<1.93||
       hypot(p.x-8.568,p.z-4.169)<1.789)a.push('lights');
  }
  if(h.level==='lobby'&&hypot(p.x-E.x,p.z+18.5)<2.34)a.push('transit');
  return a;
}
export function actRiviera24(h,id,p){
  if(!nearRiviera24(p,h).includes(id))return false;
  if(validLevel(id)){h.target=id;h.elapsed=0}
  else if(id==='lights')h.lights=!h.lights;
  else if(id==='bed'){
    if(!h.asleep&&!h.rest){h.returnX=p.x;h.returnZ=p.z}
    h.asleep=!h.asleep;
    if(!h.asleep&&h.rest===0)h.returnX=h.returnZ=0;
  }
  // The host handles the world transfer after a successful transit action.
  return true;
}
// A new hall start may supersede a saved mid-ride visit. The original
// elevator finishes its paid motion with no passenger in the shaft.
export function vacantLift26(h,dt){
  if(h.level===h.target||!(dt>0)||!finite(dt))return;
  h.elapsed+=dt;
  if(h.elapsed>=travel(h).duration){h.level=h.target;h.elapsed=0}
}
export function stepRiviera24(h,dt,p){
  if(!finite(dt)||dt<=0||!validRiviera24(p,h))return h;
  if(h.level!==h.target){
    vacantLift26(h,dt);
    p.y=rideRiviera24(h).y;
  }else if(h.asleep||h.rest>0){
    h.rest=clip(h.rest+(h.asleep?1:-1)*dt/1.817);
    Object.assign(p,restPose(h));
    if(!h.asleep&&h.rest===0)h.returnX=h.returnZ=0;
  }
  return h;
}
