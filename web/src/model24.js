// Meadowlark · park flyer. SI, Court tangent frame (+X across the band, +Y
// towards its axis, −Z spinward). No rendering, DOM, clock or save access.
// This is a coordinated-flight model with a stabilised receiver. Only the
// control requests differ between the pilot and the circuit instructor. MIT.

const {atan2, sin, cos, hypot, exp, abs, min, max, PI} = Math;
const clamp = (v,lo,hi) => min(hi,max(lo,v));
const unit = v => clamp(v,0,1);
const stick = v => Number.isFinite(v) && abs(v)>.025 ? clamp(v,-1,1) : 0;
const wrap = a => atan2(sin(a),cos(a));
const tau=2*PI, east=PI/2;
const R=5000, omega=.0443, rho0=1.225;
const mass=.84, area=.412, gear=.26, maxThrust=6.85, pitchSpeed=20;
const batteryJ=3.7*3600, maxRPM=6400, reserve=.06;
const cx=1.60, cz=-10.50, radius=6.95, orbitSpeed=7.05, stripZ=17;
const bench=[-8,.9,11], strip=[-40,.018,stripZ], yard=[2.788,0,-24.28];

export const model24Specs=Object.freeze({
  mass,area,gear,maxThrust,maxRPM,batteryJ,reserve,span:1.64,radius,omega,
  cx,cz,orbitSpeed
});

// A gentle cross-band breeze, in the co-rotating air. Average about 0.4 m/s.
export function model24Wind(seconds=0) {
  return {
    windX:.39+.095*sin(.43*seconds)+.055*sin(1.29*seconds),
    windZ:.085*sin(.75*seconds)+.052*cos(1.73*seconds)
  };
}

const isStrip=(x,z) => x>=-42 && x<=2 && abs(z-stripZ)<=2.5;
const surfaceAt=(world,x,z)=>world.surface?.(x,z) ?? (isStrip(x,z)?'strip':'grass');
const grade=(world,x,z)=>world.ground?.(x,z) ?? (isStrip(x,z)?.018:0);

function emit(s,kind,time=s.time) {
  s.event={id:s.event.id+1,kind,time,x:s.x,y:s.y,z:s.z};
}
function phase(s,p) {
  s.phase=p;
  s.auto= !['manual','bench','hit'].includes(p);
  if(!s.auto) s.leg='';
}
function place(s,where,world) {
  const [x,y,z]=where==='bench'?bench:where==='lawn'?(world.lawn??yard):strip;
  const dock=where==='bench';
  Object.assign(s,{
    x,y:(dock?y:grade(world,x,z))+gear,z,vx:0,vy:0,vz:0,
    yaw:east,pitch:0,roll:0,agl:0,throttle:0,rpm:0,watts:0,
    speed:0,groundSpeed:0,alpha:0,lift:0,drag:0,thrust:0,stalled:false,
    rollStick:0,elevator:0,spoiler:0,prop:0,wheel:0,
    mode:dock?'bench':'ground',surface:dock?'bench':surfaceAt(world,x,z),hit:'',
    leg:'',launching:false,edge:false,low:s.charge<=reserve
  });
  phase(s,dock?'bench':'manual');
}
export function createModel24(start='bench',world={}) {
  const s={version:24,time:0,charge:1,event:{id:0,kind:'',time:0,x:0,y:0,z:0},
    launches:0,landings:0,hits:0,touch:null};
  if(start==='demo' || start==='launch') commandModel24(s,start,world);
  else place(s,start,world);
  return s;
}

// Reject partial or inconsistent saves, including overcharge or a
// phase with no matching controller. Return a detached copy on success.
const schema=createModel24();
const touchSchema={time:0,x:0,z:0,sink:0,speed:0,roll:0,pitch:0,surface:''};
const shape=(o,t)=>o && typeof o==='object' && !Array.isArray(o) &&
  Object.keys(o).length===Object.keys(t).length && Object.entries(t).every(([k,v])=>{
    if(!Object.hasOwn(o,k) || typeof v!==typeof o[k]) return false;
    if(typeof v==='number') return Number.isFinite(o[k]) && abs(o[k])<=1e9;
    if(typeof v==='string') return o[k].length<80 && !/[<>]/.test(o[k]);
    return true;
  });
