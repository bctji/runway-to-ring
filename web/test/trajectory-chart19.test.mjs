// Record the same drawing commands used by the desktop canvas and XR
// texture. No browser, graphics driver, system clock or flight controls. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {drawChart19} from '../src/trajectory-chart19.js';
import {planLunar19,startLunar19,advanceLunar19,readLunar19} from '../src/lunar19.js';
import {RE,RM} from '../src/lunar-dynamics19.js';

const near=(v,w,tol=1e-6)=>assert.ok(Math.abs(v-w)<tol,v+' vs '+w);
const options={prop:30000,departureDv:300,entryMode:'brake-interface'};
const free=planLunar19(options);
const land=planLunar19({...options,route:'land'});
const modes=['system','moon','entry'];
const at=(plan,time)=>advanceLunar19(startLunar19(plan),time);
const event=(p,name)=>p.events.find(q=>q.kind===name);
function canvas(){
  const strokes=[],arcs=[],labels=[],stack=[];
  let path=[],dash=[],scale=1,x0=0,y0=0;
  const coords=(x,y)=>{
    if(!Number.isFinite(x+y))assert.fail('Non-finite drawing coordinates');
    return [x0+scale*x,y0+scale*y];
  };
  const spans=(...a)=>assert(a.every(Number.isFinite));
  const g={
    labels,arcs,strokes,stack,words:()=>labels.map(l=>l.s),
    save(){stack.push({scale,x0,y0,dash});},
    restore(){({scale,x0,y0,dash}=stack.pop());},
    translate(x,y){x0+=x*scale;y0+=y*scale;},
    scale(x,y){assert.equal(x,y);scale*=x;},
    setLineDash(a){dash=a;},
    createLinearGradient(...a){spans(...a);return {addColorStop(){}};},
    fillText(s,x,y,w){
      assert.doesNotMatch(s,/NaN|undefined|Infinity|\bnull\b/);
      const [u,v]=coords(x,y);
      const h=scale*Number(this.font.match(/(\d+)px/)[1]);
      const a=this.textAlign==='center'?.5:this.textAlign==='right'?1:0;
      // Reserve the entire declared width even for the shortest string.
      const left=u-scale*w*a;
      labels.push({s,left,right:left+scale*w,top:v-h/2,bottom:v+h/2,color:this.fillStyle});
    },
    beginPath(){path=[];},moveTo(x,y){path.push(coords(x,y));},lineTo(x,y){path.push(coords(x,y));},
    arc(x,y,r,a,b){spans(x,y,r,a,b);arcs.push([...coords(x,y),r*scale]);},
    stroke(){strokes.push({path,dash,color:this.strokeStyle,width:this.lineWidth});},
    rect:spans,roundRect:spans,fillRect:spans,clearRect:spans,clip(){},closePath(){},fill(){}
  };
  return g;
}
function draw(plan,snapshot,mode,rest={}){
  const g=canvas();
  drawChart19(g,{plan,snapshot,mode,...rest});
  assert.equal(g.stack.length,0);
  const {width=1440,height=840}=rest;
  for(const [i,a] of g.labels.entries()){
    assert(a.left>0&&a.top>0&&a.right<width&&a.bottom<height,a.s+' out of bounds');
    for(const b of g.labels.slice(i+1)){
      if(a.top>=b.bottom||b.top>=a.bottom||a.right<=b.left||b.right<=a.left)continue;
      assert.fail(mode+' / '+a.s+' overlaps '+b.s);
    }
  }
  return g;
}
const track=g=>g.strokes.filter(x=>x.width===4.5&&x.path.length>2);
function hasPoint(path,x,y){
  return path.some(([u,v])=>Math.hypot(x-u,y-v)<1e-5);
}
function hasArc(g,x,y,r){
  return g.arcs.some(([u,v,d])=>Math.hypot(x-u,y-v,r-d)<1e-5);
}

test('Earth inertial scale and moving Moon use the flight ephemeris, with a forecast before ignition',()=>{
  const g=draw(free,null,'system');
  const start=free.path[0],pass=event(free,'perilune');
  assert(g.words().includes('PREVIEW'));
  assert(g.words().includes('T+ 00:00:00'));
  assert(g.words().includes('Δv 3,099 m/s   ·   269.5 s'));
  assert(hasArc(g,672,394,RE*1e-6));
  assert(hasArc(g,672+start.mx*1e-6,394-start.my*1e-6,RM*1e-6));
  const orbit=g.strokes.find(x=>x.dash[0]===3);
  assert(hasPoint(orbit.path,672+pass.mx*1e-6,394-pass.my*1e-6));
  const [flight]=track(g);
  assert.equal(track(g).length,1);
  assert.deepEqual(flight.dash,[13,10]);
  assert(hasPoint(flight.path,672+pass.x*1e-6,394-pass.y*1e-6));
  const live=draw(free,at(free,pass.t),'system');
  assert(hasArc(live,672+pass.mx*1e-6,394-pass.my*1e-6,RM*1e-6));
  assert(hasArc(live,672+pass.x*1e-6,394-pass.y*1e-6,19));
  assert(live.words().includes('MOON NOW'));
});

