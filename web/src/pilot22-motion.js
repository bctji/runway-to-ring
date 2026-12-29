// Local powered flight in a co-rotating lunar tangent. SI, vacuum. MIT.
import {DRY, EXHAUST, MAX, MM, RM, RATE} from './lunar-dynamics19.js';
import {height21,clamp} from './moon21-world.js';
import {basis22} from './pilot22-ground.js';

const {abs,hypot,min,max,sqrt,sin,cos,atan2}=Math;
const wrap=a=>atan2(sin(a),cos(a));
const slew=(a,b,step)=>abs(b-a)<=step+1e-12?b:a+clamp(b-a,-step,step);
const stick=t=>Number.isFinite(t)?clamp(t,-1,1):0;
const up=Math.PI/2;
const cone=.43;
export const H22=.02;
export const GEAR_SECONDS22=2.8;
export const GATE22=120;

// +X is retrograde at the origin, +Z along the lunar rotation pole.
// Differential Earth tide (~10^-5 m/s²) omitted in this local leg.
export function gravity22(s) {
  const r=RM+s.y, k=MM/hypot(s.x,r,s.z)**3;
  return {ax:(RATE**2-k)*s.x+2*RATE*s.vy,ay:(RATE**2-k)*r-2*RATE*s.vx,az:-k*s.z};
}

function automatic22(s,near) {
  const approach=s.phase==='approach';
  const {x,z}=approach ? s.target : s.hold;
  const dx=x-s.x,dz=z-s.z,d=hypot(dx,dz);
  const speed=min(25,sqrt(1.65*d),.54*d);
  const k=speed/max(d,.001);
  // Require room to translate. Sink the last metres only when aligned
  // and after the struts have reached positive lock.
  const gap=min(10,max(.33*(d-.12),1.25*(hypot(s.vx,s.vz)-.15),s.gear<1?2:0));
  const floor=max(s.siteSurvey.ground,near-3);
  const h=approach ? s.y-3-floor-gap : s.y-s.hold.y;
  const down=approach ? .36 : 0;
  const vy=s.phase==='launch' ? 12 :
    h>=0 ? -min(27,sqrt(2.08*h+down*down),(approach ? .28 : .58)*h+down) :
      min(10,sqrt(-1.85*h),-.82*h);
  return {vx:k*dx,vy,vz:k*dz};
}

// Compute control requests only. The actuator and propellant budgets are
// enforced later, including for the Guard's private candidate.
export function guide22(s,input={}) {
  const c=cos(s.yaw),d=sin(s.yaw),g=gravity22(s);
  const auto=s.taken||s.pilot==='crew';
  const braking=!auto&&!!input.brake;
  const manual=!auto&&s.pilot==='manual'&&!braking;
  const forward=braking||auto?0:stick(input.forward),right=braking||auto?0:stick(input.right);
  const vertical=braking||auto?0:stick(input.vertical);
  const pitch=braking||auto?0:stick(input.pitch),roll=braking||auto?0:stick(input.roll);
  const turn=braking||auto?0:stick(input.turn);
  const level=height21(s.x,s.z,s.site);
  const agl=s.y-level-3;
  const target=auto ? automatic22(s,level) :
    {vx:11*(c*forward-d*right),vy:vertical*4,vz:11*(d*forward+c*right)};
  let ax=(target.vx-s.vx)*.96-g.ax,az=(target.vz-s.vz)*.96-g.az;
  const cap=braking||s.taken ? 3.6 : auto ? 2.4 : 3.2;
  const mag=min(1,cap/max(hypot(ax,az),.001));
  ax*=mag;az*=mag;
  // Net acceleration after gravity plus the vertical support demand.
  const ay=max(.24,(target.vy-s.vy)*(s.taken||braking ? 2.25 : 1.5)-g.ay);
  const af=c*ax+d*az,ar=-d*ax+c*az;
  const tilt=clamp(.051*(agl-4.5),0,.55);
  // Blend large demands into airframe attitude. Keep the duct rims clear
  // during the last flare. Gimbal can trim within its own limited cone.
  const pitchAim=clamp(-.62*atan2(af,max(ay,1.1)),-tilt,tilt);
  const rollAim=clamp(.62*atan2(ar,hypot(max(ay,1.1),af)),-tilt,tilt);
  return {
    manual,braking,forward,right,vertical,ax,ay,az,
    yawRate:auto ? clamp(-wrap(s.yaw)*1.6,-.43,.43) : turn*.46,
    pitchRate:manual||pitch ? pitch*.34 : clamp(1.8*(pitchAim-s.pitch),-.35,.35),
    rollRate:manual||roll ? roll*.46 : clamp(1.8*(rollAim-s.roll),-.52,.52),
  };
}