const phases={
  ground:['manual','climb','rollout'],air:['manual','climb','pattern','join','final'],
  bench:['bench'],hit:['hit']
};
export function restoreModel24(input) {
  let o=input;
  if(typeof input==='string') {
    if(input.length>4096) return null;
    try {o=JSON.parse(input);} catch {return null;}
  }
  if(!shape(o,schema) || o.version!==24 || !shape(o.event,schema.event) ||
     (o.touch!==null && (!shape(o.touch,touchSchema) || o.touch.time>o.time || o.touch.time<0)) ||
     !Object.hasOwn(phases,o.mode) || !phases[o.mode].includes(o.phase)) return null;
  const automatic=!['manual','bench','hit'].includes(o.phase);
  if(automatic!==o.auto || o.time<0 || o.event.time>o.time || o.event.time<0 ||
     !['','takeoff','touchdown','stop','hit','low','empty','range'].includes(o.event.kind) ||
     o.low!==(o.charge<=reserve) ||
     !['','exit','downwind','base','short'].includes(o.leg) ||
     (o.phase==='join' && !['exit','downwind','base'].includes(o.leg)) ||
     (o.phase==='final' && o.leg!=='short') || Boolean(o.hit)!==(o.mode==='hit') ||
     abs(o.x)>90 || abs(o.z)>100 || o.y< -1 || o.y>50 || abs(o.yaw)>PI ||
     abs(o.roll)>1 || abs(o.pitch)>1 || o.rpm<0 || o.rpm>maxRPM ||
     [o.vx,o.vy,o.vz].some(v=>abs(v)>100) ||
     [o.charge,o.throttle,o.spoiler].some(v=>v!==unit(v)) ||
     [o.launches,o.landings,o.hits,o.event.id].some(v=>v<0 || !Number.isSafeInteger(v)) ||
     (o.mode==='bench' && (o.x!==bench[0] || o.y!==bench[1]+gear || o.z!==bench[2] ||
         o.rpm!==0 || o.throttle!==0 || o.groundSpeed!==0))) return null;
  return {...o,event:{...o.event},touch:o.touch && {...o.touch}};
}

// Staging and field retrieval are explicit practice actions. Neither grants
// flight time, battery charge or landing credit. Only the bench recharges.
export function commandModel24(s,action,world={}) {
  const departure=s.mode==='air' && s.x<2 && s.x>=-42 &&
    abs(s.z-stripZ)<2.5 && abs(wrap(s.yaw-east))<.52;
  switch(action) {
    case 'launch':
    case 'demo':
      if(s.charge<=0) return false;
      place(s,'strip',world);
      s.throttle=.78;
      s.launching=true;
      if(action==='demo') phase(s,'climb');
      break;
    case 'retrieve':
    case 'reset':
      place(s,action==='retrieve'?'bench':'strip',world);
      break;
    case 'auto':
      if(s.mode!=='air' || s.charge<=0) return false;
      phase(s,s.auto?'manual':departure?'climb':'pattern');
      s.launching=false;
      break;
    case 'land':
      if(s.mode!=='air' || s.charge<=0) return false;
      if(s.phase!=='join' && s.phase!=='final') {
        s.leg='exit';
        // A premature turn off the climb lane meets a neighbouring roof.
        // Latch the request through departure, then fly the normal circuit.
        phase(s,s.phase==='climb' || departure?'climb':'join');
        s.launching=false;
      }
      break;
    case 'manual':
    case 'cut':
      if(s.mode!=='air' && s.mode!=='ground') return false;
      phase(s,'manual');
      s.launching=false;
      if(action==='cut') s.throttle=0;
      break;
    default:return false;
  }
  return true;
}

function hit(s,kind,time=s.time) {
  ++s.hits;
  s.hit=kind;
  s.mode='hit';
  s.launching=false;
  phase(s,'hit');
  s.throttle=s.rpm=s.thrust=s.lift=s.drag=s.watts=0;
  s.vx=s.vy=s.vz=s.groundSpeed=s.speed=0;
  emit(s,kind==='range'?'range':'hit',time);
}

