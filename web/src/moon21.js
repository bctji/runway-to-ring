// First Footprints. One local excursion, detached from the flight integrator.
// Only accepted, unpaused time advances life support and vehicle charge. MIT.
import {STAY} from './lunar-surface19.js';
import {occupy23,attached23,ladderHeight21,BOOT,CAR,KIT,RANGE,APRON,G,barrier,clamp,distance,height21,sites21,support} from './moon21-world.js';
export {height21,obstacles21,sites21} from './moon21-world.js';

const PI = Math.PI, TRACKS = 320, CEILING = 42;
const wrap = a => Math.atan2(Math.sin(a),Math.cos(a));
const unit = x => clamp(x,0,1);
const axis = x => Number.isFinite(x) ? clamp(x,-1,1) : 0;
const move = (v,to,max) => v+clamp(to-v,-max,max);
const close = (a,b,r) => distance(a,b)<=r;
const building = (s,id) => s.builds.find(b=>b.id===id);
const target = (id,p) => ({id,x:p.x,z:p.z});
const spawn = {x:10,y:0,z:-7,yaw:PI/2};
const stopped = {vx:0,vy:0,vz:0,thrust:0,grounded:true,stride:0};
const notes = new Set(('ready cache jump jet walk dry recover board timeout reserve low edge impact '+
  'deploy drive park brake battery sample science solar beacon habitat used closer inspect land clear rock grid survey aboard').split(' '));
function notify(s,n,success=true) {
  s.note=n;
  s.noticeUntil=s.elapsed+3.5;
  return success;
}
const deny = (s,n) => notify(s,n,false);

export function create21(site='near',previous=null) {
  if (site!=='near' && site!=='far') throw new RangeError('site');
  const old = previous?.site===site ? restore21(previous) : null;
  return {
    version:21, site, mode:'walk', ...spawn,...stopped,
    elapsed:0,limit:STAY,oxygen:1,power:1,prop:1,heat:.22,
    note:'ready',noticeUntil:3.5,heldJump:false,left:true,revisit:!!(old && building(old,'habitat')),
    inspected:old?.inspected??false,picked:old?.picked??[],samples:old?.samples??0,
    rover:old?.rover ? {...old.rover,speed:0} : null,builds:old?.builds??[],tracks:old?.tracks??[],
  };
}

function closestRock(s,walking) {
  let best, d=Infinity;
  for (const rock of sites21(s.site).rocks) {
    if (s.picked.includes(rock.id) || (!walking && rock.id==='r0')) continue;
    const next=distance(s,rock);
    if (next<d) { best=rock; d=next; }
  }
  return best;
}
function project(s) {
  return Object.keys(KIT).find(id => !building(s,id));
}
export function nav21(s) {
  const {ladder,cache,garage}=sites21(s.site);
  if (s.mode==='boarded') return null;
  if (s.limit-s.elapsed<90 || s.oxygen<.13 || s.power<.13 || s.heat>.9) return target('board',ladder);
  if (!s.inspected) return target('cache',cache);
  if (s.revisit) return target('beacon',building(s,'beacon'));
  const driving=s.mode==='rover';
  if (!s.samples) {
    const rock=closestRock(s,!driving);
    if (!s.rover && !close(s,rock,5)) return target('rover',garage);
    if (!driving && s.rover && close(s,s.rover,9) && !close(s,rock,5)) return target('rover',s.rover);
    return target('sample',rock);
  }
  const id=project(s);
  if (id) {
    const base=building(s,'solar') || building(s,'science');
    return target(id,base || sites21(s.site).rocks.find(p=>p.id===s.picked[0]));
  }
  return target('board',ladder);
}

// This is a proximity hint only. Suit mode, kit ownership and construction
// clearance are checked when the interaction is requested.
export function closeEnough21(s,id) {
  const {ladder,cache,garage}=sites21(s.site);
  if (id==='cache') return close(s,cache,4.6);
  if (id==='board') return close(s,ladder,4.25);
  if (id==='rover') return s.rover ? close(s,s.rover,4.6) : close(s,cache,4.6) || close(s,garage,4.6);
  if (id==='sample') {
    const rock=closestRock(s,true);
    return !!rock && close(s,rock,4.6);
  }
  return true;
}

