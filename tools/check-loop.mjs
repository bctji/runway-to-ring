// Rehearse a true loop using the released flight factory and both guards.
// Use the direction of travel, local pitch and the full attitude separately.
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {built, vessel, start} from '../web/test/city-guard-flight.mjs';
import {DT,AUTO,SAS} from '../web/src/core.js';
import {SCENE,handsFor} from '../web/src/scenes-cards.js';
import {CityGuard} from '../web/src/city-guard.js';
import {makeAirspace} from '../web/src/airspace.js';
import {LoopPractice,RELEASE_DEGREES} from '../web/src/loop-practice.js';
import {bodyAxes,dot} from '../web/src/frames.js';
import {floorOf} from '../web/src/ring-fly.js';
const plain=process.argv.includes('--plain'), all=process.argv.includes('--all');
const file=process.argv.find(s=>s.startsWith('--json='))?.slice(7);
const c=await vessel(plain?resolve('build-web-core/orbit_core_plain.js'):built);
const city=new CityGuard();city.world=makeAirspace({plain});assert.equal(city.world.native,!plain);
const deg=180/Math.PI,r=n=>Math.round(n*1e4)/1e4;
const turn=(x,y)=>(x-y+540)%360-180;
const attitude=s=>[s.qw,s.qx,s.qy,s.qz];
const cases=[];
const columns=['t','forwardArc','height','across','forward','vertical','side','pathDeg','noseDeg','pilotPitch','travelSpeed','qPa','alphaDeg','bankDeg','nozzle','guard','coreRecovery','cityRecovery','fuel','qw','qx','qy','qz','clearance'];
function trial({wind=1,stick=1,release=650,armed=1,scene=SCENE.loop,unsafe=false,steps=870,calm=false}={}){
 start(c,scene,wind,armed);
 city.reset();c.m._oc_tv(0);if(calm)c.m._oc_hands(2);c.read();
 const h=handsFor(c.s,c.deck,SAS),game={core:c,cityGuard:city,input:{hands:h}};
 const lesson=new LoopPractice(c),x0=c.deck.sectorS,t0=c.s.t,initial=c.s.prop;
 const rows=[];
 let path=0,nose=0,prior=0,lastNose=c.ringAir.pitch;
 let peak=-Infinity,bottom=Infinity,minSpeed=Infinity,reverse=0,atTop=0,up=0,down=0,closest=Infinity,stall=Infinity;
 let head=0,peakPitch=0,inverted=false,first=0,back=0,firstCue=0,complete=0,rated=0,review=null,before=null,lowQ=false,climbed=false;
 if(!calm){
   assert(lesson.waiting(game));h.pitch=stick;assert(!lesson.waiting(game));
 }
 for(let j=0;j<steps;j++){
   if(j>=release)h.pitch=0;
   const last=attitude(c.s);
   c.controls(h);city.step(c,h,1);
   const s=c.s,d=c.deck,a=c.ringAir,steering=!!(c.guard.flying||city.active);
   if(steering&&!first){first=j+1;review=city.world.rollReview;}
   if(!first)before=city.world.rollReview;
   if(first&&!steering&&!back)back=j+1;
   assert.equal(c.guard.on,armed);assert.equal(c.tv.on,0);assert.equal(s.auto,AUTO.off);
   assert.equal(c.tv.hands,calm?2:1);
   if(city.hit||s.crashed)break;
   const newQ=attitude(s),qdot=last.reduce((n,x,i)=>n+x*newQ[i],0);
   assert(Math.abs(qdot)>.995,'attitude jumped');
   assert(Math.abs(s.t-t0-(j+1)*DT)<1e-6,'clock jump');
   const f=floorOf(s,[s.siteE,s.siteN,s.siteU]),axes=bodyAxes(newQ);
   const th=Math.atan2(dot(axes.fwd,f.up),-dot(axes.fwd,f.spin))*deg,dir=Math.atan2(d.vertical,-d.along)*deg;
   const speed=Math.hypot(d.along,d.vertical);
   path+=turn(dir,prior);prior=dir;
   nose+=turn(th,lastNose);lastNose=th;
   if(dot(axes.down,f.up)>.92&&d.vertical>5)inverted=true;
   if(d.height>peak){peak=d.height;atTop=d.along;}
   bottom=Math.min(bottom,d.height); minSpeed=Math.min(speed,minSpeed);peakPitch=Math.max(peakPitch,nose);
   reverse=Math.max(reverse,d.along);up=Math.max(up,d.vertical);down=Math.max(down,-d.vertical);
   if(s.ringPitch)rated++;
   if(s.ringPitch&&a.qbar<200)lowQ=true;
   stall=Math.min(stall,a.qbar);
   if(!complete)closest=Math.min(city.clearance,closest);
   lesson.sample(game);
   if(!firstCue&&lesson.path>=RELEASE_DEGREES&&lesson.down)firstCue=j+1;
   if(!complete&&path>=360){
     complete=j+1;
     head={forward:r(-d.along),vertical:r(d.vertical),bank:r(a.bank),nose:r(th),height:r(d.height),across:r(d.c)};
   }
   if(!unsafe&&!calm){
     assert.equal(s.sas,SAS.hold);
     assert.equal(steering,false,'unrequested takeover at '+j);
     assert(!c.tv.flying&&d.nozzle===0&&a.inside===1);
     assert(!c.guard.hopeless && s.throttle>.999);
     if(j<release)assert(s.ringPitch);
     assert(Math.abs(path-lesson.path)<.01||lesson.end);
   }
   rows.push([s.t-t0,x0-d.sectorS,d.height,d.c,-d.along,d.vertical,d.across,path,th,h.pitch,speed,a.qbar,s.alpha,a.bank,d.nozzle,c.guard.on,c.guard.flying,+city.active,s.prop,...newQ,Math.min(999,city.clearance)].map(r));
 }
 let crossing=null;
 for(let i=1;!unsafe&&i<rows.length-1&&!crossing;++i){
   const p=rows[i-1],q=rows[i];
   if(p[7]>90||p[5]<=0)continue;
   for(let j=i+50;j<rows.length;j++){
     const a=rows[j-1],b=rows[j];
     if(a[7]<270||a[5]>=0)continue;
     const cross=(x,y,z)=>(y[1]-x[1])*(z[2]-x[2])-(y[2]-x[2])*(z[1]-x[1]);
     if(cross(p,q,a)*cross(p,q,b)<0&&cross(a,b,p)*cross(a,b,q)<0){
       crossing={ascendingTick:i,descendingTick:j,sideGap:r(Math.abs(a[3]-p[3]))};break;
     }
   }
 }
 const summary={wind,armed,scene,stick,release,firstCue,calm,unsafe,complete,seconds:r(complete*DT),inverted,head,lowQ,stall:r(stall),rated,peak:r(peak),bottom:r(bottom),up:r(up),down:r(down),atTop:r(atTop),reverse:r(reverse),minSpeed:r(minSpeed),peakPitch:r(peakPitch),crossing,closest:r(closest),fuelSpent:r(initial-c.s.prop),first,back,saves:c.guard.saves,takes:city.takes,hit:city.hit?.id||null,crash:c.s.crashed,hash:c.hash()};
 console.log(JSON.stringify({summary,before,review}));cases.push({summary,rows,before,review});
 if(calm){assert.equal(rated,0);assert(!complete);return;}
 if(unsafe){
   if(armed){
     assert(!city.hit&&!c.s.crashed&&first>1&&back>first);
     assert(before?.canWait&&review?.canWait===false);
     assert(Math.abs(review.time-before.time-DT)<1e-6);
   }else assert(!first&&(city.hit||c.s.crashed));
   return;
 }
 assert(complete&&lesson.end&&firstCue&&inverted&&lowQ&&peakPitch>360);
 assert(up>20&&down>20&&atTop>15&&reverse>20&&minSpeed>15);
 assert(crossing&&crossing.sideGap<50&&bottom>25&&peak<295);
 assert(head.forward>55&&Math.abs(head.vertical)<2&&Math.abs(head.bank)<20);
 assert(rows.length===steps&&!first&&!city.hit&&!c.s.crashed&&initial>c.s.prop);
}
trial();
if(!plain){
 if(all)for(const wind of [0,2,3])trial({wind});
 if(all)for(const release of [600,620,680,710])trial({stick:.96,release,steps:790});
 trial({unsafe:true,armed:0,stick:-1,release:500,steps:510});
 trial({unsafe:true,stick:-1,release:500,steps:510});
 trial({unsafe:true,armed:0,scene:SCENE.floor,stick:-1,release:450,steps:460});
 trial({unsafe:true,scene:SCENE.floor,stick:-1,release:450,steps:460});
 trial({calm:true,armed:0,steps:150});
}
if(file)writeFileSync(file,JSON.stringify({plain,dt:DT,columns,cases}),{flag:'wx'});
console.log('PASS',cases.length,'loop and protection cases');
