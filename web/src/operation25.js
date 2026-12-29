// Exactly one physical flight step, one service motion and at most one
// paid work call. No controls, mission initialization or clock of our own.
// The core owns defects, observations, spares and completion. MIT.
import {createTech25,commandTech25,observeTech25,stepTech25} from './technician25.js';
import {buttons25,denial25,hose25,motion25,occupied25,preflight25,readHull25,work25,workGate25}
  from './operation25-gates.js';

// Reopening a service panel on the same aircraft cannot create another
// operator, recover a battery or reset work. Never adopt a bare restored
// hull for which the live actor state is missing.
const sessions=new WeakMap();
const blank=()=>({tech:createTech25(),pending:0,notice:0,branch:0,events:[],through:0});
function record(s,id,h,actor=s.tech.actor){
  const e={id,tick:h.tick,actor};
  if(id==='scan-complete')e.tileReport=h.tileReport;
  if(id==='probe-complete')e.sensorReport=h.sensorReport;
  if(id==='seal-complete')e.seals=h.seals;
  if(id==='calibrate-complete')e.calKits=h.calKits;
  s.events.push(e);
  if(s.events.length>32)s.events.shift();
}

export class Operation25{
  constructor(ctx){
    this.ctx=ctx;this.core=ctx.core;this.view=null;
    this.idle=blank();
    this.session=sessions.get(this.core)??this.idle;
  }
  get tech(){return this.session.tech;}
  get pending(){return this.session.pending;}
  get notice(){return this.session.notice;}
  get events(){return this.session.events.map(e=>({...e}));}
  readHull(){return readHull25(this.core);}
  preflight(){
    if(this.ctx.core!==this.core)return -3;
    return preflight25(this.ctx,this.readHull())||1;
  }
  live(h){
    const c=this.core,s=this.session;
    return !!h.enabled&&this.ctx.core===c&&sessions.get(c)===s&&s.module===c.m&&
      s.start===h.startedTick&&s.depot===c.depot17&&s.generation===c.depot17?.generation&&
      h.tick>=s.latest&&h.spentMs>=s.paid;
  }
  start(scenario){
    const c=this.core,ctx=this.ctx;
    const refuse=n=>this.session.notice=n;
    if(!Number.isInteger(scenario)||scenario<0||scenario>3)return refuse(-10);
    if(ctx.core!==c)return refuse(-3);
    let h=this.readHull();
    const denied=preflight25(ctx,h);
    if(denied)return refuse(denied);
    if(!c.ground17){
      c.enableSurface17();
      if(!c.ground17)return refuse(-1);
      const code=preflight25(ctx,this.readHull());
      if(code)return refuse(code);
    }
    if(!c.systems){
      const ok=ctx.equipment?.begin?ctx.equipment.begin(1,'heat',''):c.equip(1);
      if(!ok||!c.systems)return refuse(-1);
    }
    const result=c.m._oc_hull25_begin(scenario,+hose25(ctx));
    if(result!==1)return refuse(result);
    h=this.readHull();
    const s=this.session={...blank(),module:c.m,depot:c.depot17,generation:c.depot17.generation,
      branch:(sessions.get(c)?.branch??0)+1,start:h.startedTick,since:h.startedTick,
      served:c.ground17.served,through:h.tick,latest:h.tick,paid:h.spentMs};
    sessions.set(c,s);this.view=null;
    record(s,'installed',h);
    return 1;
  }
  allow(id){
    const h=this.readHull(),live=this.live(h);
    const t=observeTech25(live?this.tech:this.idle.tech,this.view);
    return this.ctx.core===this.core&&denial25(this.ctx,h,t,this.session,live,id)===0;
  }
  observe(view=this.view){
    const h=this.readHull(),live=this.live(h),s=this.session;
    const t=observeTech25(live?s.tech:this.idle.tech,view),allow={};
    for(const id of buttons25)allow[id]=this.ctx.core===this.core&&denial25(this.ctx,h,t,s,live,id)===0;
    return {hull:h,tech:t,notice:h.enabled&&!live?-3:hose25(this.ctx)?-9:s.notice,
      pending:live?s.pending:0,branch:live?s.branch:0,bearing:t.bearing,elevation:t.elevation,allow};
  }
  // The renderer alone calls this. No observations, event or control
  // predicates depend on the returned bits.
  art(){
    if(!this.live(this.readHull())||occupied25(this.ctx))return 0;
    return this.core.m._oc_hull25_art()&3;
  }
  discard(h,reason=0){
    const s=this.session;
    if(this.live(h)&&(s.pending||h.op)){
      this.core.m._oc_hull25_work(0,0,0,0,0,0,0,0,+hose25(this.ctx));
      record(s,'cancel',h);
    }
    s.pending=0;s.notice=reason;s.through=h.tick;
  }
  pause(){
    const h=this.readHull();
    if(this.live(h)&&(this.pending||h.op))this.discard(h);
  }
  act(id){
    const h=this.readHull(),s=this.session,t=observeTech25(s.tech,this.view);
    const op=work25.indexOf(id);
    if(op<1&&!motion25.includes(id)){s.notice=-10;return false;}
    const denial=denial25(this.ctx,h,t,s,this.live(h),id);
    if(denial){s.notice=denial;return false;}
    s.notice=0;
    if(op>0){
      s.pending=op;s.through=h.tick;s.operator=t.actor;
      record(s,id+'-start',h);
      return true;
    }
    if(s.pending||h.op)this.discard(h);
    const action=id==='walk'&&t.actor===2?'guide':id==='cancel'?'stop':id;
    if(!commandTech25(s.tech,action)){s.notice=-12;return false;}
    if(t.actor!==s.tech.actor)this.view=null;
    if(['walk','drone','kit','home','board'].includes(id))record(s,action,h);
    return true;
  }
  step(input={}){
    if(Object.hasOwn(input,'view'))this.view=input.view??null;
    const c=this.core,s=this.session,ctx=this.ctx,before=this.readHull();
    const output=(advanced=false,result=0)=>({...this.observe(),advanced,result});
    if(input.paused||occupied25(ctx)){this.pause();return output();}
    if(!this.live(before))return output(false,-3);
    if(before.eligible!==1){this.discard(before,before.eligible);return output(false,before.eligible);}
    const hose=hose25(ctx),requested=s.pending||before.op;
    // Do not bridge wall-clock gaps, copied predictions or foreign steps.
    if((s.pending||before.op)&&(hose||!s.pending||s.through!==before.tick||
      s.operator!==s.tech.actor||before.op&&before.op!==s.pending))
      this.discard(before,hose?-9:-11);
    c.step(1);
    const h=this.readHull(),advanced=h.tick===before.tick+1;
    if(!advanced||!this.live(h)){this.discard(h,-11);return output(advanced,-11);}
    s.latest=h.tick;
    if(h.eligible!==1){s.since=h.tick+1;this.discard(h,h.eligible);return output(true,h.eligible);}
    const fuel=c.ground17.served!==s.served;
    if(fuel){s.served=c.ground17.served;s.since=h.tick+1;}
    if((s.pending||h.op)&&(hose||hose25(ctx)||fuel))this.discard(h,-9);
    const initial=observeTech25(s.tech,this.view);
    if(s.pending){
      const denied=workGate25(s.pending,h,initial,s.since);
      if(denied)this.discard(h,denied);
    }
    const op=s.pending;
    const t=stepTech25(s.tech,{...input,view:this.view,op},.02);
    if(t.mode==='reserve'&&initial.mode!=='reserve')record(s,'reserve',h);
    if(initial.actor&&!t.actor){
      record(s,initial.actor===1?'docked':'board',h,initial.actor);this.view=null;
    }
    if(!op)return output(true,requested?s.notice:0);
    if(t.paidMs!==20||!t.sight||t.actor!==s.operator){
      const why=workGate25(op,h,t,s.since)||-14;
      this.discard(h,why);return output(true,why);
    }
    const {x,y,z}=t.eye;
    const result=c.m._oc_hull25_work(op,t.actor,x,z,-y,t.aim,t.light,t.paidMs,+hose25(ctx));
    if(result===1||result===2){
      s.through=h.tick;s.paid=h.spentMs+t.paidMs;s.notice=0;
      if(result===2){s.pending=0;record(s,work25[op]+'-complete',this.readHull());}
    }else this.discard(h,result);
    return output(true,result);
  }
}
