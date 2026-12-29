// The flight, crew, hand controls and Guard run in Node without any page,
// clock service, controller, network, save device or rendering dependency.
import test from 'node:test';
import assert from 'node:assert/strict';
import {CAP,DRY,EXHAUST,MAX,RM} from '../src/lunar-dynamics19.js';
import {planLunar19,startLunar19,advanceLunar19} from '../src/lunar19.js';
import {footprint22} from '../src/pilot22-ground.js';
import {create22,action22,step22,predict22,describe22,survey22,LIMIT22,H22} from '../src/pilot22.js';

const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,`${a} vs ${b} ±${t}`);
const order=(s,id)=>assert.equal(action22(s,id),true,JSON.stringify(id));
function run(s,seconds=45,input={}) {
  for(let i=0;i<Math.round(10*seconds)&&s.mode==='flying';i++)step22(s,input,.1);
  return s;
}
function balanced(s) {
  near(s.prop+s.spent,s.initialProp,1e-8);
  near(s.mainImpulse+s.jetImpulse,EXHAUST*s.spent,1e-4);
  assert.ok(s.prop>=0&&s.prop<=s.initialProp);
  assert.ok(s.dv<=EXHAUST*Math.log((DRY+s.initialProp)/(DRY+s.prop))+1e-7);
}
function supported(s,radius=.3) {
  assert.equal(s.mode,'landed',JSON.stringify(s.contact));
  assert.equal(s.reason,'');assert.equal(s.onSupport,true);
  assert.equal(s.contact.gear,1);
  assert.ok(s.contact.sink<=LIMIT22.sink&&s.contact.horizontal<=LIMIT22.drift);
  assert.equal(Math.hypot(s.vx,s.vy,s.vz),0);
  assert.equal(s.flow,0);
  assert.ok(Math.hypot(s.x-s.target.x,s.z-s.target.z)<radius);
  const q=footprint22(s);
  for(const wheel of q.wheels)near(wheel.gap,0,1e-6);
  assert.ok(q.clear>0);
  assert.ok(s.compress.every(c=>c>=0&&c<=LIMIT22.spread));
  balanced(s);
}
function accepted(site) {
  const plan=planLunar19({site,route:'land',prop:CAP});
  const f=startLunar19(plan);
  const results=[];
  for(const lead of [32,22,15]){
    // Use the last accepted step, without reading an interpolated pose.
    let current;
    advanceLunar19(f,plan.landingTime-lead-f.at,flight=>{current=structuredClone(flight.s)});
    const branch={...f,s:current,at:current.t};
    const v=advanceLunar19(branch,0);
    assert.equal(v.phase,'descent');
    const d=plan.siteLongitude-v.moonLongitude;
    const r=v.moonAlt+RM,c=Math.cos(d),w=Math.sin(d);
    const pitch=v.heading-(Math.atan2(v.y-v.my,v.x-v.mx)-Math.PI/2+d);
    results.push({site,x:r*w,y:r*c-RM,z:0,vx:v.moonRadial*w-v.groundSpeed*c,
      vy:v.moonRadial*c+v.groundSpeed*w,vz:0,pitch,nozzle:v.nozzle,throttle:v.throttle,
      prop:v.prop,gear:v.gear,lead:plan.landingTime-current.t});
  }
  return {results,plan};
}

