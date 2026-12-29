// The forecast is not a second aircraft. This suite compares with accepted
// lunar19 states, checks 3-D motion and pays every delivered component. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNav22,actionNav22,describeNav22,panelNav22,staleNav22} from '../src/nav22.js';
import {initial22,stepNav22,lunarFixed22,ground22,coords22,DEG} from '../src/nav22-orbit.js';
import {RE,RM,ME,MM,DIST,PARK,VC,EXHAUST,MAX,DRY,CAP,moon19,integrate19} from '../src/lunar-dynamics19.js';
import {planLunar19,startLunar19,advanceLunar19,readLunar19} from '../src/lunar19.js';
import {INJECTION_PHASE19} from '../src/lunar-window19.js';
import {terrain19} from '../src/lunar-surface19.js';
import {siteAxes,inertialToEcef} from '../src/frames.js';

const close=(x,y,tol=1e-6)=>assert.ok(Math.abs(x-y)<tol,x+' ≠ '+y+' ± '+tol);
const plan=planLunar19({prop:14000,minimumReserve:500,epoch:357.25,entryMode:'brake-interface'});
const nominal=()=>createNav22({plan});
const report=options=>describeNav22(createNav22(options));
const at=t=>advanceLunar19(startLunar19(plan),t);
const act=(lab,key)=>assert.ok(actionNav22(lab,'nav22-'+key),key);
const ctrl=(lab,key)=>panelNav22(lab,'en').keys.find(k=>k.id==='nav22-'+key);

test('accelerations include the moving Moon and the indirect acceleration of Earth. Z attracts and the planar limit is unchanged',()=>{
 const t=9123.45,x=9e6,y=6e6,z=5e6;
 const s={x,y,z,vx:-500,vy:100,vz:300,t},h=.001;
 const {mx,my}=moon19({t,phase0:INJECTION_PHASE19});
 const r=Math.hypot(x,y,z),m=Math.hypot(x-mx,y-my,z);
 const predicted=stepNav22(s,h);
 for(const [r0,moon,k] of [[x,mx,'vx'],[y,my,'vy'],[z,0,'vz']]){
   const a=-ME*r0/r**3-MM*(r0-moon)/m**3-MM*moon/DIST**3;
   close((predicted[k]-s[k])/h,a,2e-7);
 }
 const flat={...s,z:0,vz:0,phase0:INJECTION_PHASE19};
 const a=integrate19({...flat},5,.86,-.31),b=stepNav22(flat,5,[.86,-.31,0]);
 for(const k of ['x','y','z','vx','vy','vz','t'])close(a[k],b[k],1e-8);
 assert.equal(s.vz,300);assert.equal(s.t,t);
});

test('an independent finite-burn solution agrees with both measured lunar encounters and the 120 km gate',()=>{
 const lab=nominal(),r=describeNav22(lab);
 const p=plan.events.find(e=>e.kind==='perilune');
 assert.equal(r.source,'plan');assert.ok(r.studyOnly&&r.entryStudy&&r.corridor&&r.paid);
 assert.equal(r.stop,'entry');assert.equal(r.direct,false);
 close(r.origin.x,PARK);close(r.origin.vy,VC);close(r.origin.prop,plan.ignitionProp);
 close(r.closest.t,p.t,.001);close(r.closest.moonAlt,p.moonAlt,.01);
 close(r.final.t,plan.entryTime,.001);close(r.final.earthAlt,120000,.001);
 close(r.final.earthSpeed,plan.entrySpeed,.001);close(r.final.gamma,plan.entryAngle,.0001);
 close(r.final.prop,plan.reserve,.0001);
 close(r.pass.lon,terrain19({...p,phase0:INJECTION_PHASE19}).moonLongitude/DEG);
 assert.equal(r.pass.lat,0);assert.equal(r.ground.mapped,false);assert.equal(r.ground.arc,null);
 assert.ok(r.maxDrift<.03);
 const high=report({plan,refinement:2});
 assert.ok(high.maxDrift<.002);
 close(high.closest.moonAlt,r.closest.moonAlt,2);close(high.final.t,r.final.t,.04);
 assert.deepEqual(r.burns.map(b=>b.id),['A','C']);
 close(r.burns[0].dv,plan.tliDv);
 close(r.burns[1].dv,plan.brakeDv,.0001);
 for(const b of r.burns){
   assert.ok(b.peakThrust<=MAX&&b.peakThrust>0);
   close(b.peakThrust/(DRY+b.origin.prop),11.5);
   close(Math.hypot(...b.dir),1);close(b.duration*11.5,b.dv);
   close(b.end.prop,(DRY+b.origin.prop)*Math.exp(-b.dv/EXHAUST)-DRY);
 }
 close(r.final.prop+r.spent,r.origin.prop);
 close(r.dv+r.remaining,r.budget);close(r.remaining,EXHAUST*Math.log1p(r.final.prop/DRY));
 close(r.cutoff.energy,.5*r.cutoff.earthSpeed**2-ME/(RE+r.cutoff.earthAlt));
 assert.ok(r.cutoff.energy<0&&r.cutoff.energy>r.origin.energy);
 assert.ok(lab.forecast.path.every((p,i,a)=>!i||p.t>a[i-1].t));
});

