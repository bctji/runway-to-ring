// A trigger pinch owns one two-stop selector gesture. The seat input layer
// supplies the prior hover, fresh edge and contact. Only it issues commands. MIT.
import {BANKS13,TOUCH13} from './xr-switches13-layout.js';

const normal=BANKS13[1].out;
const deg=Math.PI/180,dead=6*deg,tapLimit=12*deg,stop=30*deg;
const finite=Number.isFinite;
function eligible(side,h){
  return (side==='left'||side==='right')&&h?.source?.handedness===side&&
    !h.squeeze&&!h.rawSqueeze&&h.pos?.length===3&&h.pos.every(finite)&&
    h.quat?.length===4&&h.quat.every(finite)&&Math.abs(Math.hypot(...h.quat)-1)<.025;
}

export class Rotor13 {
  constructor(){this.reset();}
  reset(){
    this.side=this.source=this.anchor=null;
    this.begin=this.last=this.turn=0;this.tap=false;
  }
  start(side,hand,now){
    if(this.side||!finite(now)||!eligible(side,hand)||hand.trigger!==true)return false;
    this.side=side;this.source=hand.source;
    this.anchor=hand.quat.slice();
    this.begin=this.last=now;this.tap=true;this.turn=0;
    return true;
  }
  finish(token){this.reset();return token;}

  update(side,hand,hit,now){
    if(!this.side)return null;
    if(side!==this.side||!eligible(side,hand)||this.source!==hand.source||
       !finite(now)||now<this.last||now-this.last>500||now-this.begin>2200||
       hit?.id!=='tie'||!finite(hit.distance)||hit.distance<0||hit.distance>TOUCH13+.012)
      return this.finish('cancel');
    this.last=now;
    // q_now * inverse(q_grab) in the seat frame. Project the relative
    // quaternion onto the shaft to separate twist from a tilted reach.
    // The two signs of a tracked quaternion represent the same hand pose.
    const [x,y,z,w]=hand.quat,[a,b,c,d]=this.anchor;
    const dot=x*a+y*b+z*c+w*d;
    const turn=normal[0]*(x*d-w*a-y*c+z*b)+normal[1]*(y*d-w*b-z*a+x*c)+normal[2]*(z*d-w*c-x*b+y*a);
    const alignment=Math.abs(dot)/(Math.hypot(x,y,z,w)*Math.hypot(a,b,c,d));
    if(alignment<Math.cos(45*deg))return this.finish('cancel');
    if(alignment<Math.cos(tapLimit/2)-1e-9)this.tap=false;
    const angle=2*Math.atan2(dot<0?-turn:turn,Math.abs(dot));
    if(hand.trigger!==true){
      const tap=hand.trigger===false&&this.tap&&now-this.begin<=350&&hit.distance<=TOUCH13;
      return this.finish(tap?'tap':'cancel');
    }
    if(Math.abs(angle)>=stop-1e-7)return this.finish(angle>0?'open':'auto');
    this.turn=Math.sign(angle)*Math.max(0,(Math.abs(angle)-dead)/(stop-dead));
    return null;
  }
}