for(const site of ['near','far']){
  test(site+' · the nominal practice state and accepted 19 handovers make contact without Guard',()=>{
    const {results,plan}=accepted(site);
    const v=advanceLunar19(startLunar19(plan),plan.landingTime-32);
    const d=plan.siteLongitude-v.moonLongitude;
    const practice=create22({site,guard:false});
    near(practice.x,(v.moonAlt+RM)*Math.sin(d));near(practice.y,(v.moonAlt+RM)*Math.cos(d)-RM);
    near(practice.vx,v.moonRadial*Math.sin(d)-v.groundSpeed*Math.cos(d));
    near(practice.vy,v.moonRadial*Math.cos(d)+v.groundSpeed*Math.sin(d));
    near(practice.throttle,v.throttle);near(practice.prop,v.prop);
    supported(run(practice));
    for(const [i,point] of results.entries()){
      near(point.lead,[32,22,15][i],.25);
      const s=create22({...point,pilot:'crew',guard:false});
      assert.equal(s.prop,point.prop);assert.equal(s.pitch,point.pitch);
      run(s);
      supported(s,.1);
      assert.ok(!s.taken&&s.contact.sink<.6&&s.contact.horizontal<.1);
      assert.ok(s.spent>40&&s.spent<200);
      assert.ok(s.elapsed%H22>1e-8);
    }
  });

  test(site+' · hand input only from 286 m. Pitch, gimbal and throttle authority until contact',()=>{
    const s=create22({site,pilot:'manual',guard:false});
    const bound=(n,l,h)=>Math.min(h,Math.max(l,n));
    // A repeatable stick driver. No crew, hold, brake, assist or position writes.
    for(let i=0;i<400&&s.mode==='flying';i++){
      const h=s.y-3,d=Math.abs(s.x);
      const down=-Math.min(24,Math.sqrt(2.1*h),.225*h+.35);
      const vx=-Math.sign(s.x)*Math.min(Math.sqrt(1.55*d),.45*d);
      const ax=bound(.90*(vx-s.vx),-1.2,.65);
      const ay=Math.max(.6,1.624+1.25*(down-s.vy));
      const throttle=Math.hypot(ax,ay)*(DRY+s.prop)/MAX;
      const pitch=bound(((h>45 ? .2 : 0)-s.pitch)*2,-1,1);
      const forward=bound((s.pitch+s.nozzle-Math.atan2(ay,ax))/.43,-1,1);
      step22(s,{throttle,pitch,forward},.1);
      assert.equal(s.pilot,'manual');
    }
    supported(s,.25);
    assert.ok(s.contact.sink<.5&&s.contact.horizontal<.25);
    assert.ok(s.jetImpulse>0&&!s.guardProof);
    assert.equal(run(create22({site,pilot:'manual',guard:false}),45,{throttle:0}).mode,'crashed');
  });

  test(site+' · a real survey touchdown, paid launch to hold, retarget and return to the apron',()=>{
    for(let station=1;station<=3;station++){
      const s=create22({site,pilot:'crew',guard:false});
      for(let k=0;k<station;k++)order(s,'next');
      assert.equal(describe22(s).hazard,'');
      supported(run(s));assert.ok(Math.hypot(s.x,s.z)>50);
      assert.ok(Math.max(...s.compress)>.1);
      const first=structuredClone(s.contact);
      const fuel=s.prop;
      order(s,'lift');run(s,15);
      assert.equal(s.phase,'hold');assert.equal(s.mode,'flying');
      assert.ok(!s.onSupport&&s.prop<fuel&&s.spent>100);
      assert.ok(Math.abs(s.vy)<.03&&describe22(s).agl>18);
      assert.deepEqual(s.previousContact,first);
      order(s,'home');order(s,'crew');
      supported(run(s));assert.ok(s.elapsed>first.elapsed+15);
      assert.ok(fuel-s.prop>80);
    }
  });
}

test('Guard · same vehicle, held idle, 16 m/s down. A paid save versus an actual loss',()=>{
  const setup={x:0,y:47,z:0,vy:-16,pilot:'manual',throttle:0};
  const free=run(create22({...setup,guard:false}));
  const armed=create22({...setup,guard:true});
  const origin=structuredClone(armed);
  const preview=predict22(armed);
  assert.deepEqual(armed,origin);
  assert.equal(free.mode,'crashed');assert.equal(free.reason,'sink');
  near(free.elapsed,2.4463,.001);near(free.contact.sink,19.973,.002);
  assert.equal(free.spent,0);
  run(armed);supported(armed);
  assert.deepEqual(preview,armed);
  assert.ok(armed.taken&&!armed.guardLost);
  const {loss,recovery,gravity,elapsed}=armed.guardProof;
  assert.equal(elapsed,0);
  assert.ok(gravity>1.62&&gravity<1.63);
  assert.deepEqual(loss.contact,free.contact);
  assert.deepEqual(recovery.contact,armed.contact);
  assert.ok(armed.spent>70&&armed.spent<80);
  assert.ok(armed.elapsed>10&&armed.elapsed<12&&armed.contact.sink<.45);
});

test('Guard · late, empty or declining intervention cannot create support or spare fuel',()=>{
  const probe={x:0,y:8,vy:-20,pilot:'manual',guard:true};
  const late=run(create22(probe));
  assert.equal(late.mode,'crashed');assert.ok(late.guardLost);
  assert.equal(late.guardProof.recovery.mode,'crashed');
  assert.ok(late.contact.sink>19&&late.spent>0);
  balanced(late);
  const dry=run(create22({...probe,prop:0}));
  const control=run(create22({...probe,prop:0,guard:false}));
  assert.deepEqual(dry.contact,control.contact);
  assert.ok(dry.guardLost&&dry.reason==='dry'&&dry.contact.cause==='sink');
  assert.equal(dry.prop+dry.spent,0);
  for(const id of ['lift','abort','launch','crew','guard','assist'])assert.equal(action22(late,id),false);
  const failed=structuredClone(late);
  step22(late,{throttle:1},.1);assert.deepEqual(late,failed);
  const override=create22({...probe,y:45,vy:-14});
  step22(override,{},H22);assert.ok(override.taken);
  assert.equal(action22(override,'manual'),false);
  order(override,'guard');
  assert.ok(!override.guard&&!override.taken&&override.phase==='manual');
  assert.equal(run(override,30,{throttle:0}).mode,'crashed');
});

