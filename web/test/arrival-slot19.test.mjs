// Web 19 · A predicted arrival, observed pavement use and hull contact
// are separate events on the same flight clock. No renderer required. MIT.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AUTO,DT} from '../src/core.js';
import {RE} from '../src/frames.js';
import {AirportTraffic15} from '../src/airport-traffic15.js';
import {field15,projected15} from '../src/airport-traffic15-route.js';
import {Traffic15} from '../src/traffic15.js';
import {makeAirspace} from '../src/airspace.js';

const field=field15('17C');
function own(along,height,right=0,flags={}){
  const siteE=field.e+along*field.sin+right*field.cos;
  const siteN=field.n+along*field.cos-right*field.sin;
  return {siteE,siteN,siteU:height-(siteE**2+siteN**2)/(2*RE),...flags};
}
const far=own(-110000,24000,0,{auto:AUTO.return,tas:850});
const request=own(-65000,12000,8000,{auto:AUTO.return,tas:360});
const jet=rows=>rows.find(a=>a.id===1510);
const log=airport=>airport.events(64).filter(e=>e.id===1510);
const local=a=>projected15(field,{siteE:a.e,siteN:a.n,siteU:a.h});
const half=(90-field.heading)*Math.PI/360;
const gearDown={qw:0,qx:Math.cos(half),qy:Math.sin(half),qz:0,gear:1,auto:AUTO.return};
const glide=along=>18-along*Math.tan(Math.PI/60); // core/return.cpp · glidePath

test('17C and 35C share a predicted arrival without reporting occupied pavement or closing parallels',()=>{
  const a=new AirportTraffic15(),b=new AirportTraffic15();
  a.sample(0,far);
  assert.equal(a.runwayStatus().arrivalSlot,false);
  a.sample(1,request);
  const s=a.runwayStatus();
  assert.equal(s.arrivalSlot,true);
  assert.equal(s.blocked,true);
  assert.equal(s.player,false);
  assert.equal(s.occupied,false);
  assert.equal(s.traffic,null);
  assert.deepEqual(a.runwayStatus('35C'),s);
  const bodies=a.sample(215),control=b.sample(215,far);
  assert.equal(jet(bodies).phase,'holding');
  assert.equal(jet(control).phase,'rollout');
  const other=rows=>rows.filter(r=>r.runway!=='17C');
  assert.deepEqual(other(bodies),other(control));
  for(const id of ['17L','17R','18L','18R'])assert.deepEqual(a.runwayStatus(id),b.runwayStatus(id));
});

test('a reservation wins on the movement tick after readback, for both landing and departure',()=>{
  // The first 17C entry from the hold line falls between 50 Hz samples.
  for(const [t,phase] of [[84,'holding'],[560.14,'hold']]){
    const a=new AirportTraffic15();
    assert.equal(jet(a.sample(t-DT,far)).clearance,'Acknowledged');
    const prior=a.runwayStatus(),journal=a.events(64);
    const forecast=a.preview(t,request);
    assert.equal(jet(forecast).phase,phase);
    assert.deepEqual(a.runwayStatus(),prior);
    assert.deepEqual(a.events(64),journal);
    assert.deepEqual(a.sample(t,request),forecast);
    assert.equal(a.runwayStatus().approach,null);
    assert.equal(a.runwayStatus().traffic,null);
    assert.equal(log(a).at(-1).tick,Math.round(t/DT));
    assert.deepEqual(log(a).slice(-3).map(e=>e.kind),['clearance','readback','hold']);
    assert.match(log(a).at(-1).text,/Cancel clearance/);
  }
});

test('an established approach flies a go-around, but an aircraft already flaring must roll clear',()=>{
  const a=new AirportTraffic15();
  assert.equal(jet(a.sample(84,far)).phase,'final');
  const before=jet(a.preview(205,far)),miss=jet(a.sample(205,request));
  assert.equal(miss.phase,'go-around');
  assert.equal(miss.eta,null);
  for(const k of ['e','n','h','speed','pitch','gear'])assert.equal(miss[k],before[k]);
  assert.equal(a.runwayStatus().occupied,false);
  assert.match(log(a).at(-1).text,/17C reserved/);
  assert.ok(jet(a.sample(215)).agl>miss.agl);
  a.reset();
  const eta=jet(a.sample(84,far)).eta;
  assert.equal(jet(a.sample(210,request)).phase,'flare');
  assert.equal(a.runwayStatus().touchdown,eta);
  assert.equal(jet(a.sample(eta)).phase,'rollout');
  assert.equal(a.runwayStatus().traffic,1510);
  assert.equal(a.runwayStatus().player,false);
  assert.equal(a.runwayStatus().arrivalSlot,true);
  assert.equal(jet(a.sample(300)).phase,'taxi');
  assert.equal(a.runwayStatus().occupied,false);
  assert.equal(jet(a.sample(600)).phase,'hold');
});