// Lateral guidance in ground track, including the actual crosswind drift.
// No step snaps position, heading or speed to the path.
function circle(x,z,r,sign,s,course,v) {
  const dx=s.x-x,dz=s.z-z,d=hypot(dx,dz);
  const radial=atan2(dx,-dz);
  const out=wrap(radial+sign*east+sign*Math.atan((d-r)*.32)-course);
  const ff=sign*v/max(d,r*.8)*max(0,cos(out));
  return ff+3.35*out;
}
function route(s,pull) {
  const v=max(.1,hypot(s.vx,s.vz));
  const course=atan2(s.vx,-s.vz);
  const line=(a,offset)=>3.25*wrap(a-Math.atan(.26*offset)-course);
  const orbit=()=>circle(cx,cz,radius,1,s,course,v);
  let turn=0,h=9.2,target=orbitSpeed,vy=0;
  if(s.phase==='climb') {
    h=11.25;
    if(s.x<-7 && s.z>14) turn=line(east,s.z-stripZ);
    else if(s.z>=7.25) turn=circle(-7,9,8,-1,s,course,v);
    else {
      turn=3.2*wrap(atan2(-5.15-s.x,s.z+10.5)-course);
      if(s.z< -7.5) phase(s,s.leg==='exit'?'join':'pattern');
    }
  }
  if(s.phase==='pattern') {
    turn=orbit();
    // The near and far passes stay a little different. Height is a target,
    // not a recorded path. A bank and the rising nose remain visible.
    const a=atan2(s.x-cx,cz-s.z);
    h=9.15+.72*cos(a-.25)+.60*sin(2*a);
  } else if(s.phase==='join') {
    h=12.6;
    target=7.4;
    if(s.leg==='exit') {
      turn=orbit();
      if(s.y>11.9 && abs(wrap(course+east))<.12 &&
        s.z> -5 && s.z< -2 && abs(s.x-cx)<1.7) s.leg='downwind';
    }
    if(s.leg==='downwind') {
      turn=line(-east,-s.z);
      if(s.x< -31) h=clamp(12.6+(s.x+31)*.32,6.25,12.6);
      if(s.x<=-54) s.leg='base';
    }
    if(s.leg==='base') {
      turn=circle(-54,8.5,8.5,-1,s,course,v);
      h=6.0;
      target=6.75;
      if(s.z>16.5 && s.x> -55.5) {
        s.leg='short';
        phase(s,'final');
      }
    }
  }
  if(s.phase==='final') {
    turn=line(east,s.z-stripZ);
    target=6.3;
    // Slope from the base leg to the aiming mark, then a positive flare.
    const path=.278+.182*max(0,-25-s.x);
    const sink=clamp(.28+max(0,s.agl-.15)*.9,.28,1.27);
    vy=clamp(-sink+clamp((path-s.y)*1.15,-.85,.85),-2.0,-.23);
  } else {
    vy=clamp((h-s.y)*1.16,-1.95,2.7);
  }
  return {bank:clamp(atan2(turn*v,pull),-.91,.91),vy,target};
}

// Lift rolls off beyond the measured angle of attack and drag increases.
// The constants describe this little trainer, not any full-size aircraft.
const cl0=.395,slope=4.52,breakAt=.218;
function polar(alpha) {
  const over=max(0,abs(alpha)-breakAt);
  const cl=(cl0+slope*clamp(alpha,-breakAt,breakAt))*exp(-over*5.4);
  return {cl,cd:.049+.062*cl*cl+.62*min(1,over*3.3)};
}

