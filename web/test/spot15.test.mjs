// Project the proposed views against the actual airport and both overlapping
// city data sets. No renderer, DOM or artificial time advance in the camera. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {START} from '../src/core.js';
import {DOWNTOWNS,towers} from '../src/earth-lights.js';
import {SKYLINE15,skylineSites15} from '../src/skyline15-plan.js';
import {AirportTraffic15} from '../src/airport-traffic15.js';
import {airportSites} from '../src/dfw-guard.js';
import {makeAirspace} from '../src/airspace.js';
import {spotPose15} from '../src/spot15.js';
import {RE} from '../src/frames.js';

const point=p=>new T.Vector3(...p);
function camera({eye,target,up},ratio=4/3) {
  const camera=new T.PerspectiveCamera(60,ratio,.5,360000);
  camera.position.fromArray(eye);camera.up.fromArray(up);
  camera.lookAt(...target);camera.updateMatrixWorld(true);
  return camera;
}
function inFrame(cam,p,margin=.94){
  const {x,y,z}=point(p).project(cam);
  assert.ok(Math.max(Math.abs(x),Math.abs(y))<margin&&z<1&&z>0,[p,x,y,z].join(' '));
  return {x,y};
}

test('spot lenses return fresh poses with a valid up axis and unknown names do not select a camera',()=>{
  assert.equal(spotPose15('other'),null);
  assert.equal(spotPose15(''),null);
  assert.equal(spotPose15(null),null);
  for(const name of ['dallas','fort-worth','17c','apron']){
    const a=spotPose15(name),b=spotPose15(name);
    assert.deepEqual(a,b);
    assert.notEqual(a.eye,b.eye);
    assert.ok(Math.abs(Math.hypot(...a.up)-1)<1e-10);
    assert.ok(point(a.eye).sub(point(a.target)).normalize().cross(point(a.up)).length()>.92);
  }
});

test('Dallas and Fort Worth have unobstructed sightlines to the featured towers including the original native plots',()=>{
  const old=DOWNTOWNS.flatMap(city=>towers({...city,lat0:START.lat,lon0:START.lon}));
  const sites=old.map(({x,y,w,d,turn,h},i)=>{
    const bottom=-(x*x+y*y)/(2*RE);
    return {id:'old-'+i,zone:'DFW',kind:'legacy',proxy:true,s:x,c:y,l:w,w:d,angle:turn,bottom,h:h+bottom};
  });
  const world=makeAirspace({flat:true,landscape:false,sites:sites.concat(skylineSites15())});
  const subjects=[['dallas','Reunion Tower'],['dallas','Bank of America Plaza'],
    ['dallas','Renaissance Tower'],['fort-worth','block-1']];
  for(const [name,title] of subjects){
    const pose=spotPose15(name),cam=camera(pose);
    const q=SKYLINE15.find(q=>q.name===title);
    assert.ok(world.nearest(pose.eye,300).metres>75);
    const heights=[];
    for(const h of [.12,.52,.86,.98]){
      const aim=[q.x,q.y,q.base+h*q.h];
      const shot=inFrame(cam,aim);
      heights.push(shot.y);
      assert.equal(world.sweep(pose.eye,aim,.3)?.id,q.id,title);
    }
    assert.ok(heights[3]-heights[0]>.32,title);
  }
});

test('both aircraft fit the 17C overview through the first 15 seconds of the real airport schedule',()=>{
  const pose=spotPose15('17c'),cam=camera(pose,1);
  const world=makeAirspace({flat:true,landscape:false,sites:airportSites()});
  const schedule=new AirportTraffic15();
  const own={siteE:0,siteN:0,siteU:2.9};
  const player=inFrame(cam,[0,0,2.9]);
  assert.equal(world.sweep(pose.eye,[0,0,2.9],.4),null);
  for(let i=0;i<=60;i++){
    const state={...own,t:i/4};
    const actors=schedule.sample(state.t,state);
    const guest=actors.find(a=>a.id===1501);
    assert.equal(guest.runway,'17R');
    const target=[guest.e,guest.n,guest.h];
    const jet=inFrame(cam,target);
    assert.ok(Math.abs(jet.x-player.x)>.4);
    assert.equal(world.sweep(pose.eye,target,.4),null);
    const v=spotPose15('apron',{s:state,traffic15:{enabled:true,et:state.t,air:actors}});
    assert.equal(world.sweep(v.eye,target,1),null);
    inFrame(camera(v),target,.25);
  }
});

test('the apron view uses an observation or private preview and leaves the airport, ship and controls untouched',()=>{
  const own=Object.freeze({siteE:0,siteN:0,siteU:2.9,t:12});
  const airport=new AirportTraffic15();
  const air=airport.sample(0,own);
  const ctx=Object.freeze({s:own,traffic15:Object.freeze({enabled:true,et:0,airport,air})});
  const before=JSON.stringify(ctx), first=spotPose15('apron',ctx);
  assert.deepEqual(first,spotPose15('apron',ctx));
  assert.equal(JSON.stringify(ctx),before);
  assert.notDeepEqual(first,spotPose15('17c'));
  assert.deepEqual(spotPose15('apron',{s:own,traffic15:{enabled:false}}),spotPose15('17c'));
  const live=airport.sample(12,own);
  assert.deepEqual(first,spotPose15('apron',{s:own,traffic15:{enabled:true,et:12,air:live.reverse()}}));
});
