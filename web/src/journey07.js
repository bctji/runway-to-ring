// A director and the three pilot selections for a continuous 17C-to-Pad-2
// attempt. Reading a cue alone never sends controls, selects a mode or advances
// time. Reference changes require a pilot request (or the separate demo pilot).
import {AUTO,SAS} from './core.js';
import {LaunchGuide,launchKeys} from './launch07.js';
import {Transfer07,transferKeys} from './transfer07.js';
import {relative,Sweep07,localPlan,FIX} from './arc07.js';
import {PadDirector,onCourse,padContact} from './pad-guide.js';
import {DECK_V} from './deck-hud.js';
import {PLACE} from './walk-core.js';

const clip=(n,l,h)=>Math.max(l,Math.min(h,n));
export const idle07=()=>({pitch:0,roll:0,yaw:0,tx:0,ty:0,tz:0,throttle:0,gear:false,brake:0});
export const inMotion=phase=>phase==='intercept'||phase==='sweep';
export const modeNames={2:'Relative velocity',3:'Rolling frame',6:'Deck hold'};
export const stageNames={launch:'17C · ASCENT',transfer:'ORBIT · TRANSFER',intercept:'INTERCEPT',sweep:'RING TURN',final:'PAD 2',parked:'PARKED'};
export function padKeys(a,h,tab=.038){
  return [a.pitch<0?'w':a.pitch>0?'s':'',a.roll<0?'a':a.roll>0?'d':'',
      a.tx<0?'k':a.tx>0?'i':'',a.ty<0?'j':a.ty>0?'l':'',
      !a.throttle&&h.throttle>0?'x':Math.abs(h.throttle-a.throttle)>tab?a.throttle>h.throttle?'=':'-':'',
      a.gear!==!!h.gear?'g':''].filter(Boolean);
}
const arrows={ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→'};
export function speedKeys(a,h){
  const keys=[];
  const press=(k,p,m)=>{
    const err=a[k]-h[k];
    if(Math.abs(err)>.006)keys.push(err>0?p:m);
  };
  press('pitch','s','w');press('roll','d','a');press('throttle','=','-');
  if(a.gear!==!!h.gear)keys.push('g');return keys;
}
export function keyNames(keys){return keys.map(k=>arrows[k]||k.toUpperCase()).join(' ')}
export function gateReady(o){
  return o.c< -9800 && o.c> -46000 && Math.hypot(o.x,o.z)<12000 && o.speed<48 && Math.abs(o.vc)<44 && Math.hypot(o.vx,o.vz)<44;
}
export class Journey07{
  constructor(lead=.6,phase='launch'){
    this.lead=clip(lead,.3,1.2);this.phase=phase;this.launch=new LaunchGuide(this.lead);
    this.sweep=new Sweep07(this.lead);this.transfer=new Transfer07();this.pad=new PadDirector();this.pad.reset();
    this.armed=0;this.pending=0;this.selected=0;this.finished=false;this.fail='';this.transitions=[];this.last=null;
  }
  next(core,phase){
    this.transitions.push({t:core.s.t,phase,fuel:core.s.prop,range:core.s.ringRange,arc:core.deck.sectorS,h:core.deck.height,c:core.deck.c});
    this.phase=phase;this.pending=this.armed=this.selected=0;this.last=null;
  }
  select(key,core){
    if(this.fail||this.finished||!this.pending||this.pending!==key||core.s.auto||core.s.crashed||core.guard?.flying)return false;
    this.armed=key;this.selected=core.s.t;return true;
  }
  failSafe(label){
    this.fail=label;this.pending=this.armed=0;this.last=null;
    return {valid:false,label,stage:this.phase,keys:[],hint:'Manual controls · Backspace retries'};
  }
  // Apply a preselected stability change at a moving gate. No changes to
  // position, velocity, pilot input, thrust, time, fuel or attitude.
  commit(c){
    const key=this.armed;
    if(!key||this.fail||c.guard?.flying||c.s.auto||c.s.crashed)return false;
    if(key===2){
      if(!gateReady(relative(c))||!this.sweep.enter(c))return false;
      this.next(c,'intercept');return true;
    }
    const x=this.last;
    if(!x||x.t!==c.s.t||!x.advance)return false;
    if(key===3){
      if(!this.sweep.turn(c))return false;
      this.next(c,'sweep');return true;
    }
    if(key===6&&onCourse(c)&&c.s.gear&&Math.abs(c.deck.across)<4&&Math.abs(c.deck.vertical)<8.5){
      c.sas(SAS.deck);
      if(c.s.sas!==SAS.deck)return false;
      this.pad.reset();this.next(c,'final');return true;
    }
    return false;
  }
  read(c,h,city){
    const {s,deck:d}=c,t=s.t;
    if(this.fail)return this.failSafe(this.fail);
    if(this.finished)return null;
    if(s.crashed||city?.hit)return this.failSafe('Flight ended');
    if(c.guard?.flying||city?.active)return this.failSafe('Guard recovery · guidance suspended');
    if(s.auto!==AUTO.off)return this.failSafe('Crew controls active');
    if(c.tv?.on||c.tv?.hands===1)return this.failSafe('Guided flight uses Calm');
    if(this.last&&this.last.t===t)return this.last;
    if(this.last&&t<this.last.t)return this.failSafe('Restart the route after a time jump');
    this.pending=0;
    const remember=packet=>this.last={...packet,t,stage:this.phase};
    if(this.phase==='launch'){
      const course=this.launch.sample(c,h,this.lead);
      if(!course)return this.failSafe('Ascent guidance unavailable');
      if(!course.end){
        const angles=s.fdValid?{pitchDeg:s.fdPitch,headingDeg:course.plane?.heading??s.fdHdg,bankDeg:s.fdBank}:{};
        return remember({...course,...angles,keys:launchKeys(course.aim,h,s.airLaw||s.onGround)});
      }
      this.next(c,'transfer');
    }
    if(this.phase==='transfer'){
      const o=relative(c),near=gateReady(o)&&Math.hypot(s.vrelE,s.vrelN,s.vrelU)<5;
      const move=near?null:this.transfer.read(c,h,this.lead);
      if(move&&!move.valid)return this.failSafe(move.status);
      if(near||move?.ready){
        this.pending=2;
        return remember({valid:true,label:'Orbit established',aim:idle07(),keys:[],hint:'Select 2 · relative velocity',action:2});
      }
      return remember({...move,hint:move.status,keys:transferKeys(move.aim,h)});
    }
    if(inMotion(this.phase)){
      const a=this.sweep.sample(c,h);
      if(!a)return this.failSafe('Velocity hold unavailable');
      if(a.left<(this.phase==='intercept'?-14:-4))return this.failSafe('Missed the moving approach');
      const action=this.phase==='intercept'?3:6;
      if(a.left<27 && !this.armed)this.pending=action;
      // Demand changes are bounded in the displayed flight envelope.
      if(this.last?.velocityMode&&this.last.aim&&t>this.last.t){
        const dt=t-this.last.t;
        for(const k of ['pitch','roll','throttle','yaw']){
          const rate=k==='throttle'?.35:.3;
          a.aim[k]=this.last.aim[k]+clip(a.aim[k]-this.last.aim[k],-dt*rate,dt*rate);
        }
      }
      const keys=speedKeys(a.aim,h);
      const adv=this.pending||this.armed;
      const band={pitch:.014,roll:.022,throttle:.018,yaw:.04};
      a.band=band;a.onTarget=Object.entries(band).every(([k,w])=>Math.abs(h[k]-a.aim[k])<=w);
      const hint=adv?(this.armed?modeNames[adv]+' armed':('Press '+adv+' · arm '+modeNames[adv]))+' · '+Math.max(0,Math.ceil(a.left))+'s':
        (a.onTarget?'In corridor · ':'Trim velocity · ')+Math.ceil(Math.max(0,a.left))+'s';
      return remember({...a,keys,hint,action:this.pending});
    }
    if(this.phase==='final'){
      if(padContact(d)||d.onDeck){
        if(d.tdVerdict!==DECK_V.landed||d.tdPad!==1)return this.failSafe('Touchdown outside Pad 2 criteria');
        // A drive winding down can look idle on a rounded gauge. Require
        // the same zero-thrust interlock as the actual ladder before offering it.
        if(d.onDeck&&Math.hypot(d.along,d.across)<.25&&s.throttle===0&&h.brake&&c.m._oc_walk_refusal(PLACE.craft)===0){
          this.next(c,'parked');this.finished=true;return null;
        }
        return remember({valid:true,label:'Stop · hold brakes',aim:{...idle07(),gear:true,brake:1},keys:[...(h.throttle>.001?['x']:[]),...(h.brake?[]:['b'])],hint:h.brake&&h.throttle===0?'Brakes set · waiting for drive shutdown':'X for idle · B for brakes',velocityMode:true});
      }
      const a=this.pad.sample(c,h);
      if(!a)return this.failSafe('Outside the approach corridor');
      // A two-metre lateral error 1.6 km out does not warrant a jet pulse.
      // Wait for the short final to fine-tune it. Urgent drift stays visible
      // throughout, and the independent collision forecasts are unchanged.
      if(a.arc>320&&Math.abs(a.side)<5&&Math.abs(a.right)<.3)a.aim.ty=0;
      // A late full-stick pulse over the pad winds the retained speed up,
      // overshoots, then asks for the opposite pulse. Use the available 1 m/s
      // translation steps for small stopping errors instead, at any lead.
      if(!a.down&&a.distance<50&&a.drift<15&&Math.abs(a.short)<32){
        if(a.aim.pitch){a.aim.tx=-a.aim.pitch;a.aim.pitch=0;}
        if(a.aim.roll){a.aim.ty=a.aim.roll;a.aim.roll=0;}
      }
      const keys=padKeys(a.aim,h);
      const hint=a.down?'Idle · allow the gear to settle':'Match white to blue · '+Math.round(a.arc)+' m to Pad 2';
      return remember({...a,valid:true,velocityMode:true,label:a.phase,keys,hint});
    }
    return null;
  }
}
