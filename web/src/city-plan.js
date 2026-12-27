// The plot register. Every camera, the aircraft and the walking tiles refer to the same coordinates. MIT.
import { LOTS } from './city-lots.js';
import { VISIT_BOXES } from './visit-plan.js';
export const BUILDINGS=LOTS.map(([zone,kind,s,c,l,w,h,seed])=>({id:zone+'-'+s+'-'+c,zone,kind,s,c,l,w,h,seed}));
export const OBSTACLES=[...BUILDINGS,...VISIT_BOXES];
const buckets=Array.from({length:315},()=>[]);
for(const b of BUILDINGS){
  for(let k=Math.max(0,Math.floor((b.s-b.l/2-20)/100));k<=Math.floor((b.s+b.l/2+20)/100)&&k<buckets.length;k++)buckets[k].push(b);
}
export function lotAt(s,c,edge=0){
  for(const b of buckets[Math.floor(s/100)]||[])if(Math.abs(c-b.c)<b.w/2+edge&&Math.abs(s-b.s)<b.l/2+edge)return b;
  return null;
}