// The recommended interaction must work without aiming a ray at a centimetre-
// sized object. Explicit choices always remain available alongside it.
export function context21(s) {
  if (s.mode==='boarded') return 'board';
  if (s.mode==='rover') return 'rover';
  if (s.mode==='jet') return 'jet';
  const {ladder}=sites21(s.site);
  if (close(s,ladder,2.6) || (close(s,ladder,4.25) && nav21(s).id==='board')) return 'board';
  if (!s.inspected) return 'cache';
  const rock=closestRock(s,true);
  if (rock && close(s,rock,4.6)) return 'sample';
  const id=project(s);
  if (s.samples && id && Math.hypot(s.x,s.z)>APRON-2) return id;
  if ((!s.rover && !s.samples) || (s.rover && close(s,s.rover,4.6))) return 'rover';
  if (s.revisit) return 'board';
  return nav21(s).id;
}

function retrieve(s,n,boarded) {
  if (s.rover) s.rover.speed=0;
  Object.assign(s,spawn,stopped,{mode:boarded?'boarded':'walk',z:-6.4});
  return notify(s,n);
}

function dismount(s) {
  const r=s.rover;
  if (Math.abs(r.speed)>.3) return deny(s,'brake');
  for (const offset of [1,-1,0,2,.5,-.5,1.5,-1.5]) {
    const a=r.yaw+offset*PI/2, x=r.x+2.6*Math.cos(a), z=r.z+2.6*Math.sin(a);
    if (Math.hypot(x,z)>RANGE || barrier(s,x,z,BOOT)!==-Infinity) continue;
    r.speed=0;
    Object.assign(s,stopped,{x,z,y:height21(x,z,s.site),mode:'walk'});
    return notify(s,'park');
  }
  return deny(s,'clear');
}
function rover(s) {
  const {garage}=sites21(s.site);
  if (!closeEnough21(s,'rover')) return deny(s,'closer');
  if (!s.rover) {
    if (close(s,garage,CAR+BOOT)) return deny(s,'clear');
    s.rover={x:garage.x,y:0,z:garage.z,yaw:-PI/2,speed:0,power:1,travel:0};
    return notify(s,'deploy');
  }
  const r=s.rover;
  if (r.power<=0) return deny(s,'battery');
  Object.assign(s,stopped,{mode:'rover',x:r.x,y:r.y,z:r.z,yaw:r.yaw});
  return notify(s,'drive');
}

function plot(s,b) {
  const {r}=KIT[b.id], d=Math.hypot(b.x,b.z);
  if (d<APRON+r || d>RANGE-r || barrier(s,b.x,b.z,r+.3)!==-Infinity) return false;
  // Reject footprints that would need more than a short adjustable footing.
  for (const [dx,dz] of [[r,0],[-r,0],[0,r],[0,-r]]) {
    if (Math.abs(height21(b.x+dx,b.z+dz,s.site)-b.y)>.22*r) return false;
  }
  return true;
}
function build(s,id) {
  if (building(s,id)) return deny(s,'used');
  if (id==='science' && !s.samples) return deny(s,'rock');
  const solar=building(s,'solar'), instrument=building(s,'science');
  if ((id==='beacon'||id==='habitat') && !solar) return deny(s,'grid');
  if (id==='habitat' && (!instrument || !building(s,'beacon'))) return deny(s,'survey');
  const anchor=solar||instrument;
  let reachable=false;
  // The folded kit can be deployed to either side when the exact spot is
  // already occupied. Never bury, move or replace a previous installation.
  for (const reach of [4.5,6.3,8.8]) for (const delta of [0,1,-1,2,-2,3,-3,4]) {
    const a=s.yaw+delta*PI/4, x=s.x+reach*Math.cos(a), z=s.z+reach*Math.sin(a);
    const b={id,x,z,y:height21(x,z,s.site),yaw:wrap(a+PI)};
    if (anchor && distance(anchor,b)>30) continue;
    reachable=true;
    // Keep a short reversing lane so the last kit cannot box in the rover.
    if (s.rover) {
      const {x:rx,z:rz,yaw}=s.rover, c=Math.cos(yaw), u=Math.sin(yaw);
      const along=clamp((x-rx)*c+(z-rz)*u,-9,0);
      if (Math.hypot(x-rx-along*c,z-rz-along*u)<KIT[id].r+CAR+.3) continue;
    }
    if (!plot(s,b)) continue;
    s.builds.push(b);
    return notify(s,id);
  }
  return deny(s,reachable?'clear':'grid');
}

