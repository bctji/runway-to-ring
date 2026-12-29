// The upstairs computer. A household save owns this state. No wall clock,
// network, input devices, app storage or live aircraft controls here. MIT.
import {createPrairie24,restorePrairie24,stepPrairie24} from './desktop24-flight.js';
export {drawDesktop24} from './desktop24-draw.js';
export {createPrairie24,restorePrairie24,stepPrairie24} from './desktop24-flight.js';

export const desktopSize24=Object.freeze({width:640,height:480});
const programs=['flight','album','notes'];
const next=(at,d,n)=>(at+d+n)%n;

export function createDesktop24() {
  return {
    version:24,time:0,app:'desk',icon:0,photo:0,wallpaper:0,
    row:0,checks:[false,false,false,false],
    flight:createPrairie24(),best:[0,0,0],landings:0,attempts:0
  };
}

const int=(x,upper)=>Number.isInteger(x) && x>=0 && x<upper;
const array=(a,n,fn)=>Array.isArray(a) && a.length===n &&
  Array.from(a).every(fn);
export function restoreDesktop24(input) {
  let s=input;
  if(typeof input==='string') {
    if(input.length>4096) return null;
    try{s=JSON.parse(input);} catch {return null;}
  }
  const keys=Object.keys(createDesktop24());
  if(!s || typeof s!=='object' || Object.keys(s).length!==keys.length ||
    !keys.every(k=>Object.hasOwn(s,k)) || s.version!==24 ||
    !Number.isFinite(s.time) || s.time<0 || s.time>1e9 ||
    !int(s.icon,3) || (s.app!=='desk' && s.app!==programs[s.icon]) ||
    !int(s.photo,3) || !int(s.wallpaper,3) || !int(s.row,4) ||
    !array(s.checks,4,x=>typeof x==='boolean') || !array(s.best,3,x=>int(x,101)) ||
    !int(s.attempts,1e7) || !int(s.landings,s.attempts+1) ||
    (s.best.some(Boolean)!==(s.landings>0))) return null;
  const flight=restorePrairie24(s.flight);
  if(!flight || (s.app!=='flight' && flight.mode==='fly') ||
    (flight.mode==='landed' && s.best[flight.course]<flight.score) ||
    (flight.mode==='lost' && s.attempts===s.landings)) return null;
  return {...s,flight,checks:[...s.checks],best:[...s.best]};
}

export function commandDesktop24(s,action) {
  const f=s.flight;
  if(action==='back') {
    if(s.app==='desk') return false;
    if(f.mode==='fly') f.mode='pause';
    s.app='desk';
    return true;
  }
  const d=action==='left'||action==='up'?-1:action==='right'||action==='down'?1:0;
  if(d) {
    if(s.app==='desk') s.icon=next(s.icon,d,3);
    else if(s.app==='album') s.photo=next(s.photo,d,3);
    else if(s.app==='notes') s.row=next(s.row,d,4);
    else if(['ready','landed','lost'].includes(f.mode))
      s.flight=createPrairie24(next(f.course,d,3));
    return true;
  }
  if(action==='ok') {
    if(s.app==='desk') s.app=programs[s.icon];
    else if(s.app==='album') s.wallpaper=s.photo;
    else if(s.app==='notes') s.checks[s.row]=!s.checks[s.row];
    else if(f.mode==='fly') f.mode='pause';
    else if(f.mode==='pause' || f.mode==='ready') f.mode='fly';
    else s.flight={...createPrairie24(f.course),mode:'fly'};
    return true;
  }
  if(s.app==='flight') {
    if(action==='retry') {
      s.flight={...createPrairie24(f.course),mode:'fly'};
      return true;
    }
    if(action==='cut' && f.mode==='fly') {
      f.power=0;
      return true;
    }
  }
  return false;
}

// The desk clock advances only on accepted simulation time. Leaving a
// running flight through Back pauses it. Opening another app never flies it.
export function stepDesktop24(s,dt,input={}) {
  if(!Number.isFinite(dt) || dt<=0) return s;
  s.time+=dt;
  const f=s.flight;
  if(s.app==='flight' && f.mode==='fly') {
    stepPrairie24(f,dt,input);
    if(f.mode==='lost' || f.mode==='landed') {
      ++s.attempts;
      if(f.mode==='landed') {
        ++s.landings;
        s.best[f.course]=Math.max(s.best[f.course],f.score);
      }
    }
  }
  return s;
}
