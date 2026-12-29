// The only path which starts a parked aircraft is a deliberate welcome
// choice. Asking a question in flight can never replace the pilot's ship.
import {Service25} from './service25-host.js';
import {serviceScene25} from './service25-scene.js';
import {Coach25} from './coach25.js';
import {log} from './game-log.js';

let active;
export function fence25(e){
  const c=active;
  if(!c||c.advice25.fence(e))return;
  if(e.code==='F2'&&e.shiftKey&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.isComposing){
    e.stopImmediatePropagation();e.preventDefault();
    if(e.type==='keydown'&&!e.repeat&&!c.xr?.active)c.advice25.open(c.service25.active?'service':'brief');
    return
  }
  c.service25.fence(e)
}
export function installTools25(ctx,recorder,params){
  active=ctx;
  ctx.log25=log;ctx.recorder25=recorder;
  const service=ctx.service25=new Service25(ctx);
  const coach=ctx.advice25=new Coach25(ctx);
  serviceScene25(ctx);
  const intro=document.getElementById('copilot-intro'),tab=document.getElementById('copilot-tab');
  intro.hidden=false;tab.hidden=false;
  tab.onclick=()=>coach.open();
  const enter=topic=>{
    if(coach.active||service.active||ctx.walk?.v?.on||ctx.home24?.active||ctx.moon21?.active||
       ctx.pilot22?.active||ctx.xr?.active||ctx.moon19.m.owns||ctx.cinema?.playing)return;
    if(!ctx.moon19.fresh('free'))return;
    ctx.moon19.show(false);ctx.port17.toggle(false);
    ctx.request25=topic;
  };
  intro.onclick=()=>enter('brief');
  if((params.has('service')||params.has('copilot'))&&
     !['vr','port','pilot22','home','moon','habitat','surface','scene','walk','guide','tour',
       'guided','job','sonic','cruise','district','screensaver','at','challenge','nav22'].some(k=>params.has(k)))
    enter(params.has('service')?'service':'brief');
  const suspend=()=>{
    if(coach.active)coach.interrupt();
    if(service.active)service.interrupt();
  };
  window.addEventListener('blur',suspend);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
}

export function requested25(ctx){
  if(!ctx.request25||ctx.state.held||!ctx.state.whole||document.hidden||ctx.xr?.active)return;
  const goal=ctx.request25;
  ctx.request25=null;
  if(goal!=='service'||!ctx.service25.open())ctx.advice25.open(goal)
}
