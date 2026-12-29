// Web 23 • survey-local yards. +X forward, yaw toward +Z, distances in metres. MIT.
import {APRON,RANGE,BOOT,CAR,KIT,barrier,clamp,distance,height21,obstacles21,sites21} from './moon21-world.js';
import {contact23} from './hab23-freight.js';
import {dimensions23} from './quarters23-walk.js';

const R=2.05, HEIGHT=2.72, APPROACH=2.6, MAX_MISS=contact23({cut:0}).x;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const onSite=(p,r)=>Math.hypot(p.x,p.z)+r<=RANGE;
const ground=(site,p)=>height21(p.x,p.z,site);
const shift=(p,x,z=0)=>({
  x:p.x+x*Math.cos(p.yaw)-z*Math.sin(p.yaw),
  z:p.z+x*Math.sin(p.yaw)+z*Math.cos(p.yaw),
});
const atGround=(p,site,yaw)=>({...p,y:ground(site,p),yaw});
const pose=(base,offset,site)=>atGround(shift(base,offset),site,base.yaw);
const rad=a=>a*Math.PI/180;
const touches=(p,a,b,r)=>{
  const dx=b.x-a.x,dz=b.z-a.z;
  const f=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
  const x=p.x-a.x-f*dx,z=p.z-a.z-f*dz;
  return x*x+z*z<r*r;
};
function crossing(a,b,c,d,r) {
  if (touches(a,c,d,r) || touches(b,c,d,r) || touches(c,a,b,r) || touches(d,a,b,r)) return true;
  const side=(u,v,p)=>(v.x-u.x)*(p.z-u.z)-(p.x-u.x)*(v.z-u.z);
  return side(a,b,c)*side(a,b,d)<0 && side(c,d,a)*side(c,d,b)<0;
}

function grade(site,p,r,limit) {
  if (Math.abs(ground(site,p)-p.y)>limit) return false;
  for (let i=0;i<16;i++) {
    const a=i*Math.PI/8;
    if (Math.abs(height21(p.x+r*Math.cos(a),p.z+r*Math.sin(a),site)-p.y)>limit) return false;
  }
  return true;
}
function feet(site,p,dx,dz,lo,hi) {
  for (const x of [-dx,dx]) for (const z of [-dz,dz]) {
    const d=ground(site,shift(p,x,z))-p.y;
    if (d<lo || d>hi) return false;
  }
  return true;
}
function level(site,p) {
  return grade(site,p,R,.12) && feet(site,p,.96,.91,-.12,.12) &&
    Math.abs(ground(site,shift(p,-1.43))-p.y)<=.12;
}

// The fixed map excludes the rover and the suit. A moving obstacle can hold
// a flight, but can never reroute an existing receipt to an empty patch.
function selectPads(s,door,annex) {
  const site=s.site, world=sites21(site);
  const fixed=[{x:0,z:0,r:APRON},world.cache,world.garage,...world.rocks,...obstacles21(site),
    ...s.builds.map(p=>({...p,r:KIT[p.id].r})),annex].filter(p=>distance(p,door)<80+p.r);
  const pads=[], lanes=[];
  function usable(p) {
    const end=shift(p,MAX_MISS), access=shift(p,-APPROACH);
    if (!onSite(end,R) || !onSite(access,BOOT) ||
        touches(p,door,access,R+BOOT+.04)) return false;
    // Protect all possible cutoff sites and the footpath to each pallet.
    // The powered descent itself starts farther away, high above this strip.
    for (const q of fixed) {
      if (touches(q,p,end,R+q.r+.12) || touches(q,door,access,BOOT+q.r+.06)) return false;
    }
    for (const lane of lanes) {
      if (crossing(p,end,lane.p,lane.end,2*R+1) ||
          crossing(door,access,lane.p,lane.end,BOOT+R+.06) ||
          crossing(p,end,door,lane.access,BOOT+R+.06)) return false;
    }
    if (!level(site,p)) return false;
    lanes.push({p,end,access});
    return true;
  }

  // Start beside the window on the side away from the standard survey kits.
  // A modest yaw adjustment lets the descent miss boulders beyond the pad.
  for (const radius of [11,15,20,26,32]) {
    for (const angle of [-90,-50,10,90,50,-10,-70,70,-30,30,0,-100,100]) {
      const yaw=wrap(door.yaw+rad(angle));
      const center=shift({...door,yaw},radius);
      if (!onSite(center,R) || pads.some(p=>distance(p,center)<2*R+1)) continue;
      for (const delta of [0,15,-15,30,-30,45,-45,60,-60]) {
        const p=atGround(center,site,wrap(yaw+rad(delta)));
        if (!usable(p)) continue;
        pads.push(Object.freeze(p));
        if (pads.length===3) return pads;
        break;
      }
    }
  }
  return pads; // A constrained old site can have fewer flight slots.
}

