// Web 09. Seat-space surfaces shared by the renderer, controllers and tests.
// The review model owns transport and the live flight stays outside this UI. MIT.
import { PANEL, surfaceHit } from './xr-seat.js';

export const TRANSPORT09 = {width:1.68,height:.392,x:0,y:-.674,z:-1.25,pixelsX:1440,pixelsY:336};
export function reviewPanel(view) {
  return view?.mode==='list' ? PANEL : view?.mode==='film' ? TRANSPORT09 : null;
}

const target=(id,x,y,w,h,enabled=true)=>({id,x,y,w,h,enabled});
export function reviewTargets(view) {
  if(view?.mode==='list') {
    const result=[target('seat',1036,32,366,86)];
    for(let i=0;i<6;i++){
      const item=view.items?.[i];
      result.push(target('clip-'+i,38,202+i*111,1364,99,!!item && item.available!==false));
    }
    if(view.box31)result.push(target('history31',1030,906,372,91));
    if(view.more)result.push(target('more',741,32,278,86));
    return result;
  }
  if(view?.mode!=='film')return [];
  if(view.controls===false)return [target('controls',361,220,718,96)];
  return [
    target('clips',881,19,217,76),target('seat',1112,19,301,76),
    target('seek',162,113,1116,82,Number.isFinite(view.duration)&&view.duration>0),
    target('restart',27,218,185,89),target('play',224,218,233,89),
    target('slower',479,218,147,89,!(view.rate<=.25)),
    target('faster',735,218,147,89,!(view.rate>=4)),
    target('angle',904,218,250,89),target('controls',1166,218,247,89),
    ...(view.box31&&view.paused?[target('history31',26,11,292,67)]:[]),
  ];
}

export function reviewHit(origin,direction,view) {
  const surface=reviewPanel(view);
  if(!surface)return null;
  const hit=surfaceHit(origin,direction,surface);
  if(!hit)return null;
  const targets=reviewTargets(view);
  const index=targets.findIndex(t=>{
    // The seek thumb has a small grab radius beyond its two ends so the
    // very first and last samples are reachable without subpixel aiming.
    const pad=t.id==='seek'?12:0;
    return t.enabled && hit.x>=t.x-pad && hit.x<t.x+t.w+pad && hit.y>=t.y && hit.y<t.y+t.h;
  });
  const t=targets[index];
  if(!t && view.mode==='film' && view.controls===false)return null;
  const fraction=t?.id==='seek'?Math.min(1,Math.max(0,(hit.x-t.x)/t.w)):null;
  return {...hit,index,id:t?.id??null,fraction};
}