export function action21(s,id) {
  if (s.mode==='boarded') return false;
  if (id==='use') id=context21(s);
  if (id==='recover') return retrieve(s,'recover',false);
  if (s.mode==='rover') return id==='rover' ? dismount(s) : deny(s,'aboard');
  if (id==='jet') {
    if (s.mode==='jet') {
      s.mode='walk'; s.thrust=0;
      return notify(s,'walk');
    }
    if (s.prop<=0) return deny(s,'dry');
    s.mode='jet';
    return notify(s,'jet');
  }
  if (!s.grounded || s.mode!=='walk') return deny(s,'land');
  if (id==='jump') {
    s.vy=2.2; s.grounded=false;
    return notify(s,'jump');
  }
  if (id==='board') return closeEnough21(s,id) && (s.y<.4 || ladderHeight21(s.x,s.z)>0) ? retrieve(s,'board',true) : deny(s,'closer');
  if (s.y-height21(s.x,s.z,s.site)>.25) return deny(s,'land');
  if (id==='cache') {
    if (!closeEnough21(s,id)) return deny(s,'closer');
    s.inspected=true;
    return notify(s,'cache');
  }
  if (!s.inspected) return deny(s,'inspect');
  if (id==='rover') return rover(s);
  if (id==='sample') {
    const rock=closestRock(s,true);
    if (!rock) return deny(s,'used');
    if (!close(s,rock,4.6)) return deny(s,'closer');
    s.picked.push(rock.id); s.samples=s.picked.length;
    return notify(s,'sample');
  }
  return typeof id==='string' && Object.hasOwn(KIT,id) && build(s,id);
}

function imprint(s,d,driving) {
  const spacing=driving ? .45 : .75;
  s.stride+=d;
  if (s.stride<spacing) return;
  s.stride-=spacing;
  const mark=(id,side)=>{
    const x=s.x-Math.sin(s.yaw)*side, z=s.z+Math.cos(s.yaw)*side;
    s.tracks.push({x,z,yaw:s.yaw,id});
  };
  if (driving) {
    mark('wheel',-.85); mark('wheel',.85);
  } else {
    mark(s.left?'left':'right',s.left?-.14:.14);
    s.left=!s.left;
  }
  if (s.tracks.length>TRACKS) s.tracks.splice(0,s.tracks.length-TRACKS);
}

// A single-track vehicle with finite steering, motor and braking authority.
// Grade is measured between its axles. Mechanical braking works with empty cells.
function drive(s,input,h) {
  const r=s.rover, throttle=axis(input.forward), steer=axis(input.right+input.turn);
  const c=Math.cos(r.yaw), u=Math.sin(r.yaw);
  const grade=(height21(r.x+c,r.z+u,s.site)-height21(r.x-c,r.z-u,s.site))*.5;
  const braking=input.brake || !r.power, old=r.speed;
  const target=braking ? 0 : throttle*(throttle<0 ? 3 : 8);
  const motor=braking || !throttle ? 0 : clamp((target-old)*1.65,-1.42,1.42);
  if (motor) r.speed=clamp(old+(motor-grade*G)*h,-3,8);
  else r.speed=move(old,0,(braking ? 1.96 : .84)*h);
  const ds=(old+r.speed)*.5*h;
  const turn=steer*clamp(ds*.42,-.78*h,.78*h);
  r.yaw=wrap(r.yaw+turn);
  const dx=ds*Math.cos(r.yaw), dz=ds*Math.sin(r.yaw);
  const x=r.x+dx, z=r.z+dz;
  const edge=Math.hypot(x,z)>RANGE;
  if (edge || barrier(s,x,z,CAR,true)!==-Infinity) {
    if (edge || Math.abs(r.speed)>.75) notify(s,edge?'edge':'impact');
    r.speed=0;
  } else {
    r.x=x; r.z=z; r.y=height21(x,z,s.site); r.travel+=ds;
  }
  const charge=r.power;
  r.power=unit(charge-h*(.00013+Math.abs(motor)*.002+Math.abs(r.speed)*.00026));
  if (charge && !r.power) notify(s,'battery');
  s.x=r.x; s.y=r.y; s.z=r.z; s.yaw=r.yaw;
  // JSON has only one zero. Keep a parked rover exactly reloadable.
  s.vx=Math.cos(r.yaw)*r.speed || 0; s.vz=Math.sin(r.yaw)*r.speed || 0;
  if (r.speed) imprint(s,Math.abs(ds),true);
}

