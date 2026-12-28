// Desktop board tests with no renderer, flight core or timer. MIT.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTrafficBoard15,trafficBoardData15} from '../src/traffic-board15.js';

function fixture(){
  const air=Object.freeze([
    {id:7,callsign:'Prairie 215',direction:'arrival',phase:'final',runway:'17R',eta:1179.1,clearance:'Cleared to land'},
    {id:4,callsign:'Century 604',phase:'holding',runway:'17L',speed:60,eta:1188},
    {id:6,callsign:'Meridian 8',phase:'go-around',runway:'17C',speed:72,eta:1140},
    {id:9,callsign:'Summit 402',phase:'roll',runway:'18L',speed:24},
    {id:2,callsign:'Summit 326',phase:'parked',runway:'18R',speed:0}
  ].map(Object.freeze));
  const ships=Object.freeze([
    {id:31,callsign:'Gateway 31',phase:'inbound',pad:3,eta:66.3},
    {id:8,callsign:'Atlas 08',phase:'departure held',pad:1,eta:null,reason:'Exit occupied'}
  ].map(Object.freeze));
  const airport={events(n){
    assert.equal(n,1);return [{role:'pilot',text:'Prairie 215 · Cleared to land 17R',t:1095}];
  }};
  return {s:{t:1125,ringRange:600000},traffic15:{air,ships,airport,enabled:true}};
}

test('Earth ETA is absolute, held or missed arrivals lose the countdown',()=>{
  const ctx=fixture(),d=trafficBoardData15(ctx);
  assert.equal(d.time,'00:18:45');assert.equal(d.radioTime,'00:18:15');
  assert.equal(d.radio,'Prairie 215 · Cleared to land 17R');assert.equal(d.source,'Pilot');
  assert.deepEqual(d.rows.map(r=>r.value),['0:55','117 kt','140 kt','47 kt','—']);
  assert.deepEqual(d.rows.map(r=>r.eta),[true,false,false,false,false]);
  assert.equal(d.rows[1].attention,true);assert.equal(d.rows[2].attention,true);
  ctx.s.t=1130.8;
  assert.equal(trafficBoardData15(ctx).rows[0].value,'0:49');
});

test('Ring ETA counts remaining seconds, held flight explains the delay and no Earth radio leaks',()=>{
  const ctx=fixture();ctx.s.ringRange=4750;
  ctx.traffic15.airport.events=()=>assert.fail('Earth radio on the Ring');
  const d=trafficBoardData15(ctx);
  assert.deepEqual(d.rows.map(r=>r.route),['3','1']);
  assert.deepEqual(d.rows.map(r=>r.value),['1:07','—']);
  assert.equal(d.radio,'Atlas 08 · Exit occupied');
  ctx.traffic15.enabled=false;
  assert.deepEqual(trafficBoardData15(ctx).rows,[]);
});

test('a runway estimate cannot be assigned to a second aircraft',()=>{
  const ctx=fixture();
  ctx.traffic15.air=[{id:42,phase:'final',runway:'17R'},{id:43,phase:'final',runway:'17R'}];
  ctx.traffic15.airport.runwayStatus=()=>({approach:43,touchdown:1185});
  assert.deepEqual(trafficBoardData15(ctx).rows.map(r=>r.value),['—','1:00']);
});

// Tiny injected DOM for command routing, visibility and identity, not a layout test.
class Element{
  constructor(){this.dataset={};this.children=[];this.listeners={};this.parts=new Map();}
  setAttribute(k,v){this[k]=v;}
  append(...items){this.children.push(...items);}
  addEventListener(k,f){this.listeners[k]=f;}
  click(){this.listeners.click?.({stopPropagation(){}});}
  querySelector(k){
    if(!this.parts.has(k))this.parts.set(k,new Element());
    return this.parts.get(k);
  }
  querySelectorAll(){return this.buttons??=['all','arrival','departure','surface'].map(filter=>{
    const b=new Element();b.dataset.filter=filter;return b;
  });}
  insertRow(){const item=new Element();this.append(item);return item;}
  insertCell(){return this.insertRow();}
}
test('desktop board toggles, filters and spots, hidden for XR and recordings',t=>{
  const prior=globalThis.document;
  const body=new Element();
  globalThis.document={head:new Element(),body,createElement:()=>new Element(),querySelector:()=>null};
  t.after(()=>{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;});
  const ctx=fixture(),commands=[];
  ctx.command=c=>commands.push(c);
  const b=createTrafficBoard15(ctx),panel=body.children[0];
  const select=k=>panel.querySelector(k);
  assert.equal(panel.hidden,true);b.toggle();assert.equal(panel.hidden,false);
  const rows=select('tbody').children;
  assert.equal(rows.length,5);
  select('nav').querySelectorAll()[2].click();
  assert.equal(rows.filter(r=>!r.hidden).length,1);
  select('.tb-spot').click();assert.deepEqual(commands,['spot15']);
  for(const override of [{xr:{active:true}},{replay:{playing:true}},{cinema:{playing:true}},
      {walk:{v:{arrival:{clock:{playing:true}}}}},{autoland:{film:{on:true}}}]){
    b.update({...ctx,...override});assert.equal(panel.hidden,true);
    select('.tb-spot').click();b.update(ctx);assert.equal(panel.hidden,false);
  }
  ctx.s.ringRange=5170;ctx.s.t+=1;b.update(ctx);
  // The desktop observer also follows Atlas and Gateway in the Ring.
  assert.equal(select('.tb-spot').hidden,false);select('.tb-spot').click();
  assert.deepEqual(commands,['spot15','spot15']);assert.equal(rows.filter(r=>!r.hidden).length,2);
  ctx.traffic15.enabled=false;ctx.s.t+=1;b.update(ctx);
  assert.equal(select('.tb-spot').hidden,true);
  select('.tb-close').click();b.update(ctx);assert.equal(panel.hidden,true);
});
