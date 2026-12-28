// Edition 20. CPU-only, serial, no file writes. Compare each provider with
// itself. Nothing in this harness is imported by the game or the flight core.
// node tools/parity20.mjs --play
// node tools/parity20.mjs --plain --keys --far --bias
// --smoke stops in the first leg and deliberately makes no landing claim.
import assert from 'node:assert/strict';
import {createHash,hash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {roundtrip19} from './roundtrip19.mjs';
import {built} from '../web/test/city-guard-flight.mjs';
import {DT,OUT,START} from '../web/src/core.js';
import {bodyAxes} from '../web/src/frames.js';
import {read08} from '../web/src/xr-hud08.js';
import {draw08} from '../web/src/xr-hud08-draw.js';
import {watchRead13,watchFace13} from '../web/src/xr-watch13.js';
import {drawLunarStrip19,drawLunarPanel19,lunarPanel19} from '../web/src/xr-lunar19.js';
import {nativeReceipt19} from '../web/src/expedition19.js';
import {locale,setLocale,setStyle,style,t} from '../web/src/i18n/index.js';

const modes=['en','zh-Hans','es','switching'];
const styles=['aviation','native','bilingual'];
const names=['commands','native','lunar','events','terminal'];
const page=2048, bytes=32;
const smokeEnd=Symbol('intentional first-leg stop');
const encode=(_,v)=>typeof v==='number'&&(!Number.isFinite(v)||Object.is(v,-0))?
  (Object.is(v,-0)?'-0':String(v)):v;
const json=x=>JSON.stringify(x,encode);
const sha=()=>createHash('sha256');
const noop=()=>{};
function canvas(){
  return {words:[],beginPath:noop,roundRect:noop,fill:noop,stroke:noop,fillRect:noop,
    arc:noop,lineTo:noop,moveTo:noop,clearRect:noop,strokeRect:noop,closePath:noop,
    createLinearGradient:()=>({addColorStop:noop}),fillText(v){this.words.push(String(v));}};
}

// Keep only one English reference, 32 bytes per row. Every later row is
// checked at the point it is produced. No rounding, time tolerance or sample
// decimation in the parity comparison. Presentation has a separate digest.
class Trace {
  constructor(mode,reference){
    this.mode=mode;this.reference=reference;this.pages=[];
    this.digests=names.map(sha);this.all=sha();this.counts=names.map(()=>0);this.rows=0;
    this.tags=names.map((_,i)=>Buffer.from([i]));
  }
  add(channel,data,at){
    const i=names.indexOf(channel),row=this.rows++,n=Math.floor(row/page),start=bytes*(row%page);
    const sig=hash('sha256',Buffer.isBuffer(data)?data:json(data),'buffer');
    this.digests[i].update(sig);
    this.all.update(this.tags[i]).update(sig);
    this.counts[i]++;
    if(!this.reference){
      const block=this.pages[n]??=Buffer.allocUnsafe(page*bytes);
      sig.copy(block,start);return;
    }
    const want=this.reference.pages[n]?.subarray(start,start+bytes);
    if(row>=this.reference.rows||!want?.equals(sig))throw Error('First difference '+json({
      scenario:this.mode,locale:locale(),row,channel,sequence:this.counts[i],tickOrTime:at,
      expected:row<this.reference.rows?want?.toString('hex'):null,actual:sig.toString('hex'),
      snapshot:Buffer.isBuffer(data)?Array.from(new Float64Array(data.buffer,data.byteOffset,data.byteLength/8)):data
    }));
  }
  finish(){
    const result=Object.fromEntries(names.map((name,i)=>[name,{rows:this.counts[i],sha256:this.digests[i].digest('hex')}]));
    result.ordered={rows:this.rows,sha256:this.all.digest('hex')};
    if(this.reference)assert.deepEqual(result,this.reference.result,this.mode+' trace length/order');
    this.result=result;return result;
  }
}

// Native observations include the engine's own state hash, all exported
// non-render values, command axes, guard, service ledger and active hardware.
// A single page of doubles is reused and consumed synchronously.
const vector=h=>[h.pitch,h.roll,h.yaw,h.throttle,h.tx,h.ty,h.tz,+!!h.gear,h.brake];
const numeric=(fields,o,row,k)=>{for(const field of fields)row[k++]=o[field];return k;};
function fullState(test){
  const {x,d,m,guide}=test,c=x.core;
  return {hash:c.hash(),s:c.s,deck:c.deck,guard:c.guard,gear:c.ground17,ret:c.ret,
    input:x.input.hands,city:[x.cityGuard.active,x.cityGuard.takes,x.cityGuard.hit?.id],
    depot:[d.generation,d.stock,d.cargo,d.open,d.target,d.received,d.pumped,d.seq,d.receipt],
    controls:[guide?.j.phase,guide?.j.pending,guide?.j.armed,guide?.j.selected,guide?.cue],
    mission:[m.options,m.wait,m.running,m.owns,m.fueling,m.lost,m.departing,m.returning,
      m.flight?.s,m.flight?.events,m.result,m.log,m.paid,m.liftSpent]};
}
class Observer {
  constructor(mode,reference,smoke){
    this.mode=mode;this.smoke=smoke;this.trace=new Trace(mode,reference);
    this.screen=canvas();this.ink=sha();this.displayCounts={};this.projections=0;
    this.samples=0;this.steps=0;this.accepted=0;this.commands=0;this.lastSeq=0;this.lunarEvents=0;
    this.switches=0;this.receipts=[];this.milestones=[];
    this.row=new Float64Array(1024);
    this.raw=Buffer.from(this.row.buffer);
    this.select();
  }
  select(){
    const changing=this.mode==='switching';
    const id=changing?modes[this.projections%3]:this.mode;
    setLocale(id);setStyle(changing?styles[Math.floor(this.projections/3)%3]:'aviation');
    assert.equal(locale(),id);
  }
  start({rig,x,d,op,m}){
    Object.assign(this,{rig,x,d,op,m});
    const {core:c,city}=rig;
    const blocks=['guard','deck','tv','ringAir','ret','fdo','autoland'];
    this.blocks=c.blocks.filter(b=>blocks.includes(b.key));
    this.lastTime=c.s.t;this.axes=vector(rig.hands);
    rig.observeGuide20=(j,cue)=>{
      this.guide={active:true,ready:false,lead:j.lead,hand:rig.hands,j,cue};
      const signal=[j.phase,j.armed,j.pending,cue.rotate||false,cue.cutNow||false,c.s.onGround,c.s.gear].join('|');
      if(signal!==this.signal||this.steps%500===0){
        this.signal=signal;this.project('guide');
      }
    };
    // The flight provider sometimes receives more than one command at the
    // same tick, e.g. a city intervention. Preserve the actual call order.
    const controls=c.controls.bind(c),bank=c.bankStep.bind(c);
    c.controls=h=>{
      this.axes=vector(h);this.commands++;
      this.trace.add('commands',[this.steps,c.s.t,'controls',...this.axes],this.steps);
      return controls(h);
    };
    c.bankStep=()=>{this.trace.add('commands',[this.steps,c.s.t,'bank'],this.steps);return bank();};
    for(const key of ['auto','sas']){
      const call=c[key].bind(c);
      c[key]=id=>{this.trace.add('commands',[this.steps,c.s.t,key,id],this.steps);return call(id);};
    }
    // Core.step() invokes the instance's freight update once per accepted
    // native tick, even when the host batches 5, 20 or 50. No recorder is
    // installed and this leaves the game's tick grouping exactly as found.
    const freight=d.freight,update=freight.step.bind(freight);
    freight.step=core=>{
      const out=update(core);
      this.tick(core,city,freight);
      return out;
    };
  }
  project(kind){
    const {x,op,m,screen:g,guide}=this;
    const before=structuredClone(fullState(this));
    const prior=locale();
    this.select();
    if(locale()!==prior)this.switches++;
    this.projections++;
    this.displayCounts[locale()]=(this.displayCounts[locale()]||0)+1;
    g.words.length=0;
    const s=x.core.s;
    const hand={axes:[0,0],ray:true};
    const xr={left:hand,right:hand,menu:false,note:'',liveView:'cockpit'};
    if(kind==='lunar'){
      drawLunarStrip19(g,m,'');
      drawLunarPanel19(g,lunarPanel19(op,xr,''),[],op);
    }else if(kind==='guide'){
      const ctx={...x,START,P:[s.siteE,s.siteN,s.siteU],axes:bodyAxes([s.qw,s.qx,s.qy,s.qz]),direct07:guide};
      const reading=read08(ctx,xr);
      draw08(g,reading);
      assert(g.words.includes(t(reading.action,'xr')),'Missing current guide action');
    }else{
      const myWatch=watchRead13(x);
      watchFace13(g,myWatch);
      assert(g.words.includes(t(myWatch.alarm||myWatch.mode,'xr-watch')),'Missing current watch mode');
    }
    assert(g.words.length>0&&!g.words.some(v=>/undefined|NaN|Infinity/.test(v)));
    this.ink.update(json([kind,g.words]));
    assert.deepEqual(fullState(this),before,'a display or language change mutated flight state at '+this.steps);
  }
  tick(c,city,freight){
    this.steps++;
    const s=c.s,d=this.d,j=this.guide?.j;
    if(Math.abs(s.t-this.lastTime-DT)>1e-5)throw Error('Unexpected native clock jump '+[this.steps,this.lastTime,s.t]);
    this.lastTime=s.t;
    const row=this.row;
    let k=0;
    row[k++]=this.steps;row[k++]=Math.round(s.t/DT);row[k++]=c.hash();
    row[k++]=this.commands;for(const v of this.axes)row[k++]=v;
    k=numeric(OUT,s,row,k);
    for(const b of this.blocks)k=numeric(b.names,c[b.key],row,k);
    const g=c.ground17;
    for(const val of [s.ringRoll,s.ringPitch,city.takes,+!!city.active,+!!city.hit,
      j?.pending,j?.armed,j?.selected,d.generation,d.stock,d.pumped,d.received,d.cargo,d.flow,d.target,
      +d.open,d.seq,g?.zone,g?.h,g?.suction,g?.fountain,g?.wash,g?.work,g?.brakeHeat,g?.reason,g?.served,
      g?.impulse,freight.actors.length])row[k++]=val;
    for(const v of g?.wheels??[])for(const name of ['load','speed','slip','work','heat','spin'])row[k++]=v[name];
    for(const actor of freight.actors)for(const name of ['id','s','c','h','vh','vsAlong','vsAcross','prop','thrust','gear','delivered'])row[k++]=actor[name];
    assert(k<=row.length);
    this.trace.add('native',this.raw.subarray(0,k*8),this.steps);
    if(d.seq!==this.lastSeq){
      for(const item of d.receipt)if(item.id>this.lastSeq){
        assert.equal(item.id,this.lastSeq+1);
        this.trace.add('events',['service',this.steps,item],this.steps);
        this.lastSeq=item.id;
        this.receipts.push([item.kind,this.steps,item.t,item.stock]);
      }
    }
    if(!j&&(this.steps%500===0||c.ret.phase!==this.lastPhase)){
      this.lastPhase=c.ret.phase;this.project('watch');
    }
    if(this.smoke&&this.steps===1800)throw smokeEnd;
  }
  guideEnd(summary){
    this.trace.add('events',['guide',this.steps,summary],this.steps);
    this.guide=null;
  }
  checkpoint(note){
    const c=this.x.core;
    this.trace.add('events',['checkpoint',this.steps,note,c.hash(),this.m.log],this.steps);
    this.milestones.push({stage:note.label,step:this.steps,simTime:note.t,prop:note.aboard,hash:c.hash()});
    if(note.label==='Port hold'){
      this.trace.add('commands',['dispatch',this.m.options,nativeReceipt19(c)],this.steps);
      this.listenLunar();
      this.project('lunar');
    }else{
      if(note.label==='Entry'){
        // The transfer receipt bridges two clocks. The lunar advance did
        // not run millions of phantom 50 Hz steps on the parked airframe.
        this.lastTime=c.s.t;
        this.trace.add('commands',['handoff',nativeReceipt19(c)],this.steps);
      }
      this.project('watch');
    }
  }
  listenLunar(){
    // advanceLunar19 commits by replacing the live flight's s. The solver's
    // disposable forecast copies and partial display samples use their own
    // s. Observe only this instance. A contact can be followed at the same
    // instant by support; retain the final state plus the real contact event.
    const f=this.m.flight,descriptor=Object.getOwnPropertyDescriptor(f,'s');
    assert(descriptor.writable&&descriptor.configurable&&descriptor.enumerable);
    let current=f.s,pending=false,last=current.t;
    this.trace.add('lunar',['start',current],last);
    this.flush=()=>{
      if(!pending)return;
      assert(current.t>last,'lunar state did not advance');
      this.trace.add('lunar',['accepted',++this.accepted,current],current.t);
      last=current.t;pending=false;
    };
    Object.defineProperty(f,'s',{configurable:true,enumerable:true,get:()=>current,set:next=>{
      if(next.t!==current.t)this.flush();
      current=next;pending=true;
    }});
    this.detach=()=>Object.defineProperty(f,'s',{...descriptor,value:current});
  }
  lunar(call){
    this.flush();
    const {m}=this,r=m.result;
    const changed=r.phase!==this.lastLunar;
    this.lastLunar=r.phase;
    this.trace.add('commands',['lunar',call,m.wait,r.phase,r.t,r.throttle,r.acceleration,
      r.thrustHeading,r.prop,r.gear,r.x,r.y,r.vx,r.vy,r.done],r.t);
    while(this.lunarEvents<r.events.length){
      const event=r.events[this.lunarEvents++];
      this.trace.add('events',['lunar',event],event.t);
    }
    if(changed||r.done||call%96===0)this.project('lunar');
    if(r.done){
      this.detach();
      this.trace.add('events',['lunar-gate',r.handoff],r.t);
    }
  }
  finish(result){
    const {x,m,d}=this,core=x.core;
    assert(this.steps>0&&this.commands>0);
    assert(this.projections>=3);
    if(this.mode==='switching')assert(this.switches>=2&&Object.keys(this.displayCounts).length===3);
    if(this.smoke)assert.equal(this.steps,1800);
    else {
      assert(result&&result.route==='land'&&result.calls>0&&core.ret.stopped&&core.ret.touched);
      assert(this.accepted>0&&this.lunarEvents>0&&d.received>=15999.99);
      assert.equal(this.lunarEvents,m.result.events.length);
      assert.deepEqual(this.milestones.map(m=>m.stage),['Dallas','Ring','Serviced','Port hold','Entry','Runway']);
    }
    const terminal={ticks:this.steps,simTime:core.s.t,hash:core.hash(),prop:core.s.prop,stock:d.stock,
      acceptedLunarSteps:this.accepted,lunarEvents:this.lunarEvents,readback:result??null};
    this.trace.add('terminal',terminal,this.steps);
    const digests=this.trace.finish();
    const projection={mode:this.mode,samples:this.projections,switches:this.switches,byLocale:this.displayCounts,
      sha256:this.ink.digest('hex')};
    console.log('projection20',JSON.stringify(projection));
    return {trace:this.trace,projection,digests,terminal,receipts:this.receipts,milestones:this.milestones};
  }
}

export async function parity20(flags=new Set()){
  for(const flag of flags)assert(['--smoke','--play','--keys','--plain','--far','--bias'].includes(flag),'Unknown parity option '+flag);
  const plain=flags.has('--plain'),smoke=flags.has('--smoke');
  const provider={kind:plain?'plain':'wasm',sha256:hash('sha256',readFileSync(plain?
    new URL('../build-web-core/orbit_core_plain.js',import.meta.url):built))};
  const previous=[locale(),style()],projections=[];
  let baseline;
  try {
    for(const mode of modes){
      console.log('scenario20',JSON.stringify({mode,provider,smoke,flags:[...flags]}));
      const test=new Observer(mode,baseline?.trace,smoke);
      let result;
      try{result=await roundtrip19(flags,test);}
      catch(error){if(error!==smokeEnd||!smoke)throw error;}
      const verified=test.finish(result);
      baseline??=verified;
      projections.push(verified.projection);
    }
  }finally{
    setLocale(previous[0]);setStyle(previous[1]);
  }
  assert.equal(new Set(projections.map(p=>p.sha256)).size,modes.length,'expected visibly different projections');
  const {digests,terminal,receipts,milestones}=baseline;
  const report={scope:smoke?'first 1800 native ticks only':'17C to Pad 2 to lunar landing to 17C',
    provider,options:[...flags],matches:modes,projections,digests,milestones,receipts,terminal};
  console.log('parity20',JSON.stringify(report));
  console.log(smoke?'PASS partial parity smoke only. No landing verified.':
    'PASS four locale profiles, matching controls, accepted ticks, events, receipts and terminal state.');
  return report;
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)){
  await parity20(new Set(process.argv.slice(2)));
}