function horizontal(s,x,z) {
  if (Math.hypot(x,z)>RANGE) {
    notify(s,'edge');
    return false;
  }
  const rung=ladderHeight21(x,z);
  if (rung>0 && rung>s.y+.09) return false;
  return barrier(s,x,z,BOOT)<=s.y+1e-8;
}

// Jet controls are velocity commands. Gravity cancellation, braking and
// liftoff all cost impulse. A dry pack leaves a ballistic coast in vacuum.
function suit(s,input,h) {
  s.yaw=wrap(s.yaw+1.65*h*input.turn);
  const jet=s.mode==='jet', c=Math.cos(s.yaw), u=Math.sin(s.yaw);
  const f=input.forward, r=input.right, fast=input.fast;
  const stairs=!jet&&Math.abs(s.x-10)<.48&&s.z> -4.16&&s.z< -2.20;
  const speed=input.brake ? 0 : (stairs?.63:jet ? (fast ? 10 : 6) : (fast ? 3.45 : 1.95))/Math.max(1,Math.hypot(f,r));
  const dx=speed*(c*f-u*r)-s.vx, dz=speed*(u*f+c*r)-s.vz;
  let ay=-G, vx=s.vx, vz=s.vz;
  if (jet) {
    const up=input.brake ? 0 : input.vertical;
    const lift=up>0 ? 4*up : up<0 ? 2.5*up : clamp((1.35+height21(s.x,s.z,s.site)-s.y)*1.8,0,2.2);
    const az=clamp(G+(lift-s.vy)*3,0,5.4);
    const k=Math.min(2.1,4.2/Math.max(.01,Math.hypot(dx,dz)));
    const demand=Math.hypot(dx*k,dz*k,az), requested=demand*h/138;
    const delivered=requested>0 ? Math.min(1,s.prop/requested) : 0;
    s.prop=Math.max(0,s.prop-requested);
    s.thrust=demand*delivered/7;
    vx+=dx*k*h*delivered; vz+=dz*k*h*delivered; ay+=az*delivered;
    if (!s.prop) {
      s.mode='walk'; s.thrust=0;
      notify(s,'dry');
    }
  } else if (s.grounded) {
    const k=Math.min(1,(input.brake?5.2:3.2)*h/Math.max(1e-9,Math.hypot(dx,dz)));
    vx+=dx*k; vz+=dz*k;
  }
  const x0=s.x,z0=s.z;
  if (vx && !horizontal(s,s.x+vx*h,s.z)) vx=0;
  if (vz && !horizontal(s,s.x+vx*h,s.z+vz*h)) vz=0;
  s.vx=vx; s.vz=vz; s.x+=vx*h; s.z+=vz*h;
  const floor=support(s,s.x,s.z), ground=height21(s.x,s.z,s.site);
  if (!jet && s.grounded && s.y-floor<.12) {
    s.y=floor;
  } else {
    s.y+=h*s.vy+.5*h*h*ay; s.vy+=ay*h;
    if (s.y>ground+CEILING) {
      s.y=ground+CEILING; s.vy=Math.min(0,s.vy);
      notify(s,'edge');
    }
    s.grounded=s.y<=floor;
    if (s.grounded) {
      if (s.vy < -4) {
        s.heat=unit(s.heat+.08);
        notify(s,'impact');
      }
      s.y=floor; s.vy=0;
      if (s.mode==='jet' && input.vertical<0) {
        s.mode='walk'; s.thrust=0;
        notify(s,'walk');
      }
    }
  }
  if (s.grounded && s.y===ground) imprint(s,Math.hypot(s.x-x0,s.z-z0),false);
}

