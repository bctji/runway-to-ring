// Render the real strips without a canvas, GPU or live aircraft. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {OUT} from '../src/core.js';
import {Film,Player} from '../src/cinema.js';
import {Tape} from '../src/replay.js';
import {FlightStore08} from '../src/flight-store08.js';
import {Rubber17,smoke17} from '../src/rubber17.js';
import {STRIDE17,packSurface17,unpackSurface17,sameSurfaceMark17} from '../src/surface-tape17.js';

const wheel=(work=0,load=90000,speed=100)=>({load,speed,work,spin:0});
const off=wheel(0,0,0);
const row=w=>({enabled:true,zone:1,rho:1.2,suction:0,fountain:0,lift:0,savedDrag:0,
  wheels:[off,w,off],jets:Array.from({length:3},()=>({on:false,gap:0,radius:0,point:[0,0,0]}))});
const frame={way:v=>v.toArray(),place:v=>v.toArray()};
const foot=new Vector3(),side=new Vector3(0,0,1),up=new Vector3(0,1,0),fwd=new Vector3(1,0,0);
function rig(t,rows){
  const marks=rows.map((w,i)=>{
    const at=i*.04,data=new Float64Array(OUT.length);
    for(const [name,value] of Object.entries({t:10+at,siteE:at*100,qw:1,ringRefE:1,ringAxN:1}))
      data[OUT.indexOf(name)]=value;
    return {at,t:10+at,data,surface:w?packSurface17(row(w)):undefined};
  });
  const player=new Player(new Film([{key:'s',names:OUT}],marks,null,null));
  const ctx={core:player.core,ring:{spin:new Group()},airport:{group:new Group()},craft:{group:new Group()}};
  const rubber=new Rubber17(ctx,true),puffs=[];
  t.after(()=>rubber.dispose());
  function draw(dt){
    ctx.craft.group.position.set(ctx.core.s.siteE,3,0);
    rubber.display(ctx);
    if(dt>0&&ctx.core.ground17)
      rubber.update(ctx,frame,dt,false,(point,velocity)=>puffs.push(...point,...velocity),foot,side,up,fwd);
  }
  const advance=dt=>{player.advance(dt);draw(dt*player.rate);};
  draw(.02);
  return {player,ctx,rubber,earth:rubber.earth,puffs,draw,advance};
}

test('A 25 Hz film at quarter speed leaves adjoining tire marks between observed positions',t=>{
  const {player,earth,advance}=rig(t,[0,1,2,3].map(i=>wheel(i*80000)));
  player.rate=.25;
  for(let i=0;i<24;i++)advance(.02);
  assert.equal(earth.count,6); // two grooves, three measured work increments
  let start=-3;
  for(let i=0;i<earth.count;i+=2){
    assert.equal(earth.p.getX(6*i),start);
    const end=earth.p.getX(6*i+1);
    assert(end-start>3.4&&end-start<4.6);
    start=end;
  }
  assert.equal(start,9);
});

test('A short forward seek and a paused rewind never connect the skipped pavement',t=>{
  const {player,earth,advance,draw}=rig(t,[0,1,2,3,4,5].map(i=>wheel(i*80000)));
  advance(.04);assert.equal(earth.count,2);
  player.seek(.14);draw(.10);
  assert.equal(earth.count,0);
  advance(.04);assert.equal(earth.count,2);
  player.paused=true;player.seek(.04);draw(0);
  assert.equal(earth.count,0);
  player.toggle();advance(.04);
  assert.equal(earth.count,0);
  advance(.04);assert.equal(earth.count,2);
});

test('A missing row or a backwards montage cut discards the old strip endpoint',t=>{
  const {player,earth,advance,draw}=rig(t,[wheel(),wheel(80000),null,wheel(190000),wheel(250000)]);
  advance(.04);assert.equal(earth.count,2);
  advance(.04);assert.equal(earth.count,0);
  advance(.04);assert.equal(earth.count,0);
  advance(.04);assert.equal(earth.count,2);
  player.film.read(.01,player.core);draw(0);
  assert.equal(earth.count,0);
});