function control(s,dt,i,pull,qS,gamma,sigma) {
  const flying=s.mode==='air';
  const roll0=s.roll, pitch0=s.pitch;
  let bank=i.bank*.88,aim,vs;
  if(!flying) {
    aim=s.speed<5.1 || s.phase==='rollout' || s.throttle<.08 ? 0 : clamp(.205+i.pitch*.115,0,.245);
    s.roll=0;
    s.rollStick=i.bank;
    if(s.auto && s.phase!=='rollout') s.throttle=.78;
  } else {
    let target=0;
    if(s.auto) {
      const a=route(s,pull);
      bank=a.bank;
      vs=a.vy;
      target=a.target;
    } else if(s.launching) {
      target=7.15;
      vs=clamp((1.05-s.agl)*2,.08,1.45);
      if(s.agl>1.05) {
        s.launching=false;
        s.throttle=.29;
        target=0;
      }
    } else {
      // A centred stick asks the stabiliser to hold level in a turn. When
      // slow, relax the hold for a glide. Full back stick can still stall it.
      const ref=7.25+.6*abs(bank);
      const glide=clamp((ref-s.speed)*1.25+(.22-s.throttle)*3.6,0,3.4);
      vs=i.pitch*3.7-glide*(1-max(0,i.pitch));
      // Let the model accelerate through the first metre of a
      // transmitter-only departure. Forward stick still wins.
      if(s.throttle>.36 && s.agl<1.2 && i.pitch>=0) vs=max(vs,1.2-s.agl);
    }
    s.roll+=(bank-s.roll)*(1-exp(-dt*7.8));
    s.rollStick=clamp(3.1*(s.roll-roll0)/max(dt*7.8,.01)+.13*bank,-1,1);
    const ay=clamp((vs-s.vy)*4.1,-5,5.8);
    const need=mass*(pull+ay)/max(.42,cos(s.roll)*cos(gamma));
    const cl=need/max(.1,qS);
    const maxAlpha=s.auto || s.launching ? .204 : .206+max(i.pitch,0)*.125*unit(s.agl*2);
    aim=clamp(gamma+clamp((cl-cl0)/slope,-.14,maxAlpha),-.87,.78);
    if(target) {
      const demand=mass*(pull*sin(gamma)+2.45*(target-s.speed))+s.drag;
      s.throttle=unit(demand/max(.05,maxThrust*sigma)+(s.speed/pitchSpeed)**2);
      s.spoiler=unit(-demand/max(.1,qS*.154));
    } else {
      s.spoiler=0;
    }
  }
  s.pitch+=(aim-s.pitch)*(1-exp(-dt*11));
  s.elevator=clamp((s.pitch-pitch0)/dt*.43+s.pitch*.45,-1,1);
}

// Motor speed has a finite response. Charge pays for the receiver, unloaded
// propeller and the useful work, including induced loss at zero forward speed.
function motor(s,dt,sigma) {
  const rpm=s.charge>0?maxRPM*Math.sqrt(s.throttle):0;
  s.rpm+=(rpm-s.rpm)*(1-exp(-dt*13));
  if(s.rpm<1) s.rpm=0;
  const f=s.rpm/maxRPM;
  const T=maxThrust*sigma*max(0,f*f-(s.speed/pitchSpeed)**2);
  const request=.82+9*f*f*f+T*(s.speed+.86*Math.sqrt(T/(rho0*.222)))/.7;
  const draw=min(s.charge*batteryJ,request*dt);
  s.watts=draw/dt;
  s.thrust=T*(s.watts/request);
  s.prop=(s.prop+s.rpm*dt*tau/60)%tau;
  const was=s.charge;
  s.charge=draw>=was*batteryJ?0:was-draw/batteryJ;
  const low=s.charge<=reserve;
  if(low && !s.low && s.charge>0) emit(s,'low',s.time+dt);
  s.low=low;
  if(was>0 && s.charge<=0) {
    s.throttle=0;
    s.launching=false;
    phase(s,'manual');
    emit(s,'empty',s.time+draw/request);
  } else if(s.low && s.mode==='air' && (s.phase==='pattern' ||
            (s.phase==='climb' && s.leg!=='exit'))) {
    // The instructor flies home on reserve. A pilot receives the warning
    // and retains the controls, including the decision to land.
    commandModel24(s,'land');
  }
}

