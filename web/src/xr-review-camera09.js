// An exterior tracking mount for the headset. The desktop director is free
// to cut and zoom. Here the device keeps its real lenses and head motion.
// Pick a single horizon for the clip. Bound yaw even across vertical flight,
// and compute the same pose on seeking backward as on the first viewing.
import { RE, add, sub, scale, dot, cross, length, unit, bodyAxes, heightOf } from './frames.js';
import { ringOf, placeOf } from './replay.js';
import { RING } from './core.js';

export const angles09 = ['Chase', 'Wing', 'High'];
const offsets = [[-39,-11,10], [-4,31,7], [-36,16,56]];
const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x));
function basis(s, station) {
  const pos=placeOf(s);
  if(station) {
    const r=ringOf(s), point=r.of(pos);
    return {pos,r,point,up:scale(r.out(point.th),-1),axis:r.spin(point.th)};
  }
  const up=unit(add(pos,[0,0,RE]));
  return {pos,up,axis:unit(cross([0,1,0],up))};
}

export function reviewCamera09(film) {
  const tmp=film.scratch();
  const {s}=film.read(film.duration,tmp), end=ringOf(s).of(placeOf(s));
  // Avoid the cylindrical singularity at the hub on a long orbital approach.
  const station=s.ringRange<8200 && Math.abs(end.c)<900 && end.h<1200 &&
    film.marks.every(m=>ringOfState(m).h<RING.floor-500);
  function ringOfState(m) {
    const {s}=film.read(m.at,tmp);
    return ringOf(s).of(placeOf(s));
  }
  let yaw=0;
  const track=film.marks.map((m,i)=>{
    const {s}=film.read(m.at,tmp);
    const {up,axis}=basis(s,station), right=cross(axis,up);
    const f=bodyAxes([s.qw,s.qx,s.qy,s.qz]).fwd;
    const x=dot(f,axis), y=dot(f,right);
    if(Math.hypot(x,y)>.18) {
      const delta=Math.atan2(y,x)-yaw, step=i ? .56*(m.at-film.marks[i-1].at):Math.PI;
      yaw+=clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-step,step);
    }
    return yaw;
  });
  return (p,ground)=>{
    const {pos,up,axis,r,point}=basis(p.core.s,station);
    let a=0,b=track.length-1;
    while(b-a>1){const j=(a+b)>>1;if(film.marks[j].at<=p.at)a=j;else b=j;}
    const m=film.marks, t=(p.at-m[a].at)/(m[b].at-m[a].at);
    const heading=track[a]+t*(track[b]-track[a]);
    const f=add(scale(axis,Math.cos(heading)),scale(cross(axis,up),Math.sin(heading)));
    const [along,side,lift]=offsets[p.angle-1];
    const horizontal=add(scale(f,along),scale(cross(f,up),side));
    const right=unit(cross(up,horizontal));
    let eye=add(pos,add(horizontal,scale(up,lift)));
    if(station){
      const k=r.of(eye);
      // Keep the boom inside the sidewall at low altitude. Fade out
      // smoothly once above or outside, and trade lost reach for lift.
      const fade=x=>{const t=clamp(x,0,1);return t*t*(3-2*t);};
      const wall=(1-fade((point.h-300)/100))*(1-fade((Math.abs(point.c)-500)/80));
      const across=k.c+wall*(clamp(k.c,-492,492)-k.c);
      eye=r.put(k.th,across,Math.max(4,k.h));
      const extra=Math.max(0,28-length(sub(pos,eye)));
      eye=add(eye,scale(up,extra));
    }else if(ground && p.core.s.alt<12000){
      const correction=ground(eye)+4-heightOf(eye);
      if(correction>0)eye=add(eye,scale(up,correction));
    }
    const direction=unit(sub(pos,eye));
    // Retain the same left/right basis even directly over the aircraft.
    const vertical=unit(cross(right,direction));
    return {eye,target:pos,up:vertical};
  };
}
