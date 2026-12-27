// Seat space is in metres. Local -Z is forward. Head turns never change the hand basis.
// Only pose acquisition and intentional recentring choose that basis. MIT.
export const VR_MENU = [
  ['resume','FLY','Close panel'], ['center','RECENTER','Look forward'], ['leave','EXIT VR','Return to screen'],
  ['scene-deck','PAD 2','Parked'], ['scene-runway','17C','Runway'], ['scene-approach','THE RING','Crew on final'],
  ['scene-aerobatics','DALLAS','Free flight'], ['scene-orbit','ORBIT','25 km out'], ['scene-port','DOCK','Near the port'],
  ['crew','CONTROL','Hand / crew'], ['gear','GEAR','Toggle'], ['brake','BRAKE','Toggle'],
  ['goal','DIRECTOR','Next goal'], ['sas-next','HOLD','Cycle SAS'], ['hover','HOVER','Toggle hold'],
  ['approach','APPROACH','To hub'], ['autoland','AUTOLAND','To pad'], ['return','HOME','Fly to 17C'],
];
export const PANEL={width:1.12,height:.68,x:0,y:-.048,z:-.92,pixelsX:1120,pixelsY:680};
export const tile=(i)=>({x:24+(i%3)*360,y:114+Math.floor(i/3)*77,w:352,h:69});
export function tileAt(x,y){
  return VR_MENU.findIndex((_,i)=>{const b=tile(i);return x>=b.x && x<b.x+b.w && y>=b.y && y<b.y+b.h;});
}
export function pointerHit(o,v){
  if(!o||!v||!Number.isFinite(v[2])||v[2]>=-1e-4) return null;
  const d=(PANEL.z-o[2])/v[2];
  if(!(d>0 && d<2.6))return null;
  const x=(((o[0]+d*v[0])-PANEL.x)/PANEL.width+.5)*PANEL.pixelsX;
  const y=(.5-((o[1]+d*v[1])-PANEL.y)/PANEL.height)*PANEL.pixelsY;
  if(!(x>=0&&x<PANEL.pixelsX&&y>=0&&y<PANEL.pixelsY))return null;
  return {x,y,index:tileAt(x,y),distance:d};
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
  return {trigger:down(0),squeeze:down(1),primary:down(4),secondary:down(5),
          axes:a.length>=4?[a[2],a[3]]:a.length===2?[a[0],a[1]]:[0,0]};
}
export function pressEdges(previous,next){
  const now={};
  for(const k of ['primary','secondary','trigger'])now[k]=!!previous && !previous[k] && !!next?.[k];
  return now;
}
