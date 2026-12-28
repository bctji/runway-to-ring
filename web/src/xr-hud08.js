// Seated instrument model. All readouts are sampled, never sent back into the flight. MIT.
import {gearLabel12} from './systems12.js';
import { AUTO } from './core.js';
import { dot } from './frames.js';
import { motion, guidance, appliedHand } from './windshield-math.js';
import { vsiRange } from './windshield-draw.js';

export const HUD08 = { width:1.702,height:.5175,x:0,y:-.722,z:-1.25,pixelsX:1480,pixelsY:450 };
export const GATE08 = { 2:'RELATIVE VELOCITY', 3:'ROLLING FRAME', 6:'DECK HOLD' };
const PHASE = {launch:'17C',transfer:'TRANSFER',intercept:'INTERCEPT',sweep:'RING TURN',final:'PAD 2',parked:'PARKED'};
const finite=Number.isFinite;
// Both HUDs share a live-view indicator. The gesture and timer are owned by
// XRFlight. A repeated draw must never change the view or read a controller.
export function liveIndicator10(xr, now) {
  const chase=xr.liveView==='chase';
  const hold=finite(xr.viewHold)?Math.max(0,Math.min(1,xr.viewHold)):0;
  const changed=finite(xr.viewChangedAt)&&xr.viewChangedAt>=0&&now>=xr.viewChangedAt&&now-xr.viewChangedAt<1250;
  return {chase,hold,changed,name:chase?'Chase':'Cockpit',next:chase?'Cockpit':'Chase'};
}
const maxText=(text,n=38)=>String(text||'').trim().replace(/\s+/g,' ').slice(0,n);
const numbers=v=>((v+360)%360+360)%360;
export const pct08=(v,trim=false)=>finite(v)?(100*v).toFixed(trim?1:0)+'%':'—';
export function signed08(v,n=1) {
  if (!finite(v))return '—';
  const rounded=+v.toFixed(n);
  return (rounded>0?'+':rounded<0?'−':'')+Math.abs(rounded).toFixed(n);
}
export function direction08(v,neg,pos,trim=false) {
  if(!finite(v))return '—';
  const text=pct08(Math.abs(v),trim);
  return (parseFloat(text)?(v<0?neg:pos)+' ':'')+text;
}

// Seat axes are right, up, aft. The shared directional group is translated
// to the eye for each render, cancelling parallax only for directions at
// infinity. The instrument glass and the controller rays stay in the seat.
export function symbol08(axes,dir,right,chase=false) {
  if(!axes || !dir)return null;
  const ahead=dot(axes.fwd,dir);
  if(!(ahead>1e-6))return null;
  const x=dot(axes.right,dir)/ahead,y=-dot(axes.down,dir)/ahead;
  // Restrict symbols to the open forward windshield. No edge clamping.
  if(!(Math.abs(x)<.68 && y>-.35 && y<(chase ? .73 : .52) && x*x+y*y<.88))return null;
  let angle=0;
  if(right){
    const z=dot(axes.fwd,right);
    angle=Math.atan2(-dot(axes.down,right)-y*z,dot(axes.right,right)-x*z);
  }
  return {x,y,angle};
}

