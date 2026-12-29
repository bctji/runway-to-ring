// Release momentary inputs without moving the throttle, gear, brake or a
// formation pilot's velocity setting. Never poll the flight command mapper.
import {hasTrim,pilotOwns} from './xr-pilot08.js';
import {resetWarning14} from './xr-warning14.js';

export function neutral25(c){
  const i=c.input,x=c.xr,v=c.walk?.v;
  c.loopPractice?.suspend?.();
  if(c.port17?.freight?.remote)c.port17.freight.neutral?.();
  if(v?.on){
    v.pressed?.clear();
    v.wind=v.drag=null;v.throwAt=0;
    v.touchJump=v.jumpTap=v.touchRun=v.touchBall=v.usePulse=false;
    v.clearPackKeys25?.();
  }
  if(x?.active){
    x.cancelViewPress?.();x.touch?.cancel?.(x);resetWarning14(x);
    x.neutral?.();x.menu=true;
  }
  if(!i)return;
  i.held?.clear();i.pads?.letGo?.();
  if(i.commands)i.commands.length=0;
  if(i.given)i.given.length=0;
  if(i.look)i.look.dragging=false;
  if(i.touch)Object.assign(i.touch,{active:false,pitch:0,roll:0});
  if(i.stick)Object.assign(i.stick,{pitch:0,roll:0,yaw:0,lookX:0,lookY:0});
  i.touchYaw=0;i.throttleHeld=i.throttleDrag=i.throttleOnScreen=false;
  i.throttleBy=null;
  if(i.hands){
    const trim=c.core?.s&&hasTrim(c.core)&&pilotOwns(c);
    if(!trim)i.hands.pitch=i.hands.roll=0;
    i.hands.yaw=i.hands.tx=i.hands.ty=i.hands.tz=0;
  }
}

// Consume changes on a physical controller while the desk owned the
// screen. Discard the reading, including any button pressed in the dialog.
export function releasePads25(c){
  const p=c.input?.pads;
  if(c.xr?.active||!p?.read||!globalThis.navigator?.getGamepads)return;
  const quiet=p.quiet;
  try{
    p.quiet=true;
    p.read(navigator.getGamepads(),0,null);
  }catch{/* A frame may not have permission to sample a controller. */}
  finally{p.quiet=quiet;}
}

export function pauseOwner25(c){
  if(c.ferry27?.active)c.ferry27.beacon?.quiet();
  const {service25,home24,moon21,pilot22,moon19,xr}=c;
  if(service25?.active)service25.interrupt();
  else if(home24?.active){
    // The ordinary Home interrupt can also write a save.
    home24.paused=true;home24.debt=0;home24.ui?.reset?.();home24.quiet?.();
  }else if(pilot22?.active)pilot22.interrupt();
  else if(moon21?.active)moon21.interrupt();
  else if(moon19?.m?.owns)moon19.interrupt();
  else if(xr?.active&&xr.foot)xr.foot.interrupt('');
  neutral25(c);
}