test('opposite normal commands give reflected XYZ paths. Timed B is an independent paid burn and can miss',()=>{
 const a=report({normal:10}),b=report({normal:-10});
 assert.ok(a.entryStudy&&a.closest.moonAlt>102000&&Math.abs(a.closest.z)>10000);
 assert.ok(a.final.inclination>0);
 for(const q of ['cutoff','closest','final']){
   for(const k of ['t','x','y','vx','vy','prop'])close(a[q][k],b[q][k],1e-7);
   close(a[q].z,-b[q].z,1e-7);close(a[q].vz,-b[q].vz,1e-7);
 }
 const t=report({trimNormal:10});
 assert.equal(t.burns[1].id,'B');close(t.burns[1].origin.t,86400);
 close(t.burns[1].origin.prop,t.burns[0].end.prop);
 close(t.burns[1].dv,10);assert.equal(t.stop,'miss');assert.ok(!t.entryStudy);
 const early=report({trimNormal:10,delay:6*3600});
 close(early.burns[1].origin.t,21600);
 assert.notEqual(early.closest.moonAlt,t.closest.moonAlt);
 const paired=report({trimDv:3,trimRadial:4});
 close(paired.burns[1].dv,5);
});

test('impact, reserve shortage, partial braking, dry injection and unbraked entry are five separate controls',()=>{
 const l=nominal();act(l,'less');
 const bad=describeNav22(l);
 assert.ok(!bad.entryStudy&&!bad.entry);assert.equal(bad.status,'impact');
 close(bad.final.moonAlt,3,.001);assert.ok(bad.final.moonSpeed>2000);
 assert.equal(bad.final.t,bad.closest.t);
 act(l,'reset');assert.ok(describeNav22(l).entryStudy);
 const low=report({prop:12000});
 assert.equal(low.status,'reserve');assert.ok(low.paid&&low.corridor&&!low.entryStudy);
 assert.ok(low.final.prop>0&&low.reserveMargin<0);
 const partial=report({prop:8000});
 assert.ok(partial.dry&&!partial.paid&&!partial.entryStudy);
 close(partial.final.prop,0);close(partial.dv,partial.budget);
 assert.ok(partial.burns[1].dv<partial.burns[1].command);
 const dry=report({prop:0});
 assert.equal(dry.status,'dry');assert.equal(dry.burns[0].peakThrust,0);
 assert.equal(dry.dv,0);assert.equal(dry.final.prop,0);assert.equal(dry.entry,null);
 const hot=report({brake:false});
 assert.equal(hot.status,'direct');assert.ok(hot.direct&&!hot.paid&&!hot.entryStudy);
 assert.ok(hot.entry.earthSpeed>11000&&hot.final.gamma< -6);
});