export function owner08(ctx) {
  if(ctx.s.crashed || ctx.cityGuard?.hit)return 'IMPACT';
  if(ctx.cityGuard?.active || ctx.core.guard?.flying)return 'GUARD';
  if(ctx.s.auto!==AUTO.off)return 'CREW';
  if(ctx.direct07?.active && ctx.direct07.j?.finished)return 'PARKED';
  if(ctx.direct07?.active && ctx.direct07.demo)return 'DEMO';
  return 'PILOT';
}
export function isFresh08(ctx) {
  const d=ctx.direct07, a=d?.cue;
  return !!(d?.active && !d.ready && !d.j?.fail && !d.j?.finished &&
    a?.valid && a.t===ctx.s.t && a.stage===d.j?.phase && !a.stale &&
    (!d.j?.pending || d.j.armed || d.j.pending===a.action) &&
    !ctx.state.skipping && ctx.s.auto===AUTO.off && !ctx.s.crashed && !ctx.cityGuard?.hit &&
    !ctx.cityGuard?.active && !ctx.core.guard?.flying);
}
function action(ctx,xr,owner,command,h) {
  const d=ctx.direct07,a=d.cue,j=d.j;
  if(owner==='IMPACT')return 'Flight ended   ·   B  /  Retry';
  if(owner==='GUARD')return 'Guard recovery   ·   Guidance suspended';
  if(owner==='PARKED')return (d.everDemo?'Demo used':d.initial==='transfer'?'Orbit practice':'Pilot landing')+
    (finite(ctx.core.deck?.tdOff)?'   ·   '+ctx.core.deck.tdOff.toFixed(1)+' m from center':'');
  if(owner==='CREW')return 'Crew controls active';
  if(j.fail)return 'Guide stopped   ·   B  /  Retry or exit guide';
  if(d.ready)return 'Standby   ·   B  /  Flight panel';
  if(!command)return 'Waiting for current guidance';
  if(owner==='DEMO')return 'Demo pilot flying   ·   A  /  Take control';
  const gear=a.aim.gear!=null && !!h.gear!==!!a.aim.gear ? (a.aim.gear?'X   Gear down':'X   Gear up') : '';
  if(command.stop)return h.throttle>.001?'Right stick click   /   Idle':
    !h.brake?'Left stick click   /   Set brakes':'Brakes set   ·   Drive winding down';
  if(j.pending && !j.armed){
    const gate='A   Arm '+j.pending+'  /  '+GATE08[j.pending];
    return gate+(gear?'    ·    '+gear:finite(a.left)?'    '+Math.max(0,Math.ceil(a.left))+' s':'');
  }
  if(gear)return gear;
  if(a.aim.brake!=null && !!a.aim.brake!==!!h.brake)
    return a.aim.brake?'Left stick click   /   Set brakes':'Left stick click   /   Release brakes';
  if(j.armed)return j.armed+'  /  '+GATE08[j.armed]+' armed'+(finite(a.left)?'    '+Math.max(0,Math.ceil(a.left))+' s':'');
  if((a.cutNow || a.down || !a.aim.throttle) && h.throttle>.001)return 'Right stick click   /   Idle';
  if(a.rotate)return 'Pull 25%   ·   Hold through liftoff';
  if(finite(a.secondsToRotate) && a.secondsToRotate<5)return 'Rotate in '+a.secondsToRotate.toFixed(1)+' s   ·   95 m/s';
  if(finite(a.secondsToCut) && a.secondsToCut<3)return 'Idle in '+a.secondsToCut.toFixed(1)+' s';
  if([xr.left,xr.right].some(h=>h?.rawSqueeze && !h.squeeze))return 'Release held grips, then grab again';
  const change=j.transitions?.at(-1);
  if(change && ctx.s.t-change.t<3 && change.phase==='intercept')return 'Re-grip   ·   Release holds trim';
  if(change && ctx.s.t-change.t<3 && change.phase==='final')return 'Re-grip   ·   Release centers stick';
  if(safeNote(xr.note))return maxText(xr.note,50);
  if(ctx.s.onGround && a.aim.brake)return 'Brakes on   ·   Hold '+Math.max(0,Math.ceil(ctx.s.window))+' s';
  if(a.stage==='final' && finite(a.arc) && finite(a.height))return a.down?'Hold center   ·   Settle onto Pad 2':
    Math.round(Math.abs(a.arc))+' m to pad   ·   '+Math.max(0,a.height).toFixed(1)+' m under wheels';
  if(command.trim)return (a.onTarget?'In corridor':'Trim velocity')+'   ·   '+Math.max(0,Math.ceil(a.left))+' s';
  if(a.stage==='transfer')return maxText(a.status||a.label,46);
  if(ctx.s.onGround)return 'Set 60% power   ·   Rotate at 95 m/s';
  return a.onTarget?'On cue   ·   Hold steady':'Match white controls to blue';
}
// XR notes may include a legacy desktop hint. Do not teach keyboard actions here.
function safeNote(note){return !!note && !/\b(space|backspace|shift|keyboard|ctrl)\b/i.test(note);}

