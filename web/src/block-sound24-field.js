// Sound reaching the district listener. Source and ear are in the same
// rotating Court or Riviera tangent frame. No engine, DOM or scene needed.
import {home24,offset24} from './court24-plan.js';
import {portals24} from './house24-plan.js';
import {rideRiviera24,pool24} from './riviera24-plan.js';
import {shaft24} from './block-sound24-samples.js';

const {min,max,abs,hypot,sin,cos,PI}=Math;
const clamp=(x,a,b)=>max(a,min(b,x));
const unit=x=>clamp(x,0,1);
const finite=Number.isFinite;
const vector=p=>p && finite(p.x) && finite(p.y) && finite(p.z);
const point=p=>({x:p.x,y:p.y,z:p.z});
const delta=(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z});
const norm=p=>hypot(p.x,p.y,p.z);
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
const calm={x:0,y:0,z:0};
const c=340.294; // C_OPEN in sound-ring.js
const spread=(d,r,range)=>unit((range-d)/(range*.22))/hypot(1,d/r);
const atHome=(u,y,v)=>{
  const [x,z]=offset24(home24,u,v);
  return {x,y,z};
};
const doors=Object.entries(portals24).map(([id,d])=>[id,atHome(d.x,d.y+.93,d.z)]);
const sprinkler=atHome(-5.4,.23,5.924);
const pc=atHome(-6,4.44,.32);
const empty=()=>({voices:{},hits:[]});
const geometry=(p,ear,right)=>{
  const rel=delta(p,ear),d=norm(rel);
  return {rel,d,pan:clamp(dot(rel,right)/max(d,.4),-.96,.96)};
};

function source(m,t) {
  if(!vector(m) || ![m.rpm,m.throttle,m.vx,m.vy,m.vz].every(finite)) return null;
  const running=(m.mode==='air'||m.mode==='ground') && m.charge>0 && m.throttle>.001;
  return {...point(m),t,rpm:running?m.rpm:0,power:running?m.throttle:0,
    vx:m.vx,vy:m.vy,vz:m.vz};
}

// The park flyer is far below sound speed, so exactly one point on
// the stored motion can reach a given ear now. Interpolate the bounded
// segment and converge on emission time, rather than warping a live tone
// straight from the model's current position.
export function hearModel24(history,at,ear,right,velocity=calm,inside=1) {
  const n=history.length;
  if(n<2 || !vector(ear) || !vector(right) || !vector(velocity)) return null;
  let a,b;
  for(let j=n-2;j>=0;j--) {
    const p=history[j];
    if(at-p.t>=norm(delta(p,ear))/c) {
      a=p;b=history[j+1];break;
    }
  }
  if(!a || b.t<=a.t || (a.rpm<=200 && b.rpm<=200)) return null;
  let u=.5,pos;
  const mix=k=>a[k]+u*(b[k]-a[k]);
  const position=()=>({x:mix('x'),y:mix('y'),z:mix('z')});
  for(let i=0;i<5;i++) {
    pos=position();
    u=unit((at-a.t-norm(delta(pos,ear))/c)/(b.t-a.t));
  }
  pos=position();
  const {rel,d,pan}=geometry(pos,ear,right);
  const rpm=mix('rpm');
  if(rpm<200 || d>92 || abs(at-mix('t')-d/c)>.00001) return null;
  const rate=(rel.x*mix('vx')+rel.y*mix('vy')+rel.z*mix('vz'))/max(.05,d);
  const observer=dot(rel,velocity)/max(.05,d);
  const doppler=clamp((c+observer)/max(1,c+rate),.81,1.21);
  const power=unit(mix('power')),f=unit(rpm/6400);
  return {
    kind:'prop',time:mix('t'),delay:d/c,distance:d,pan,rpm,doppler,
    bladeHz:rpm*doppler/30,rate:rpm*doppler/(60*shaft24),
    gain:.175*f**1.35*(.78+.22*power)*spread(d,4.7,92)*inside,
    cutoff:inside<1?560+inside*1190:4700/(1+d*.033)
  };
}

function snapshot(area,t,ear) {
  const s=area.s,m=s.model,h=s.hotel;
  return {
    t,ear:point(ear),feet:point(area.p),home:area.home,pc:area.pc,asleep:area.sleeping,
    wet:area.swimming||0,lift:area.inLift,room:h?.level,
    gate:!area.home?rideRiviera24(h).gate:1,lights:area.home?s.house.lights:h?.lights,
    travel:{...s.house.travel},event:m.event.id,water:s.water,
    app:s.desktop.app,icon:s.desktop.icon,flight:s.desktop.flight.mode,
    scoring:s.desktop.attempts
  };
}