test('a live source has one fuel account. Editing, stale observation, disabled actions and invalid values cannot rewrite it',()=>{
 const f=startLunar19(plan),s=advanceLunar19(f,150);
 const before=JSON.stringify({f,s,plan});
 const l=createNav22({plan,snapshot:s});
 assert.equal(l.initial.source,'snapshot');
 assert.ok(!ctrl(l,'fuel').enabled&&!actionNav22(l,'nav22-fuel'));
 close(l.forecast.burns[0].duration,plan.burnTime-150);
 close(l.forecast.final.prop,plan.reserve,.001);
 const r=describeNav22(l);
 r.burns[0].origin.prop=0;r.config.normal=100;
 assert.ok(l.forecast.burns[0].origin.prop>0);assert.equal(l.config.normal,0);
 for(const k of ['burn','delay','step','up','axis','down','brake','more','reset'])act(l,k);
 assert.equal(JSON.stringify({f,s,plan}),before);
 assert.ok(!staleNav22(l,s));assert.ok(staleNav22(l,null));
 assert.ok(staleNav22(l,{...s,epoch:s.epoch+1}));
 assert.equal(describeNav22(l,{...s,prop:s.prop-1}).reason,'stale');
 assert.equal(report({snapshot:s,plan:{...plan,site:'near'}}).reason,'stale');
 assert.equal(report({snapshot:{...s,mx:s.mx+1000}}).reason,'stale');
 assert.equal(report({snapshot:s,prop:CAP}).reason,'invalid');
 assert.equal(report({snapshot:{...s,phase:'surface'}}).reason,'outside');
 for(const options of [{prop:-1},{prop:CAP+1},{normal:Infinity},{dv:NaN},{latitude:100},{longitude:181},
   {delay:-1},{brake:'false'},{refinement:0},{snapshot:{}},{snapshot:{...s,vz:NaN}}]){
   const bad=report(options);assert.equal(bad.reason,'invalid');assert.equal(bad.entry,undefined);
 }
 assert.ok(!actionNav22(l,'depart'));assert.ok(!actionNav22(l,'nav22-fly'));
});

test('post-encounter and mid-brake samples retain evidence and never burn the whole return twice',()=>{
 for(const t of [350000,plan.brakeTime,plan.brakeTime+105,plan.brakeTime+plan.brakeDuration+.01]){
   const s=at(t),l=createNav22({plan,snapshot:s}),r=describeNav22(l);
   assert.ok(r.entryStudy);close(r.final.prop,plan.reserve,.001);
   assert.ok(r.origin.t>=t-1e-6);assert.ok(r.burns.every(b=>b.origin.t>=t));
   if(s.phase==='earthBrake'){
     assert.equal(r.burns.length,1);close(r.burns[0].duration,s.brake.stop-t);
     assert.ok(!actionNav22(l,'nav22-more'));
     act(l,'brake');assert.ok(!describeNav22(l).entryStudy);
     act(l,'more');assert.ok(!actionNav22(l,'nav22-brake'));
   }else if(s.phase==='entryCoast'){
     assert.equal(r.burns.length,0);assert.ok(!ctrl(l,'brake').enabled);
   }
 }
 const s=at(350000);
 assert.ok(!report({plan,snapshot:{...s,events:[]}}).entryStudy);
});

test('site selection reads actual apron surveys, including an obstructed alternative, without steering the transfer',()=>{
 const l=nominal(),f=l.forecast;
 act(l,'page');assert.equal(l.page,'moon');
 assert.equal(l.site.terrain.site,'far');assert.ok(!l.site.visible);
 act(l,'burn');assert.equal(l.preset,'polar');assert.equal(l.site.terrain,null);
 assert.ok(!ctrl(l,'less').enabled);
 act(l,'burn');assert.equal(l.site.terrain.site,'near');assert.ok(l.site.visible);
 assert.equal(l.site.terrain.hazard,'');
 act(l,'less');assert.equal(l.site.terrain.hazard,'rock');
 assert.ok(l.site.terrain.z< -30&&l.site.terrain.clearance<0);
 act(l,'more');act(l,'down');assert.ok(l.site.terrain.x>30);
 act(l,'delay');close(l.site.arc,0,.0001);
 assert.equal(l.site.terrain,null);assert.equal(l.forecast,f);
 assert.equal(l.initial.fuel,plan.ignitionProp);
});

test('Moon synchronism and launch window projection include wait and Earth rotation exactly once',()=>{
 const {mx,my}=moon19({phase0:INJECTION_PHASE19,t:80000});
 const q=lunarFixed22({t:80000,x:mx*(1-RM/DIST),y:my*(1-RM/DIST),z:0});
 close(q[0],RM,1e-5);close(q[1],0,1e-5);close(q[2],0);
 const start={lat:32.91569901,lon:-97.02600098},wait=950;
 const window={wait,epoch:plan.epoch,basis:{radial:[0,0,1],prograde:[1,0,0],normal:[0,1,0]}};
 const s=readLunar19(startLunar19(plan)),lab=createNav22({start,window,plan,snapshot:s});
 assert.ok(lab.ground.mapped);assert.ok(lab.ground.arc>0);
 const {up,east,north}=siteAxes(start.lat,start.lon);
 const r=lab.forecast.final;
 const expected=inertialToEcef(up.map((v,j)=>v*r.x+east[j]*r.y+north[j]*r.z),wait+r.t);
 const point=ground22(r,lab.initial.frame);
 for(let i=0;i<3;i++)close(point[i],expected[i],1e-6);
 close(lab.ground.lat,coords22(point).lat);close(lab.ground.lon,coords22(point).lon);
 assert.equal(initial22({window:{...window,epoch:0},start,plan}).reason,'stale');
 window.basis.normal[1]=0;
 assert.equal(initial22({window,start,plan}).reason,'stale');
});