function service(s,h,covered=0,outlet=null) {
  if (s.heat>=1) return retrieve(s,'reserve',true);
  const solar=building(s,'solar'), shelter=building(s,'habitat');
  const range=building(s,'beacon') ? 16 : 8;
  const plugged=solar && s.grounded && close(s,solar,range) && Math.hypot(s.vx,s.vz)<.3;
  const cooled=shelter && s.grounded && close(s,shelter,8);
  const r=s.rover;
  const car=r && solar && !r.speed && close(r,solar,range);
  const work=s.mode==='walk' ? Math.hypot(s.vx,s.vz)/3.45 : 0;
  s.oxygen=unit(s.oxygen-h*(1-covered+.44*work+.15*s.thrust)/2300);
  const draw=h*(.00049+.0024*s.thrust+.00019*work);
  if(outlet){
    // The survey array's charging leads share any surplus after life
    // support. Keep suit and rover energy in Wh until the final credit.
    const boot=plugged?Math.min(1-s.power+draw,h*.018)*20:0;
    const vehicle=car?Math.min(1-r.power,h*.012)*120:0;
    const fraction=Math.min(1,Math.min(outlet.room,h*outlet.watts/3600)/Math.max(boot+vehicle,1e-10));
    const used=(boot+vehicle)*fraction;
    outlet.room=Math.max(0,outlet.room-used);outlet.used+=used;
    s.power=unit(s.power-draw+boot*fraction/20);
    if(car)r.power=unit(r.power+vehicle*fraction/120)
  }else{
    if(car)r.power=unit(r.power+h*.012);
    s.power=unit(s.power+h*(plugged?.018:0)-draw);
  }
  s.heat=unit(s.heat+h*((.22-s.heat)*.009+.0043*work+.013*s.thrust-(cooled ? .02 : 0)));
  if (s.revisit && close(s,building(s,'beacon'),9)) s.revisit=false;
  if (emergency(s)) return;
  if ((s.oxygen<.13 || s.power<.13 || s.heat>.9 || s.limit-s.elapsed<90) && s.noticeUntil<s.elapsed)
    notify(s,'low');
}

function emergency(s) {
  if (s.elapsed>=s.limit) return retrieve(s,'timeout',true);
  if (!s.oxygen || !s.power || s.heat>=1) return retrieve(s,'reserve',true);
  return false;
}
export function step21(s,input={},dt=0,covered=0,outlet=null) {
  if (s.mode==='boarded' || !Number.isFinite(dt) || dt<=0 || emergency(s)) return s;
  const cmd={forward:axis(input.forward),right:axis(input.right),vertical:axis(input.vertical),
    turn:axis(input.turn),brake:!!input.brake,fast:!!input.fast};
  if (input.jump && !s.heldJump && s.mode==='walk' && s.grounded) action21(s,'jump');
  s.heldJump=!!input.jump;
  const duration=Math.max(0,Math.min(.1,dt,s.limit-s.elapsed));
  const end=s.limit-(s.elapsed+duration)<1e-8 ? s.limit : s.elapsed+duration;
  const n=Math.max(1,Math.ceil(duration*90)), h=duration/n;
  for (let i=0;i<n && s.mode!=='boarded';i++) {
    s.elapsed=i===n-1 ? end : s.elapsed+h;
    if (s.mode==='rover') drive(s,cmd,h);
    else suit(s,cmd,h);
    service(s,h,unit(covered),outlet);
  }
  return s;
}

function clone(s) {
  const next={...s,rover:s.rover ? {...s.rover} : null,picked:[...s.picked],
    builds:s.builds.map(b=>({...b})),tracks:s.tracks.map(t=>({...t}))};
  occupy23(next,attached23(s));return next;
}

export function snapshot21(s) {
  return clone(s);
}

// Only the versioned JSON wire representation crosses the storage boundary.
// Validate the site, order of kit use, dependencies, clearances and contact
// before making a fresh copy. No clamping a forged save into a different one.
const fields=Object.keys(create21());
const buildFields=['id','x','y','z','yaw'], trackFields=['id','x','z','yaw'];
const roverFields=['x','y','z','yaw','power','speed','travel'];
const exact=(v,keys)=>v && typeof v==='object' && !Array.isArray(v)
  && Object.keys(v).length===keys.length && keys.every(k=>Object.hasOwn(v,k));