test('the base turn and a full holding circuit clear the protected three-degree glide path',t=>{
  const a=new AirportTraffic15();
  let minimum=Infinity;
  // Compare against the entire line, independent of the relative timing
  // of the two flights. The tangent at 8.23 km is not the closest point.
  for(let i=0;i<=1250;i++){
    const row=jet(a.sample(i/5,request));
    assert.equal(row.phase,i<420?'base':'holding');
    const p=local(row);
    const vertical=(p.height-glide(p.along))*Math.cos(Math.PI/60);
    minimum=Math.min(minimum,Math.hypot(p.right,vertical));
  }
  t.diagnostic('Minimum centreline separation '+minimum.toFixed(2)+' m');
  assert.ok(minimum>100);

  // Cross the first tangent simultaneously, with real collision probes.
  const traffic=new Traffic15();
  const world=makeAirspace({flat:true,landscape:false,sites:[],traffic:traffic.airportTracks});
  traffic.airportStep(0,request);
  let prev=null;
  for(let k=-50;k<=50;k++){
    const along=-8230+104*k*DT;
    const s=own(along,glide(along),0,{...gearDown,tas:104,t:84+k*DT});
    const p=[s.siteE,s.siteN,s.siteU];
    assert.equal(world.contact({s},p,prev),null);
    prev=p;
  }
  assert.ok(world.tracked>0);
  assert.equal(jet(traffic.air).phase,'holding');
});

test('a cleared jet leaves the elevated hold smoothly and joins the normal slope before flare',()=>{
  const a=new AirportTraffic15();
  a.sample(84,request);
  a.sample(120,far);
  let prior=jet(a.sample(245.8));
  assert.equal(prior.phase,'holding');
  for(let i=1;i<=500;i++){
    const row=jet(a.sample(245.8+i/5));
    assert.equal(row.phase,'final');
    assert.ok(row.vz<=0&&row.vz> -8);
    assert.ok(Math.abs(row.agl-prior.agl-.1*(row.vz+prior.vz))<.01);
    prior=row;
  }
  const q=local(prior);
  assert.ok(Math.abs(q.height-(glide(q.along)+.24))<.01); // airliner crosses at 50 ft
  assert.ok(Math.abs(prior.vz+prior.speed*Math.tan(Math.PI/60))<.001);
});

test('manual takeover retains an approach locally, while a diversion, crash or landing ends the request',()=>{
  const a=new AirportTraffic15();
  const slot=(t,p)=>{a.sample(t,p);return a.runwayStatus().arrivalSlot;};
  assert.equal(slot(0,own(-60000,27500,0,{auto:AUTO.return})),false);
  assert.equal(slot(1,request),true);
  assert.equal(slot(2,own(-39000,4500,3200,{auto:AUTO.off,tas:220})),true);
  assert.equal(slot(3,own(-52000,4500,3200,{auto:AUTO.off,tas:220})),false);
  assert.equal(slot(4,own(-14000,900,300,{tas:100})),false);
  assert.equal(slot(5,own(-14000,900,30,{tas:30})),false);
  assert.equal(slot(6,own(-14000,900,30,{tas:100})),true);
  for(const flag of ['crashed','onGround']){
    a.reset();
    assert.equal(slot(6,request),true);
    assert.equal(slot(7,own(800,3,0,{auto:AUTO.return,[flag]:1})),false);
    assert.equal(a.runwayStatus().player,true);
    assert.equal(a.runwayStatus().blocked,true);
    assert.equal(slot(8,own(800,3,200,{auto:AUTO.return,[flag]:1})),false);
    assert.equal(a.runwayStatus().player,false);
  }
});

test('a rejected departure can taxi to an exit under the reservation without launching again',()=>{
  const a=new AirportTraffic15();
  a.sample(0,far);
  const obstruction=own(1550,3,0,{onGround:1});
  assert.equal(jet(a.sample(610,obstruction)).phase,'braking');
  assert.equal(jet(a.sample(623,obstruction)).phase,'stopped');
  a.sample(630,request);
  assert.equal(a.runwayStatus().stopped,1510);
  assert.equal(jet(a.sample(660-DT)).phase,'stopped');
  assert.equal(jet(a.sample(665)).phase,'taxi');
  assert.equal(a.runwayStatus().traffic,1510);
  assert.match(log(a).at(-1).text,/Taxi to exit/);
  a.sample(900);
  assert.equal(log(a).at(-1).kind,'vacated');
  assert.equal(a.runwayStatus().occupied,false);
  assert.equal(a.runwayStatus().arrivalSlot,true);
});

