// The plot register. Every camera, the aircraft and the walking tiles refer to the same coordinates. MIT.
import { sites24,siteBoxes24 } from './site24-plan.js';
import { patch24 } from './court24-plan.js';
import { LOTS } from './city-lots.js';
import { VISIT_BOXES } from './visit-plan.js';
export const BUILDINGS=LOTS.map(([zone,kind,s,c,l,w,h,seed])=>({id:zone+'-'+s+'-'+c,zone,kind,s,c,l,w,h,seed}));
export const OBSTACLES=[...BUILDINGS,...VISIT_BOXES,...siteBoxes24];
// Keep the original street network and the numbered city lots intact.
// Keep every tree from the flight survey. Inside a parcel the detailed
// visit borrows its survey for the model plane and the local canopy.
const lots24=[
 {id:'brookhaven', s:sites24.homestead.s-(patch24.back+patch24.front)/2,
  c:sites24.homestead.c+(patch24.left+patch24.right)/2,
  l:patch24.front-patch24.back,w:patch24.right-patch24.left},
 {id:'riviera', ...sites24.riviera,l:46,w:52}
];
const buckets=Array.from({length:315},()=>[]);
for(const b of BUILDINGS){
  for(let k=Math.max(0,Math.floor((b.s-b.l/2-20)/100));k<=Math.floor((b.s+b.l/2+20)/100)&&k<buckets.length;k++)buckets[k].push(b);
}
export function parcelAt24(s,c,edge=0){
  return lots24.find(b=>Math.abs(c-b.c)<b.w/2+edge&&Math.abs(s-b.s)<b.l/2+edge);
}
export function lotAt(s,c,edge=0){
  for(const b of buckets[Math.floor(s/100)]||[])if(Math.abs(c-b.c)<b.w/2+edge&&Math.abs(s-b.s)<b.l/2+edge)return b;
  return null;
}
