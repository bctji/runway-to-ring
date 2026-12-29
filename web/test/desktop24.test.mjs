import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  createDesktop24 as make,commandDesktop24 as send,stepDesktop24 as step,
  restoreDesktop24 as restore,drawDesktop24 as paint,desktopSize24,
  createPrairie24,restorePrairie24,stepPrairie24
} from '../src/desktop24.js';
import {field24} from '../src/desktop24-flight.js';
import {prairieProject24 as project} from '../src/desktop24-scene.js';

const begin=(course=0)=>{
  const s=make();
  assert.ok(send(s,'ok'));
  for(let i=0;i<course;i++) assert.ok(send(s,'right'));
  assert.ok(send(s,'ok'));
  assert.equal(s.app,'flight');
  assert.equal(s.flight.mode,'fly');
  assert.equal(s.flight.course,course);
  return s;
};
const saved=s=>restore(JSON.stringify(s));
const near=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,[a,b].join(' vs '));

test('One directional controller visits both household apps, sets the wallpaper and leaves a checklist',()=>{
  const s=make();
  assert.deepEqual(desktopSize24,{width:640,height:480});
  assert.equal(send(s,'back'),false);
  for(const k of ['down','ok','right','ok']) assert.ok(send(s,k));
  assert.equal(s.app,'album');
  assert.equal(s.wallpaper,1);
  send(s,'left');
  assert.equal(s.photo,0);
  assert.equal(s.wallpaper,1);
  for(const k of ['back','right','ok','up','ok','down','ok']) assert.ok(send(s,k));
  assert.equal(s.app,'notes');
  assert.deepEqual(s.checks,[true,false,false,true]);
  const q=saved(s);
  assert.deepEqual(q,s);
  send(q,'ok');
  assert.equal(q.checks[0],false);
  assert.equal(s.checks[0],true);
  assert.ok(send(q,'back'));
  assert.equal(send(q,'back'),false);
  assert.equal(send(q,'cut'),false);
  assert.equal(send(q,'retry'),false);
  assert.equal(send(q,'launch'),false);
});

test('A return to the desk preserves a paused cockpit exactly, then only accepted time advances it',()=>{
  const s=begin();
  step(s,4.56,{bank:.22});
  assert.ok(send(s,'back'));
  assert.equal(s.flight.mode,'pause');
  const pause=structuredClone(s.flight);
  for(const action of ['down','ok','left','ok']) send(s,action);
  step(s,300,{bank:1,pitch:-1,power:1});
  assert.deepEqual(s.flight,pause);
  const q=saved(s);
  assert.equal(q.wallpaper,2);
  for(const action of ['back','up','ok']) assert.ok(send(q,action));
  step(q,3);
  assert.deepEqual(q.flight,pause);
  send(q,'ok');
  assert.equal(q.flight.mode,'fly');
  const plain=restorePrairie24(q.flight);
  stepPrairie24(plain,.46,{pitch:.25});
  step(q,.46,{pitch:.25});
  assert.deepEqual(q.flight,plain);
  send(q,'ok');
  const t=q.time;
  for(const dt of [0,NaN,Infinity,-2]) step(q,dt);
  assert.equal(q.time,t);
  assert.equal(q.flight.mode,'pause');
});

test('All three lessons can be landed and stopped under real stick inputs',t=>{
  for(let course=0;course<3;course++) {
    const s=begin(course),hold=[.16,1.8,.25][course];
    step(s,hold,{bank:course?-1:1});
    step(s,18.57-hold);
    assert.ok(!s.flight.ground && s.flight.h>0);
    step(s,.67,{pitch:1,power:-1});
    assert.equal(s.flight.mode,'fly');
    assert.ok(s.flight.ground && s.flight.touch);
    assert.equal(s.attempts,0,'contact alone is not a landing');
    assert.equal(s.flight.score,0);
    const q=saved(s);
    assert.ok(q);
    for(const o of [q,s]) {
      step(o,14);
      assert.equal(o.flight.mode,'landed',JSON.stringify(o.flight));
      assert.equal(o.flight.v,0);
      assert.ok(o.flight.z>o.flight.touch.z && o.flight.z<field24.length);
      assert.ok(Math.abs(o.flight.touch.x)<.55);
      assert.ok(o.flight.touch.sink<1.35);
      assert.ok(o.flight.score>72 && o.flight.score<=100);
      assert.equal(o.best[course],o.flight.score);
      assert.equal(o.attempts,1);
      assert.equal(o.landings,1);
      step(o,30,{power:1});
      assert.equal(o.attempts,1);
      assert.ok(saved(o));
    }
    assert.deepEqual(s,q);
    t.diagnostic(JSON.stringify({course,score:q.flight.score,
      touch:q.flight.touch,stop:q.flight.z,seconds:q.flight.time}));
  }
});