const plans=new WeakMap();
export function yard23(s) {
  const b=s?.builds.find(p=>p.id==='habitat');
  if (!b) return null;
  const previous=plans.get(b), site=s.site;
  if (previous && previous.yard.site===site && previous.kits.length===s.builds.length &&
      previous.kits.every((p,i)=>{
        const q=s.builds[i];
        return p.id===q.id && p.x===q.x && p.y===q.y && p.z===q.z && p.yaw===q.yaw;
      })) return previous.yard;
  const door=Object.freeze(pose(b,dimensions23.outside.x,site));
  const {x,r,h}=dimensions23.expansion;
  const annex=Object.freeze({...shift(b,x),y:b.y,yaw:b.yaw,r,h});
  const pads=Object.freeze(selectPads(s,door,annex));
  const yard=Object.freeze({site,door,annex,pads});
  plans.set(b,{yard,kits:s.builds.map(p=>({...p}))});
  return yard;
}

export function cargoes23(h) {
  if (!h?.cargo.id) return [];
  const list=[];
  for (const r of h.stock.records) {
    if (r.id===h.cargo.id) continue;
    list.push({...r,...contact23(r),failed:r.cut!==null,time:0,trace:[]});
  }
  list.push({...h.cargo,trace:h.cargo.trace.map(row=>[...row])});
  return list;
}
export function pad23(yard,cargo) {
  const pad=yard?.pads[cargo?.id-1];
  if (!pad || !Number.isFinite(cargo.x)) return null;
  return pose(pad,cargo.x,yard.site);
}
function vehicles(yard,h) {
  const obstacles=[];
  if (!yard || !h || h.site!==yard.site) return obstacles;
  // Current terminal cargo is already included in the receipt journal.
  const place=c=>{
    const p=pad23(yard,c);
    if (p) obstacles.push({x:p.x,y:p.y,z:p.z,r:R,h:HEIGHT});
  };
  for (const r of h.stock.records) place({id:r.id,...contact23(r)});
  if (['landed','unloading','delivered'].includes(h.cargo.stage)) place(h.cargo);
  return obstacles;
}
export function solids23(yard,h) {
  const list=vehicles(yard,h);
  if (yard && h?.site===yard.site && (h.expanded || h.work==='expand')) {
    const {x,y,z,r,h:height}=yard.annex;
    list.push({x,y,z,r,h:height});
  }
  return list;
}

export function clear23(s,yard,h) {
  const ok={door:false,annex:false,dispatch:false,landing:false};
  const shell=s?.builds.find(b=>b.id==='habitat');
  if (!shell || !yard || yard.site!==s.site || h?.site!==s.site) return ok;
  const {door,annex,site}=yard, landed=vehicles(yard,h);
  // Pass a bare survey to the old barrier. The host's registered dynamic
  // solids would otherwise let a partly assembled room block itself.
  const survey={site,builds:s.builds,rover:s.rover};
  const bare={...survey,builds:s.builds.filter(b=>b!==shell)};
  const clear=(base,p,r,ignorePilot=false)=>onSite(p,r) &&
    barrier(base,p.x,p.z,r)===-Infinity &&
    (ignorePilot || h.where!=='outside' || distance(s,p)>=r+BOOT) &&
    !landed.some(q=>distance(p,q)<r+q.r);
  const threshold=shift(shell,dimensions23.envelope.x1);
  ok.door=clear(survey,door,BOOT+.03,true) && clear(bare,threshold,BOOT+.03,true) &&
    Math.abs(door.y-shell.y)<=.22;
  ok.annex=Math.hypot(annex.x,annex.z)>=APRON+annex.r &&
    clear(bare,annex,annex.r+.08) && grade(site,annex,annex.r,.39) &&
    feet(site,annex,1.25,1.105,-.21,.29);

  const open=p=>!!p && clear(survey,p,R+.04) && distance(p,annex)>=R+annex.r+.04 &&
    Math.hypot(p.x,p.z)>=APRON+R && level(site,p);
  const c=h.cargo;
  if (h.stock.boosters && ['ready','lost','claimed'].includes(c.stage)) {
    ok.dispatch=open(yard.pads[c.id]);
  }
  if (c.stage==='queued' || c.stage==='flight') {
    ok.landing=open(pad23(yard,{id:c.id,...contact23(c)}));
  }
  return ok;
}
