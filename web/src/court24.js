// Brookhaven street. The host owns clock, player, spacecraft, lights,
// the family residence, long-range Ring and transport. MIT.
import {
  court24Ground as ground,court24Surface as surface,court24Blocked as blocked,
  court24Hit as hit,court24Sweep as sweep,court24Anchors as anchors
} from './court24-plan.js';
import {kit24} from './court24-kit.js';
import {street24} from './court24-street.js';
import {homesScene24} from './court24-homes.js';
import {gardens24} from './court24-gardens.js';
import {yard24} from './court24-yard.js';
import {park24} from './court24-park.js';
export {
  court24Ground,court24Surface,court24Blocked,court24Hit,court24Sweep,court24Anchors,
  home24,turn24,bounds24,patch24
} from './court24-plan.js';

export function createCourt24({shadows=false,compact=false,grove=[]}={}){
  const kit=kit24({shadows,compact});
  street24(kit);homesScene24(kit);gardens24(kit,grove);yard24(kit);
  const update=park24(kit),group=kit.finish();
  update(0);
  function dispose(){
    const maps=new Set();
    group.traverse(node=>{
      if(node.material){
        for(const m of [node.material.map,node.material.aoMap])if(m)maps.add(m);
        node.material.dispose();
      }
      node.geometry?.dispose();
    });
    for(const t of maps)t.dispose();
    group.removeFromParent();group.clear();
  }
  return {group,anchors,update,dispose,ground,surface,blocked,hit,sweep};
}
