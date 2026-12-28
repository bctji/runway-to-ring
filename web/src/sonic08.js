// Optional training run. The pilot supplies the throttle. Level assist uses
// the same controlled surfaces, main engine, aerodynamics and collision path
// as a regular low pass. Nothing in this module declares a sonic event.
import {DT,AUTO} from './core.js';
import {hands} from './hands-view.js';
import {HANDS} from './hands-hud.js';
import {guard} from './guard-view.js';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const DEG=180/Math.PI;

export class LevelPass08 {
  constructor(){this.trim=0;}
  command(c,lever){
    const d=c.deck,a=c.ringAir;
    const v=Math.max(60,-d.along),high=45-d.height;
    // The floor moves with the air. Compute the basic lift requirement
    // from orbital curvature, and track remaining error with the controls.
    this.trim=clamp(this.trim+DT*.018*high*DEG/v,-3,4);
    const trim=2.45*((221-v)/101)**2*(120/Math.max(60,a.airspeed))**2*Math.exp((d.height-45)/75);
    const nose=clamp(trim+this.trim+(.16*high-.65*d.vertical)*DEG/v,-6,8);
    const bank=clamp(.08*d.c+.45*d.across,-15,15);
    const ceiling=clamp(.18+.027*(390-a.airspeed),0,1);
    return {pitch:clamp((nose-a.pitch)/8,-1,1),roll:clamp((bank-a.bank)/20,-1,1),yaw:0,
      throttle:clamp(lever,0,ceiling),gear:false,brake:0,tx:0,ty:0,tz:0};
  }
}
export const sonic08={
  name:'sonic08',active:false,
  init(ctx){
    ctx.sonic=this;
    const strip=document.createElement('div');this.strip=strip;strip.id='sonic08';strip.hidden=true;
    strip.innerHTML='<button type="button">Full power · Z</button><button type="button">Idle · X</button><button type="button">Take control</button>';
    const commands=['full','cut','crew'];
    [...strip.children].forEach((b,i)=>b.onclick=()=>{b.blur();ctx.command(commands[i]);});
    document.getElementById('hud').append(strip);
  },
  stop(ctx,line=''){
    if(!this.active)return;
    this.active=false;this.strip.hidden=true;document.body.classList.remove('sonic-pass');
    hands.want=this.previous.hands;hands.ask(ctx);
    if(!this.changedGuard){guard.want=this.previous.guard;guard.ask(ctx);}
    if(line)ctx.say(line);
  },
  start(ctx){
    this.stop(ctx);
    ctx.command('scene-floor');
    const c=ctx.core;
    if(!c.ringAir?.inside||c.s.auto!==AUTO.off||c.s.crashed){ctx.say('Start from the flight menu');return;}
    this.previous={hands:hands.want,guard:guard.want};
    guard.want=true;guard.ask(ctx);hands.want=HANDS.calm;hands.ask(ctx);
    this.changedGuard=false;this.active=true;this.ready=true;this.controller=new LevelPass08();
    this.at=c.s.t;document.body.classList.add('sonic-pass');
    Object.assign(ctx.state,{debt:0,warp:1,skipping:false,cut:true,view:ctx.xr?.active?1:0});
    Object.assign(ctx.input.hands,{pitch:0,roll:0,yaw:0,tx:0,ty:0,tz:0,gear:false,brake:0,throttle:0});
    ctx.input.throttleWas=0;ctx.input.throttleBy=null;ctx.input.pads.letGo();
    ctx.say('');
  },
  command(id,ctx){
    if(id==='sonic'){this.start(ctx);return true;}
    if(!this.active)return false;
    if(id==='reset'){this.start(ctx);return true;}
    if(id==='guard')this.changedGuard=true;
    if(id==='gear' && ctx.core.systems)return false; // keep the low pass while testing the gear
    if(id==='crew'){this.stop(ctx,'Your controls · Level assist off');return true;}
    if(id.startsWith('scene-')||id.startsWith('job-')||id.startsWith('tour')||id.startsWith('guide-')||
      id.startsWith('sas')||['menu','cruise','gear','hands','tv','deck','dock','walk','orbit','approach','autoland','return','hover','takeoff','pad-start'].includes(id))this.stop(ctx);
    return false;
  },
  slow(ctx){
    if(!this.active)return Infinity;
    const h=ctx.input.hands;
    if(this.ready&&h.throttle>.08)this.ready=false;
    return this.ready?0:1;
  },
  step(ctx,n){
    const c=ctx.core,city=ctx.cityGuard,h=ctx.input.hands;
    if(this.ready||!n)return c.s;
    const touched=Math.max(Math.abs(h.pitch),Math.abs(h.roll),Math.abs(h.yaw),Math.abs(h.tx),Math.abs(h.ty),Math.abs(h.tz))>.18;
    for(let k=0;k<n;k++){
      if(touched||c.guard.flying||city.active||c.s.auto!==AUTO.off||!c.ringAir.inside||c.s.prop<=0||c.ringAir.airspeed<75){
        this.stop(ctx,'Level assist off');c.controls(h);return city.step(c,h,n-k);
      }
      const demand=this.controller.command(c,h.throttle);
      if(c.systems)demand.gear=!!h.gear;
      c.controls(demand);city.step(c,demand,1);
      if(city.hit||c.s.crashed){this.stop(ctx);break;}
    }
    return c.s;
  },
  update(ctx){this.strip.hidden=!this.active||!!ctx.xr?.active;},
  status(ctx){
    if(!this.active)return null;
    const c=ctx.core,m=c.boom?.mach??c.s.mach,a=c.ringAir.airspeed;
    const air=Math.round(100*c.ringAir.sigma)+'% density';
    return {line:'LEVEL ASSIST · MACH '+m.toFixed(2)+' · '+Math.round(a)+' m/s · '+Math.round(c.deck.height)+' m',
      hint:this.ready?'Full power to start · Level assist holds 45 m':m>=1?air+' · Keep power up to meet the returning wave':air+' · You set power · Steer to fly by hand'};
  }
};
