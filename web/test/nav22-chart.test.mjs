import test from 'node:test';
import assert from 'node:assert/strict';
import {createNav22,actionNav22,drawNav22,panelNav22} from '../src/nav22.js';
import {planLunar19,readLunar19,startLunar19} from '../src/lunar19.js';

// Exercise the actual desktop and stereo drawing path with a recording
// context. Reserve full text widths, including CJK and Spanish, on purpose.
function canvas(){
  const stack=[],words=[],arcs=[],lines=[],seen=[];
  let ox=0,oy=0,k=1,pts=[];
  const check=(...values)=>assert.ok(values.every(Number.isFinite),'Invalid canvas value');
  const xy=(x,y)=>{check(x,y);return {x:ox+k*x,y:oy+k*y}};
  const g={words,arcs,lines,stack,seen,
    save(){stack.push([ox,oy,k]);},restore(){[ox,oy,k]=stack.pop();},
    clearRect:check,translate(x,y){ox+=x*k;oy+=y*k;},scale(x,y){assert.equal(x,y);k*=x;},
    createLinearGradient(...p){check(...p);return {addColorStop(){}};},
    rect:check,roundRect:check,
    arc(x,y,r,a,b){check(r,a,b);assert.ok(r>=0);arcs.push({...xy(x,y),r:r*k});},
    beginPath(){pts=[];},moveTo(x,y){pts.push(xy(x,y));},lineTo(x,y){pts.push(xy(x,y));},
    setLineDash(){},fill(){},clip(){},stroke(){lines.push({pts,c:this.strokeStyle,w:this.lineWidth});},
    fillText(value,x,y,width){
      assert.doesNotMatch(value,/undefined|Infinity|NaN|\bnull\b/u);
      const p=xy(x,y),w=width*k,h=Number(this.font.match(/(\d+)px/)[1])*k;
      const l=p.x-w*(this.textAlign==='center'?.5:this.textAlign==='right'?1:0);
      words.push({value,l,r:l+w,t:p.y-h/2,b:p.y+h/2});seen.push(value);
    }
  };
  return g;
}
function draw(lab,{width=1440,height=840,lang='en',snapshot}={}){
  const g=canvas();
  drawNav22(g,{lab,width,height,lang,snapshot});
  assert.equal(g.stack.length,0);
  for(const [i,a] of g.words.entries()){
    assert.ok(a.l>=0&&a.t>=0&&a.r<=width&&a.b<=height,'outside '+a.value);
    for(const b of g.words.slice(i+1)){
      if(a.l>=b.r||b.l>=a.r||a.t>=b.b||b.t>=a.b)continue;
      assert.fail([lab.page,lab.yaw,lab.tilt,JSON.stringify(a),JSON.stringify(b)].join(' / '));
    }
  }
  return g;
}

test('three localized pages share one frozen forecast and have distinct, legible stereo commands',()=>{
  const l=createNav22({normal:10}),f=l.forecast;
  for(const page of ['system','moon','earth']){
    assert.equal(l.page,page);
    for(const [lang,title,heading] of [['en','Prediction only','Orbital lab'],['zh-Hans','仅供预测','轨道实验室'],['es','Solo predicción','Laboratorio orbital']]){
      const p=panelNav22(l,lang);
      assert.equal(p.keys.length,14);
      assert.equal(new Set(p.keys.map(k=>k.id)).size,14);
      assert.equal(p.heads.length,4);assert.equal(p.title,heading);
      assert.ok(p.keys.every(k=>k.id.startsWith('nav22-')&&k.name.length&&k.sub.length));
      for(const [width,height] of [[1440,840],[1440,755],[640,480],[916,392]]){
        const g=draw(l,{lang,width,height});
        assert.ok(g.seen.includes(title));
        assert.ok(g.lines.length>5);assert.ok(g.arcs.length>2);
        if(page==='system')assert.ok(g.lines.some(x=>x.w===7&&x.pts.length>=2));
      }
    }
    assert.ok(actionNav22(l,'nav22-page'));
    assert.equal(l.forecast,f);
  }
});

test('rotation changes the spatial image without rerunning the dynamics',()=>{
  const l=createNav22(),f=l.forecast;
  function trace(g){return g.lines.find(x=>x.c==='#73f0d3'&&x.pts.length>80).pts;}
  const a=trace(draw(l));
  actionNav22(l,'nav22-rotate');
  const b=trace(draw(l));
  actionNav22(l,'nav22-tilt');
  const c=trace(draw(l));
  assert.notDeepEqual(a,b);assert.notDeepEqual(b,c);assert.equal(l.forecast,f);
  for(const page of ['system','moon','earth']){
    assert.equal(l.page,page);
    for(let n=0;n<12;n++){
      draw(l);
      actionNav22(l,'nav22-rotate');
      if(n%2===0)actionNav22(l,'nav22-tilt');
    }
    actionNav22(l,'nav22-page');
  }
});

test('a stale snapshot or invalid source suppresses the plotted transfer and its controls',()=>{
  const p=planLunar19({prop:14000}),s=readLunar19(startLunar19(p));
  const l=createNav22({snapshot:s,plan:p});
  assert.ok(draw(l,{snapshot:s}).seen.includes('Prediction only'));
  const bad={...s,prop:s.prop-1};
  const changed=draw(l,{snapshot:bad});
  assert.ok(changed.seen.includes('Flight data changed. Reopen the lab.'));
  assert.equal(changed.lines.filter(x=>x.pts.length>4).length,0);
  assert.equal(panelNav22(l,'en',bad).keys.length,0);
  assert.ok(draw(createNav22({snapshot:{}})).seen.includes('Invalid study input'));
});