const jets=[['tx','L','BACK','FWD'],['ty','L','LEFT','RIGHT'],['tz','R','UP','DOWN']];
export function jetRows08(hand,aim) {
  return jets.filter(([k])=>Math.abs(hand[k])>=.005||Math.abs(aim?.[k])>=.005)
    .map(([k,thumb,lo,hi])=>({k,thumb,actual:direction08(hand[k]??0,lo,hi),want:direction08(aim?.[k],lo,hi)}));
}

export function read08(ctx,xr,lastRange,now=ctx.now) {
  const d=ctx.direct07,s=ctx.s,owner=owner08(ctx);
  const live=liveIndicator10(xr,now);
  const show=!xr.menu && !xr.waiting && !xr.review?.active && !ctx.replay?.playing && !ctx.cinema?.playing &&
    !ctx.autoland?.film?.on && !ctx.walk?.v?.on && ctx.state.warp>0 && ctx.state.running!==0;
  const command=show && isFresh08(ctx)?guidance(ctx,false):null;
  const manual=owner==='PILOT'||owner==='DEMO';
  const h=manual?appliedHand(ctx):{};
  const m=motion(ctx),phase=d.j?.phase;
  const label=command && d.cue.label?.toUpperCase(),ab=PHASE[phase]||'FLIGHT';
  const title=owner==='PARKED'?'PAD 2':d.j?.fail?maxText(d.j.fail,24):
    !label||label===ab||phase==='sweep'||phase==='transfer'?ab:ab+'  /  '+maxText(label,20);
  // The sight rays remain world directions. Use the actual tracking mount
  // as the optical basis, leaving motion and the submitted hand in the
  // aircraft frame. Head rotation and lens asymmetry are applied per eye.
  const basis=live.chase?xr.viewAxes:ctx.axes;
  const sights=show && !d.ready && owner!=='IMPACT' && owner!=='PARKED' ? {
    nose:symbol08(basis,ctx.axes.fwd,ctx.axes.right,live.chase), travel:symbol08(basis,m.velocity,null,live.chase),
    attitude:symbol08(basis,command?.ref?.fwd,command?.ref?.right,live.chase)
  }:{};
  const active=xr.user||{};
  const grip=k=>{
    const h=xr[k==='L'?'left':'right'];
    if(!h)return 'MISSING';
    if(!manual)return '—';
    if(h.rawSqueeze&&!h.squeeze)return 'RE-GRIP';
    if(active['grip'+k])return active['fine'+k]?'FINE':'HELD';
    return k==='R' && active.trim?'TRIM SET':'RELEASED';
  };
  return {owner,title,command,hand:h,sights,live,frame:m.frame,pitch:m.pitch,path:m.path,
    heading:String(Math.round(numbers(m.heading))%360).padStart(3,'0'),
    height:m.height,vertical:m.vertical,speed:m.speed,
    range:vsiRange(m.vertical,m.frame==='RING' && m.height<40,lastRange),
    gear:ctx.core.systems?gearLabel12(ctx.core.systems):s.gear>.95?'DOWN':s.gear<.05?'UP':'MOVING',drive:s.throttle,prop:s.prop,
    action:action(ctx,xr,owner,command,h),urgent:!!command&&!!(d.j.pending||d.cue.rotate||d.cue.cutNow||command.stop),
    jets:jetRows08(h,command?.aim),left:grip('L'),right:grip('R'),lead:d.lead??.6,
    yawFine:!!xr.right?.trigger && manual,brake:manual ? !!h.brake : null };
}