test('grazing crossings between outside samples cut at first contact. A partial burn charges only the accepted interval',()=>{
 const t=16000,prop=14000;
 const m=moon19({t,phase0:INJECTION_PHASE19});
 // Both full coast steps end back outside the respective spherical gate.
 const earth={x:RE+120005,y:0,z:0,vx:-10,vy:0,vz:10500,t,prop};
 const moon={x:m.mx+RM+8,y:m.my,z:0,vx:m.mvx-7,vy:m.mvy,vz:3100,t,prop};
 const afterE=stepNav22(earth,.008*Math.sqrt(earth.x**3/ME));
 const afterM=stepNav22(moon,.008*Math.sqrt((RM+8)**3/MM));
 assert.ok(Math.hypot(afterE.x,afterE.y,afterE.z)>RE+120000);
 assert.ok(Math.hypot(...lunarFixed22(afterM))>RM+3);
 for(const [snapshot,gate] of [[earth,'entry'],[moon,'impact']]){
   const coast=report({snapshot}),firing=report({snapshot,dv:500});
   for(const r of [coast,firing]){
     assert.equal(r.steps,1);assert.equal(r.stop,gate);
     assert.ok(r.final.t>t&&r.final.t<t+1);assert.equal(r.entryStudy,false);
     if(gate==='entry')close(r.final.earthAlt,120000,.001);
     else close(r.final.moonAlt,3,.001);
   }
   assert.equal(coast.final.prop,prop);
   const b=firing.burns[0];
   assert.equal(b.command,500);assert.ok(b.dv>0&&b.dv<20);
   close(b.dv,(firing.final.t-t)*11.5);
   close(firing.final.prop,(DRY+prop)*Math.exp(-b.dv/EXHAUST)-DRY);
 }
});

test('a pending window coasts from the copied state. It cannot silently rewind to ideal parking orbit',()=>{
 const wait=1500,t=-wait,a=t*VC/PARK,p=planLunar19({...plan,epoch:7200});
 const s={...readLunar19(startLunar19(p)),...moon19({t,phase0:INJECTION_PHASE19}),t,
   x:PARK*Math.cos(a),y:PARK*Math.sin(a),vx:-VC*Math.sin(a),vy:VC*Math.cos(a),
   absoluteTime:p.epoch+t,phase:'window',events:[],eta:wait};
 const r=report({snapshot:s,plan:p});
 assert.equal(r.origin.t,t);assert.equal(r.origin.prop,s.prop);
 const burn=r.burns[0];assert.equal(burn.id,'A');close(burn.origin.t,0);
 assert.equal(burn.origin.prop,s.prop);
 assert.ok(Math.hypot(burn.origin.x-PARK,burn.origin.y)>1);
 assert.ok(Math.abs(r.closest.moonAlt-plan.periAlt)>100);
 assert.equal(s.t,-1500);assert.equal(s.events.length,0);
});

test('parked study tank choices never grant fuel on reset or modify the plan',()=>{
 const p=planLunar19({prop:3700,departureDv:550});
 const copy=JSON.stringify(p),l=createNav22({plan:p});
 assert.equal(l.initial.fuel,p.ignitionProp);assert.equal(l.forecast.dry,true);
 for(const fuel of [CAP,14000,8000,0,p.ignitionProp]){
   act(l,'fuel');assert.equal(l.initial.fuel,fuel);
   assert.equal(l.initial.source,fuel===p.ignitionProp?'plan':'study');
   act(l,'reset');close(l.forecast.origin.prop,fuel);
   assert.ok(l.forecast.final.prop<=fuel);assert.equal(JSON.stringify(p),copy);
 }
});
