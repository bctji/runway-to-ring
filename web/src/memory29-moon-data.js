// Read only. A Moon picture is a plate, its site record and a few camera
// measurements. It cannot be handed to a flight or outpost controller. MIT.
import {practice21} from './reference21.js';
import {atFilm21} from './descent21.js';
import {encode23,decode23,fresh23} from './outpost-save23.js';
import {Station23} from './station23.js';
import {lunarLens29,lunarStars29} from './lunar-view19.js';
import {surfaceLens29,pilotLens29,recordLens29} from './memory29-moon-lens.js';
import {DIST,RM,RE} from './lunar-dynamics19.js';

const {hypot,abs,max,PI}=Math;
const cameras=['cockpit','chase','map','down'];
const scopeOf=(ctx,f)=>!f.practice?'flight':(f===ctx.pilot22?ctx.workshop23:f.workshop)?'workshop':'practice';
const viewOf=station=>station.occupied?(station.h.where==='lock'?'lock':'cabin'):station.s.mode;
const stamp=(time,p)=>[time,p.x,p.y,p.pitch,p.nozzle,p.throttle,p.gear,p.z??0,p.yaw??0,p.roll??0,p.gimbalPitch??0,p.gimbalYaw??0];
const preRoll=6;

// Only the observer of the descent has a trail. A cockpit or a camera
// bolted below it must not watch the spacecraft fly through its own eye.
function trail(host,pilot,lens){
  const time=pilot?host.s.elapsed:host.replayTime;
  const shot=pilot?host.s:atFilm21(host.film,time);
  if(!shot)return [];
  const film=[stamp(0,shot)],source=pilot?host.trail:host.film;
  if(!source||pilot&&['cockpit','down'].includes(host.camera))return film;
  for(let i=source.length-1;i>=0&&film.length<100;i--){
    const [t,x,y,pitch,nozzle,throttle,gear,z=0,yaw=0,roll=0,gp=0,gy=0]=source[i];
    const delta=t-time;
    if(delta>=film[0][0]-1e-6)continue;
    if(delta< -preRoll||pilot&&hypot(lens.eye[0]-x,lens.eye[1]-y,lens.eye[2]-z)<26)break;
    film.unshift([delta,x,y,pitch,nozzle,throttle,gear,z,yaw,roll,gp,gy])
  }
  return film
}

const orbitNumbers=['t','heading','throttle','gear','nozzle','prop','dv','moonAlt','earthAlt','groundAlt',
  'moonLongitude','moonRadial','verticalSpeed','groundSpeed','mass'];
const axes=['radial','prograde','normal'];
function environment(m,r,space=false,plan=m.plan){
  const {x,y,mx,my,absoluteTime,epoch,earthVisible}=r;
  const result={x,y,mx,my,absoluteTime,epoch,earthVisible};
  if(space){
    for(const key of orbitNumbers)result[key]=r[key];
    Object.assign(result,{phase:r.phase,thrustHeading:r.thrustHeading??null,done:r.done});
    const e=r.events?.at(-1);
    result.events=['touchdown','ascent'].includes(e?.kind)?[{kind:e.kind,t:e.t}]:[]
  }
  const b=m.window?.basis;
  return {result,stars29:lunarStars29(m),started:m.started??0,window:{basis:b?Object.fromEntries(axes.map(k=>[k,[...b[k]]])):null},
    plan:{siteLongitude:plan?.siteLongitude??null,landingTime:plan?.landingTime??null}}
}

