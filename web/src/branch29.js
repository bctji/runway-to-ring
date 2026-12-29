// One active 17C crew. The primary journal and depot stay outside a
// continuation. Restores always use Homecoming27's accepted 50 Hz steps.
import {Pilot30} from './pilot30.js';
import {identity27,ticket27} from './registry27.js';
import {Depot17} from './surface17.js';
import {Booster18} from './booster18.js';
import {restoreVisit24} from './district24.js';
import {cars29,path29,restorePath29} from './branch29-walk.js';
import {BranchLedger29,Earlier29,slots29,name29,validBranch29,verified29,
  checkpoint29,stores29,validStores29,installStores29,account29,validAccount29} from './branch29-record.js';

export {validBranch29};
const stamp=s=>JSON.stringify(restoreVisit24(s));
const available=x=>x.status==='flying'||x.status==='parked';
const clean=c=>{
  c.input.held.clear();c.input.commands.length=0;c.input.pads?.letGo?.();
  c.xr?.neutral?.();c.xr?.cancelViewPress?.()
};

export class Branch29{
  constructor(owner){
    this.f=owner;this.pilot=new Pilot30(this);this.active=null;this.issue='';this.switching=false;
    this.earlier=null;this.parent=null
  }
  get canStart(){
    const f=this.f,c=f.ctx,h=c.home24;
    return !this.active&&!this.switching&&!!h?.active&&h.paused&&!h.area.rc&&!h.area.pc&&
      !c.walk?.v?.on&&!c.journey26?.busy&&!c.service25?.active&&!c.advice25?.active&&
      !c.port17?.d?.open&&!c.port17?.freight?.remote&&!c.xr?.exiting&&!globalThis.document?.hidden&&
      (f.active?!f.retired&&!f.d.failed&&!f.rebuilding:f.safeStart)
  }
  refuse(code){this.issue=code;return false}
  // This is the only place where the source trip creates a possible fork.
  // Do not fabricate a visitor at an old tick after recovering a Web 27 save.
  record(saved=null){
    this.earlier=null;
    const f=this.f,d=f.ctx.core.depot17;
    if(this.active||!d?.reservations)return;
    const base=stores29(d);
    if(!validStores29(base)||saved&&JSON.stringify(saved.base29)!==JSON.stringify(base))return;
    this.earlier=new Earlier29(base);
    if(!saved)this.observe(0);
    else if(saved.launch29){
      const q=ticket27(JSON.stringify({...saved.launch29,serial:1,schema:27}));
      if(q&&q.path&&!q.path.foot&&verified29(f,q))this.earlier.samples.set(0,q)
    }
  }
  observe(t){
    if(this.earlier&&t%50===0)this.earlier.observe(this.f,t,path29(this.f.ctx))
  }
  mark30(key){
    if(this.earlier&&!this.earlier.milestones.has(key))this.earlier.mark30(this.f,key,path29(this.f.ctx))
  }
  capture(id){
    const f=this.f,h=f.ctx.home24;
    if(!this.earlier||this.active||!f.active||!h.active||h.pass?.playing||!f.airborne||
       f.retired||f.rebuilding||!f.d.valid||f.ledger.issue)return null;
    return this.earlier.photo(f,id)
  }
  points(row){
    return validBranch29(row)?row.branch.points.map(({key,data})=>({key,tick:data.state.tick})):[]
  }
  ledgers(){
    return slots29.map(k=>new BranchLedger29(this.f.ledger.storage,k))
  }
  slots(){
    return this.ledgers().map(l=>l.slot()).filter(Boolean)
  }
  remove(id,confirmed=false,serial){
    this.issue='';
    if(confirmed!==true||this.active?.id===id||this.switching)return this.refuse('busy');
    const l=this.ledgers().find(q=>q.slot()?.id===id&&id);
    if(!l||serial!==undefined&&serial!==l.slot().serial||!l.current())return this.refuse('changed');
    if(this.active&&l.key===this.f.ledger.key)return this.refuse('busy');
    try{
      const d=l.storage();
      d.removeItem(l.key);
      return d.getItem(l.key)===null||this.refuse('changed')
    }catch{return this.refuse('storage')}
  }
  start(row,key,title){
    this.issue='';
    if(!this.canStart)return this.refuse('busy');
    if(!validBranch29(row))return this.refuse('invalid');
    const f=this.f,b=row.branch,book=f.ctx.home24.album?.book;
    const q=b.points.find(p=>p.key===key);
    if(!q)return this.refuse('invalid');
    if(book&&!book.rows.some(p=>p.id===row.id&&p.branch?.sum===b.sum))return this.refuse('changed');
    const slots=this.ledgers(),name=name29(title);
    if(!name||slots.some(l=>l.saved?.meta.name===name))return this.refuse('badName');
    const l=slots.find(l=>!l.issue&&!l.saved);
    if(!l)return this.refuse(slots.some(s=>s.issue)?'storage':'full');
    const meta={v:29,slot:slots29.indexOf(l.key),source:b.source,photo:row.id,name,key,at:q.data.state.tick,shot:b.shot,base:b.base};
    const entry={...q.data,id:identity27(),away:false,meta};
    if(!this.checkParent(entry))return false;
    if(!l.write(entry))return this.refuse(l.issue==='otherTab'?'changed':l.issue||'storage');
    return this.enter(l)
  }
  resume(id,serial){
    this.issue='';
    if(!this.canStart)return this.refuse('busy');
    const l=this.ledgers().find(q=>q.saved?.id===id&&q.saved);
    if(!l||!l.open||serial!==undefined&&serial!==l.saved.serial)return this.refuse('changed');
    if(!this.checkParent(l.open))return false;
    return this.enter(l)
  }
  checkParent(entry){
    const f=this.f,c=f.ctx,l=f.ledger;
    if(entry.engine!==(c.core.note?'js':'wasm'))return this.refuse('engine');
    if(!f.active||f.ready)l.read();
    if(!l.current()||l.issue)return this.refuse(l.issue==='otherTab'?'changed':'storage');
    if(f.active&&!f.ready){
      // Interrupt has already committed the original. Do not rewrite its
      // serial or a single byte of the house just to look at another save.
      if(!l.open||!f.d.restored(l.open)||stamp(l.open.visitor)!==stamp(c.home24.area.s))
        return this.refuse('checkpoint')
    }
    if(!c.core.depot17?.freight||!c.traffic15?.enabled)return this.refuse('busy');
    return true
  }
  bind(area){
    if(this.active&&area){
      const disk=this.privateHome;
      area.storage=()=>disk
    }
  }
  // Keep the port's object graph intact. Both the native stepper and the
  // freight controller must transact with exactly the same private depot.
  depot(d){
    const c=this.f.ctx;
    c.core.depot17=d;
    if(c.port17)c.port17.d=d;
    d.freight.ledger=d
  }
  temporary(primary,base){
    const d=new Depot17();
    d.core=primary.core;d.freight=primary.freight;
    // Resetting a scene retains its issued manifest numbers. Reconstruct
    // from the actual launch sequence on a separate physical fleet.
    d.freight.fleet=new Booster18({repeat:true,dwell:90,serials:base.serials});
    installStores29(d,base);this.depot(d);
    return d
  }
  prepare(x){
    if(this.active||!x.account29)return true;
    if(!validAccount29(x))return false;
    const d=this.f.ctx.core.depot17,now=stores29(d);
    const initial=JSON.stringify(now)===JSON.stringify(x.base29);
    const final=JSON.stringify(now)===JSON.stringify(x.account29.final);
    if(initial&&final)return true;
    // Never roll back unrelated deliveries in a different live visit.
    if(!initial&&!final&&(now.pumped||now.received||now.cargo||now.serials.cargo||now.serials.tanker))return false;
    this.replay={d,fleet:d.freight.fleet,final};
    const fresh=this.temporary(d,x.base29);
    fresh.generation=d.generation;fresh.freight.reset();
    return true
  }
  finishReplay(ok){
    if(!this.replay)return;
    const {d,fleet,final}=this.replay,fresh=this.f.ctx.core.depot17;
    if(ok){
      // Returning in the same session keeps the original receipt IDs.
      // A cold profile accepts only the independently reproduced batch.
      let seq=d.seq;
      const added=final?[]:fresh.receipt.map(q=>({...q,id:++seq}));
      const receipt=d.receipt.concat(added).slice(-32);
      Object.assign(fleet,fresh.freight.fleet);
      Object.assign(d,fresh,{seq,receipt})
    }
    this.depot(d);d.freight.fleet=fleet;
    if(!ok)d.freight.reset();
    this.replay=null
  }
  enter(ledger){
    const f=this.f,c=f.ctx,h=c.home24,x=ledger.open;
    if(!x||!ledger.current()||ledger.issue)return this.refuse('changed');
    this.switching=true;
    try{
      const primary=c.core.depot17;
      this.parent={ledger:f.ledger,depot:primary,fleet:primary.freight.fleet,recorder:c.core.recorder,cars:cars29(c)};
      // A cold album may be staging a room solely to show the slot menu.
      // Its close handler must not save that preview into the real house.
      let value=h.area.disk;
      this.privateHome={getItem:()=>value,setItem:(_,s)=>{value=s}};
      if(f.active)f.retired=true;
      // Even an already committed live parent can stay temporarily
      // reachable as Journey26.away during the same XR scene transition.
      // Bind that outgoing reference to this specific isolated disk.
      const disk=this.privateHome;
      h.area.storage=()=>disk;
      // The seated headset stays in this XR session while the role changes.
      // Preserve its source identities. The new controls still require a
      // neutral sample before accepting any held trigger.
      h.close(!!c.xr?.active);f.release();
      this.earlier=null;this.active={...ledger.slot(),finished:false};
      value=JSON.stringify(x.visitor);
      this.temporary(primary,x.meta.base);
      c.core.recorder=null;
      f.ledger=ledger;
      if(!f.start(x.route)||ledger.open?.id!==x.id||ledger.open.serial!==x.serial||!f.recover()){
        this.menu();return this.refuse('checkpoint')
      }
      clean(c);
      return true
    }finally{this.switching=false}
  }
  receipt(data){
    if(this.active){
      const old=this.f.ledger.saved;
      if(!old||data.id!==old.id||!available(old))return null;
      return checkpoint29(this.f,{...data,meta:old.meta},path29(this.f.ctx))
    }
    if(this.earlier){
      account29(data,this.earlier.base,this.f.ctx.core.depot17);
      if(data.account29)data.launch29=this.earlier.samples.get(0)
    }
    return data
  }
  verified(x){
    if(!this.active){
      const ok=this.f.d.restored(x)&&(!x.account29||
        JSON.stringify(stores29(this.f.ctx.core.depot17))===JSON.stringify(x.account29.final));
      this.finishReplay(ok);return ok
    }
    const f=this.f;
    if(x.id!==this.active.id||!f.ledger.current()||f.ledger.issue||!verified29(f,x))
      return this.refuse('checkpoint');
    // Claim this revision only after physical verification. A different
    // tab still replaying the prior revision must not become a second owner.
    if(!f.ledger.write(x))return this.refuse(f.ledger.issue==='otherTab'?'changed':'storage');
    this.saved(x);
    return true
  }
  restored(x){
    if(!this.active)return false;
    const f=this.f;
    this.switching=true;
    try{
      clean(f.ctx);
      const away=restorePath29(f,x);
      this.active.doorway=!!x.away&&!away;
      this.active.tick=x.state.tick;
      return away
    }finally{this.switching=false}
  }
  saved(x){
    if(this.active&&x)this.active={...this.active,serial:this.f.ledger.saved.serial,tick:x.state.tick,status:x.status,away:!!x.away}
  }
  // Called only by the native walk after the actual ladder interaction.
  // Boarding closes this visit, without issuing a second pilot, flight
  // reward, saved arrival, transfer or service entitlement.
  board(v){
    if(!this.active)return false;
    const f=this.f,c=f.ctx,h=c.home24,o=v?.core?.o;
    if(!f.settled||v!==c.walk.v||!v.on||!o?.aboard||!o.craft||!f.ownsJournal())return true;
    const ok=f.keep(false,'ended');
    f.boarded=ok;this.active.finished=ok;f.retired=true;
    if(!ok){f.reason='checkpoint';f.d.abort('checkpoint');this.issue='checkpoint'}
    this.switching=true;
    try{
      c.walk.stop('');
      f.visiting=true;
      if(!h.open('resume',false,null,true)){this.menu();return true}
      h.interrupt();h.tab='dispatch27';clean(c)
    }finally{f.visiting=false;this.switching=false}
    return true
  }
  detach(){
    if(this.pilot.active)this.pilot.leave()
    const f=this.f,c=f.ctx,p=this.parent;
    f.retired=true;
    c.home24.close(!!c.xr?.active);f.release();
    if(c.xr?.foot){
      c.xr.foot.dispose();c.xr.foot=c.xr.footUI=null;
      c.xr.wasAirborne=false;c.xr.outcome=null
    }
    if(c.walk.v.on)c.walk.stop('');
    this.depot(p.depot);
    p.depot.freight.fleet=p.fleet;
    c.core.recorder=p.recorder;
    if(c.journey26?.line)c.journey26.line.cars=p.cars;
    f.ledger=p.ledger;
    this.active=this.parent=this.privateHome=null;clean(c);
    this.controls?.paint()
  }
  menu(){
    const c=this.f.ctx;
    this.switching=true;
    try{this.detach()}finally{this.switching=false}
    c.front.home(c)
  }
  original(){
    if(this.pilot.active)return this.pilot.original()
    this.issue='';
    const f=this.f,c=f.ctx,p=this.parent;
    if(!this.active||!p||this.switching||c.xr?.active&&!c.home24?.active&&c.xr?.foot?.mode!=='pause')return this.refuse('busy');
    if(!p.ledger.current()||p.ledger.issue)return this.refuse('changed');
    const x=p.ledger.open;
    if(x&&x.engine!==(c.core.note?'js':'wasm'))return this.refuse('engine');
    if(!f.retired&&!f.rebuilding&&!f.keep())return this.refuse(f.ledger.issue==='otherTab'?'changed':'storage');
    if(!x){f.goMenu();return true}
    this.switching=true;
    try{
      this.detach();
      if(!f.start(x.route)||f.ledger.open?.id!==x.id||f.ledger.open.serial!==x.serial||!f.recover()){
        f.goMenu();return this.refuse('checkpoint')
      }
      return true
    }finally{this.switching=false}
  }
}
