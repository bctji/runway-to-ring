// Record a real systems flight into a portable black box report. No screenshots,
// telemetry injections or alternate animation are used to construct the evidence.
import {ready} from './launch07.mjs';
import {FlightTape08,expand08,jsonLines08} from '../web/src/flight-tape08.js';
import {reviewHTML} from '../web/src/box-review08.js';
import {LevelPass08} from '../web/src/sonic08.js';
import {SCENE,handsFor} from '../web/src/scenes-cards.js';
import {SAS} from '../web/src/core.js';
import {systemsAt12} from '../web/src/recorder12-systems.js';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const [kind,destination]=process.argv.slice(2);
if(!['gear','entry','transfer'].includes(kind)||!destination)throw Error('Use node tools/incident12.mjs gear|entry|transfer <new output base>');
const entry=kind==='entry',pass=kind==='gear';
const {core:c,city}=await ready({law:1});
assert(c.m._oc_scene(entry?SCENE.entry:pass?SCENE.floor:SCENE.approach));
c.m._oc_guard(1);c.read();assert(c.equip(entry?2:pass?1:3));
const h=handsFor(c.s,c.deck,SAS);
if(entry)Object.assign(h,{gear:false,brake:0,throttle:0});
if(pass)Object.assign(h,{gear:false,throttle:1,brake:0});
const ctx={core:c,input:{hands:h},cityGuard:city,recordVisuals:true,sonic:{active:pass}};
const flight=new LevelPass08(),tape=c.recorder=new FlightTape08(ctx,null,entry?60:pass?30:80);
const max=entry?12900:pass?980:3550;
for(let k=0;k<max&&!c.s.crashed&&!city.hit&&!tape.sealed;k++){
  if(pass&&k===800)h.gear=true;
  if(pass&&k===850)assert(c.equipmentAction('override'));
  const command=pass?{...flight.command(c,1),gear:h.gear}:h;
  c.controls(command);
  if(entry)c.step(1);else city.step(c,command,1);
}
const clip=tape.snapshot('Review');
clip.title=entry?'Inverted entry · Heat soak':pass?'Ring pass · Gear override':'Pad 2 · Electrical transfer';
assert(clip.systems);
const after=systemsAt12(clip,clip.last);
if(entry)assert.equal(after.fault&208,208);
else if(pass)assert(after.legs.some(l=>l.state===5)&&clip.events.some(e=>e.type==='Gear damage'));
else assert(after.legs.every(l=>l.locked)&&c.deck.onDeck&&after.tie);
const data=expand08(clip), report=reviewHTML(data);
writeFileSync(resolve(destination+'.html'),report,{flag:'wx'});
writeFileSync(resolve(destination+'.jsonl'),jsonLines08(data),{flag:'wx'});
console.log(kind,'ticks',clip.first,clip.last,'recorded',data.rows.length,'fields',data.fields.length,'events',clip.events.length,'hash',c.hash());
for(const e of clip.events.filter(e=>/Gear damage|Power|Thermal|Sensor|Drive|Heat|Inhibit/.test(e.type)).slice(0,20))console.log(e.tick,e.type,e.detail);
