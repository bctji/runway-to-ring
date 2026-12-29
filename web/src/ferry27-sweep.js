// Pilot guidance for an antispinward arrival along the Riviera side.
// As in the flight director, each curve describes a demand on the pilot.
// Only the Core can move the craft, using the measured relative velocities,
// the pilot's limited axes, the drive, the small thrusters and the wings.
import {RING} from './core.js';
import {FIX,Sweep07,localPlan,relative,span} from './arc07.js';

const R=RING.floor,W=RING.spin,MID=RING.deck.angle*Math.PI/180;
const ARC=4900,HEIGHT=165,ACROSS=180,SPEED=94,TURN=366;
const riviera={arc:ARC,height:HEIGHT,c:ACROSS,speed:SPEED,sink:2.5,side:-5,slow:.2};
const circuit={arc:10700,height:130,c:0,speed:105,sink:3.55,side:0,slow:0};
const JOIN=1800,FINAL_SPEED=78;
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
// A fixed resolution for the software pilot's stick keeps rounding
// differences in JS trigonometry out of the Core's control input.
// Leave every measurement, trajectory, force and integrator untouched.
const trim=x=>Math.round(x*1e8)/1e8+0; // normalize negative zero
export function axes27(h){
  if(![h.pitch,h.roll,h.yaw,h.throttle,h.tx,h.ty,h.tz].every(Number.isFinite))return null;
  h.pitch=trim(h.pitch);h.roll=trim(h.roll);h.yaw=trim(h.yaw);
  h.throttle=trim(h.throttle);
  h.tx=trim(h.tx);h.ty=trim(h.ty);h.tz=trim(h.tz);
  return h;
}

export class FerrySweep27 {
  constructor(sonic=false){
    this.gate=sonic?circuit:riviera;
    this.director=new Sweep07(0); // no human response delay
  }

  // Align the moving gate with this pass, 3,256 floor metres earlier
  // than the director's usual fix. Only the bearing gets an offset.
  enter(c){
    const o=relative(c),t=c.s.t;
    if(o.c>=-9800||o.c< -46000||o.speed>=48||Math.hypot(o.x,o.z)>12000)return false;
    const p=localPlan(o,t+(this.gate.arc-FIX)/(R*W));
    if(!p)return false;
    p.start=t;
    const guide=this.director;
    guide.plan=p;
    guide.first=t;
    guide.mode=c.m._oc_form_mode(1,trim(p.bearing));
    return guide.mode===1;
  }

  due(t){
    const p=this.director.plan;
    return t+1e-7>=p.start+p.T;
  }

  // Approach from outside the lip, above the wall, then drop below the
  // next yoke. The scenic gate crosses beside the pool. The circuit gate
  // gives the pilot enough room to transition to wing-borne flight.
  turn(c){
    const o=relative(c),t=c.s.t;
    if(o.r<2600||o.r>3850||o.c> -10000||Math.abs(o.vc)>46)return false;
    const guide=this.director;
    guide.mode=c.m._oc_form_mode(2,0);
    if(guide.mode!==2)return false;
    const g=this.gate,finish=MID+g.arc/R+W*(t+TURN);
    guide.plan={
      start:t,T:TURN,
      angle:span(o.a,o.omega,o.a+4.11+wrap(finish-o.a-4.11),W-g.speed/R,TURN,0,g.slow/R),
      radial:span(o.r,-o.w,R-g.height,g.sink,TURN),
      axial:span(o.c,o.vc,g.c,g.side,TURN)
    };
    return true;
  }

  // Solve the intercept from the actual pass, including any tracking
  // error. Meet the three-degree arrival slope and slow for the handoff.
  exit(c){
    const o=relative(c),t=c.s.t;
    if(Math.abs(c.deck.sectorS-ARC)>100||Math.abs(c.deck.height-HEIGHT)>40||
       Math.abs(o.c-ACROSS)>50||Math.abs(c.deck.along+SPEED)>15)return false;
    const T=Math.ceil((c.deck.sectorS-JOIN)/((SPEED+FINAL_SPEED)/2));
    const finish=MID+JOIN/R+W*(t+T);
    this.director.plan={
      start:t,T,
      angle:span(o.a,o.omega,o.a+wrap(finish-o.a),W-FINAL_SPEED/R,T,.2/R,.45/R),
      radial:span(o.r,-o.w,R-(20+JOIN*.052),4,T),
      axial:span(o.c,o.vc,0,0,T)
    };
    return true;
  }

  controls(c,hands,leaving){
    const cue=this.director.sample(c,hands);
    if(!cue||!Number.isFinite(cue.err))return null;
    cue.aim.gear=leaving&&cue.left<14;
    return axes27(cue.aim);
  }
}