export class BlockField24 {
  constructor() { this.reset(); }
  reset() {
    this.last=null;
    this.travelled=0;
    this.stepSide=1;
    this.history=[];
    this.pending=[];
  }
  sample(area,dt,options={}) {
    const out=empty();
    const {paused=false,ear=area?.view,right:axis}=options;
    if(!area?.s || paused || !vector(ear) || !vector(area.p) || !finite(dt) ||
       !(dt>0 && dt<=.25) || !finite(area.s.time)) {
      this.reset();
      return out;
    }
    const facing=area.view?.yaw??area.p.yaw??0;
    const ex=axis??{x:cos(facing),y:0,z:sin(facing)};
    if(!vector(ex) || norm(ex)<1e-6) {this.reset();return out;}
    const len=norm(ex),right={x:ex.x/len,y:ex.y/len,z:ex.z/len};
    const s=area.s,t=s.time,m=s.model,h=s.hotel;
    const q=snapshot(area,t,ear);
    const a=this.last;
    if(a && (q.home!==a.home || t<=a.t || abs(t-a.t-dt)>.064 ||
       norm(delta(ear,a.ear))>max(.75,dt*14) || norm(delta(area.p,a.feet))>max(.75,dt*9))) {
      this.reset();
      out.jump=true;
    }
    const prev=this.last;
    this.last=q;
    if(q.asleep || h?.rest>0 && !q.home) {
      this.history.length=this.pending.length=0;
      this.travelled=0;
      return out;
    }
    const v=prev?delta(ear,prev.ear):calm;
    const listener=prev && norm(v)<dt*12 ? {x:v.x/dt,y:v.y/dt,z:v.z/dt}:calm;
    const indoors=area.sheltered || q.pc;
    const cover=indoors?.20+.19*max(0,...Object.values(q.travel)):1;
    const play=(key,kind,gain,rate=1,pan=0,cutoff=6200)=>{
      if(gain>.0002) out.voices[key]={kind,gain,rate,pan,cutoff};
    };
    const hit=(kind,gain,rate=1,pan=0,cutoff=6200)=>{
      if(gain>.0002 && out.hits.length<6) out.hits.push({kind,gain,rate,pan,cutoff});
    };

    if(q.home) {
      const from=source(m,t);
      const before=this.history.at(-1);
      if(!from || m.mode==='bench' ||
         (before && norm(delta(from,before))>max(1,(t-before.t)*44))) {
        this.history.length=this.pending.length=0;
      }
      if(from && m.mode!=='bench') {
        this.history.push(from);
        while(this.history.length>96 ||
             (this.history.length>2 && this.history[1].t<t-.36)) this.history.shift();
        const rotor=hearModel24(this.history,t,ear,right,listener,cover);
        if(rotor && rotor.gain>.0002) out.voices.rc=rotor;
      }
      if(prev && q.event!==prev.event) {
        const e=m.event;
        if(['touchdown','hit','stop'].includes(e.kind) && vector(e) && finite(m.time-e.time)) {
          this.pending.push({...point(e),kind:e.kind,at:t-max(0,m.time-e.time)});
        } else if(['range','empty','low'].includes(e.kind) && (area.rc || e.kind==='range')) {
          hit('radio',.042,e.kind==='range'?.72:1);
        }
      }
      this.pending=this.pending.filter(e=>{
        const {d,pan}=geometry(e,ear,right);
        if(d>=92 || t-e.at>.46) return false;
        if(t<e.at+d/c) return true;
        const b=e.kind==='hit',stop=e.kind==='stop';
        hit(b?'bump':stop?'button':'touch',spread(d,5,92)*cover*(b?.27:stop?.066:.18),
          b?.82:stop?.72:1,pan,indoors?750:3900);
        return false;
      });
      if(s.water) {
        const {d,pan}=geometry(sprinkler,ear,right);
        const a=.852*sin(t*1.163);
        const spill=geometry(atHome(-5.4+sin(a)*2.46,.87,5.924+cos(a)*2.46),ear,right);
        play('garden','spray',.066*spread(d,2.1,19)*cover*(.85+.13*cos(a*3)),
          .96+.04*cos(a*2),.63*pan+.37*spill.pan,indoors?890:4300);
      }
      if(prev) {
        if(q.water!==prev.water) {
          const {d,pan}=geometry(sprinkler,ear,right);
          hit('button',.08*spread(d,2,16),1,pan);
        }
        for(const [name,p] of doors) {
          const old=prev.travel[name],now=q.travel[name];
          if(!finite(old) || !finite(now) || abs(now-old)<1e-8) continue;
          const {d,pan}=geometry(p,ear,right);
          const factor=spread(d,2.7,16);
          const garage=name==='garage',slide=name==='balcony'||name==='back';
          if(old===0||old===1) hit(slide?'latch':'hinge',factor*.081,garage?.68:.96,pan);
          if(now===0||now===1) hit('latch',factor*(now===0?.129:.065),garage?.69:1,pan);
          if(garage) play('garage','drive',.067*factor,.72+.24*sin(PI*now),pan,950);
          else if(slide) play('slider','air',.083*factor,1.47,pan,1850);
        }
      }
      if(q.pc) {
        const {d,pan}=geometry(pc,ear,right);
        if(q.flight==='fly' && q.app==='flight') {
          const throttle=unit(s.desktop.flight.power);
          play('computer','drive',(.019+.032*throttle)*spread(d,1.45,5),.85+.71*throttle,pan,1800);
        }
        if(prev?.pc) {
          if(q.scoring!==prev.scoring) hit(q.flight==='landed'?'bell':'bump',.046,1.19,pan);
          else if(q.icon!==prev.icon || q.app!==prev.app || q.flight!==prev.flight)
            hit('button',.038,1.42,pan);
        }
      } else if(indoors) {
        play('room','room',.021+.003*sin(.44*t),.92,-.11,970);
      } else {
        const breeze=.5+.5*sin(.41*t+.43*sin(.16*t));
        play('street','air',.009+.014*breeze,.93+.08*sin(.24*t),.23*sin(.29*t),1070);
      }
    } else if(q.lift) {
      const ride=rideRiviera24(h);
      const speed=abs(ride.velocity),gate=ride.gate>0 && ride.gate<1;
      if(gate) play('door','drive',.036,.77,.06,1270);
      if(speed>.01) play('lift','drive',.014+.008*speed,.62+.119*speed,-.07,830);
      if(prev && q.gate===0 && prev.gate>0) hit('latch',.095,.79);
      if(prev && q.gate>0 && prev.gate===0 && prev.lift) hit('bell',.049,.88);
    } else if(h.level==='roof') {
      const x=clamp(ear.x,pool24.left,pool24.right);
      const z=clamp(ear.z,pool24.far,pool24.lip);
      const {d,pan}=geometry({x,y:pool24.water,z},ear,right);
      play('breeze','air',.013+.007*cos(.37*t),1.02,-.15,1340);
      play('pool','water',spread(d,3.6,16)*(.031+.014*sin(.67*t)**2+.034*q.wet),
        .75+.087*sin(.27*t),pan,1630);
      if(prev && q.wet>.11 && prev.wet<=.11) hit('stroke',.126,1.2);
    } else {
      play('room','room',h.level==='suite'?.025:.017,1+.012*sin(.51*t),.13,960);
    }

    if(prev && !prev.asleep && !q.lift && !prev.lift && q.room===prev.room) {
      if(q.lights!==prev.lights) hit('button',.068,q.lights?1.1:.88,.16);
      const travel=hypot(q.feet.x-prev.feet.x,q.feet.z-prev.feet.z);
      const speed=travel/dt;
      if(!q.pc && !prev.pc && speed>.12 && speed<5.5) {
        const wet=q.wet>.14;
        this.travelled+=travel;
        const stride=wet?1.11:min(1.12,.53+.116*speed);
        if(this.travelled>=stride) {
          this.travelled%=stride;
          this.stepSide*=-1;
          const grass=q.home && !indoors && area.world?.surface?.(q.feet.x,q.feet.z)==='grass';
          const pitch=.99+.043*this.stepSide;
          hit(wet?'stroke':grass?'grass':'shoe',wet?.137:.083+.016*speed,
            pitch*(indoors?.85:wet?.88:1.08),this.stepSide*(wet?.29:.14),wet?2390:3250);
        }
      } else this.travelled=0;
    } else this.travelled=0;
    return out;
  }
}
