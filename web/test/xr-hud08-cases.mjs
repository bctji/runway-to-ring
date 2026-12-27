// Deterministic display-only fixtures. They never run or replace the game.
import { START,AUTO,SAS } from '../src/core.js';

export function fixture08(stage='launch') {
  const p=15*Math.PI/180;
  const hand={pitch:.17,roll:-.09,yaw:.03,throttle:.70,tx:0,ty:0,tz:0,gear:true,brake:0};
  const aim={...hand,pitch:.25,roll:.12,yaw:-.09,throttle:.6};
  const s={t:37,auto:AUTO.off,sas:SAS.hold,tas:94,alt:200,hdg:180,pitch:15,roll:0,vs:-94*Math.sin(3*Math.PI/180),
    alpha:18,beta:0,throttle:.68,prop:29840,gear:1,fdOn:1,fdValid:1,fdPitch:15,fdBank:0,fdHdg:180,fdThrottle:.6};
  const cue={t:37,valid:true,stage,aim,label:'Climb',pitchDeg:15,headingDeg:180,bankDeg:0};
  const j={phase:stage,pending:0,armed:0,finished:false,fail:''};
  const ctx={ START,AUTO,s,core:{s,deck:{},guard:{}},P:[0,0,200],
    axes:{fwd:[0,-Math.cos(p),Math.sin(p)],right:[-1,0,0],down:[0,-Math.sin(p),-Math.cos(p)]},
    state:{warp:1,running:1},input:{hands:hand,pads:{}},direct07:{active:true,ready:false,lead:.6,j,cue,hand},
    blackbox:{summary:()=>({count:8120,seconds:162.4,clips:2,note:''}),bookmark:()=>{throw Error('Display attempted a bookmark');}} };
  const controller=x=>({pos:[x,-.22,-.07],quat:[0,0,0,1]});
  const xr={left:controller(-.22),right:controller(.22),user:{gripL:true,gripR:true},menu:false,note:'',holdReason:()=>''};
  if(stage==='sweep'||stage==='intercept'){
    Object.assign(cue,{velocityMode:true,label:'Sweep',left:19,action:6});
    Object.assign(aim,{pitch:.852,roll:-.034,yaw:-.001,throttle:.493});
    Object.assign(hand,{pitch:.831,roll:-.024,yaw:-.003,throttle:.475});
    Object.assign(xr.user,{fineL:true,fineR:true,trim:true});
    j.pending=6;
    s.gear=0;hand.gear=false;s.throttle=.205;
    Object.assign(s,{ringRange:4800,ringAxE:1,ringAxN:0,ringAxU:0,ringE:0,ringN:0,ringU:5000});
    Object.assign(ctx.core,{deck:{along:-94*Math.cos(Math.PI/60),across:0,vertical:s.vs,height:200,heading:180},ringAir:{open:1,inside:1}});
  }
  if(stage==='final'){
    Object.assign(cue,{velocityMode:true,label:'Capture',arc:24.6,height:17.6});
    Object.assign(aim,{tx:1,ty:-1,pitch:0,roll:0,yaw:0,throttle:.5});
    Object.assign(hand,{tx:.81,ty:-.66,pitch:0,roll:0,yaw:0,throttle:.46});
    Object.assign(s,{sas:SAS.deck,ringRange:4980,ringAxE:1,ringAxN:0,ringAxU:0,ringE:0,ringN:0,ringU:5180});
    Object.assign(ctx.core,{deck:{along:-6.7,across:1.6,vertical:-.35,height:20.6,heading:180},ringAir:{open:1,inside:1}});
  }
  return {ctx,xr,hand,aim,s,j,cue};
}
