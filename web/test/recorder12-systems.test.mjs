// CPU-only observations, including a deterministic open-Ring motion fixture.
// No model calls, controls, storage permissions or graphics are needed.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Script} from 'node:vm';
import {existsSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {DT,SAS} from '../src/core.js';
import {start as sceneStart,vessel,built} from './city-guard-flight.mjs';
import {SCENE,handsFor} from '../src/scenes-cards.js';
import {expand08,fields08,jsonLines08} from '../src/flight-tape08.js';
import {FlightStore08} from '../src/flight-store08.js';
import {recordedFilm08} from '../src/recorded-view08.js';
import {Recorder} from '../src/cinema.js';
import {decodeArrival} from '../src/arrival-track.js';
import {ArrivalClock} from '../src/arrival-playback.js';
import {reviewHTML} from '../src/box-review08.js';
import {hasSystems12,systemsAt12,systemsFields12} from '../src/recorder12-systems.js';
import {ACTION12,EQUIPMENT12} from '../src/systems12.js';

const start=65000;
const array=(size,f)=>Array.from({length:size},(_,i)=>f(i));
const sample=()=>({
  schema:1,tick:start,feed:[279.76543210987,280],battery:.98765432101234,amps:[60,71],tie:false,shed:false,
  fault:0,load:36.68,authority:1,gear:false,override:false,sensors:[true,true],source:[.88,.93],ground:false,
  control:1,inhibit:0,cooling:1,displays:[true,true],online:[true,true],tieW:0,groundW:0,batteryW:0,
  tieOpen:false,heater:true,groundRequested:false,pumpUs:0,switches:0,command:0,serial:0,denied:0,events:0,
  lostKg:0,maxSkinK:311,maxDamage:0,sourceW:[16800,19880],sourceK:[315,322],started:start,bias:0,
  legs:array(3,i=>({pos:0,locked:false,state:0,q:10000+i,force:0,strain:.01*i,valid:true,
    door:0,inner:0,doorLost:false,hinge:-100+i,reason:0,motorK:302+i,watts:0,heatSet:0})),
  heat:array(8,i=>304+i),hurt:array(8,()=>0),equipment:array(8,i=>288+i),flux:array(8,i=>20000+i)
});
function fixture({enabled=true,visual=true,mode='300'}={}){
  const s={auto:0,phase:6,gear:0,crashed:0,prop:3000,throttle:.4,alpha:2.5,
    ringRefE:1,ringRefN:0,ringRefU:0,ringAxE:0,ringAxN:1,ringAxU:0,
    ringE:5200000,ringN:1600000,ringU:-4500000,ringRange:4970,qw:1,qx:0,qy:0,qz:0};
  const core={s,systems:enabled?sample():null,blocks:[],m:{HEAPF64:[]},guard:{on:1,saves:0},
    deck:{vertical:0,along:30,across:0,height:30,onDeck:0,nozzle:0,tdPad:1,tdOff:0,tdSink:.2,tdVerdict:0},
    ringAir:{open:1,inside:1,airspeed:30,sigma:.6,qbar:1000,pressure:60000},
    craft:{},boom:{sound:333,mach:.1}};
  const ctx={core,input:{hands:{gear:false}},recordVisuals:visual};
  const box=new FlightStore08(ctx,{mode,storage:()=>Promise.reject(Error('Offline'))});
  const draw=(i,drift=0)=>{
    const angle=i*30*DT/4970;
    s.siteE=s.ringE+4970*Math.sin(angle);s.siteN=s.ringN;s.siteU=s.ringU+4970*Math.cos(angle);
    s.t=(start+i)*DT;
    if(core.systems)core.systems.tick=start+i+drift;
    if(box.tape.count)box.tape.after(core);else box.tape.before(core);
  };
  return {core,s,ctx,box,draw,o:core.systems};
}

function incident(){
  const f=fixture(),{draw,o,s,box}=f;
  draw(0);
  o.command=ACTION12.tripL;o.serial=1;o.fault=1;o.online[0]=false;o.tie=true;o.sourceW[0]=0;
  o.events=1|16;o.feed[0]=271.8;o.tieW=19000;draw(1);
  o.gear=true;s.gear=1;o.inhibit=1;o.events=0;o.legs[1].state=1;draw(2);
  o.override=true;o.inhibit=0;o.command=ACTION12.override;o.serial++;
  Object.assign(o.legs[1],{state:7,pos:.33,door:.61,inner:.78});draw(3);
  o.legs[1].state=2;o.legs[1].watts=6500;draw(4);
  Object.assign(o.legs[1],{state:4,q:45502,reason:1,hinge:2764,strain:.8495});draw(5);
  o.hurt[2]=.0001;o.heat[2]=o.maxSkinK=1084.25;o.equipment[2]=402;draw(6);
  o.sensors[1]=false;o.legs[1].valid=false;o.displays[0]=false;o.control=.5;
  o.fault|=64|2048;o.authority=.25;o.bias=-.73;o.heat[2]=900;draw(7);
  o.command=ACTION12.resetGear;o.serial++;o.denied=ACTION12.resetGear;o.events=16384;
  o.legs[1].state=5;o.legs[1].doorLost=true;o.lostKg=189;draw(8);
  o.events=0;draw(9);box.tape.impact({object:'Deck'});
  return {...f,clip:box.tape.snapshot('Impact')};
}
test('v1 numeric suffix round-trips the complete observation without changing the previous 110 columns',()=>{
  const a=fixture(),b=fixture({enabled:false});
  for(let i=0;i<4;i++){a.draw(i);b.draw(i);}
  const clip=a.box.tape.snapshot(),old=b.box.tape.snapshot();
  assert.equal(clip.version,1);assert.equal(clip.systems.version,1);
  assert.equal(clip.systems.provider,EQUIPMENT12);
  assert.deepEqual(clip.fields,[...fields08,...systemsFields12]);
  assert.equal(new Set(clip.fields).size,clip.fields.length);
  assert.equal(old.fields.length,110);assert(!('systems' in old));
  assert.equal(systemsAt12(old,old.last),null);
  for(let i=0;i<4;i++){
    assert.deepEqual(clip.samples.slice(i*clip.fields.length,i*clip.fields.length+110),
      old.samples.slice(i*110,(i+1)*110));
  }
  const expanded=expand08(clip),truth=structuredClone(a.o);
  a.o.heat.fill(0);a.o.legs[0].state=6;a.o.feed[0]=0;
  for(const src of [clip,expanded,structuredClone(clip)]){
    assert(hasSystems12(src));
    const result=systemsAt12(src,src.last);
    assert.deepEqual(result,truth);
    result.legs[1].door=1;result.heat.fill(NaN);
    assert.deepEqual(systemsAt12(src,src.last),truth);
    for(const t of [src.last+1,src.first-1,NaN,src.first+.5])assert.equal(systemsAt12(src,t),null);
  }
  const classic=expand08(old);
  assert(!('systems' in unpack(reviewHTML(classic))));
  assert(!('systems' in JSON.parse(jsonLines08(classic).split('\n')[0])));
  assert(!classic.events.some(e=>e.type==='Systems'));
  const movie=recordedFilm08(old,a.core);assert.equal(movie.read(0,movie.scratch()).systems,undefined);
});

test('command, inhibition, supply, lock, sensor, jam, separation and heat are independent transitions',()=>{
  const {clip,s,box}=incident();
  const find=(i,type,re)=>clip.events.some(e=>e.tick===start+i&&e.type===type&&re.test(e.detail));
  assert(find(1,'Power',/Left trip/));assert(find(1,'Power',/tie closed/));
  assert(find(2,'Gear command',/Extend/));assert(find(2,'Gear limit',/Dynamic pressure/));
  assert(find(3,'Gear travel',/No power/));assert(find(4,'Gear travel',/Stalled/));
  assert.equal(clip.events.find(e=>e.type==='Gear damage').tick,start+5);
  assert(find(5,'Gear damage',/Left.*Jammed.*Air load.*45.50 kPa.*2764/));
  assert(find(6,'Heat damage',/Dorsal.*1084/));
  assert(find(7,'Sensor',/Right channel invalid/));assert(find(7,'Display',/Left display unpowered/));
  assert(find(7,'Limit',/Thrust authority limited.*25.0%/));
  assert(find(8,'Gear damage',/Left.*Separated/));assert(find(8,'Gear damage',/door separated/));
  assert(find(8,'Switch',/Reset gear motors.*denied/));
  assert.equal(clip.events.filter(e=>e.type==='Switch').length,3);
  assert.equal(clip.events.at(-1).type,'Impact');
  assert.equal(box.tape.bookmark(),'Impact already captured');
  const events=structuredClone(clip.events);
  s.t+=DT;box.tape.after(box.ctx.core);
  assert.deepEqual(box.tape.snapshot().events,events);
  const f=fixture();f.draw(0);f.o.legs[0].locked=true;f.draw(1);
  assert(f.box.tape.snapshot().events.some(e=>e.type==='Gear lock'&&e.detail==='Nose downlock engaged'));
});

test('missing or unfamiliar equipment is never reconstructed from a live aircraft',()=>{
  const {box,draw,o,core}=fixture();draw(0);draw(1,-1);o.legs[1].state=3;draw(2);
  const b=box.tape.snapshot(),report=expand08(b);
  assert.equal(systemsAt12(b,start+1),null);
  assert(report.rows[1].slice(110).every(x=>x===null));
  assert(!b.events.some(e=>e.type==='Gear damage'),'no invented transition across a gap');
  const film=recordedFilm08(b,core);
  assert.equal(film.read(DT,film.scratch()).systems,null);
  for(const change of [{version:2},{schema:9},{provider:'future'}]){
    const bad={...b,systems:{...b.systems,...change}};
    assert.equal(systemsAt12(bad,start),null);
    assert.equal(unpack(reviewHTML(expand08(bad))).systems,undefined);
    assert.equal(decodeArrival(bad).read(0).systems,undefined);
  }
  const data=b.samples.slice();data[b.fields.indexOf('sysNosePos')]=12;
  assert.equal(decodeArrival({...b,samples:data}).read(0).systems,null);
});

test('the 50 Hz observation wins between movie marks, including reverse seeks and terminal faults',()=>{
  const {clip,core}=incident();
  const film=recordedFilm08(clip,core),arrival=decodeArrival(clip);
  const scratch=film.scratch();
  assert(film&&arrival);
  const poses=[0,3,4,5,7,8,9].map(i=>[i,systemsAt12(clip,start+i)]);
  const pose=({pos,door,inner,locked,valid,state,doorLost,reason})=>({pos,door,inner,locked,valid,state,doorLost,reason});
  clip.samples.fill(0);core.systems.legs[1].state=0;
  for(const [i,e] of poses.reverse()){
    for(const sample of [film.read(i*DT,scratch),arrival.read(i*DT)]){
      assert.equal(sample.systems.tick,start+i);
      assert.deepEqual(sample.systems.legs,e.legs.map(pose));
      for(const k of ['bias','inhibit','feed','heat','hurt'])assert.deepEqual(sample.systems[k],e[k],k);
      sample.systems.legs[1].state=1;
      sample.systems.feed[0]=0;sample.systems.heat.fill(0);sample.systems.hurt.fill(1);
    }
  }
  assert.equal(film.read(4.99*DT,scratch).systems.legs[1].state,2);
  assert.equal(arrival.read(5*DT).systems.legs[1].state,4);
  assert.equal(arrival.read(6*DT).systems.heat[2],1084.25);
  assert.equal(film.read(7*DT,scratch).s.equipment12.bias,-.73);
  assert.equal(arrival.read(7.99*DT).systems.legs[1].doorLost,false);
  assert.equal(film.read(film.duration,scratch).systems.legs[1].doorLost,true);
  const clock=new ArrivalClock();
  clock.select(arrival);clock.scrub(arrival.duration);
  assert.equal(clock.pose.systems.tick,arrival.last);
});

test('Flight Film accounts for its pose copy within budget and does not alter live readouts',()=>{
  const {core,draw,o}=fixture({visual:false}),budget=65536;
  const recorder=new Recorder(core,budget),seen=new Set();
  for(let i=0;i<500;i++){
    o.legs[2].pos=i/500;o.feed[1]=275+i/500;o.heat[7]=310+i;o.hurt[4]=i/500;o.bias=-i/500;draw(i);
    recorder.keep(core,{}, {force:true});seen.add(recorder.last.data);
  }
  assert(seen.size*recorder.width*8<=budget);
  const film=recorder.film(),scratch=film.scratch(),before=structuredClone(o);
  for(const m of film.marks){
    const result=film.read(m.at,scratch).systems;
    assert.equal(result.tick,Math.round(m.t/DT));
    assert.equal(result.legs[2].pos,(result.tick-start)/500);
    assert.equal(result.heat[7],310+result.tick-start);
    assert.equal(result.hurt[4],(result.tick-start)/500);
    assert.equal(result.feed[1],275+(result.tick-start)/500);
    assert.equal(result.bias,-(result.tick-start)/500);
  }
  assert.deepEqual(o,before);
});

test('five-minute ring wrap, shrinking, expanding, on-foot pin, bookmark limits, off and reset',async t=>{
  const {core,box,o,draw,s}=fixture({visual:false});
  for(let i=0;i<=15062;i++){
    o.legs[0].pos=i/16000;o.feed[0]=i/101;draw(i);
  }
  const long=box.tape.snapshot();
  assert.equal(long.last-long.first,15000);
  assert.equal(long.samples.byteLength,15001*long.fields.length*8);
  assert.equal(systemsAt12(long,long.first).feed[0],62/101);
  assert.equal(systemsAt12(long,long.last).legs[0].pos,15062/16000);
  assert.equal(decodeArrival(long).duration,300);
  box.configure('30',false);const brief=box.tape.snapshot();
  assert.equal(brief.last-brief.first,1500);
  assert.equal(systemsAt12(brief,brief.first).feed[0],13562/101);
  box.configure('300',false);draw(15063);
  assert.deepEqual(systemsAt12(box.tape.snapshot(),start+15063),o);
  core.deck.onDeck=1;s.throttle=0;draw(15064);
  const pinned=box.pinArrival();
  assert.equal(pinned.read(0).systems.legs[0].pos,13562/16000);
  o.legs[0].pos=.99;
  for(let i=0;i<3;i++){draw(15065+i);box.bookmark();await box.requests;}
  assert.equal(pinned.read(pinned.duration).systems.legs[0].pos,15062/16000);
  assert.equal(box.list().length,2);
  for(const row of box.list()){
    assert.equal(row.systemsVersion,1);const clip=await box.get(row.id);
    assert.equal(row.bytes,clip.samples.byteLength+clip.motion.data.byteLength);
    assert.equal(systemsAt12(clip,clip.last).legs[0].pos,.99);
  }
  box.configure('off',false);assert.equal(box.arrival,null);assert.equal(core.recorder,null);
  box.configure('300',false);core.systems=null;draw(0);
  assert(!hasSystems12(box.tape.snapshot()));
  t.diagnostic(long.fields.length+' fields · '+long.samples.byteLength+' bytes for five minutes of numeric samples');
});

test('marker rollover protects landing and damage evidence and never removes a tick reading',()=>{
  const {draw,o,box,core}=fixture({visual:false});
  draw(0);o.legs[0].state=3;o.legs[0].reason=1;draw(1);
  core.deck.onDeck=1;
  for(let i=2;i<4700;i++){o.tie=!o.tie;draw(i);}
  const b=box.tape.snapshot();
  assert(b.events.length<=4096&&b.systems.trimmedThrough>start);
  assert(b.events.some(e=>e.type==='Touchdown'&&e.tick===start+2));
  assert(b.events.some(e=>e.type==='Gear damage'&&e.tick===start+1));
  assert.equal(b.events.filter(e=>e.type==='Mode').length,1,'absent attitude hold stays absent');
  for(const i of [1,2,3,4,50,495,4699])assert.equal(systemsAt12(b,start+i).tie,i%2===0);
  const tail=box.tape.snapshot('Review',30);
  assert(!('trimmedThrough' in tail.systems));
  assert(tail.events.every(e=>e.tick>=tail.first));
  box.configure('300',false);
  const again=box.tape.snapshot();
  assert.deepEqual(again.systems,b.systems);
  assert.deepEqual(again.samples,b.samples);
  const report=unpack(reviewHTML(expand08(again)));
  assert.equal(report.systems.trimmedThrough,b.systems.trimmedThrough);
});

test('an egress pin made directly from a wrapped tape retains exact historical gear, including startup damage',()=>{
  const {draw,o,box,s,core}=fixture({visual:false,mode:'30'});
  o.legs[1].state=3;o.legs[1].reason=3;
  for(let i=0;i<=2300;i++){
    o.legs[1].pos=i/2400;
    if(i===2300){s.throttle=0;core.deck.onDeck=1;}
    draw(i);
  }
  const pin=box.pinArrival();
  assert.equal(pin.first,start+800);
  assert.equal(pin.read(0).systems.legs[1].reason,3);
  assert.equal(pin.read(0).systems.legs[1].pos,800/2400);
  assert.equal(pin.read(15).systems.legs[1].pos,1550/2400);
  assert.equal(pin.read(30).systems.legs[1].pos,2300/2400);
  box.tape.buf.fill(0);
  assert.equal(pin.read(15).systems.legs[1].pos,1550/2400);
});

test('snapshot headers, movie layout, events and sample buffers are detached from the live recorder',()=>{
  const {draw,box}=fixture();draw(0);draw(1);draw(2);
  const a=box.tape.snapshot(),b=structuredClone(a);
  a.samples.fill(0);a.motion.data.fill(0);a.movie.data.fill(0);a.movie.parts[0].names.fill('');
  a.fields.fill('');a.owners.fill('');a.systems.zones.fill('');a.events[0].detail='changed';
  const unchanged=box.tape.snapshot();
  for(const key of ['samples','motion','movie','fields','owners','systems','events'])
    assert.deepEqual(unchanged[key],b[key],key);
});

const unpack=html=>JSON.parse(html.split('id="recording">')[1].split('</script>')[0]);
test('HTML and JSONL carry the same evidence, labels and row order with no simulator handles',()=>{
  const {clip}=incident(),expanded=expand08(clip);
  expanded.systems.secret='private';expanded.systems.zones[2]='</script><img>';
  const original=structuredClone(expanded),html=reviewHTML(expanded),report=unpack(html);
  new Script(html.split('<script>')[1].split('</script>')[0]);
  const [header,...lines]=jsonLines08(expanded).trim().split('\n').map(line=>JSON.parse(line));
  assert.deepEqual(header.fields,report.fields);assert.deepEqual(header.systems,report.systems);
  assert.equal(header.systems.secret,undefined);assert.equal(header.systems.zones[2],'Dorsal');
  assert(!html.includes('<img>'));
  assert.deepEqual(lines.filter(e=>e.kind==='tick').map(e=>e.values),report.rows);
  assert.deepEqual(lines.filter(e=>e.kind==='event').map(({kind,...e})=>e),report.events);
  assert.deepEqual(systemsAt12(report,start+8),systemsAt12(clip,start+8));
  assert.deepEqual(expanded,original);
  assert.doesNotMatch(html,/postMessage|window\.parent|innerHTML|\bfetch\(|localStorage|indexedDB|XMLHttpRequest/);
});

test('very small limits and residual travel are never labeled fully available or zero',()=>{
  const {draw,o,box}=fixture();draw(0);
  o.authority=.9998586637906435;
  o.legs[2].state=4;o.legs[2].pos=.000001;
  draw(1);
  assert(box.tape.events.some(e=>e.type==='Limit'&&e.detail.includes('>99.9%')));
  assert(box.tape.events.some(e=>e.type==='Gear damage'&&e.detail.includes('<0.1%')));
});

test('both built engines retain a real source trip, transfer, short and denied reset with identical flight and systems hashes',
  {skip:!existsSync(built)&&'Build the two flight modules for this integration check'},async()=>{
  const runs=[];
  for(const path of [built,resolve(dirname(built),'orbit_core_plain.js')]){
    const core=await vessel(path);
    const fly=record=>{
      core.recorder=null;
      sceneStart(core,SCENE.floor,1,0);
      assert(core.equip());
      const hands=handsFor(core.s,core.deck,SAS);
      const box=new FlightStore08({core,input:{hands},recordVisuals:true},
        {mode:record?'30':'off',storage:()=>Promise.reject(Error('Offline'))});
      const first=core.systems.tick;
      const hash=()=>[core.hash(),core.m._oc_systems_hash()>>>0];
      for(let i=0;i<75;i++){
        if(i===5)hands.gear=true;
        if(i===10)assert(core.equipmentAction('tripL'));
        if(i===23)assert(core.equipmentAction('pulse'));
        if(i===40)assert(core.equipmentAction('shortR'));
        if(i===42)assert.equal(core.equipmentAction('resetR'),false);
        core.controls(hands);core.step(1);
      }
      const before=hash();
      if(!record)return before;
      const clip=box.tape.snapshot('Bookmark'),at=i=>systemsAt12(clip,first+i);
      assert.deepEqual(at(75),core.systems);
      assert(at(11).fault&1);assert(at(20).tie);
      assert(at(41).fault&8);assert(!at(41).tie);
      assert(at(43).denied&ACTION12.resetR);
      assert(clip.events.some(e=>e.type==='Switch'&&e.tick===first+43&&e.detail.includes('denied')));
      const movie=recordedFilm08(clip,core),track=decodeArrival(clip);
      assert.equal(movie.read(41*DT,movie.scratch()).systems.legs[0].state,at(41).legs[0].state);
      assert.equal(track.read(41*DT).systems.legs[0].pos,at(41).legs[0].pos);
      const report=unpack(reviewHTML(expand08(clip)));
      assert.deepEqual(systemsAt12(report,first+43),at(43));
      assert.deepEqual(hash(),before);
      return before;
    };
    const control=fly(false);
    assert.deepEqual(fly(true),control);
    runs.push(control);
  }
  assert.deepEqual(runs[0],runs[1]);
});

test('a real overspeed deployment keeps the exact door, bend, jam and separation sequence in both engines',
  {skip:!existsSync(built)&&'Build both flight modules for this integration check'},async()=>{
  const traces=[];
  for(const path of [built,resolve(dirname(built),'orbit_core_plain.js')]){
    const core=await vessel(path);
    sceneStart(core,SCENE.aerobatics,1,0);
    assert(core.equip());
    const hands={...handsFor(core.s,core.deck,SAS),throttle:1,gear:false};
    const box=new FlightStore08({core,input:{hands},recordVisuals:true},
      {mode:'30',storage:()=>Promise.reject(Error('Offline'))});
    for(let i=0;i<550&&!core.s.crashed;i++){
      if(i===350)hands.gear=true;
      if(i===390)assert(core.equipmentAction('override'));
      core.controls(hands);core.step(1);
    }
    const hash=core.hash(),systemsHash=core.m._oc_systems_hash();
    const clip=box.tape.snapshot('Bookmark'),film=recordedFilm08(clip,core);
    const damage=clip.events.filter(e=>e.type==='Gear damage');
    for(const stage of ['door separated','Bent','Jammed','Separated'])
      assert(damage.some(e=>e.detail.includes(stage)),stage);
    const trace=[];
    for(const {tick} of damage){
      const truth=systemsAt12(clip,tick),pose=film.read((tick-clip.first)*DT,film.scratch()).systems;
      assert.equal(pose.tick,tick);
      for(const [i,leg] of truth.legs.entries()){
        assert.equal(pose.legs[i].state,leg.state);
        assert.equal(pose.legs[i].doorLost,leg.doorLost);
        assert.equal(pose.legs[i].pos,leg.pos);
        if(leg.state===5)assert.equal(leg.reason,1,'air load');
      }
      trace.push([tick,pose.legs.map(l=>[l.state,l.doorLost,l.reason])]);
    }
    traces.push(trace);
    assert.equal(core.hash(),hash);assert.equal(core.m._oc_systems_hash(),systemsHash);
  }
  assert.deepEqual(traces[0],traces[1]);
});
