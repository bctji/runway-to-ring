// Actual 50 Hz flight, both engines, both obstacle layers, no state edits after launch.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ready} from '../../tools/launch07.mjs';
import {SCENE} from '../src/scenes-cards.js';
import {BOOM_OUT} from '../src/boom-hud.js';
import {airOf} from '../src/boom-math.js';
import {WheelBoom} from '../src/boom-wheel.js';
import {airAt} from '../src/ring-air.js';
import {LevelPass08} from '../src/sonic08.js';
import {FlightTape08} from '../src/flight-tape08.js';

for(const plain of [false,true])test('Ring air: Mach crossing, nose, tail and return, '+(plain?'JS':'WASM'),async()=>{
 const {core:c,hands:h,city}=await ready({law:2,plain});
 c.addBlock('boom','_oc_boom_out','_oc_boom_out_len',BOOM_OUT);
 assert(c.m._oc_scene(SCENE.floor));c.m._oc_hands(2);c.m._oc_guard(1);c.m._oc_ring_wind(17,1);c.read();
 Object.assign(h,{throttle:1,brake:0,gear:false});
 const ctx={core:c,cityGuard:city,input:{hands:h},sonic:{active:true}};
 c.recorder=new FlightTape08(ctx);
 const flight=new LevelPass08(),wheel=new WheelBoom();
 const {s,deck:d,ringAir:a,boom:b}=c,t=s.t,prop=s.prop;
 let top=0,low=1000,best=0,cross=null,travel=0;
 const blows=[];
 for(let i=0;i<3500;i++){
    const ask=flight.command(c,h.throttle);
    assert(ask.throttle<=h.throttle&&ask.throttle>=0);
    c.controls(ask);city.step(c,ask,1);
    assert(!city.hit&&!s.crashed&&a.inside&&c.guard.on&&!c.guard.saves&&!city.takes);
    if(b.crossings&&!cross)cross={t:b.crossT-t,mach:b.mach,speed:b.crossTas,sound:b.sound,h:d.height};
    travel+=d.along*.02;
    const events=wheel.step({t:s.t,inside:!!a.inside,travel,going:d.along,src:[0,0,0],sound:b.sound,air:airOf(b.crossQbar,d.height),crossings:b.crossings,crossUp:b.crossUp});
    for(const e of events)if(e.kind==='blow')blows.push([e.which,e.from,s.t-t]);
    top=Math.max(top,d.height);low=Math.min(low,d.height);best=Math.max(best,b.mach);
 }
 assert(cross&&cross.t>10&&cross.t<18&&Math.abs(cross.speed-cross.sound)<1);
 assert(c.recorder.events.some(e=>e.type==='Mach 1'));
 const heights=[0,45,150,250,300].map(h=>airAt(c,h));
 assert(heights[1].sigma>.54&&heights[1].sigma<.55&&heights[2].sigma<.12&&heights[3].sigma<.01&&heights[4].rho===0);
 assert(heights.slice(0,4).every(a=>a.temp===288.15&&Math.abs(a.sound-340.294)<.001));
 assert.equal(b.crossings,1);
 assert(low>38&&top<53&&best>1.05&&s.prop<prop);
 assert.deepEqual(blows.map(([p,q])=>[p,q]),[['nose','here'],['tail','here'],['nose','ahead'],['tail','ahead']]);
 assert.equal(flight.command(c,0).throttle,0);
 console.log(JSON.stringify({plain,cross,top,low,best,blows,spent:prop-s.prop,hash:c.hash()}));
});
