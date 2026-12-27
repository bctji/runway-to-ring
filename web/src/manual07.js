// Web 07. Pilot controls. No director targets enter any of these functions.
import {shapeLaunchKeys} from './launch07.js';
import {shapeTransferKeys} from './transfer07.js';
import {inMotion} from './journey07.js';
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
export class Pilot07{
  constructor(){this.release();}
  release(){this.trim=null;this.previous=new Set();this.at=0;this.last=null;}
  // Keyboard trim in relative-velocity mode. A tap adds a notch, holding
  // repeats it in simulation time. No target seeking, no input on release.
  shape(h,held,stage,s,dt,lever=false){
    if(!inMotion(stage)){
      this.release();
      if(stage==='launch')return shapeLaunchKeys(h,held,s.airLaw || s.onGround);
      if(stage==='transfer')return shapeTransferKeys(h,held);
      return h;
    }
    const key=k=>held.has(k);
    const prev=this.last;
    const out={...h};
    const trim=this.trim??={pitch:0,roll:0,throttle:h.throttle,clock:{}};
    const change=(axis,more,less,gain,analog)=>{
      const k=more.find(key)||less.find(key);
      if(k && !analog){
        const sign=more.includes(k)?1:-1;
        const fine=k.startsWith('Arrow');
        if(!this.previous.has(k))trim.clock[axis]=.1;
        else trim.clock[axis]=(trim.clock[axis]||0)+dt;
        const count=Math.floor((trim.clock[axis]+1e-6)/.1);
        trim.clock[axis]-=count*.1;
        trim[axis]=clamp(trim[axis]+sign*count*(fine ? .0025 : gain),axis==='throttle'?0:-1,1);
        if(Math.abs(trim[axis])<.00001)trim[axis]=0;
        trim[axis+'Key']=true;
      }else if(analog || (axis==='throttle'&&(key('x')||key('z')))){
        trim[axis+'Key']=false;trim[axis]=h[axis];
      }
      if(trim[axis+'Key'])out[axis]=trim[axis];else trim[axis]=out[axis];
    };
    change('pitch',['s','ArrowDown'],['w','ArrowUp'],.01,!key('s')&&!key('w')&&!key('ArrowDown')&&!key('ArrowUp')&&Math.abs(h.pitch)>.025);
    change('roll',['d','ArrowRight'],['a','ArrowLeft'],.01,!key('a')&&!key('d')&&!key('ArrowLeft')&&!key('ArrowRight')&&Math.abs(h.roll)>.025);
    change('throttle',['=','+'],['-'],.01,lever||(!(key('=')||key('+')||key('-'))&&Math.abs((prev?.throttle??h.throttle)-h.throttle)>.001));
    this.previous=new Set(held);this.last=out;
    return out;
  }
}
