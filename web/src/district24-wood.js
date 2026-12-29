// Read local tree positions from the full flight register. Do not seed a
// different stand in the same patch and do not prune the flight trees. MIT.
import {CELL,STRIDE,treesIn} from './ring-wood.js';
import {sites24} from './site24-plan.js';
import {patch24,grove24Sweep} from './court24-plan.js';
import {RING} from './core.js';

let grove;
export function grove24(){
  if(grove)return grove;
  const trees=[],{s,c}=sites24.homestead;
  for(let i=Math.floor((s-patch24.front)/CELL);i<=Math.floor((s-patch24.back)/CELL);i++){
    const {data,count}=treesIn(i);
    for(let k=0;k<count*STRIDE;k+=STRIDE){
      const x=data[k+1]-c,d=s-data[k];
      if(x<=patch24.left||x>=patch24.right||d<=patch24.back||d>=patch24.front)continue;
      const z=(RING.floor-data[k+2])*Math.sin(d/RING.floor);
      trees.push([x,z,data[k+3]]);
    }
  }
  return grove={trees,sweep:grove24Sweep(trees)};
}