const within=(v,lo,hi)=>Number.isFinite(v) && v>=lo && v<=hi;
const fraction=v=>within(v,0,1);
const same=(a,b)=>Number.isFinite(a) && Math.abs(a-b)<1e-6;
const located=(p,d=RANGE)=>Number.isFinite(p.x) && Number.isFinite(p.z)
    && Math.hypot(p.x,p.z)<=d && within(p.yaw,-4*PI,4*PI);
function validObjects(s) {
  if (!Array.isArray(s.builds) || s.builds.length>4 || !Array.isArray(s.tracks) || s.tracks.length>TRACKS ||
      !Array.isArray(s.picked) || s.picked.length>4 || s.samples!==s.picked.length ||
      new Set(s.picked).size!==s.samples || (!s.inspected && (s.samples || s.builds.length || s.rover))) return false;
  for (const id of s.picked) if (!sites21(s.site).rocks.some(p=>p.id===id)) return false;
  for (const t of s.tracks) {
    if (!exact(t,trackFields) || !located(t,RANGE+1) || !['left','right','wheel'].includes(t.id) ||
        (t.id==='wheel' && !s.rover)) return false;
  }
  const base={site:s.site,builds:[],rover:null};
  for (const b of s.builds) {
    if (!exact(b,buildFields) || !located(b) || typeof b.id!=='string' || !Object.hasOwn(KIT,b.id) ||
        !same(b.y,height21(b.x,b.z,s.site)) || building(base,b.id) || !plot(base,b)) return false;
    const solar=building(base,'solar'), instrument=building(base,'science'), anchor=solar||instrument;
    if ((anchor && distance(b,anchor)>30) || (b.id==='science' && !s.samples) ||
        (b.id==='beacon' && !solar) || (b.id==='habitat' && (!solar || !instrument || !building(base,'beacon')))) return false;
    base.builds.push(b);
  }
  if (s.rover!==null) {
    const r=s.rover;
    if (!exact(r,roverFields) || !located(r) || !same(r.y,height21(r.x,r.z,s.site)) ||
        !within(r.speed,-3,8) || !fraction(r.power) || !within(r.travel,-1e9,1e9) ||
        barrier(s,r.x,r.z,CAR,true)!==-Infinity || (s.mode!=='rover' && r.speed!==0)) return false;
  }
  return true;
}
export function restore21(s) {
  if (!exact(s,fields) || s.version!==21 || !['near','far'].includes(s.site) || !located(s) ||
      !['walk','jet','rover','boarded'].includes(s.mode) || !notes.has(s.note) ||
      !within(s.limit,0,STAY) || !within(s.elapsed,0,s.limit) || !within(s.noticeUntil,0,s.elapsed+3.500001) ||
      ![s.grounded,s.inspected,s.heldJump,s.left,s.revisit].every(x=>typeof x==='boolean') ||
      ![s.oxygen,s.power,s.heat,s.prop,s.thrust].every(fraction) || !within(s.stride,0,.75) ||
      !within(s.vx,-10.01,10.01) || !within(s.vz,-10.01,10.01) || !within(s.vy,-24,5) ||
      (s.grounded && s.vy!==0) || (s.mode!=='jet' && s.thrust!==0) ||
      (s.mode==='jet' && !s.prop) || !validObjects(s) || (s.revisit && !building(s,'habitat'))) return null;
  if (s.mode==='rover') {
    const r=s.rover;
    if (!r || !s.grounded || !same(s.x,r.x) || !same(s.y,r.y) || !same(s.z,r.z) ||
        !same(s.vx,r.speed*Math.cos(r.yaw)) || !same(s.vz,r.speed*Math.sin(r.yaw))) return null;
  } else {
    const floor=support(s,s.x,s.z);
    if (s.grounded ? !same(s.y,floor) : !within(s.y,floor-1e-6,height21(s.x,s.z,s.site)+CEILING+1e-6)) return null;
    if (s.mode==='boarded' && (!s.grounded || !close(s,sites21(s.site).ladder,4.25) || s.vx || s.vz)) return null;
  }
  return clone(s);
}
