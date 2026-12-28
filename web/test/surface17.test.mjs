// Independent simultaneous service, shutdown and refuel accounting checks. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {start,vessel} from './city-guard-flight.mjs';
import {mountSurface17,delta17,START17} from '../src/surface17.js';
function close(a,b){assert(Math.abs(a-b)<.00002,a+' vs '+b)}
for(const mode of ['orbit_core','orbit_core_plain']){
 async function startup(n=8){
  const core=await vessel(fileURLToPath(new URL('../../build-web-core/'+mode+'.js',import.meta.url)));
  start(core,n);
  return {core,d:mountSurface17(core)};
 }
 test(mode+' · debit exact accepted mass, no draw while paused or on readbacks',async()=>{
  const {core:c,d}=await startup();
  assert.equal(c.ground17.reason,0);
  const prop=c.s.prop,total=prop+START17;
  assert(d.start(c));assert(!d.start(c));assert.equal(d.setTarget(24000),false);
  for(let i=0;i<10;i++){c.read();d.after(c);}
  close(c.s.prop,prop);
  c.step(50);close(d.pumped,320);close(c.s.prop,prop+320);close(c.s.prop+d.stock,total);
  d.stop(c);c.step(10);close(c.s.prop,prop+320);assert(d.start(c));
  c.step(812);close(c.s.prop,9000);assert(!d.open);
  close(c.s.mass,39000);assert(delta17(c.s.prop)>5000);
  assert(d.setTarget(30000));assert(d.start(c));c.step(2500);
  close(d.stock,0);close(c.s.prop,total);assert(!d.open);assert(!d.start(c));
  close(d.accept('tanker',25000,'T1'),16000);
  close(d.accept('tanker',25000,'T1'),0);
  close(d.accept('cargo',21000,'C1'),6000);
  assert(d.start(c));c.step(2400);close(c.s.prop,30000);close(d.stock,total+16000-30000);
  close(c.s.prop+d.stock,total+d.received);close(c.s.mass,60000);
  assert(!d.open);assert(c.ground17.reason===0);
 });
 test(mode+' · disallow aerial service and reach the parking surface',async()=>{
  const {core:c,d}=await startup(6);assert(!d.start(c));assert.equal(c.m._oc_service17(100),0);
  c.step(3650);assert(c.deck.onDeck&&!c.s.crashed);
  const k=d.touch;
  assert(k&&k.suction>100&&k.fountain>100);
  assert(k.speed<.1);assert(c.ground17.work<100);
  assert(d.peaks.wash>10);
 });
}