test('Release work with zero road speed and no movie rim reading cannot poison subsequent smoke',t=>{
  const unloaded=wheel(80000,0,0);
  const {rubber,advance,puffs}=rig(t,[wheel(),unloaded,unloaded,wheel(180000)]);
  advance(.04);assert(rubber.carry.every(Number.isFinite));
  const n=puffs.length;
  assert(n>0);
  advance(.04);advance(.04);
  assert(puffs.length>n&&puffs.every(Number.isFinite));
  assert.equal(smoke17(2000,undefined),0);
  assert.equal(smoke17(NaN,33),0);
});

test('While airborne no strip is laid back to the start of the last held interval',t=>{
  const {player,earth,advance}=rig(t,[off,wheel(80000),wheel(160000)]);
  player.rate=.25;
  for(let i=0;i<7;i++)advance(.02);
  assert.equal(earth.count,0);
  advance(.02);
  assert.equal(earth.count,2);
  assert(earth.p.getX(1)-earth.p.getX(0)<.55);
});

test('The landing montage has private marks, including across a camera rewind, then restores live marks',t=>{
  const c={s:{qw:1},blocks:[],depot17:{generation:1}};
  const ctx={core:c,ring:{spin:new Group()},airport:{group:new Group()},craft:{group:new Group()}};
  const rubber=new Rubber17(ctx),tape=new Tape(c);
  t.after(()=>rubber.dispose());
  function draw(dt){
    ctx.craft.group.position.set(c.s.siteE,3,0);
    rubber.display(ctx);
    if(dt>0)rubber.update(ctx,frame,dt,false,()=>{},foot,side,up,fwd);
  }
  for(let i=0;i<=3;i++){
    c.s.t=20+.04*i;c.s.siteE=4*i;c.ground17=row(wheel(80000*i));
    tape.keep(c);draw(.04);
  }
  const film=tape.cut(20,20.2),live=c.ground17;
  assert.equal(rubber.earth.count,6);
  for(let i=0;i<=20;i++){film.at(20+i*.005,c);draw(.005);}
  assert.equal(rubber.earth.mesh.visible,false);
  const replay=rubber.replay.earth;
  assert.equal(replay.count,4);
  assert.equal(replay.p.getX(1),replay.p.getX(12));
  film.at(20.03,c);draw(0);assert.equal(replay.count,0);
  c.ground17=live;c.s.t=20.12;draw(0);
  assert.equal(replay.mesh.parent,null);
  assert(rubber.earth.mesh.visible);
  assert.equal(rubber.earth.count,6);
});

test('Two views of a recorded row agree, adjacent rows in the same buffer stay distinct',()=>{
  const buf=new Float32Array(2*STRIDE17);
  packSurface17(row(wheel()),buf);packSurface17(row(wheel()),buf,STRIDE17);
  const first=unpackSurface17(buf),second=unpackSurface17(buf,STRIDE17);
  assert(!sameSurfaceMark17(first,second));
  assert(sameSurfaceMark17(second,unpackSurface17(buf.subarray(STRIDE17))));
  assert(!sameSurfaceMark17(first,unpackSurface17(buf.slice())));
});

test('Catalog accounts for the optional wash and movie arrays and still accepts older clips',async()=>{
  const store=new FlightStore08({core:{}},{mode:'off',storage:async()=>{throw Error('No database');}});
  await store.ready;
  const base={id:'bench',created:'test',cause:'Bookmark',samples:new Float64Array(3),
    movie:{data:new Float64Array(2)},motion:{data:new Float32Array(3)}};
  store.memory.set(base.id,base);
  assert.equal(store.list()[0].bytes,52);
  base.movie.ground17=new Float32Array(751*STRIDE17);
  base.motion.wash=new Int16Array(15001*12);
  assert.equal(store.list()[0].bytes,52+468168);
});