export function captureMoon29(ctx){
  try{
    const pilot=!!ctx.pilot22?.active,host=pilot?ctx.pilot22:ctx.moon21;
    let memory;
    if(!host?.active){
      const m=ctx.moon19?.m;
      if(!m?.owns||!m.result||m.camera==='chart'||ctx.moon19.lab22)return null;
      const lens=recordLens29(lunarLens29(ctx,m),ctx.xr);
      memory={v:1,kind:'moon',site:m.result.site,scope:'flight',view:'space',camera:m.camera,
        seconds:max(0,m.result.t),mission:environment(m,m.result,true),lens,world:null,film:[],panel:null}
    }else{
      const {s,station}=host;
      const world=pilot?station?.w:host.world;
      const spot=pilot?s:station.location();
      const mount=pilot?pilotLens29(ctx,s,host.camera):surfaceLens29(ctx,spot,station.occupied,host.lastInput);
      const lens=recordLens29(mount,ctx.xr),demo=practice21[s.site];
      // Terminal flight uses the surveyed hold for the landscape and sun,
      // but the accepted pilot clock and release basis for the distant sky.
      const mission=pilot?environment(host.mission,demo.result,false,demo.plan):environment(host.mission,host.mission.result);
      if(pilot)mission.result.absoluteTime=(host.mark?.epoch||0)+(host.mark?.t||demo.result.t)+s.elapsed;
      memory={v:1,kind:'moon',site:s.site,scope:scopeOf(ctx,host),view:pilot?host.camera:viewOf(station),
        camera:pilot?host.camera:null,seconds:s.elapsed,mission,lens,world:world?encode23(world):null,
        film:trail(host,pilot,lens),panel:pilot?{prop:s.prop,dv:s.dv,groundAlt:host.ui?.reading?.agl??s.y-3,
          moonRadial:s.vy,compress:[...s.compress]}:null}
    }
    return validMoon29(memory)?memory:null
  }catch{return null}
}

const exact=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&
  Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
const num=(x,min=-1e10,max=1e10)=>Number.isFinite(x)&&x>=min&&x<=max;
function list(a,max){
  if(!Array.isArray(a)||a.length>max)return false;
  const keys=Object.keys(a);
  return keys.length===a.length&&keys.every((key,i)=>key===String(i))
}
const vec=(a,n=3,bound=1e6)=>list(a,n)&&a.length===n&&a.every(v=>num(v,-bound,bound));
const unit=(a,n=3)=>vec(a,n,1.001)&&abs(hypot(...a)-1)<.0001;
const dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
const orthogonal=([x,y,z])=>unit(x)&&unit(y)&&unit(z)&&abs(dot(x,y))+abs(dot(y,z))+abs(dot(z,x))<.001;
function validLens(l){
  if(!exact(l,['eye','q','axis','fov','near','far','shift','tracked'])||!vec(l.eye)||!unit(l.q,4)||!unit(l.axis)||
      !num(l.fov,1,175)||!num(l.near,.01,1)||!num(l.far,100,2e6)||!num(l.shift,0,.2))return false;
  const t=l.tracked;
  return t===null||exact(t,['pos','quat','fov','shift','lift'])&&vec(t.pos,3,20)&&unit(t.quat,4)&&
    num(t.fov,1,175)&&num(t.shift,-.5,.5)&&num(t.lift,-.5,.5)
}
function validMission(m,space,site){
  if(!exact(m,['result','plan','window','started','stars29'])||!list(m.stars29,3)||!orthogonal(m.stars29)||
     !num(m.started)||!exact(m.plan,['siteLongitude','landingTime'])||
     !exact(m.window,['basis']))return false;
  const {siteLongitude,landingTime}=m.plan;
  if(!(space&&siteLongitude===null)&&!num(siteLongitude,-PI,PI)||
     !(space&&landingTime===null)&&!num(landingTime,0,1e8))return false;
  const b=m.window.basis;
  if(b!==null&&(!exact(b,axes)||!orthogonal(axes.map(k=>b[k]))))return false;
  const r=m.result,keys=['x','y','mx','my','absoluteTime','epoch'];
  if(!exact(r,[...keys,'earthVisible',...(space?[...orbitNumbers,'phase','thrustHeading','done','events']:[])])||
     !keys.every(k=>num(r[k]))||typeof r.earthVisible!=='boolean'||abs(hypot(r.mx,r.my)-DIST)>.1)return false;
  const altitude=hypot(r.x-r.mx,r.y-r.my)-RM;
  if(!space)return abs(altitude-3)<.01&&r.earthVisible===(site==='near');
  return orbitNumbers.every(k=>num(r[k]))&&num(r.throttle,0,1.000001)&&num(r.gear,0,1)&&
    num(r.nozzle,0,PI/2+.001)&&num(r.prop,0,30001)&&abs(altitude-r.moonAlt)<.1&&
    abs(hypot(r.x,r.y)-RE-r.earthAlt)<.1&&abs(r.absoluteTime-r.epoch-r.t)<.01&&
    typeof r.phase==='string'&&/^[a-zA-Z]{1,28}$/.test(r.phase)&&typeof r.done==='boolean'&&
    (r.thrustHeading===null||num(r.thrustHeading,-4*PI,4*PI))&&list(r.events,1)&&
    r.events.every(e=>exact(e,['kind','t'])&&['touchdown','ascent'].includes(e.kind)&&num(e.t,0,r.t))
}
function validFilm(a){
  return list(a,100)&&a.every((p,i)=>vec(p,12)&&num(p[0],-preRoll,0)&&
    (i===a.length-1?p[0]===0:p[0]<a[i+1][0])&&num(p[4],-.001,PI/2+.001)&&
    num(p[5],0,1.000001)&&num(p[6],0,1)&&[3,8,9,10,11].every(k=>abs(p[k])<=4*PI))
}
function validPanel(p){
  return exact(p,['prop','dv','groundAlt','moonRadial','compress'])&&num(p.prop,0,30001)&&num(p.dv)&&
    num(p.groundAlt)&&num(p.moonRadial)&&vec(p.compress,3,1)
}