test('Feedback distinguishes an idle landing, a softer flare, an overrun and a short landing',()=>{
  const plain=begin(),soft=begin();
  for(const q of [plain,soft]) {
    step(q,18.6);
    step(q,.65,{pitch:q===plain?0:1,power:-1});
    step(q,12);
    assert.equal(q.flight.mode,'landed');
  }
  assert.ok(soft.flight.touch.sink<plain.flight.touch.sink);
  assert.ok(soft.flight.score>=plain.flight.score+8);
  assert.ok(send(soft,'ok'));
  step(soft,21);
  assert.equal(soft.flight.mode,'fly');
  assert.ok(soft.flight.ground);
  assert.equal(soft.landings,1);
  step(soft,40);
  assert.equal(soft.flight.reason,'long');
  assert.equal(soft.flight.mode,'lost');
  assert.ok(saved(soft));
  assert.equal(soft.landings,1);
  assert.equal(soft.attempts,2);
  assert.ok(send(soft,'retry'));
  step(soft,12,{pitch:-1});
  assert.equal(soft.flight.reason,'short');
  assert.equal(soft.flight.score,0);
  assert.equal(soft.landings,1);
  assert.equal(soft.attempts,3);
  assert.ok(soft.best[0]>plain.best[0]);
});

test('Uncorrected crosswind, a hard impact, excessive bank and an overpull lose the exercise',()=>{
  const cross=begin(1);
  step(cross,25);
  assert.equal(cross.flight.reason,'grass');
  assert.ok(cross.flight.x>field24.halfWidth);
  const hard=begin();
  step(hard,17.1);
  step(hard,3,{pitch:-1});
  assert.equal(hard.flight.reason,'hard');
  assert.ok(hard.flight.touch.sink>2.85);
  const away=begin();
  step(away,20,{bank:1});
  assert.equal(away.flight.reason,'away');
  const stall=begin();
  let seen=false;
  for(let i=0;i<1100;i++) {
    step(stall,1/60,{pitch:1});
    seen ||= stall.flight.stall;
  }
  assert.ok(seen);
  for(const s of [cross,hard,away,stall]) {
    assert.equal(s.flight.mode,'lost');
    assert.equal(s.flight.score,0);
    assert.equal(s.landings,0);
    assert.equal(s.attempts,1);
    assert.ok(saved(s));
  }
});

test('A simulated idle command after contact gives the same rollout across six step rates',()=>{
  for(const hz of [24,30,50,60,72,90]) {
    const s=begin();
    for(let i=0;i<35*hz;i++) {
      if(i===20*hz) assert.ok(send(s,'cut'));
      step(s,1/hz);
    }
    assert.equal(s.flight.mode,'landed');
    near(s.flight.touch.z,123.75,.15);
    near(s.flight.touch.sink,1.745,.006);
    near(s.flight.z,310.81,.35);
  }
});

test('Partial or contradictory computer and trainer saves are rejected',()=>{
  for(const course of ['map',-1,1.33,null,Infinity]) assert.equal(createPrairie24(course).course,0);
  const s=begin();
  step(s,19.5);
  send(s,'cut');
  step(s,15);
  assert.ok(saved(s));
  for(const patch of [
    {version:1},{app:'notes'},{flight:null},{icon:9},{checks:[true]},{best:[0,0,0]},
    {time:NaN},{landings:2},{attempts:-1},{wallpaper:3},{photo:.3},{alien:7}
  ]) assert.equal(restore({...s,...patch}),null);
  for(const patch of [
    {h:Infinity},{ground:false},{score:0},{mode:'ready'},{z:2000},{power:-.2},
    {course:3},{bank:4},{v:10},{reason:'grass'},{touch:null},{touch:{x:1}},
    {touch:{...s.flight.touch,x:24}},{touch:{...s.flight.touch,sink:3.2}}
  ]) assert.equal(restore({...s,flight:{...s.flight,...patch}}),null);
  for(const v of ['',null,'{}',false,'{',' '.repeat(4097)]) assert.equal(restore(v),null);
});