// Swept body, nose, tail and full span. The centre-line helpers and fuselage
// are deliberately a conservative envelope for the small-scale scenery.
function project(s) {
  const sn=sin(s.yaw),cs=cos(s.yaw),sp=sin(s.pitch),cp=cos(s.pitch);
  const sb=sin(s.roll),cb=cos(s.roll);
  return (x,y,z,r)=>{
    const h=y*cb-z*sb,w=y*sb+z*cb,f=x*cp-h*sp;
    return [s.x+sn*f+cs*w,s.y+h*cp+x*sp,s.z-cs*f+sn*w,r];
  };
}
function hull(s) {
  const at=project(s);
  return [
    [s.x,s.y,s.z,.173],
    ...[-.22,-.436,-.61,.216].map(t=>at(t,0,0,.128)),
    at(.386,0,0,.19),at(-.592,.158,0,.102),
    at(.276,-.218,0,.042),at(-.058,-.204,.14,.056),at(-.058,-.204,-.14,.056),
    ...[-.73,-.53,-.32,-.135,.135,.32,.53,.73].map(z=>at(-.044,.166,z,.128))
  ];
}
function sweep(s,world,start) {
  let first=null;
  if(world.sweep?.(start.x,start.y,start.z,s.x,s.y,s.z,.94)) {
    const A=hull(s),B=hull(start);
    for(let j=0;j<A.length;j++) {
      const [x,y,z,r]=B[j];
      const a=A[j];
      const m=world.sweep(x,y,z,a[0],a[1],a[2],r);
      if(m && (!first || m.t<first.t)) first=m;
    }
  }
  if(min(start.y,s.y)<.95 && s.mode==='air') {
    const from=project(start),to=project(s);
    for(const [kind,x,y,z] of [['wing',-.056,.18,.82],['wing',-.056,.18,-.82],
      ['propeller',.392,-.186,0],['tail',-.664,.018,0]]) {
      const [u,v,w]=to(x,y,z);
      const now=v-grade(world,u,w);
      if(now>0) continue;
      const [a,b,c]=from(x,y,z);
      const was=b-grade(world,a,c);
      const t=unit(was/max(1e-9,was-now));
      if(!first || t<first.t) first={kind,t};
    }
  }
  return first;
}
function support(s) {
  const a=cos(s.pitch)*cos(s.roll),b=sin(s.pitch);
  return max(.204*a+.058*b+.056+.14*abs(sin(s.roll))*cos(s.pitch),.218*a-.276*b+.042);
}
function down(s,world,time) {
  const floor=grade(world,s.x,s.z);
  s.y=floor+support(s);
  s.surface=surfaceAt(world,s.x,s.z);
  s.touch={time,x:s.x,z:s.z,sink:-s.vy,speed:s.groundSpeed,roll:s.roll,
    pitch:s.pitch,surface:s.surface};
  if(!['strip','asphalt','concrete'].includes(s.surface)) return hit(s,s.surface,time);
  if(abs(s.roll)>.28 || s.pitch<-.20 || s.pitch>.31 || s.vy< -1.62 ||
    s.groundSpeed>10.8) return hit(s,'hard',time);
  s.mode='ground';
  s.launching=false;
  s.roll=s.pitch=0;
  s.y=floor+gear;
  s.vy=0;
  s.spoiler=0;
  s.throttle=0;
  ++s.landings;
  if(s.auto) phase(s,'rollout');
  emit(s,'touchdown',time);
}

