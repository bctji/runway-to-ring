import { NO, PLACE } from './walk-core.js';

// A parked-looking shot is insufficient. The same native gate that
// protects desktop boarding must also admit a walker at the ladder.
export function exitReason11(ctx) {
  const c=ctx.core;
  if(!ctx.walk||!c?.m?._oc_walk_refusal)return 'Station walk unavailable';
  if(c.s.crashed||ctx.cityGuard?.hit)return 'Flight ended';
  if(!c.ringAir?.open||!c.deck?.onDeck)return 'Land on a Ring pad';
  if(c.s.auto||ctx.direct07?.active&&!ctx.direct07.j?.finished)return 'Wait for the landing to finish';
  if(c.s.throttle>0||c.m._oc_walk_refusal(PLACE.craft)!==NO.none)return 'Stop the drive first';
  return '';
}

// Seat space is in metres. Local -Z is forward. Head turns never change the hand basis.
// Only pose acquisition and intentional recentring choose that basis. MIT.
export const VR_MENU = [
  ['resume','FLY','B  ·  Resume flight'], ['center','RECENTER','Y  ·  Look forward'], ['leave','EXIT VR','Return to screen'],
  ['guide-start','17C TO PAD 2','New guided hand flight'], ['guide-orbit','FROM ORBIT','Practice by hand'],
  ['guide-arm','ARM MODE','Wait for prompt'], ['reset','RETRY','Restart flight'],
  ['guide-watch','WATCH DEMO','Demo pilot takes over'], ['guide-resume','TAKE OVER','Your controls'],
  ['guide-end','EXIT GUIDE','Stay in flight'], ['bookmark','BOOKMARK','Save recent flight'],
  ['gear','GEAR','X  ·  Toggle gear'], ['brake','BRAKES','Left stick click'],
  ['cut','IDLE','Right stick click'], ['crew','CALL CREW','Autopilot'],
  ['scene-runway','17C RUNWAY','Crew departure'], ['scene-orbit','IN ORBIT','25 km out'],
  ['scene-approach','STRIP LANDING','Crew  ·  Pad 2 final'], ['scene-deck','PAD 2','Parked'],
  ['scene-aerobatics','DALLAS','Free flight'], ['scene-port','AT THE HUB','Near the port'],
  ['sas-next','HOLD','Cycle SAS'], ['hover','HOVER','Toggle hold'],
  ['approach','APPROACH','To hub'], ['autoland','AUTOLAND','To pad'],
  ['return','RETURN','Crew to 17C'], ['goal','DIRECTOR','Next goal'],
  ['sonic','MACH 1 PASS','Level assist · Ring'],
  ['black-box','BLACK BOX','3D replays'],
  ['live-view','LIVE VIEW','Hold Y while flying'],
  ['step-out','EXIT AIRCRAFT','Walk · EVA pack'],
  ['systems12','SHIP SYSTEMS','Power · Gear · Heat'],
  ['port17','SPACEPORT','Refuel · Forces'],
  ['moon19','LUNAR','Plan · Fly · Return'],
  ['home24','HOMESTEAD','House · Pool'],
  ['copilot25','COPILOT','Brief · Inspect'],
];
// Larger angular targets while maintaining the same pixel boundaries for
// pointerHit and an inset around all four edges in both seated eyes.
export const PANEL={width:1.6992,height:1.20832,x:0,y:-.045,z:-1.19,pixelsX:1440,pixelsY:1024};
export function tile(i) {
  // The live camera has its own switch in the header. Existing ray targets,
  // including the replay button, keep their positions.
  if(i===35)return {x:325,y:926,w:219,h:82};
  if(i===34)return {x:555,y:926,w:204,h:82};
  if(i===33)return {x:770,y:926,w:201,h:82};
  if(i===32)return {x:982,y:926,w:194,h:82};
  if(i===31)return {x:1187,y:926,w:223,h:82};
  if(i===29)return {x:922,y:15,w:488,h:88};
  // Keep the original indices. The two exits are separated to prevent
  // an accidental session exit when the player wants to step outside.
  if(i<3||i===27||i===28||i===30)return {x:30+[0,30,28,27,1,2].indexOf(i)*232,y:116,w:220,h:85};
  const row = Math.floor((i-3)/4),col=(i-3)%4;
  return {x:30+col*348,y:248+row*89+(row>=3?45:0),w:336,h:79};
}
// The painted state and the trigger test share a gate. XRFlight still owns
// grip release, tracking and any refusal from the actual flight controls.
export function tileEnabled(id,ctx,xr) {
  const d=ctx.direct07, route=!!d?.active, s=ctx.s||ctx.core.s, manual=s.auto===0;
  if(ctx.moon19?.m?.owns)return ['center','resume','leave'].includes(id);
  if (['leave','center','reset','guide-start','guide-orbit','sonic','black-box'].includes(id) || id.startsWith('scene-')) return true;
  if(xr?.escape?.active){
    if(id==='step-out')return !!xr.menu&&!xr.review?.active&&!!xr.escape.terminal&&
      xr.escape.current?.phase===5&&!!xr.escape.current.clear&&!!xr.escape.recovery14?.available;
    return id==='resume'&&!xr.escape.terminal;
  }
  if(id==='copilot25')return !!(ctx.advice25?.open&&xr?.menu&&!xr.review?.active&&!xr.foot&&
    !xr.languagePage&&!xr.moonPage&&!ctx.port17?.freight?.remote&&!ctx.service25?.active&&!ctx.advice25.active);
  if(id==='home24')return !!(ctx.home24?.visitable&&xr?.menu&&!xr.review?.active&&!xr.systemsPage&&!xr.portPage);
  if(id==='moon19')return !!ctx.moon19?.m && !!xr?.menu && !xr.review?.active && !xr.foot &&
    !ctx.port17?.freight?.remote && !s.crashed && !ctx.cityGuard?.hit && !route;
  if(id==='port17')return !!ctx.port17?.d && !!xr?.menu && !xr.review?.active;
  if(id==='systems12')return !!ctx.equipment && !!xr?.menu && !xr.review?.active;
  if (id==='step-out') return !!xr?.menu&&!xr.review?.active&&!exitReason11(ctx);
  if (id==='bookmark') return typeof ctx.blackbox?.bookmark==='function';
  if (id==='live-view') return !!xr?.menu && !xr?.review?.active;
  if (id==='guide-end') return route;
  if (s.crashed || ctx.cityGuard?.hit) return false;
  if (id==='resume') return true;
  const safe=manual && !ctx.core.guard?.flying && !ctx.cityGuard?.active;
  const live=route && safe && !d.j?.fail && !d.j?.finished;
  if (id==='guide-arm') return live && !d.ready && !d.demo && !!d.j?.pending && !d.j.armed &&
    !!d.cue?.valid && !d.cue.stale && d.cue.t===s.t && d.cue.action===d.j.pending;
  if (id==='guide-watch') return live && !d.demo;
  if (id==='guide-resume') return live && !!d.demo;
  if (['gear','brake','cut'].includes(id)) return safe && !(route && (d.ready || d.demo));
  return !route;
}
export function tileAt(x,y){
  return VR_MENU.findIndex((_,i)=>{const b=tile(i);return x>=b.x && x<b.x+b.w && y>=b.y && y<b.y+b.h;});
}
export function surfaceHit(o,v,surface){
  if(!o||!v||!Number.isFinite(v[2])||v[2]>=-1e-4) return null;
  const d=(surface.z-o[2])/v[2];
  if(!(d>0 && d<2.6))return null;
  const x=(((o[0]+d*v[0])-surface.x)/surface.width+.5)*surface.pixelsX;
  const y=(.5-((o[1]+d*v[1])-surface.y)/surface.height)*surface.pixelsY;
  if(!(x>=0&&x<surface.pixelsX&&y>=0&&y<surface.pixelsY))return null;
  return {x,y,distance:d};
}
export function pointerHit(o,v){
  const hit=surfaceHit(o,v,PANEL);
  return hit && {...hit,index:tileAt(hit.x,hit.y)};
}
// Perspective matrices supplied by the device are asymmetric. Preserve the optics and
// replace only the depth mapping for each of the simulation's far/near passes.
export function layerDepth(elements,n,f){
  if(!(n>0&&f>n)) throw Error('Invalid stereo depth range');
  elements[10]=-(f+n)/(f-n);
  elements[14]=-2*f*n/(f-n);
}
export function seatOrigin(t){
  const {x,y,z,w}=t.orientation;
  const a=Math.atan2(2*(x*z+y*w),1-2*(x*x+y*y));
  return {x:t.position.x,y:t.position.y,z:t.position.z,s:Math.sin(-a/2),c:Math.cos(-a/2)};
}
export function inSeat(t,n){
  const {x,y,z,w}=t.orientation, p=t.position, dx=p.x-n.x, dz=p.z-n.z;
  const a=1-2*n.s*n.s,b=2*n.c*n.s;
  return {pos:[a*dx+b*dz,p.y-n.y,a*dz-b*dx],quat:[n.c*x+n.s*z,n.c*y+n.s*w,n.c*z-n.s*x,n.c*w-n.s*y]};
}
export function pointing(q){
  const [x,y,z,w]=q;
  return [-2*(x*z+w*y),2*(w*x-y*z),2*(x*x+y*y)-1];
}
export function xrButtons(gamepad){
  const b=gamepad?.buttons||[],a=gamepad?.axes||[];
  const down=(i)=>!!b[i]&&(!!b[i].pressed||b[i].value>.65);
  return {trigger:down(0),squeeze:down(1),thumb:down(3),primary:down(4),secondary:down(5),
          axes:a.length>=4?[a[2],a[3]]:a.length===2?[a[0],a[1]]:[0,0]};
}
export function pressEdges(previous,next){
  const now={};
  for(const k of ['primary','secondary','trigger','thumb'])now[k]=!!previous && !previous[k] && !!next?.[k];
  return now;
}
