// Service uses the parked aircraft, the ordinary open-station renderer
// and its tracked camera. The technician owns the only 50 Hz accumulator.
import {ServiceArt25} from './service25-art.js';
import {siteDirToRing} from './walk-math.js';
import {add,sub,bodyAxes,scale} from './frames.js';
import {PLACE} from './walk-core.js';

export function equipmentEye25(s,F0,pose){
  const b=bodyAxes([s.qw,s.qx,s.qy,s.qz]);
  const center=siteDirToRing(F0,sub([s.siteE,s.siteN,s.siteU],F0.centre));
  // The craft root is +X forward, +Y up, +Z right. The dynamics use FRD.
  const direction=([x,y,z])=>siteDirToRing(F0,
    add(add(scale(b.fwd,x),scale(b.down,-y)),scale(b.right,z)));
  return {eye:add(center,direction(pose.eye)),fwd:direction(pose.front),lean:direction(pose.lean)}
}

export function serviceScene25(ctx){
  let art;
  ctx.startService25=()=>{
    const w=ctx.walk;
    if(!w||w.v.on||!w.start(PLACE.craft))return false;
    const v=w.v;
    v.down=null;v.debt=0;
    v.arrival?.stop();v.arrival?.panel?.update?.({visible:false});
    ctx.input.held.clear();ctx.input.commands.length=0;
    return true
  };
  ctx.showHardware25=()=>{
    const state=ctx.service25.artData();
    if(!state){art?.update(null);return}
    art??=new ServiceArt25();
    if(art.group.parent!==ctx.craft.group)ctx.craft.group.add(art.group);
    art.update(state)
  };
  ctx.endService25=()=>{
    art?.dispose();art=null;
    ctx.walk.stop('');
    ctx.state.debt=0;ctx.state.last=performance.now();ctx.state.cut=true
  };
}