// Euler attitude servos sized by principal radii of gyration and approximate
// lever arms. Paired, opposed jets cost propellant but impart no net force.
// Aggregate feed is capped at MAX. Large attitude demands can cost main thrust.
function actuate(s,u,input,h) {
  const m=DRY+s.prop;
  let pitch=clamp((u.pitchRate-s.pitchRate)/.22,-.39,.39);
  let roll=clamp((u.rollRate-s.rollRate)/.2,-.68,.68);
  let yaw=clamp((u.yawRate-s.yawRate)/.23,-.38,.38);
  const need=m*(4.4*abs(pitch)+2.6*abs(roll)+5.1*abs(yaw));
  const rcs=s.prop?min(need,.18*MAX):0;
  const f=need?rcs/need:0;
  pitch*=f;roll*=f;yaw*=f;
  const {f:A,u:B,r:C}=basis22(s);
  const dot=v=>u.ax*v[0]+u.ay*v[1]+u.az*v[2];
  const dx=dot(A),dy=dot(B),dz=dot(C);
  const nozzle=slew(s.nozzle,up,h*.64);
  let p=u.manual?cone*u.forward:wrap(nozzle-atan2(dy,dx));
  let q=u.manual?-cone*u.right:-atan2(dz,hypot(dx,dy));
  const ratio=min(1,cone/max(hypot(p,q),.001));
  p*=ratio;q*=ratio;
  const slewRatio=min(1,h*1.55/max(hypot(p-s.gimbalPitch,q-s.gimbalYaw),1e-9));
  const gp=s.gimbalPitch+slewRatio*(p-s.gimbalPitch);
  const gy=s.gimbalYaw+slewRatio*(q-s.gimbalYaw);
  const a=nozzle-gp;
  const dir=A.map((v,i)=>(v*cos(a)+B[i]*sin(a))*cos(gy)-C[i]*sin(gy));
  const absolute=Number.isFinite(input.throttle);
  const throttle=clamp(u.manual ? absolute?input.throttle:s.throttleCommand+u.vertical*h*.32 :
    u.ay*m/(MAX*max(dir[1],.18)),0,1);
  const valve=slew(s.throttle,throttle,h*1.65);
  const main=s.prop ? min(MAX*valve,MAX-rcs):0;
  return {main,rcs,pitch,roll,yaw,throttle,nozzle,gp,gy,dir};
}

// Integrate one force interval. Split depletion analytically. The powered
// fraction and dry coast are distinct, even for the last gram in the tank.
export function move22(s,input,h) {
  const u=guide22(s,input);
  const a=actuate(s,u,input,h);
  const grav=gravity22(s);
  const mass=DRY+s.prop,flow=(a.main+a.rcs)/EXHAUST;
  const used=min(s.prop,flow*h);
  const burn=flow ? used/flow : 0;
  const dv=flow ? -EXHAUST*Math.log1p(-used/mass)*a.main/(a.main+a.rcs) : 0;
  const prop=s.prop-used;
  const n={...s,elapsed:s.elapsed+h,prop,spent:s.initialProp-prop,
    throttleCommand:a.throttle, throttle:prop?a.main/MAX:0, flow:prop?flow:0, braking:u.braking,
    gimbalPitch:a.gp,gimbalYaw:a.gy,nozzle:a.nozzle,
    gear:slew(s.gear,s.gearDown?1:0,h/GEAR_SECONDS22),
    dv:s.dv+dv, mainImpulse:s.mainImpulse+burn*a.main, jetImpulse:s.jetImpulse+burn*a.rcs,
    thrust:prop?a.main:0, rcs:prop?a.rcs:0,
  };
  const [dx,dy,dz]=a.dir;
  n.ax=grav.ax+dv*dx/h;n.ay=grav.ay+dv*dy/h;n.az=grav.az+dv*dz/h;
  // On the struts the normal reaction carries unrelieved weight. Spooling up
  // on the ground spends real fuel. No zero-time jump to a flying pose.
  if(s.onSupport && n.ay<=0){
    n.ax=n.ay=n.az=0;
    return n;
  }
  n.onSupport=false;
  const d=dv*(h-.5*burn);
  n.x=s.x+s.vx*h+.5*grav.ax*h*h+dx*d;
  n.y=s.y+s.vy*h+.5*grav.ay*h*h+dy*d;
  n.z=s.z+s.vz*h+.5*grav.az*h*h+dz*d;
  if(s.compress.some(x=>x>0)){
    // Unload the independently compressed struts on a rising vehicle.
    const release=min(.75*h,.9*max(0,n.y-s.y));
    n.compress=s.compress.map(x=>max(0,x-release));
  }
  n.vx=s.vx+grav.ax*h+dx*dv;n.vy=s.vy+grav.ay*h+dy*dv;n.vz=s.vz+grav.az*h+dz*dv;
  n.pitchRate=s.pitchRate+a.pitch*burn;
  n.rollRate=s.rollRate+a.roll*burn;
  n.yawRate=s.yawRate+a.yaw*burn;
  const t=burn*(h-burn*.5);
  n.pitch=wrap(s.pitch+s.pitchRate*h+a.pitch*t);
  n.roll=wrap(s.roll+s.rollRate*h+a.roll*t);
  n.yaw=wrap(s.yaw+s.yawRate*h+a.yaw*t);
  return n;
}
