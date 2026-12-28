import {mountSurface17} from '../web/src/surface17.js';
// End-to-end simulated pilot. Follow the public director values and send
// ordinary controls. No simulator state writes, alternate clock or midflight start.
import {ready} from './launch07.mjs';
import {Pilot07} from '../web/src/manual07.js';
import {launchKeys} from '../web/src/launch07.js';
import {transferKeys} from '../web/src/transfer07.js';
import {Input} from '../web/src/input.js';
import {Journey07,inMotion,padKeys,speedKeys} from '../web/src/journey07.js';
import {DT,SAS,AUTO} from '../web/src/core.js';
import {relative} from '../web/src/arc07.js';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const rnd=n=>Math.round(n*1e5)/1e5;
const clip=(a,b,c)=>Math.max(b,Math.min(a,c));
const move=(v,t,z)=>v+clip(t-v,-z,z);
export async function run({lead=.6,delay=lead,step=.01,wait=0,wind=1,plain=false,cadence=5,wrong=0,keys=false,negative=false,surface=false,rig=null}={}){
 const {core:c,city,hands:h}=rig??await ready({plain,wind});
 if(surface)assert(c.depot17??mountSurface17(c),'Surface model missing');
 const previousWindow=globalThis.window;globalThis.window=new EventTarget();
 const kb=new Input(new EventTarget());if(previousWindow)globalThis.window=previousWindow;else delete globalThis.window;
 const shaping=new Pilot07();kb.hands={...h};let keySet=[],changes=0,throttleLock=0;
 const j=new Journey07(lead),d=c.deck,s=c.s,rows=[],q=[];
 let stage='',aim={...h},last=0,miss=0,peak=0,min=1e10,slow=0,bad=false,maxSpin=0,lastQ=null,elapsed=0,guardTicks=0;
 const tick=Math.round(delay/DT);
 const joins=[],tail=[],extra=()=>[s.t,stage,o.x,o.c,o.z,o.vx,o.vc,o.vz,s.qw,s.qx,s.qy,s.qz,h.pitch,h.roll,h.throttle,h.tx,h.ty,h.brake];
 let o;
 for(let i=0;i<=220000;i++){
   let a=j.read(c,h,city);
   if(j.armed&&j.commit(c))a=j.read(c,h,city);
   const transition=stage!==j.phase;
   if(transition){stage=j.phase;q.length=0;aim={...h};console.log('stage',stage,s.t,Math.round(s.ringRange),Math.round(d.height),Math.round(d.c),'fuel',Math.round(s.prop));}
   assert.equal(s.auto,AUTO.off);assert.equal(c.guard.on,1);
   if(c.guard.flying||city.active)guardTicks++;
   assert(Math.abs(s.t-DT*i)<1.e-7);
   o=relative(c);
   const snap=extra();
   if(transition && i>0)joins.push({stage,t:s.t,rows:tail.slice()});
   for(let k=joins.length-1;k>=0&&s.t-joins[k].t<=2.001;k--)joins[k].rows.push(snap);
   tail.push(snap); if(tail.length>100)tail.shift();
   if(stage==='sweep'){
     min=Math.min(min,o.speed);
     if(o.speed<1)slow++;
     if(lastQ){
       const dot=Math.abs(s.qw*lastQ[0]+s.qx*lastQ[1]+s.qy*lastQ[2]+s.qz*lastQ[3]);
       maxSpin=Math.max(maxSpin,Math.acos(Math.min(1,dot))*360/Math.PI/DT);
     }
     lastQ=[s.qw,s.qx,s.qy,s.qz];
   }
   if(transition||i%(inMotion(stage)?10:stage==='final'?5:50)===0||j.fail||j.finished){
     rows.push([s.t,stage,o.x,o.c,o.z,o.vx,o.vc,o.vz,s.prop,d.sectorS,d.height,d.c,d.nozzle,s.auto,c.guard.on,c.guard.saves,city.takes,s.alt].map(v=>typeof v==='number'?rnd(v):v));
   }
   if(j.finished||j.fail)break;
   if(!a)throw Error('empty cue');
   if(a.err>peak)peak=a.err;
   if(a.err>80&&i%500===0)console.log('off',i,stage,rnd(a.err),rnd(a.du),rnd(a.dy),rnd(a.dr));
   if(i%cadence===0)q.push({at:i+tick,aim:{...a.aim},action:a.action||0,stage});
   if(q.length&&q[0].at<=i){
     const next=q.shift();aim=next.aim;
     if(next.action&&!j.armed&&j.select(next.action,c)){console.log('selected',next.action,s.t);}
   }
   if(keys){
     if(i%cadence===0){
       const select=j.phase==='launch'?launchKeys:j.phase==='transfer'?transferKeys:inMotion(j.phase)?speedKeys:padKeys;
       let desired=select(aim,h,s.airLaw||s.onGround);
       if(j.phase==='final'){
         desired=padKeys(aim,h);
         if(i<throttleLock)desired=desired.filter(k=>k!=='='&&k!=='-');
         if(desired.includes('=')||desired.includes('-'))throttleLock=i+Math.round(delay/DT)+12;
         if(+!!aim.brake!==+!!h.brake)desired.push('b');
       }
       if(wait&&i*DT<20+wait)desired=[];
       if(keySet.join(',')!==desired.join(','))changes++;
       keySet=desired;
       for(const k of kb.held)if(!keySet.includes(k))kb.key({key:k,preventDefault(){}},false);
       for(const k of keySet)if(!kb.held.has(k))kb.key({key:k,preventDefault(){}},true);
     }
     for(const cmd of kb.poll(DT)){
       const a=kb.hands;
       if(cmd==='cut')a.throttle=0;
       else if(cmd==='full')a.throttle=1;
       else if(cmd==='gear')a.gear=!a.gear;
       else if(cmd==='brake')a.brake=+!a.brake;
       else throw Error(cmd);
     }
     Object.assign(h,shaping.shape(kb.hands,kb.held,j.phase,s,DT));kb.hands.throttle=h.throttle;
   }else if(i*DT>=20+wait || !wait){
     for(const key of ['pitch','roll','yaw','throttle','tx','ty','tz']){
       const n=aim[key]||0,target=step?Math.round(n/step)*step:n;
       h[key]=move(h[key],clip(target,key==='throttle'?0:-1,1),DT*(key==='throttle'?.6:1.6));
     }
     h.gear=!!aim.gear;h.brake=+!!aim.brake;
   }
   if(wrong&&stage==='sweep'&&a.left<180&&a.left>=180-Math.abs(wrong))h.roll=Math.sign(wrong)*.3;
   if(negative&&stage==='sweep')h.roll=h.pitch=0;
   rig?.observeGuide20?.(j,a);
   c.controls(h);city.step(c,h,1);
   elapsed=s.t;
 }
 const summary={surface,negative,lead,delay,step,wait,wind,plain,wrong,keys,phase:stage,fail:j.fail,finished:j.finished,interventions:guardTicks,changes,elapsed,
   minSpeed:rnd(min),slow,peak:rnd(peak),maxSpin:rnd(maxSpin),fuel:rnd(s.prop),armed:c.guard.on,saves:c.guard.saves,takes:city.takes,
   crash:s.crashed,risk:city.avoid?.id,hit:city.hit?.id,deck:d.onDeck,pad:d.tdPad+1,sink:rnd(d.tdSink),drift:rnd(d.tdDrift),offset:rnd(d.tdOff),verdict:d.tdVerdict,touch:d.tdT,hash:c.hash(),transitions:j.transitions};
 console.log(JSON.stringify(summary));return {summary,rows,joins};
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)){
 const opt={};
 for(const v of process.argv.slice(2)){const [k,x]=v.slice(2).split('=');opt[k]=x===undefined?true:k==='json'?x:+x;}
 const report=await run(opt);
 if(opt.json)writeFileSync(opt.json,JSON.stringify(report),{flag:'wx'});
 const s=report.summary;
 if(!opt.negative)assert(s.finished&&!s.crash&&s.pad===2&&s.verdict===1&&s.deck===1&&!s.takes&&!s.saves&&s.minSpeed>15&&!s.slow);
 else assert(!s.finished && s.transitions.some(t=>t.phase==='sweep') && (s.fail||s.crash||s.takes||s.saves));
 console.log('PASS pilot route check');
}
