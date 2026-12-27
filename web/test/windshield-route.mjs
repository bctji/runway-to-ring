// Offline controls-to-canvas check. No renderer, DOM, browser or WebGL.
// A sampled pilot copies the percentages actually painted on the windshield.
// Gear, brake and reference selections are separate button commands.
import assert from 'node:assert/strict';
import { DT, START } from '../src/core.js';
import { bodyAxes, add, scale, three } from '../src/frames.js';
import { guidance, motion, viewMode } from '../src/windshield-math.js';
import { layout, drawWindshield, vsiRange } from '../src/windshield-draw.js';

const white='#fcfeff', blue='#84d8ff';
const near=(a,b,tol,name)=>assert(Math.abs(a-b)<tol, name+' painted '+a+' vs '+b);
const count=(map,key)=>{map[key]=(map[key]||0)+1;};

// Record final text and colors at the real drawing calls, including targets
// which have returned to zero. The test pilot cannot see unprinted decimals.
export function recorder(){
  const words=[];
  const noop=()=>{};
  const g={words, clearRect(){words.length=0;}, fillText(text,x,y){
    assert(Number.isFinite(x)&&Number.isFinite(y));
    assert(!/NaN|undefined|Infinity/.test(text),text);
    words.push({text,x,y,color:this.fillStyle});
  },createLinearGradient(){return {addColorStop:noop};}};
  for(const name of ['save','restore','setTransform','beginPath','lineTo','moveTo','arc','stroke','fill',
      'strokeText','fillRect','rect','roundRect','clip','translate','rotate','scale','setLineDash','bezierCurveTo','quadraticCurveTo'])g[name]=noop;
  return g;
}

export function cameraFor(axes,box) {
  const right=three(axes.right), down=three(axes.down), fwd=three(axes.fwd);
  const v=Array(16).fill(0), p=Array(16).fill(0);
  for(let i=0;i<3;i++){
    v[i*4]=right[i];v[i*4+1]=-down[i];v[i*4+2]=-fwd[i];
  }
  p[5]=Math.sqrt(3);p[0]=p[5]*box.h/box.w;
  return { matrixWorldInverse:{elements:v},projectionMatrix:{elements:p} };
}

const parse=text=>{
  const digits=text.match(/([0-9.]+)%$/);
  assert(digits,'Missing percentage in '+text);
  const negative=/^(PUSH|L |LEFT|AFT|UP)/.test(text);
  return Number(digits[1])*(negative?-1:1)/100;
};
export function readPaint(g,box,stop=false) {
  const get=(color,fn)=>g.words.find(t=>t.color===color && fn(t));
  const read=(color,key,fn)=>{
    const t=get(color,fn);
    assert(t,'Missing '+color+' '+key);
    return parse(t.text);
  };
  const row=(color)=>{
    const result={};
    const lever=color===blue?'FD  ':'LEV ';
    result.throttle=read(color,lever,w=>w.text.startsWith(lever));
    if(stop&&color===blue)return result;
    result.yaw=read(color,'yaw',w=>w.y===box.yawY+(box.short?17:22));
    if(!stop){
      const stickY=box.stickY+(color===blue?21:0);
      for(const [axis,sign] of [['pitch',-1],['roll',1]]){
        result[axis]=read(color,axis,w=>w.y===stickY&&Math.sign(w.x-box.stickX)===sign&&w.text.endsWith('%'));
      }
    }
    for(const [axis,pair] of [['tx','I/K'],['ty','J/L'],['tz','U/M']]){
      const keys=g.words.find(w=>w.text===pair);
      result[axis]=keys?read(color,axis,w=>w.y===keys.y&&w.text.endsWith('%')):0;
    }
    return result;
  };
  return { actual:row(white), request:row(blue),engine:read('#9dcad1','ENG',w=>w.text.startsWith('ENG ')) };
}

