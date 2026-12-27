// Street survey. All distances in metres on the open floor. The same paths are
// used by the street map, traffic and the physical planting plan. MIT.
import { BUILDINGS } from './city-plan.js';
import { DECK_S0, DECK_S1, ROUND, WALL_LANE, land, wrapS } from './ring-land.js';

export const density = { gateway: 0.95, exchange: 1, riviera: 0.68, spectacle: 0.92, arcades: 1, academy: 0.73, conservatory: 0.36, homestead: 0.62 };
const tint = { gateway: 204, exchange: 236, riviera: 100, spectacle: 155, arcades: 66, academy: 184, conservatory: 127, homestead: 25 };
export const streetTint = (b) => tint[b.zone];
const N = Math.ceil(ROUND / 4), step = ROUND / N, cell = 64;
const outer = WALL_LANE - 12;
const innerAt = (s,side) => land().walkAt(s,side) + side*3.2;
let survey;

// Tabulate the urban reach every four metres. Adjacent developments share a single
// continuous waterfront way, which narrows as the last houses give way to open land.
function streets() {
  if (survey) return survey;
  const links = [], bins = Array.from({ length: Math.ceil(ROUND/cell) }, () => []);
  const roads = {};
  for (const side of [-1,1]) {
    const strength = new Float32Array(N), hue = new Uint8Array(N);
    roads[side] = { strength, hue };
    for (const b of BUILDINGS) if (Math.sign(b.c) === side) {
      const weight = density[b.zone], cool = tint[b.zone];
      const from = Math.floor((b.s-b.l*0.5-260)/step), to = Math.ceil((b.s+b.l*0.5+260)/step);
      for (let x=from; x<=to; x++) {
        const gap = Math.abs(x*step-b.s)-b.l*0.5;
        const f = weight*Math.min(1,(260-gap)/170), i = (x+N)%N;
        if (f > strength[i]) { strength[i]=f; hue[i]=cool; }
      }
      const inner = innerAt(b.s,side), wall = side*outer;
      const end = Math.abs(inner-b.c) < Math.abs(wall-b.c) ? inner : wall;
      const w = 6.2+3.8*weight;
      const link = { s:b.s, w, lo:Math.min(b.c,end), hi:Math.max(b.c,end), cool };
      links.push(link);
      for (let i=Math.floor((b.s-w-6)/cell); i<=Math.floor((b.s+w+6)/cell); i++) bins[i]?.push(link);
    }
  }
  survey = { roads, links, bins };
  return survey;
}

export const crossStreets = () => streets().links;

export function streetAt(s,side) {
  const point = wrapS(s);
  if (point>DECK_S0 && point<DECK_S1) return null;
  const { strength,hue } = streets().roads[side], x=point/step, i=Math.floor(x)%N;
  const weight = strength[i] + (x-Math.floor(x))*(strength[(i+1)%N]-strength[i]);
  if (weight<0.08) return null;
  return { bank: innerAt(point,side), bankW:3.2+11*weight, wall:side*outer, wallW:3.2+7.5*weight, cool:hue[i], weight };
}

export function onStreet(s,c,margin=0) {
  s = wrapS(s);
  if (s>DECK_S0 && s<DECK_S1) return false;
  for (const side of [-1,1]) {
    // A winding channel can have both banks on the same side of the centreline.
    const lane = streetAt(s,side);
    if (lane && (Math.abs(lane.bank-c)<=lane.bankW+margin || Math.abs(lane.wall-c)<=lane.wallW+margin)) return true;
  }
  for (const b of streets().bins[Math.floor(s/cell)]) {
    if (Math.abs(s-b.s)<=b.w+margin && c>=b.lo-margin && c<=b.hi+margin) return true;
  }
  return false;
}