test('clock and forecast stay independent of pause and the measured ship fix',()=>{
  const f=startLunar19(free),s=advanceLunar19(f,96543.75);
  const state=structuredClone(f),snapshot=structuredClone(s),plan=structuredClone(free);
  const a=draw(free,s,'system',{paused:true}),b=draw(free,s,'system',{paused:true});
  assert(a.words().includes('PAUSED')&&a.words().includes('T+ 26:49:03'));
  assert.deepEqual(a.strokes,b.strokes);
  assert.deepEqual(a.labels,b.labels);
  assert.deepEqual(f,state);assert.deepEqual(s,snapshot);assert.deepEqual(free,plan);
  const [past,next]=track(a);
  assert.deepEqual(past.dash,[]);
  assert.deepEqual(next.dash,[13,10]);
  assert.deepEqual(past.path.at(-1),next.path[0]);
  assert.notEqual(past.color,next.color);
  const displaced=draw(free,{...s,y:s.y+40e6},'system');
  assert.deepEqual(track(displaced),track(a));
  assert(hasArc(displaced,672+s.x*1e-6,354-s.y*1e-6,19));
  assert.deepEqual(readLunar19(f),s);
});

test('lunar detail subtracts each sample’s Moon centre, including wheel contact and supported rotation',()=>{
  const pass=event(free,'perilune'),s=at(free,pass.t),g=draw(free,s,'moon');
  const k=204/RM,point=q=>[474+(q.x-q.mx)*k,394-(q.y-q.my)*k];
  assert(hasArc(g,474,394,RM*k));
  assert(hasArc(g,...point(s),19));
  near(Math.hypot(point(s)[0]-474,point(s)[1]-394)/k-RM,s.moonAlt);
  assert(g.words().includes('100.0 km'));
  const active=track(g);
  const close=free.path.filter(q=>Math.hypot(q.x-q.mx,q.y-q.my)<RM+400000);
  assert(close.some(q=>q.phase==='approach')&&close.some(q=>q.phase==='flyby'));
  for(const q of close)assert(active.some(row=>hasPoint(row.path,...point(q))));
  for(const row of active)for(const [x,y] of row.path)assert(Math.hypot(x-474,y-394)<690);
  assert(draw(free,at(free,0),'moon').words().includes('Ship off chart'));
  const f=startLunar19(land),on=advanceLunar19(f,land.landingTime);
  const a=draw(land,on,'moon'),later=advanceLunar19(f,1200),b=draw(land,later,'moon');
  assert(a.words().includes('On the Moon')&&a.words().includes('WHEEL HEIGHT'));
  assert(a.words().includes('0.0 m')&&a.words().includes('Sink 0.60 m/s'));
  assert(hasArc(a,...point(on),19)&&hasArc(b,...point(later),19));
  assert(!hasArc(a,...point(later),19));
  assert(hasArc(b,...point(on),5));
});

test('braked return removes Earth rotation, stops at the 120 km gate and invents no runway track',()=>{
  const s=at(land,1e6),g=draw(land,s,'entry');
  const start=event(land,'earthBrake'),end=event(land,'entry');
  assert.equal(s.phase,'entry');
  assert(g.words().includes('AT GATE')&&g.words().includes('Ends at the entry interface'));
  assert(g.words().includes('120 km')&&g.words().includes('500 km'));
  assert.doesNotMatch(g.words().join(' '),/runway|landed|17C/i);
  const [line]=track(g);
  assert.equal(track(g).length,1);
  assert.deepEqual(line.dash,[]);
  const arc=(Math.atan2(end.y,end.x)-Math.atan2(start.y,start.x)-7.2921159e-5*(end.t-start.t))*RE;
  const lastTick=Math.round(arc/1000).toLocaleString('en-US')+' km';
  assert(g.words().includes(lastTick));
  near(line.path.at(-1)[0],882);
  near(line.path.at(-1)[1],590-399*120/500);
  assert(hasArc(g,...line.path.at(-1),19));
});

test('failed paths, blocked launches and stale plans cannot present a successful return',()=>{
  const miss=planLunar19({...options,bias:-1,correct:false}),s=at(miss,1e6);
  assert.equal(s.phase,'failed');
  const failed=draw(miss,s,'entry');
  assert(failed.words().includes('STOPPED'));
  assert(failed.words().includes('Lunar impact'));
  assert(failed.words().includes('No Earth approach to plot'));
  assert.equal(track(failed).length,0);
  const direct=planLunar19({...options,entryMode:'direct'}),heat=draw(direct,at(direct,1e6),'entry');
  assert(heat.words().includes('Entry heat limit exceeded'));
  assert(!heat.words().includes('AT GATE'));
  const low=draw(planLunar19({...options,prop:3600}),null,'system');
  assert(low.words().includes('BLOCKED')&&low.words().includes('Insufficient propellant'));
  const changed=draw(free,at(land,2000),'moon');
  assert(changed.words().includes('Awaiting updated plan'));
  assert.equal(track(changed).length,0);
  for(const mode of modes){
    const blank=draw(null,null,mode);
    assert(blank.words().includes('Trajectory unavailable'));
    assert.equal(track(blank).length,0);
    draw({path:[null,{}],events:[]},{},mode);
  }
});

test('all labels have disjoint slots at instrument size and after uniform letterboxing',()=>{
  for(const plan of [free,land,planLunar19({...options,route:'land',site:'near'}),
      planLunar19({...options,route:'orbit'}),planLunar19({...options,entryMode:'brake'})]){
    const f=startLunar19(plan);
    let t=0;
    for(const e of plan.events){
      const s=advanceLunar19(f,e.t-t);t=s.t;
      for(const mode of modes)draw(plan,s,mode,{width:824,height:530});
    }
  }
  const g=draw(free,null,'moon',{width:1080,height:420});
  assert(hasArc(g,180+474/2,394/2,102));
});