test('a real frame draws the mapped Earth. Study coordinates never imply the Dallas corridor',()=>{
  const start={lat:32.91569901,lon:-97.02600098};
  const window={epoch:0,wait:150,basis:{radial:[0,0,1],prograde:[1,0,0],normal:[0,1,0]}};
  const mapped=draw(createNav22({start,window,page:'earth'}));
  assert.ok(mapped.seen.includes('Launch frame · Earth rotating'));
  assert.ok(mapped.lines.some(x=>x.c==='#7db8ae'&&x.pts.length>300));
  const relative=draw(createNav22({page:'earth'}));
  assert.ok(relative.seen.includes('Relative grid · arbitrary meridian'));
  assert.ok(!relative.lines.some(x=>x.c==='#7db8ae'));
  assert.ok(!relative.seen.some(x=>x==='KDFW'||x.includes('17C')));
});

test('blocked, missed and dry studies have no landing verdict',()=>{
  for(const options of [{prop:0},{dv:3097.9151706261046},{trimNormal:10},{brake:false}]){
    const l=createNav22(options);
    for(let i=0;i<3;i++){
      const g=draw(l);
      assert.ok(g.seen.includes(panelNav22(l).note));
      assert.ok(!g.seen.some(x=>x.includes('AT GATE')||x.includes('Landed')));
      actionNav22(l,'nav22-page');
    }
  }
});

test('two simulated Quest controllers can edit, chart and exit both parked and in-flight without sending flight commands',async()=>{
 const {rig,pose,press}=await import('./xr-pilot08-fixture.mjs');
 const {PANEL}=await import('../src/xr-seat.js');
 const {lunarTile19}=await import('../src/xr-lunar19.js');
 const {MoonOps19}=await import('../src/lunar-ops19.js');
 const {XRConsole}=await import('../src/xr-console.js');
 const {AUTO}=await import('../src/core.js');
 const s={auto:AUTO.off,t:0,prop:14000,crashed:0,gear:1,onGround:1,throttle:0,tas:0,alt:0};
 const core={s,deck:{onDeck:true},ringAir:{open:true},surface17:true,guard:{},m:{},
   depot17:{generation:1,stock:32000,open:false,reason:()=>''}};
 const {ctx,xr,read,tap,select,left,right,commands}=rig({core,city:{},hands:{brake:1,gear:true,throttle:0}});
 ctx.port17={toggle(){},freight:{enabled:true,actor:()=>null}};
 ctx.pilot22={active:false,canArm:false};
 ctx.moon21={active:false,canPractice:true};
 const op=ctx.moon19=new MoonOps19(ctx);
 document.createElement=()=>({getContext(){return {...canvas(),fillRect(){},strokeRect(){},closePath(){}};}});
 const ui=new XRConsole();
 function aim(device,id){
   const i=op.panel().keys.findIndex(k=>k.id===id);
   assert.ok(i>=0&&i<15,id+' absent from the lunar panel');
   const b=lunarTile19(i);
   device.targetRaySpace=pose(PANEL.x+((b.x+b.w/2)/PANEL.pixelsX-.5)*PANEL.width,
     PANEL.y+(.5-(b.y+b.h/2)/PANEL.pixelsY)*PANEL.height,-.26);
 }
 function choose(device,id){aim(device,id);tap(device,0);}
 try{
   read();select('moon19');assert.ok(xr.menu&&xr.moonPage);
   choose(left,'nav22');assert.ok(op.lab22);
   const p=op.m.preview(),copy=JSON.stringify(p);
   choose(right,'nav22-less');assert.equal(op.lab22.forecast.stop,'impact');
   choose(left,'nav22-reset');assert.ok(op.lab22.forecast.entryStudy);
   const v=op.labVersion;
   aim(left,'nav22-up');aim(right,'nav22-up');press(left,0);press(right,0);
   read();read();read();press(left);press(right);read();
   assert.equal(op.labVersion,v+1);assert.equal(op.lab22.config.normal,1);
   choose(left,'nav22-page');choose(right,'nav-show');
   assert.ok(op.labChart);ui.draw(ctx,xr,1);
   assert.equal(ui.mode,'lunar-menu');assert.ok(ui.menu.g.seen.includes('Prediction only'));
   assert.ok(ui.menu.g.seen.includes('Surveyed slope'));
   const rendered=ui.menu.map.version;
   ui.draw(ctx,xr,2);assert.equal(ui.menu.map.version,rendered);
   tap(right,5);assert.ok(op.lab22&&!op.labChart);
   tap(right,5);assert.ok(!op.lab22&&xr.menu&&xr.moonPage);
   assert.equal(JSON.stringify(op.m.preview()),copy);assert.equal(s.prop,14000);
   op.m.plan=p;op.m.flight=startLunar19(p);op.m.wait=0;op.m.result=op.m.read();
   s.prop=0;core.deck.onDeck=false;read();read();
   const frozen=JSON.stringify(op.m.flight);
   choose(left,'nav22');
   assert.ok(op.lab22&&op.lab22.initial.source==='snapshot');
   choose(right,'nav22-fuel');assert.equal(op.lab22.initial.fuel,op.m.result.prop);
   choose(left,'nav22-brake');assert.equal(op.lab22.forecast.direct,true);
   choose(right,'nav-show');assert.ok(op.labChart);
   ui.draw(ctx,xr,3);assert.ok(ui.menu.g.seen.includes('120 km · direct, heat untested'));
   tap(right,5);tap(right,5);
   assert.equal(JSON.stringify(op.m.flight),frozen);
   assert.ok(!op.lab22&&op.m.owns&&!op.m.running);
   assert.equal(s.prop,0);assert.deepEqual(commands,[]);
 }finally{ui.dispose();}
});