test('Guard · stationary, hovering and slow manual descent controls never give away authority',()=>{
  const s=create22({landed:true});
  const original=structuredClone(s);
  step22(s,{throttle:1},.1);assert.deepEqual(s,original);
  const hover=run(create22({x:0,y:6,pilot:'assist'}),4);
  assert.ok(hover.spent>10&&!hover.taken&&!hover.guardProof&&Math.abs(hover.vy)<.01);
  const slow=run(create22({x:0,y:3.22,vy:-.5,pilot:'manual'}));
  supported(slow);
  assert.ok(!slow.taken&&slow.spent===0&&slow.contact.sink<1.2);
  const below=run(create22({x:0,y:3.22,vy:-.5,vx:2,pilot:'manual',guard:false}));
  assert.equal(below.reason,'drift');
});

test('Abort from descent and from above the gate holds, spends, and permits a real landing',()=>{
  const s=create22({x:0,y:31,vy:-5});
  order(s,'abort');run(s,18);
  assert.equal(s.phase,'hold');near(s.y,48,.1);
  assert.ok(!s.launchArmed&&s.spent>40);
  const fuel=s.prop;
  run(s,3);assert.ok(fuel-s.prop>9);
  order(s,'crew');supported(run(s));
  order(s,'launch');run(s,4);
  assert.equal(s.mode,'flying');assert.ok(s.launchArmed);
  order(s,'abort');run(s,25);
  assert.ok(!s.launchArmed&&s.phase==='hold'&&s.mode==='flying');
  order(s,'launch');run(s,2);
  const retained=s.throttle,prior=s.vy;
  order(s,'manual');assert.ok(s.launchArmed);
  run(s,20);
  assert.equal(s.mode,'departed');near(s.y,123);assert.ok(s.vy>prior&&prior>0);
  near(s.throttle,retained);
  assert.equal(s.gate.elapsed,s.elapsed);assert.equal(s.gate.prop,s.prop);
  assert.ok(!s.launchArmed&&s.prop<fuel);
  const gate=structuredClone(s.gate);
  order(s,'abort');run(s,30);
  assert.equal(s.phase,'hold');assert.ok(s.y>gate.y+10);
  order(s,'crew');supported(run(s,65));
  assert.ok(s.prop<gate.prop&&s.elapsed>gate.elapsed);
});

test('Taking the controls on ascent, reselecting ascent, and running out during liftoff',()=>{
  const s=create22({landed:true});
  order(s,'launch');
  run(s,3);step22(s,{right:.25},.1);assert.equal(s.pilot,'assist');
  assert.ok(s.launchArmed);
  step22(s,{throttle:.25},.1);assert.equal(s.pilot,'manual');
  order(s,'launch');run(s,25);
  assert.equal(s.mode,'departed');near(s.y,123);
  assert.ok(s.vy>11&&s.prop<s.initialProp);
  const dry=create22({landed:true,prop:0});
  assert.equal(action22(dry,'launch'),false);
  const tiny=create22({landed:true,prop:.0001});
  order(tiny,'launch');run(tiny,2);
  assert.equal(tiny.mode,'landed');assert.equal(tiny.prop,0);
  assert.ok(!tiny.launchArmed&&tiny.onSupport);near(tiny.y,3);
  balanced(tiny);
});

test('Survey and real collision tests distinguish slope, rock, attitude, leg lock and duct strike',()=>{
  const input={pilot:'manual',guard:false,vy:-.2};
  const s=create22();
  order(s,{id:'target',x:35,z:4});
  assert.equal(s.siteSurvey.hazard,'rock');assert.equal(s.phase,'hold');
  assert.equal(action22(s,'crew'),false);
  assert.equal(action22(s,{id:'target',x:900,z:0}),false);
  const rock=run(create22({...input,x:35,z:4,y:4.12}));
  assert.equal(rock.reason,'rock');assert.ok(rock.contact.first.hit&&rock.elapsed>0);
  const slope=survey22('near',-50,50);
  assert.equal(slope.hazard,'slope');
  const rough=run(create22({...input,x:slope.x,z:slope.z,y:3.4+slope.ground}));
  assert.equal(rough.reason,'slope');assert.ok(rough.contact.spread>LIMIT22.spread);
  const nose=run(create22({...input,y:4.2,pitch:-.09}));
  assert.equal(nose.reason,'attitude');
  const belly=run(create22({...input,y:5,pitch:.14}));
  assert.equal(belly.reason,'hull');assert.equal(belly.contact.first.part,'duct');
  const gear=run(create22({...input,y:4.5,gear:0}));
  assert.equal(gear.reason,'gear');assert.equal(gear.contact.gear,0);
  const rescue=run(create22({...input,gear:0,y:14,guard:true}));
  assert.equal(rescue.guardProof.loss.reason,'gear');
  supported(rescue);
});