function advance(s,dt,i,w) {
  if(s.mode==='hit') {
    s.time+=dt;
    return;
  }
  if((i.bank || i.pitch || i.power) && (s.auto || s.launching)) {
    phase(s,'manual');
    s.launching=false;
  }
  if(s.charge>0) s.throttle=unit(s.throttle+.62*dt*i.power);
  const ground=s.mode==='ground';
  if(ground && s.groundSpeed===0 && s.throttle===0 && s.rpm===0) {
    s.watts=s.lift=s.drag=s.speed=s.thrust=s.pitch=s.elevator=s.rollStick=0;
    s.time+=dt;
    return;
  }
  const {windX,windZ}=w.wind?.(s.time,s.x,s.y,s.z) ?? model24Wind(s.time);
  const ux=s.vx-windX,uz=s.vz-windZ;
  const vh=hypot(ux,uz),v=s.speed=hypot(vh,s.vy);
  const cylindrical=R-hypot(R-s.y,s.z);
  const rho=max(0,w.rho?.(cylindrical,s.x)??rho0);
  const qS=.5*rho*area*v*v;
  const sigma=rho/rho0;
  const pull=(R-s.y)*omega*omega-2*omega*s.vz;
  const azSpin=s.z*omega*omega-2*omega*s.vy;
  const gamma=ground?0:atan2(s.vy,vh);
  const start={x:s.x,y:s.y,z:s.z,yaw:s.yaw,pitch:s.pitch,roll:s.roll};
  if(!ground && vh>.28) s.yaw=atan2(ux,-uz);
  control(s,dt,i,pull,qS,gamma,sigma);
  motor(s,dt,sigma);
  s.time+=dt;
  s.alpha=s.pitch-gamma;
  s.stalled=!ground && abs(s.alpha)>breakAt;
  const {cl,cd}=polar(s.alpha);
  s.lift=qS*cl;
  s.drag=qS*(cd+.154*s.spoiler);
  if(ground) {
    const speed=s.groundSpeed;
    const pavement=['strip','concrete','asphalt'].includes(s.surface);
    const resistance=(pavement?.39:1.55)+(s.throttle<.07?1.44:0);
    const u=max(0,speed+dt*((s.thrust*cos(s.pitch)-s.drag)/mass-resistance));
    s.yaw=wrap(s.yaw+dt*i.bank*min(1.2,.38*u));
    s.vx=u*sin(s.yaw);
    s.vz=-u*cos(s.yaw);
    s.wheel=(s.wheel+dt*u/.056)%tau;
    if(s.phase!=='rollout' && s.throttle>.07 && s.speed>5 &&
       s.lift+s.thrust*sin(s.pitch)>mass*pull) {
      ++s.launches;
      s.mode='air';
      if(s.auto) s.launching=false;
      // Carry the small upward body velocity from pitching about the
      // landing gear into the first free interval.
      s.vy=max(0,(support(s)-support(start))/dt);
      emit(s,'takeoff');
    } else if(speed>0 && u===0) {
      phase(s,'manual');
      emit(s,'stop');
    }
  } else {
    const up=s.lift*cos(s.roll);
    const along=(s.thrust*cos(s.pitch)-s.drag*cos(gamma)-up*sin(gamma))/mass;
    const right=s.lift*sin(s.roll)/mass;
    s.vx+=dt*(sin(s.yaw)*along+cos(s.yaw)*right);
    s.vy+=dt*((s.thrust*sin(s.pitch)-s.drag*sin(gamma)+up*cos(gamma))/mass-pull);
    s.vz+=dt*(-cos(s.yaw)*along+sin(s.yaw)*right+azSpin);
  }
  s.x+=dt*s.vx;
  s.y+=dt*s.vy;
  s.z+=dt*s.vz;
  s.groundSpeed=hypot(s.vx,s.vz);
  const floor=grade(w,s.x,s.z);
  if(ground) s.y=floor+support(s);
  const d=s.y-support(s)-floor;
  const t=!ground && d<=0 ? s.agl/max(1e-9,s.agl-d) : 2;
  const obstacle=sweep(s,w,start);
  const f=min(t,obstacle?.t??2);
  if(f<=1) {
    s.x=start.x+(s.x-start.x)*f;
    s.y=start.y+(s.y-start.y)*f;
    s.z=start.z+(s.z-start.z)*f;
    const time=s.time-dt*(1-f);
    if(obstacle && obstacle.t<=t) hit(s,obstacle.kind,time);
    else down(s,w,time);
  } else if(ground) {
    s.surface=surfaceAt(w,s.x,s.z);
    if(s.surface==='curb' && s.groundSpeed>2.6) hit(s,'curb');
  }
  s.agl=max(0,s.y-support(s)-grade(w,s.x,s.z));
  // The court's detailed collision survey ends at the practice boundary.
  // Warn and turn back once. A deliberate stick input still has authority.
  const edge=s.x < -76 || s.x>42 || s.z < -59 || s.z>45 || s.y>28;
  if(s.mode!=='hit') {
    if(s.x < -84 || s.x>52 || s.z < -94 || s.z>70 || s.y>45) hit(s,'range');
    else if(edge && !s.edge && s.mode==='air' && !s.auto && s.charge>0) {
      phase(s,'pattern');
      s.launching=false;
    }
  }
  s.edge=edge;
}

export function stepModel24(s,dt,input={},world={}) {
  if(!Number.isFinite(dt) || dt<=0) return s;
  if(s.mode==='bench' || s.mode==='hit') {
    if(s.mode==='bench') {
      s.charge=min(1,s.charge+dt/60);
      if(s.charge>1-1e-12) s.charge=1;
      s.low=s.charge<=reserve;
    }
    s.time+=dt;
    return s;
  }
  const i={bank:stick(input.bank),pitch:stick(input.pitch),power:stick(input.power)};
  // Only accepted simulation seconds count. Bound every integration and
  // collision interval, including after a slow frame or a replay seek.
  const n=Math.ceil(dt*100);
  for(let j=0;j<n;j++) advance(s,dt/n,i,world);
  return s;
}