test('Every exercise can be interrupted through manoeuvring, stall, drift and rollout',()=>{
  for(let j=0;j<12;j++) {
    const s=begin(j%3);
    for(let n=0;n<500;n++) {
      const input={
        pitch:j%4===0?1:.14*Math.sin(n*.12+j*.85),
        bank:j%4===1?-.5:.04*Math.sin(n*.27),
        power:n>175?-1:0
      };
      step(s,.1,input);
      assert.ok(saved(s),JSON.stringify(s));
      if(s.flight.mode!=='fly') break;
    }
  }
});

test('The 3D runway projects with perspective, bank, yaw and clipping behind the eye',()=>{
  const f=createPrairie24();
  const p=project(f,0,0,0),right=project(f,22,0,0),far=project(f,0,0,1210);
  assert.ok(right[0]>p[0] && p[0]>320);
  assert.ok(p[1]>far[1] && far[1]>142);
  const closer={...f,z:-160,h:12};
  const span=(s,z)=>project(s,22,0,z)[0]-project(s,-22,0,z)[0];
  assert.ok(span(closer,0)>span(f,0)*2.8);
  const banked={...f,bank:.33};
  assert.ok(project(banked,22,0,0)[1]<project(banked,-22,0,0)[1]);
  assert.ok(project({...f,yaw:.12},0,0,0)[0]<p[0]-55);
  assert.equal(project(f,0,0,-510),null);
});

// A recording canvas checks all geometry commands on a single CPU worker.
// The host is responsible for glyph, material and headset image inspection.
function recorded() {
  const lines=[],colors=new Set();
  let depth=0,calls=0,polys=0;
  const finite=(...n)=>{
    assert.ok(n.every(Number.isFinite),'non-finite draw argument');
    ++calls;
  };
  return {
    lines,colors,get depth(){return depth},get calls(){return calls},get polys(){return polys},
    save(){depth++},restore(){assert.ok(--depth>=0)},
    set fillStyle(v){colors.add(v)},set strokeStyle(v){colors.add(v)},
    moveTo:finite,lineTo:finite,scale:finite,arc:finite,translate:finite,rotate:finite,
    rect:finite,fillRect:finite,stroke(){},closePath(){},fill(){polys++},clip(){},beginPath(){},
    fillText(text,x,y,w) {
      finite(x,y,w);
      assert.ok(text && w>0 && x>=0 && x<640 && y>0 && y<480);
      assert.doesNotMatch(text,/undefined|NaN|Infinity/);
      assert.match(this.font,/Ring CJK/);
      lines.push(text);
    }
  };
}
function render(s,lang,xr=false) {
  const ctx=recorded(),was=structuredClone(s);
  paint(ctx,s,{lang,xr,model:{charge:.471},house:{lights:true}});
  assert.deepEqual(s,was);
  assert.equal(ctx.depth,0);
  assert.ok(ctx.calls>70 && ctx.colors.size>8);
  return ctx;
}
test('All three languages render the desktop, household apps, instruments and both outcomes',()=>{
  for(const [lang,title,night,good,bad] of [
    ['en','Prairie Flyer','Night','Stopped on 17','Try another approach'],
    ['es','Vuelo texano','Noche','Parada en pista 17','Prueba otra aproximación'],
    ['zh-Hans','草原飞行','夜航','已在 17 跑道停稳','再来一次进近']
  ]) {
    const s=make();
    assert.ok(render(s,lang).lines.includes(title));
    send(s,'down');send(s,'ok');
    for(let i=0;i<3;i++) {
      assert.ok(render(s,lang).lines.length>=7);
      send(s,'right');
    }
    send(s,'back');send(s,'down');send(s,'ok');
    assert.ok(render(s,lang,true).lines.includes('47%'));
    const f=begin(2);
    const cabin=render(f,lang);
    assert.ok(cabin.polys>180 && cabin.lines.includes(title));
    send(f,'ok');render(f,lang);
    send(f,'back');send(f,'ok');send(f,'ok');
    step(f,19);
    send(f,'cut');
    step(f,15);
    assert.ok(render(f,lang).lines.includes(good));
    send(f,'retry');
    step(f,15,{pitch:-1});
    const report=render(f,lang,true);
    assert.ok(report.lines.includes(bad));
    assert.ok(report.lines.some(v=>v.includes(night)));
    assert.ok(report.lines.some(v=>v.startsWith('A  ') && v.includes(' B  ')));
  }
});
