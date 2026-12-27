// Stand-in for XRFrame, the entry panel and the DOM only. The controller
// edges, poses, hand shaping, pilot, journey, guards and flight are real. MIT.
import assert from 'node:assert/strict';
import {XRFlight} from '../src/xr-flight.js';
import {PANEL,VR_MENU,tile,seatOrigin} from '../src/xr-seat.js';
import {direct07} from '../src/direct07.js';
import {quick07} from '../src/quick07.js';
import {guard} from '../src/guard-view.js';
import {fd} from '../src/fd-view.js';
import {DT,AUTO,SAS} from '../src/core.js';
import {SCENE} from '../src/scenes-cards.js';
import {WIND_SEED} from '../src/ring-air.js';
import {ready} from '../../tools/launch07.mjs';

export const pose = (x=0,y=0,z=0,q=[0,0,0,1])=>({
  transform:{position:{x,y,z},orientation:{x:q[0],y:q[1],z:q[2],w:q[3]}},
});
export const source = handedness=>({
  handedness,
  gripSpace:pose(handedness==='left'?-.25:.25,-.28,-.26),
  targetRaySpace:pose(),
  gamepad:{axes:[0,0,0,0],buttons:Array.from({length:6},()=>({pressed:false}))},
});

export function aimAt(device,id) {
  const i=VR_MENU.findIndex(r=>r[0]===id);
  assert(i>=0,'missing tile '+id);
  const t=tile(i);
  const x=PANEL.x+((t.x+t.w/2)/PANEL.pixelsX-.5)*PANEL.width;
  const y=PANEL.y+(.5-(t.y+t.h/2)/PANEL.pixelsY)*PANEL.height;
  const ox=device.gripSpace.transform.position.x,oy=-.24,oz=-.26;
  const dx=x-ox,dy=y-oy,dz=PANEL.z-oz,n=Math.hypot(dx,dy,dz);
  const w=Math.sqrt((1-dz/n)/2);
  device.targetRaySpace=pose(ox,oy,oz,[dy/n/(2*w),-dx/n/(2*w),0,w]);
}

export function press(source,...buttons) {
  source.gamepad.buttons.forEach((b,i)=>{b.pressed=buttons.includes(i);});
}

export function rig({core,city,hands}) {
  const msg={textContent:''};
  globalThis.document={getElementById:key=>key==='say'?msg:null};
  globalThis.location={search:''};
  const left=source('left'),right=source('right');
  const frame={session:{inputSources:[left,right]},getPose:p=>p.lost?null:p};
  const direct={...direct07,panel:{show(){},close(){}}};
  const commands=[];
  const ctx={
    core,cityGuard:city,direct07:direct,AUTO,VIEWS:['chase','cockpit'],hud:{},
    state:{warp:0,debt:0},s:core.s,input:{
      commands:[],held:new Set(),hands,look:{},pads:{letGo(){},quiet:false},
    },
    windshield:{guided(){},set(){},on:true},say:text=>{msg.textContent=text;},
    command(id){
      commands.push({id,t:core.s.t,pending:direct.j?.pending});
      if(quick07.command(id,ctx) || direct.command(id,ctx))return;
      if(id.startsWith('scene-')){
        assert.equal(core.m._oc_scene(SCENE[id.slice(6)]),1);
        core.m._oc_ring_wind(WIND_SEED,1);
        core.read();
      } else if(id==='gear' && !core.s.auto)hands.gear=!hands.gear;
      else if(id==='brake' && !core.s.auto)hands.brake=1-hands.brake;
      else if(id==='cut' && !core.s.auto)hands.throttle=0;
      else if(id==='crew'){
        core.auto(core.s.auto?AUTO.off:AUTO.crew);
        if(!core.s.auto)core.sas(SAS.hold);
      } else throw Error('unhandled command '+id);
    },
  };
  fd.o=core.fdo;
  guard.g=core.guard;
  const xr=ctx.xr=new XRFlight(ctx,{});
  xr.active=true;
  xr.pose=pose();
  xr.origin=seatOrigin(xr.pose.transform);
  xr.lastSource={};
  xr.reset('Ready');
  let now=0;
  function read(ms=DT*1000){
    now+=ms;
    xr.read(frame,now);
    xr.poll(ms/1000);
    ctx.dt=ms/1000;
    direct.steer(ctx);
  }
  function tap(device,button){
    press(device);read();
    press(device,button);read();
    press(device);read();
  }
  function select(id){
    assert(xr.menu);
    aimAt(right,id);
    tap(right,0);
  }
  return {xr,ctx,left,right,commands,direct,frame,read,tap,select};
}

export async function seat(options={}) {
  const flight=await ready(options);
  return {...flight,...rig(flight)};
}
