// Pad 2 service actors. No aircraft writes, fault bits, inventory awards,
// animation time or wall-clock time. Observations are copies. MIT.
import {PATCH25,distance25,sight25} from './technician25-route.js';
import {DT25,aboard25,atLadder25,clamp25,look25,motion25,start25,steer25,target25,wrap25} from './technician25-motion.js';

const DRONE_J=12800,KIT_J=3000,RESERVE_J=5500;
// Hover, light and translation are paid independently of tool requests.
// Reserve covers 65 m at 3.2 m/s plus every possible guide stop, braking
// and rounding, even at the peak automatic return draw of 146.2 W.
const workW=[0,4,18,160,34];
const dronePower=s=>s.droneJ>0;
const kitPower=s=>s.kit&&s.kitJ>0;
const lampPower=s=>s.actor===1?dronePower(s):s.actor===2&&kitPower(s);
const low=s=>s.droneJ<=RESERVE_J;
const canLaunch=s=>s.droneJ>=RESERVE_J+1800;
// The endpoint submitted to the aircraft must still be illuminated.
// Spending the last joule or entering reserve switches the lamp off.
const canSpend=(s,w)=>s.actor===1?s.droneJ-w*DT25>RESERVE_J:s.kitJ-w*DT25>0;

export function createTech25(){
  const s={tick:0,kit:false,kitJ:KIT_J,droneJ:DRONE_J,previousView:null};
  aboard25(s);
  return s;
}

export function commandTech25(s,id){
  if(!s.actor){
    if(id==='kit'){s.kit=!s.kit;return true;}
    if(id==='walk'||id==='drone'&&canLaunch(s)){
      start25(s,id==='walk'?2:1);s.previousView=null;return true;
    }
    return false;
  }
  if(s.actor===1&&(s.mode==='reserve'||low(s)))return id==='home';
  if(id==='board'&&atLadder25(s)){aboard25(s);s.previousView=null;return true;}
  if(id==='guide'||id==='home'||id==='stop'){
    const mode=id==='stop'?'hold':id;
    if(s.mode!==mode||s.aiming)steer25(s,mode);
    return true;
  }
  if(id==='aim'){s.aiming=true;return true;}
  if(id==='lamp'&&lampPower(s)){s.lamp=!s.lamp;return true;}
  return false;
}

// XR can provide the measured direction instead of the guide's virtual
// heading. A reported shift larger than the helmet/gimbal allowance
// cannot move the actor or grant tool access from across the deck.
function camera(s,view){
  const eye={...s.eye};
  if(!s.actor||view==null)return {eye,valid:true};
  if(!Number.isFinite(view.yaw)||!Number.isFinite(view.pitch)||Math.abs(view.pitch)>Math.PI/2)
    return {eye,valid:false};
  if(view.x!==undefined||view.y!==undefined||view.z!==undefined){
    if(![view.x,view.y,view.z].every(Number.isFinite)||distance25(view,eye)>(s.actor===1 ? .04 : .25))
      return {eye,valid:false};
    Object.assign(eye,{x:view.x,y:view.y,z:view.z});
  }
  eye.yaw=wrap25(view.yaw);eye.pitch=view.pitch;
  return {eye,valid:true};
}

export function observeTech25(s,view=null){
  const {actor,mode,speed,kit,kitJ,droneJ,blocked,tick}=s;
  const {eye,valid}=camera(s,view);
  const range=distance25(eye,PATCH25),target=look25(eye,PATCH25);
  const bearing=wrap25(target.yaw-eye.yaw),elevation=target.pitch-eye.pitch;
  const aim=valid?clamp25(Math.sin(eye.pitch)*Math.sin(target.pitch)+
    Math.cos(eye.pitch)*Math.cos(target.pitch)*Math.cos(bearing),-1,1):-1;
  const facing=clamp25(((eye.x-PATCH25.x)*.4526+eye.z-PATCH25.z)/
    (Math.max(range,1e-9)*Math.hypot(.4526,1)),-1,1);
  const sight=!!actor&&valid&&sight25(eye);
  const lamp=s.lamp&&lampPower(s);
  const beam=lamp?clamp25((aim-.7)/.24,0,1)*Math.min(1,3.05/Math.max(.01,range))**2:0;
  const light=sight ? .14+.86*beam*(.74+.26*facing) : 0;
  const ready=mode==='hold'&&speed===0&&sight&&aim>=.9&&facing>=.5&&
    light>=.55&&range>=.35&&lamp;
  const canScan=ready&&range<=3.2&&canSpend(s,actor===1?107:11);
  const canTool=canScan&&actor===2&&range<=1.65&&canSpend(s,25);
  const drone=actor===1?{...eye,powered:dronePower(s),lamp}:null;
  return {actor,mode,eye,drone,aim,facing,range,sight,light,lamp,beam,bearing,elevation,
    kit,kitJ,kitMaxJ:KIT_J,droneJ,droneMaxJ:DRONE_J,reserveJ:RESERVE_J,low:low(s),
    canLaunch:!actor&&canLaunch(s),atLadder:atLadder25(s),
    atPatch:!!actor&&distance25(s.eye,target25(s))<.1,
    blocked,speed,canScan,canTool,tick,paidMs:0};
}

function reserve(s){
  if(s.actor===1&&low(s)&&s.mode!=='reserve'){
    steer25(s,'reserve');s.lamp=false;
  }
}
const accepts=(o,op)=>op===1?o.canScan:Number.isInteger(op)&&op>=2&&op<=4&&o.canTool;
export function stepTech25(s,input={},dt){
  const view=input.view??null;
  if(dt!==DT25||input.paused)return observeTech25(s,view);
  s.tick++;
  if(!s.actor)return observeTech25(s);
  reserve(s);
  if(s.actor===1&&!dronePower(s)){s.blocked=true;return observeTech25(s,view);}
  const previous=s.previousView;
  const before=observeTech25(s,view);
  const {actor,lamp,mode}=before,op=input.op;
  const oldAim=!op||previous===null&&view===null||accepts(observeTech25(s,previous),op);
  const v=camera(s,view);
  motion25(s,input,view&&v.valid?v.eye.yaw:undefined);
  const after=observeTech25(s,view);
  s.previousView=null;
  if(view!=null&&s.actor){
    s.previousView=!v.valid?{}:view.x===undefined?{yaw:view.yaw,pitch:view.pitch}:v.eye;
  }
  const key=actor===1?'droneJ':'kitJ';
  const baseW=actor===1?95+5*Math.max(before.speed,after.speed)**2+(lamp?8:0):lamp?7:0;
  const paid=mode==='hold'&&actor===after.actor&&oldAim&&accepts(before,op)&&accepts(after,op)&&
    canSpend(s,baseW+workW[op]);
  s[key]=Math.max(0,s[key]-(baseW+(paid?workW[op]:0))*DT25);
  if(!lampPower(s))s.lamp=false;
  reserve(s);
  const result=observeTech25(s,view);
  if(paid)result.paidMs=20;
  return result;
}