async function fly(plain) {
  const {ready}=await import('../../tools/launch07.mjs');
  const {Journey07}=await import('../src/journey07.js');
  const {core,city,hands}=await ready({plain});
  const j=new Journey07(.6),s=core.s,queue=[],stageCounts={},viewCounts={},frameCounts={},jets={};
  const direct07={active:true,hand:hands,j};
  const ctx={ START,core,s,cityGuard:city,direct07,input:{hands},VIEWS:['chase','cockpit'],state:{running:1,warp:1} };
  const g=recorder();
  let previous,view=0,stopSeen=false,target={...hands},changes=0,pilotControls=0;
  for(let tick=0;tick<160000;tick++){
    let cue=j.read(core,hands,city);
    if(j.armed&&j.commit(core))cue=j.read(core,hands,city);
    direct07.cue=cue;
    assert(!j.fail,j.fail);
    if(j.finished){assert.equal(guidance(ctx,true),null);break;}
    if(previous!==j.phase){
      previous=j.phase;
      queue.length=0;target={...hands};
    }
    if(tick%5===0){
      const sample=guidance(ctx,false);
      assert(sample,'No display target at '+s.t+' in '+j.phase);
      ctx.state.view=view++%2;
      const mode=viewMode(ctx,true);
      assert(mode);
      count(viewCounts,mode);count(stageCounts,j.phase);
      const box=layout(1280,720,{chase:mode==='chase',top:66,bottom:52});
      ctx.P=[s.siteE,s.siteN,s.siteU];
      ctx.axes=bodyAxes([s.qw,s.qx,s.qy,s.qz]);
      ctx.cam=add(ctx.P,add(scale(ctx.axes.fwd,-70),scale(ctx.axes.down,-14)));
      ctx.camera=cameraFor(ctx.axes,box);
      const m=motion(ctx);count(frameCounts,m.frame);
      const before=core.hash();
      drawWindshield(g,box,ctx,m,sample,vsiRange(m.vertical,m.frame==='RING'));
      assert.equal(core.hash(),before);
      const {actual,request,engine}=readPaint(g,box,sample.stop);
      const tolerance=sample.trim ? .000501 : .00501;
      near(engine,s.throttle,.00501,'drive');
      for(const [k,a] of Object.entries(actual)) near(a,hands[k]||0,tolerance,k+' hand');
      for(const [k,a] of Object.entries(request)) near(a,cue.aim[k]||0,tolerance,k+' demand');
      if(sample.stop){
        stopSeen=true;
        assert(g.words.some(w=>w.text.includes('BRAKES')));
      }
      if(sample.velocityMode)assert(!sample.ref);
      if(sample.trim){
        assert(g.words.some(w=>w.text==='PWR · LIFT'));
        assert(g.words.some(w=>w.text==='FORE/AFT'));
      }
      for(const k of ['tx','ty','tz'])if(request[k])count(jets,k);
      // The other actions remain discrete buttons in the route panel.
      queue.push({tick:tick+30,request:{...request,gear:cue.aim.gear,brake:cue.aim.brake},action:cue.action});
      pilotControls++;
    }
    if(queue.length&&queue[0].tick<=tick){
      const next=queue.shift();
      target=next.request;
      if(next.action&&!j.armed&&j.select(next.action,core))changes++;
    }
    for(const k of ['pitch','roll','yaw','tx','ty','tz','throttle']){
      const delta=(k==='throttle'?.6:1.6)*DT;
      hands[k]+=Math.max(-delta,Math.min(delta,(target[k]||0)-hands[k]));
    }
    hands.gear=!!target.gear;hands.brake=+!!target.brake;
    core.controls(hands);city.step(core,hands,1);
  }
  assert(j.finished&&!s.auto&&!s.crashed&&!city.hit&&!city.takes&&!core.guard.saves);
  assert(Object.keys(stageCounts).length===5 && changes===3 && stopSeen);
  assert(core.deck.onDeck && core.deck.tdPad===1 && core.deck.tdVerdict===1);
  console.log(JSON.stringify({plain,pilotControls,stageCounts,viewCounts,frameCounts,jets,changes,stopSeen,
    parked:s.t,pad:core.deck.tdPad+1,offset:core.deck.tdOff,guard:core.guard.saves,city:city.takes}));
}
if(import.meta.main&&!process.env.NODE_TEST_CONTEXT) await fly(process.argv.includes('--plain'));