export function readMoon29(a){
  try{
    if(!exact(a,['v','kind','site','scope','view','camera','seconds','mission','lens','world','film','panel'])||
       a.v!==1||a.kind!=='moon'||!['flight','workshop','practice'].includes(a.scope)||
       !['near','far'].includes(a.site)||!num(a.seconds,0,1e8)||!validLens(a.lens)||!validFilm(a.film))return null;
    const space=a.view==='space',pilot=cameras.includes(a.view);
    if(!validMission(a.mission,space,a.site))return null;
    if(space){
      if(!['cockpit','chase','earth','moon'].includes(a.camera)||a.scope!=='flight'||a.world!==null||a.film.length||
         a.panel!==null||a.seconds!==max(0,a.mission.result.t))return null
    }else if(pilot){
      if(!a.film.length||a.camera!==a.view||!validPanel(a.panel))return null
    }else if(a.panel!==null||a.camera!==null||!['walk','rover','jet','lock','cabin'].includes(a.view))return null;
    let world=null;
    if(a.world!==null){
      if(typeof a.world!=='string'||a.world.length>65536)return null;
      world=decode23(a.world,a.site);
      if(!world||encode23(world)!==a.world)return null
    }else if(pilot)world=fresh23(a.site);
    else if(!space)return null;
    if(!space&&!pilot){
      const station=new Station23(world);
      if(a.view!==viewOf(station)||a.seconds!==world.s.elapsed)return null;
      const s=station.location(),height=station.occupied?1.55:s.mode==='rover'?1.5:1.68;
      if(hypot(a.lens.eye[0]-s.x,a.lens.eye[1]-s.y-height,a.lens.eye[2]-s.z)>.001)return null
    }
    if(JSON.stringify(a).length>160*1024)return null;
    return {world,space,pilot}
  }catch{return null}
}
export const validMoon29=a=>!!readMoon29(a);

// A missing record may mean untouched terrain only when this was also
// true on the original flyover. Invalid or lost saves never become new land.
export function currentSite29(ctx,a){
  const f=ctx.moon21,site=a.site;
  if(f?.active&&f.s.site===site&&scopeOf(ctx,f)===a.scope){
    return {world:decode23(encode23(f.world),site),mission:f.mission,occupied:true}
  }
  const store=a.scope==='flight'?f?.liveStore:a.scope==='workshop'?f?.workshopStore:f?.trainingStore;
  let world=store?.peek(site);
  if(!world&&a.world===null&&store&&!store.blocked.has(site)&&!store.dirty.has(site)&&!store.ram.has(site)){
    const db=store.get();
    if(db.getItem(store.key+site)===null&&(a.scope==='workshop'||db.getItem(store.old+site)===null))world=fresh23(site)
  }
  if(!world)return null;
  const m=ctx.moon19?.m,landed=a.scope==='flight'&&m?.owns&&!m.lost&&m.result?.site===site&&m.result.phase==='surface';
  return {world,mission:landed?m:practice21[site],occupied:!!landed}
}
