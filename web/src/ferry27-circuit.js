// The high-speed option flies one more turn to give the wings, drag and
// thrusters room to slow down. Commands are ordinary public pilot axes.
// Each sample begins with the Core's measured speed and angle over the floor.
import {AUTO,DT,RING,SAS} from './core.js';
import {axes27} from './ferry27-sweep.js';

const DEG=180/Math.PI,LOOP=2*Math.PI*RING.floor;
const {abs,min,max,round}=Math;
const clip=(x,l,h)=>max(l,min(h,x));
const axis=x=>clip(x,-1,1);

export class FerryCircuit27 {
  begin(c){
    const d=c.deck;
    if(abs(d.sectorS-10700)>100||abs(d.c)>25||abs(d.height-130)>40||
       abs(d.along+105)>15||c.ringAir.qbar<400||!c.ringAir.inside)return false;
    if(c.m._oc_form_mode(0,0)!==0)return false;
    c.sas(SAS.hold);
    this.distance=this.rate=0;
    this.last=d.sectorS;
    this.priorPitch=null;
    this.power=this.cut=false;
    return c.s.sas===SAS.hold&&c.s.auto===AUTO.off;
  }

  measure(d){
    const arc=this.last-d.sectorS;
    this.distance+=arc-LOOP*round(arc/LOOP);
    this.last=d.sectorS;
  }

  fly(c,aborting){
    const d=c.deck,r=c.ringAir;
    const v=max(65,-d.along),air=max(60,r.airspeed);
    // Move into the denser layer and wait for a controlled sink before
    // applying launch power. Observe the swivel. Once the lever closes it
    // stays there, including after any loss of clearance.
    if(d.height<63&&d.vertical> -4)this.power=true;
    if(v>=380||aborting)this.cut=true;
    const throttle=this.cut?0:this.power?clip((23-d.nozzle)/16,0,1):
      clip((104-v)*.015,0,.09)*clip((15-d.nozzle)/15,0,1);

    // Estimate incidence for the current apparent gravity and climb
    // demand. At the speed of counter-rotation the apparent weight falls
    // almost to zero. Trim through it with the normal translation jets.
    const goal=v>=150&&this.distance<6100?158:45;
    const move=clip(.15*(goal-d.height),-10,10);
    const lift=clip(d.apparentG*9.81+.4*(move-d.vertical),-5,7);
    const coefficient=lift*c.s.mass/(150*max(100,r.qbar));
    const alpha=DEG*coefficient/(2.4+abs(coefficient));
    const slope=Math.asin(axis((d.vertical-r.windUp)/air))*DEG;
    const trim=clip(slope+max(this.cut&&this.distance>6100 ? .2 : .35,alpha),-10,17);
    if(this.priorPitch!==null)this.rate=.84*this.rate+.16*(r.pitch-this.priorPitch)/DT;
    this.priorPitch=r.pitch;
    const pitch=axis((trim-r.pitch-.68*this.rate)/9);
    const bank=clip(.095*d.c+.65*d.across,-17,17);
    const heading=d.heading<0?d.heading+180:d.heading-180;
    const roll=axis((bank-r.bank)/20);
    const yaw=axis(.012*d.c+.1*d.across-.35*heading);
    return axes27({gear:false,brake:0,throttle,pitch,roll,yaw,tx:this.cut?-1:0,
      ty:axis(.15*d.c+.9*d.across),tz:axis(-.06*(goal-d.height)+.52*d.vertical)});
  }

  // The deck hold bleeds off the retained speed at 2 m/s². Switch where
  // the distance to reach 80 m/s leaves about 2.1 km to the pad. Only
  // the native approach solver can subsequently accept the landing.
  canBrake(d){
    return this.distance>30000&&d.sectorS>1200&&-d.along<130&&
      d.sectorS<min(11000,(d.along*d.along-80*80)/4+2100);
  }

  brake(d){
    const climb=clip((110-d.height)*.13,-5,4);
    const throttle=climb===0 ? .5 : .5+Math.sign(climb)*.06+.055*climb;
    return axes27({gear:true,brake:0,throttle,pitch:0,roll:0,yaw:0,tx:0,ty:0,tz:0});
  }
}