test('a second rejection past the exit leaves a real obstruction until the return diverts',()=>{
  const a=new AirportTraffic15(),obstacle=own(3300,3,0,{onGround:1});
  a.sample(0,far);
  assert.equal(jet(a.sample(630,obstacle)).phase,'braking');
  assert.equal(jet(a.sample(650,far)).phase,'stopped');
  assert.equal(jet(a.sample(700,far)).phase,'roll');
  assert.equal(jet(a.sample(702,obstacle)).phase,'braking');
  const stopped=jet(a.sample(719,obstacle));
  assert.ok(local(stopped).along>1860);
  a.sample(720,request);
  assert.deepEqual(jet(a.sample(790)),stopped);
  const s=a.runwayStatus();
  assert.equal(s.arrivalSlot,true);
  assert.equal(s.player,false);
  assert.equal(s.stopped,1510);
  assert.equal(s.traffic,1510);
  assert.equal(s.occupied,true);
  assert.equal(log(a).at(-1).kind,'stopped');
  a.sample(800,far);
  assert.equal(jet(a.sample(815)).phase,'roll');
  assert.match(log(a).at(-1).text,/Resuming departure/);
});

test('coarse observations, intervening previews and a rewind preserve arrival ordering',()=>{
  const batch=new AirportTraffic15(),ticks=new AirportTraffic15();
  const first=78/DT,last=88/DT,change=83/DT;
  for(let i=first;i<=last;i++){
    const p=i<change?far:request;
    ticks.sample(i*DT,p);
    if(i===first||i===change||i===last){
      batch.preview((i+300)*DT,p);
      batch.sample(i*DT,p);
    }
  }
  assert.deepEqual(batch.events(64),ticks.events(64));
  assert.deepEqual(batch.runwayStatus(),ticks.runwayStatus());
  assert.deepEqual(batch.sample(215),ticks.sample(215));
  assert.equal(jet(batch.sample(84,far)).phase,'final');
  assert.equal(batch.runwayStatus().arrivalSlot,false);
});

test('the lunar return conflict is prevented before line-up, with live aircraft contacts still enabled',()=>{
  // Same airport clock as the observed collision. The last four poses are
  // a synthetic, gear-down 100 m/s centreline sweep through its location.
  // The late case first reports the return after the jet has begun rolling.
  const at=511528.12;
  for(const early of [false,true]){
    const traffic=new Traffic15(),a=traffic.airport;
    const world=makeAirspace({flat:true,landscape:false,sites:[],traffic:traffic.airportTracks});
    traffic.airportStep(508607.56,far);
    traffic.airportStep(511250,early?request:far);
    let prev=null,hit;
    for(let k=-3;k<=0;k++){
      const s=own(93+2*k,13.05-.1*k,0,{...gearDown,t:at+k*DT,tas:100});
      const p=[s.siteE,s.siteN,s.siteU];
      hit=world.contact({s},p,prev);
      if(k<0||early)assert.equal(hit,null);
      prev=p;
    }
    assert.ok(world.tracked>0);
    const aircraft=jet(traffic.air);
    assert.equal(a.runwayStatus().player,true);
    if(!early){
      assert.equal(hit?.object,'aircraft');
      assert.ok(hit.fraction>0&&hit.fraction<1);
      assert.equal(aircraft.phase,'roll');
      assert.ok(Math.abs(local(aircraft).along-123.44)<.1);
      assert.equal(a.runwayStatus().traffic,1510);
      continue;
    }
    assert.equal(aircraft.phase,'hold');
    assert.equal(aircraft.speed,0);
    assert.ok(Math.abs(local(aircraft).right)>110);
    assert.equal(a.runwayStatus().traffic,null);
    assert.equal(log(a).at(-1).kind,'hold');
    const stopped=own(1990,3,0,{onGround:1,auto:AUTO.return});
    assert.equal(jet(traffic.airportStep(511565.46,stopped)).phase,'hold');
    assert.equal(a.runwayStatus().arrivalSlot,false);
    assert.equal(a.runwayStatus().player,true);
    const clear=511610;
    traffic.airportStep(clear,own(1990,3,190,{onGround:1}));
    assert.equal(a.runwayStatus().wakeUntil,clear+30);
    assert.equal(jet(a.sample(clear+30-DT)).phase,'hold');
    assert.equal(jet(a.sample(clear+36)).phase,'lineup');
    assert.ok(log(a).at(-1).t>=clear+30);
  }
});
