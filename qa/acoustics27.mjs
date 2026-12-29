// Independent Chrome readback. Use normal controls on the built game.
// node qa/acoustics27.mjs [proof/ears] [build-web/index.html] [en] [--onset] [--track] [--sonic]
// --onset covers the full first sound path at normal speed. --track uses
// the player's optional L control. Otherwise look with a real mouse drag.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const args=process.argv.slice(2),[out='proof/ears',file='build-web/index.html',lang='en']=args.filter(x=>!x.startsWith('--'));
const onset=args.includes('--onset'),track=args.includes('--track'),sonic=args.includes('--sonic');
const route=sonic?'sonic':'scenic';
const dest=resolve(out);
mkdirSync(dest,{recursive:true});
const url=/^https?:/.test(file)?new URL(file):pathToFileURL(resolve(file));
for(const [key,value] of Object.entries({homecoming:route,q:'low',res:'fixed',lang}))url.searchParams.set(key,value);
const report={ok:false,lang,onset,track,route,shots:{},errors:[]};
const save=()=>writeFileSync(resolve(dest,'acoustics27.json'),JSON.stringify(report,null,2));
const browser=await chromium.launch({headless:true,channel:'chrome',args:graphicsArgs()});
const page=await browser.newPage({viewport:{width:1440,height:860}});
page.setDefaultTimeout(90000);
const problem=message=>{report.errors.push(message.slice(0,800));console.log('Error',message.slice(0,400))};
page.on('pageerror',e=>problem(e.stack||e.message));
page.on('console',m=>{if(m.type()==='error'&&!m.location().url.includes('favicon.ico'))problem(m.text())});
const wait=(fn,timeout=120000)=>page.waitForFunction(fn,null,{timeout,polling:60});
const until=(time,timeout=150000)=>page.waitForFunction(t=>orbitSketch.core.s.t>=t||
  orbitSketch.ctx.ferry27.d.failed,time,{timeout,polling:40});
const key=k=>page.keyboard.press(k);
const mission=()=>page.locator('[data-home24="mission27"]:visible').first().click({timeout:5000});

// Passive analyser branches have no destination. Leave user volume,
// mute, the gallery of ambient voices and the aircraft's clock alone.
function instrument(){
  const {ctx:c}=window.orbitSketch,h=c.home24,f=c.ferry27,b=f.beacon,pass=f.spec.pass;
  const {sin,cos,hypot,atan2,abs,sqrt}=Math;
  const sonic=f.route==='sonic';
  const data={samples:[],path:[],pulses:[],errors:[],pictures:{},vacuum:0,clean:0,pressure:0,airFrames:0,peakEar:0,peakBank:0,
    peakOutput:0,peakDrive:0,peakVacuum:0,peakAmbient:0,maxError:0,maxMach:0,visible:0};
  const taps=new Map(),pulseNodes=new Map(),captures={};
  let last=-Infinity,frame;
  function measure(node){
    if(!node)return 0;
    let tap=taps.get(node);
    if(!tap){
      const analyser=node.context.createAnalyser();
      analyser.fftSize=2048;
      node.connect(analyser);
      tap={analyser,pcm:new Float32Array(analyser.fftSize)};taps.set(node,tap);
    }
    const {analyser,pcm}=tap;
    analyser.getFloatTimeDomainData(pcm);
    let p=0;
    for(const x of pcm)p+=x*x;
    return sqrt(p/pcm.length);
  }
  // Compute slant independently of the observer module. The district
  // camera is in a tangent plane. Sound follows the unrolled air layer.
  function geometry(eye){
    const d=c.core.deck,s=c.core.s,r=5000-d.height;
    const theta=Math.PI/6+d.sectorS/5000,delta=theta-7516/5000;
    const earArc=7516+5000*atan2(-eye.z,5000-eye.y);
    const diff=theta-earArc/5000;
    const x=d.c-270-eye.x,y=5000-r*cos(delta)-eye.y,z=-r*sin(delta)-eye.z;
    const sound=hypot(5000*atan2(sin(diff),cos(diff)),x,r-hypot(5000-eye.y,eye.z));
    return {range:hypot(x,y,z),sound,delay:sound/340.294,throttle:s.throttle,mach:c.core.ringAir.airspeed/340.294,
      arc:5000*atan2(sin(diff),cos(diff)),across:x,high:hypot(5000-eye.y,eye.z)-r};
  }
  function projection(){
    const g=c.craft.group,cam=c.ring.open.camera,canvas=c.renderer.domElement;
    if(!g.visible||!b.track?.visible||!cam||!c.craft.mesh.visible)return null;
    const project=(x,y,z)=>{
      const p=g.position.clone().set(x,y,z).applyMatrix4(g.matrixWorld).project(cam);
      return [(p.x+1)*canvas.width/2,(1-p.y)*canvas.height/2,p.z];
    };
    const [x,y,z]=project(0,0,0),nose=project(16,0,0),tail=project(-17,0,0);
    const point=project(-12,-.7,5.2);
    const w=canvas.width,H=canvas.height;
    if(x<0||x>=w||y<0||y>=H||z< -1||z>1)return null;
    const earth=c.ring.scene?.earth,eye=b.track.local,dir=h.observer().frame.vector({x:eye[0],y:eye[1],z:eye[2]});
    const cosEarth=earth?(dir[0]*earth.x+dir[1]*earth.y+dir[2]*earth.z)/hypot(...dir):null;
    const {ear,frame}=h.observer(),a=frame.ring(ear);
    const k=((dir[1]<0?-1:1)*470-a[1])/dir[1];
    const aboveRim=k>1&&hypot(a[0]+k*dir[0],a[2]+k*dir[2])<4620;
    // Approximate Earth limb from the known 500 km station orbit. This
    // check distinguishes the black sky from Earth in a clear opening.
    const sky=aboveRim&&cosEarth!=null&&cosEarth<sqrt(1-(6371/6871)**2);
    return {x,y,w,H,nose,tail,point,aboveRim,cosEarth,sky,span:hypot(nose[0]-tail[0],nose[1]-tail[1]),
      plume:!!b.visual?.plumes?.mesh.visible,mist:!!b.visual?.mist?.mesh.visible,
      fill:c.craft.uniforms.uFill.value.toArray(),sun:c.craft.uniforms.uSunIn.value};
  }
  function image(name,p,sample){
    if(!p||captures[name])return;
    const canvas=c.renderer.domElement;
    // This callback runs during the graphics frame, before the browser
    // recycles the drawing buffer. Save its original unmodified pixels.
    captures[name]=canvas.toDataURL('image/png');
    const copy=document.createElement('canvas');
    copy.width=p.w;copy.height=p.H;
    const g=copy.getContext('2d',{willReadFrequently:true});g.drawImage(canvas,0,0);
    const pixels=g.getImageData(0,0,p.w,p.H).data;
    const luma=(x,y)=>{
      const i=4*(Math.round(x)+Math.round(y)*p.w);
      return .213*pixels[i]+.715*pixels[i+1]+.072*pixels[i+2];
    };
    const centre=[];
    for(let dx=-3;dx<=3;dx++)for(let dy=-3;dy<=3;dy++)centre.push(luma(p.x+dx,p.y+dy));
    centre.sort((a,b)=>a-b);
    let lo=255,hi=0;
    for(let i=0;i<pixels.length;i+=404){lo=Math.min(lo,pixels[i]);hi=Math.max(hi,pixels[i])}
    data.pictures[name]={...sample,projection:p,bodyMedian:centre[24],spanRed:hi-lo};
  }
  function sample(){
    const {core}=c,t=core.s.t;
    if(t===last||!h.active||!b.pose||!b.track||b.at!==t)return;
    const eye=h.area.view,tr=b.track,g=geometry(eye);
    const engine=c.sound.engine,room=h.audio,bank=b.audio.bank;
    const live=b.sound.voices[0],out=measure(engine?.master),ear=measure(room.arrival?.ear);
    const aircraft=measure(bank?.master);
    const roar=bank&&[...bank.sources].find(x=>x.loop&&x.buffer===engine.buffers.get('roar'));
    const drive=measure(roar)*(bank?.loops[0]?.drive.gain.value||0);
    // Follow the actual sample sources. Their scheduled pulses should
    // reach the shared ear, even as the engines fade away round the band.
    if(sonic&&bank)for(const src of bank.sources){
      if(src.loop)continue;
      const kind=['nose','tail'].find(k=>src.buffer===b.audio.cache.get(k));
      if(!kind)continue;
      let pulse=pulseNodes.get(src);
      if(!pulse){
        pulse={kind,t,source:0,ear:0,bank:0,out:0};
        pulseNodes.set(src,pulse);data.pulses.push(pulse);
      }
      pulse.source=Math.max(pulse.source,measure(src));
      pulse.bank=Math.max(pulse.bank,aircraft);
      pulse.ear=Math.max(pulse.ear,ear);
      pulse.out=Math.max(pulse.out,out);
    }
    const pool=measure(room.loops.get('pool')?.nodes?.at(-1));
    const normal=f.rate===1&&f.speed===1&&!h.paused&&room.routed&&engine?.ac?.state==='running';
    const p=t>pass-12&&t<pass+3?projection():null;
    const row={t,rate:f.rate,stage:f.d.phase,normal:!!normal,wet:h.area.swimming,inside:!!b.pose.inAir,
      eye:{x:eye.x,y:eye.y,z:eye.z,yaw:eye.yaw,pitch:eye.pitch},range:g.range,sourceDelay:g.delay,
      bearing:tr.bearing,elevation:tr.elevation,reason:tr.reason,thr:g.throttle,
      audioTime:engine?.ac?.currentTime,exposure:room.gate?.gain.value,master:engine?.master?.gain.value,
      ear,aircraft,pool,out,drive,routed:b.sound.routed,voices:b.sound.voices.length,
      emission:live?.emission,delay:live?.delay,pan:live?.pan,doppler:live?.doppler};
    if(sonic){
      row.branches=b.sound.voices.map(({emission,delay,reversed})=>({emission,delay,reversed}));
      if(normal&&t>pass-10&&t<pass+20&&t!==data.path.at(-1)?.t)
        data.path.push({t,arc:g.arc,across:g.across,high:g.high,mach:g.mach});
    }
    // One sample per distinct tick in measurement windows. Long accelerated
    // trips can otherwise fill a fixed row cap before the closest emission.
    if(t!==last&&(t<pass+3&&t>pass-8||t>1640&&t<1670&&normal||t-last>=(normal?.2:3))){
      data.samples.push(row);
      last=t;
    }
    if(f.d.failed)throw Error('Flight failed '+f.d.issue);
    if(h.pass.playing||f.feed)throw Error('Observer changed owner');
    if(room.failed||b.audio.failed)throw Error('Audio failure '+(room.failed||b.audio.failed));
    if(b.pose.inAir){
      data.firstAir??=row;data.airFrames++;
      if(g.sound<=8500)data.firstInRange??=row;
      data.maxMach=Math.max(data.maxMach,g.mach);
    }
    if(!normal)return;
    if(!b.pose.inAir&&!data.firstAir&&g.throttle>.01){
      data.vacuum++;
      if(t>1500&&g.range<10000)data.clean++;
      if(row.voices||row.routed||bank)throw Error('Aircraft audible in vacuum');
      data.peakVacuum=Math.max(data.peakVacuum,ear);
      data.peakAmbient=Math.max(data.peakAmbient,pool);
    }
    if(live){
      data.firstVoice??=row;
      data.maxError=Math.max(data.maxError,abs(live.emission+live.delay-t));
    }
    if(aircraft>1e-6&&ear>1e-6)data.firstSignal??=row;
    if(abs(t-pass)<2){
      data.peakEar=Math.max(data.peakEar,ear);
      data.peakBank=Math.max(data.peakBank,aircraft);
      data.peakDrive=Math.max(data.peakDrive,drive);
      data.peakOutput=Math.max(data.peakOutput,out);
      if(p&&p.span>20)data.visible++;
    }
    if(!sonic&&t>=pass-1.22&&t<pass-.66&&p?.sky)image('Skyline',p,row);
    if(sonic&&t>=pass-.48&&t<pass-.11)image('SonicApproach',p,row);
    if(t>=pass-.045&&t<pass+.24)image('Closest',p,row);
    if(t>=pass+(sonic ? .44:.36)&&t<pass+1.0)image('Received',p,row);
    data.pressure=b.shocks.length;
  }
  function tick(){
    try{sample()}catch(e){data.errors.push(String(e));return}
    frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
  window.read27={
    data,captures,
    stop(){
      cancelAnimationFrame(frame);
      for(const [source,tap] of taps)try{source.disconnect(tap.analyser)}catch{}
      taps.clear();pulseNodes.clear();
    }
  };
}

async function inspect(){
  return page.evaluate(()=>{
    const c=orbitSketch.ctx,h=c.home24,f=c.ferry27,b=f.beacon,gl=c.renderer.getContext();
    return {t:c.core.s.t,route:f.route,phase:f.d.phase,live:f.airborne,rate:f.rate,paused:h.paused,prop:c.core.s.prop,id:f.d.id,
      error:f.reason||f.d.issue,failed:f.d.failed,wet:h.area.swimming,eye:h.area.view,inAir:b?.pose?.inAir,
      closest:b.nearest,track:b.track,delay:b.sound.delay,mach:b.pose?.mach,shocks:b.shocks,
      volume:c.sound.volume(),ac:c.sound.state,frequency:c.sound.engine?.ac.sampleRate,
      routed:b.sound.routed,gl:gl.getError(),lost:gl.isContextLost()};
  });
}
async function shot(name){
  const q=report.shots[name]=await inspect();
  console.log(name,q.t,q.rate,q.track?.range,q.delay,q.ac,q.error);
  await page.screenshot({path:resolve(dest,name+'.png')});save();
  assert.equal(q.gl,0);assert(!q.lost&&q.wet>.75&&!q.failed);assert.deepEqual(report.errors,[]);
  return q;
}

// Aim between the approaching craft and its closest point. Desktop drag
// calibration is 4 mrad per pixel. Never write an observer or craft pose.
async function look(yaw,pitch){
  for(let k=0;k<6;k++){
    const {view,x,y}=await page.evaluate(()=>{
      const {home24,renderer}=orbitSketch.ctx;
      for(const a of [.68,.50,.77,.42])for(const b of [.52,.42,.65]){
        const x=Math.round(a*innerWidth),y=Math.round(b*innerHeight);
        if(document.elementFromPoint(x,y)===renderer.domElement)
          return {view:home24.area.view,x,y};
      }
      throw Error('No uncovered camera control');
    });
    const dx=Math.atan2(Math.sin(yaw-view.yaw),Math.cos(yaw-view.yaw));
    const dy=view.pitch-pitch;
    if(Math.hypot(dx,dy)<.024)return;
    await page.mouse.move(x,y);await page.mouse.down();
    await page.mouse.move(x+Math.round(dx/.004),y+Math.round(dy/.004));await page.mouse.up();
    await page.waitForTimeout(230);
  }
  throw Error('Camera drag did not settle');
}

async function collect(){
  const probe=await page.evaluate(()=>{
    const r=window.read27;if(!r)return null;
    r.stop();return {data:r.data,captures:r.captures};
  });
  if(!probe)return;
  report.readback=probe.data;
  for(const [name,png] of Object.entries(probe.captures)){
    writeFileSync(resolve(dest,name+'.png'),Buffer.from(png.split(',')[1],'base64'));
  }
  save();
}

// Independent sound-front check. At each rendered native sample measure
// travel from the actual aircraft to the water, along the direct arc and
// in both directions round the wheel. Include the observed Mach boundaries.
// No dependence on the game's wave solver or a preferred arrival time.
function checkPressure(m,hits){
  assert(m.maxMach>1&&m.path.length>100);
  const eligible=m.path.filter(s=>s.mach>=1);
  let crossings=0;
  for(let i=1;i<m.path.length;i++){
    const a=m.path[i-1],b=m.path[i];
    if((a.mach>=1)===(b.mach>=1))continue;
    crossings++;
    const f=(1-a.mach)/(b.mach-a.mach);
    const at=k=>a[k]+f*(b[k]-a[k]);
    eligible.push({t:at('t'),arc:at('arc'),across:at('across'),high:at('high'),mach:1});
  }
  assert.equal(crossings,2,'one measured entry and one exit');
  const circumference=2*Math.PI*5000;
  const arrivals=[0,-1,1].map(winding=>{
    let best;
    for(const p of eligible){
      const arc=p.arc+winding*circumference;
      if(Math.abs(arc)>circumference)continue;
      const distance=Math.hypot(arc,p.across,p.high),due=p.t+distance/340.294;
      if(!best||best.due>due)best={winding,due,emission:p.t,distance};
    }
    assert(best);return best;
  }).sort((a,b)=>a.due-b.due);
  report.fronts=arrivals;
  assert.equal(hits.length,6,'one direct and two returning pairs');
  assert.equal(m.pulses.length,hits.length,'one actual Web Audio source per observed crossing');
  for(let i=0;i<hits.length;i++){
    const q=hits[i],p=m.pulses[i],part=i%2?'tail':'nose',front=arrivals[i>>1];
    const predicted=front.due+(i%2 ? .38 : 0);
    assert(q.kind===part&&p.kind===part&&q.routed&&q.wrapped===(front.winding!==0));
    assert(Math.abs(q.arrival-predicted)<.035,'independent wave path disagrees with '+part+' at '+q.at);
    assert(Math.abs(q.arrival-q.emission-q.distance/340.294)<1e-5);
    if(i%2)assert(Math.abs(q.arrival-hits[i-1].arrival-.38)<1e-5);
    assert(q.at>=q.arrival&&q.at-q.arrival<.12&&Math.abs(p.t-q.at)<.12);
    assert(p.source>1e-6&&p.ear>1e-6&&p.bank>1e-6&&p.out>1e-6,'missing actual pressure buffer');
  }
  console.log('PRESSURE',hits.map(q=>q.arrival),'INDEPENDENT NOSES',arrivals.map(q=>q.due));
}

function check(){
  const m=report.readback,closest=report.shots.After.closest;
  assert.deepEqual(m.errors,[]);assert.deepEqual(report.errors,[]);
  assert(m.vacuum>0&&m.clean>0&&m.peakAmbient>1e-6,'no live, ambient-backed vacuum interval');
  assert.equal(m.peakVacuum,0,'a powered craft still above the air reached the pool ear');
  assert(m.firstAir&&m.firstVoice&&m.firstSignal&&m.visible>=4);
  if(sonic)checkPressure(m,report.shots.Return.shocks);
  else assert(!m.pressure&&m.maxMach>0&&m.maxMach<1,'subsonic observer heard a boom');
  assert(m.peakEar>1e-5&&m.peakBank>1e-5&&m.peakDrive>1e-5&&m.peakOutput>1e-5,'missing PCM in the Web Audio graph');
  assert(m.maxError<1e-5,'a voice arrived at the wrong time');
  assert(closest.visible&&closest.range>(sonic?250:90)&&closest.range<(sonic?330:150)&&closest.delay>0);
  const approach=m.pictures.Skyline,over=m.pictures.Closest;
  if(!sonic)assert(approach?.projection.sky&&approach.spanRed>64&&approach.projection.span>20,
    'no aircraft projected onto open sky');
  assert(over?.spanRed>64&&(sonic||over.projection.plume)&&over.projection.span>20,'no close view of the live ship');
  // Independently recompute the travel path at the exact closest point,
  // including the curved floor and the water-level ear in a tangent patch.
  const eye=over.eye,[x,y,z]=closest.at,r=Math.hypot(x,z),head=Math.hypot(5000-eye.y,eye.z);
  const d=Math.atan2(x,z)-7516/5000-Math.atan2(-eye.z,5000-eye.y);
  const arc=5000*Math.atan2(Math.sin(d),Math.cos(d));
  const travel=Math.hypot(arc,y-270-eye.x,r-head)/340.294;
  const slant=Math.hypot(r*Math.sin(d),y-270-eye.x,r*Math.cos(d)-head);
  assert(Math.abs(travel-closest.delay)<1e-6&&Math.abs(slant-closest.range)<1e-5);
  const voices=[];
  for(const row of m.samples){
    if(!row.normal||!row.routed||Math.abs(row.t-closest.t)>2)continue;
    const signal=sonic?row.branches.find(v=>!v.reversed&&Math.abs(v.emission-closest.t)<1):row;
    if(signal?.emission!=null)voices.push({...row,...signal});
  }
  const index=voices.findIndex(q=>q.emission>=closest.t);
  assert(index>0,'no received voices on both sides of the closest emission');
  const l=voices[index-1],u=voices[index];
  const fraction=(closest.t-l.emission)/(u.emission-l.emission);
  const crossed=l.t+fraction*(u.t-l.t),expected=closest.t+travel;
  report.closest={emission:closest.t,slant,travel,expected,crossed,firstObserved:u.t,
    timingError:crossed-expected,voiceBefore:l,voiceAfter:u};
  assert(Math.abs(crossed-expected)<.005&&u.t-l.t<.16,'incorrect arrival in the real-time mixer');
  assert(u.ear>1e-6&&u.aircraft>1e-6&&(sonic||u.drive>1e-6)&&u.out>1e-6,'the routed voice did not reach the mixer');
  assert(m.samples.every(s=>Math.abs(s.eye.x-eye.x)<1e-6&&Math.abs(s.eye.z-eye.z)<1e-6&&s.wet>.75),
    'the observer left the pool');
  if(onset){
    const start=m.firstInRange.t+m.firstInRange.sourceDelay;
    assert(m.firstAir.normal&&m.firstVoice.t>=start-.12&&m.firstVoice.t<=start+1,
      'first voice is inconsistent with the first thin air observation');
    assert(m.firstSignal.t>=start-.12&&m.firstSignal.t<=start+2,'initial pressure path missed the ear');
  }
  console.log('METRES / DELAY',slant,travel,'ARRIVES',expected,crossed,'RMS',u.aircraft,u.ear,u.pool);
}

try{
  await page.goto(url.href);
  await wait(()=>window.orbitSketch?.ctx?.ferry27?.active&&orbitSketch.state.whole&&
    orbitSketch.ctx.home24.area.s.time>.12||document.getElementById('fail')?.innerText);
  await page.evaluate(instrument);
  const ready=await shot('Ready');
  assert.equal(ready.t,0);assert.equal(ready.route,route,'unexpected route');
  await mission();
  await wait(()=>orbitSketch.ctx.ferry27.airborne||orbitSketch.ctx.ferry27.d.failed,10000);
  await wait(()=>orbitSketch.ctx.sound?.engine?.ac?.state==='running'&&orbitSketch.ctx.home24.audio.routed,15000);
  await until(1);
  await key('e');await wait(()=>orbitSketch.ctx.ferry27.rate>1,5000);
  await until(onset?1640:1629,240000);
  await key(',');await wait(()=>orbitSketch.ctx.ferry27.rate===1,5000);
  await wait(()=>window.read27.data.clean>=5||window.read27.data.errors.length,12000);
  const vacuum=await shot('Vacuum');assert(!vacuum.inAir&&!vacuum.routed);
  if(!onset){
    await key('e');await wait(()=>orbitSketch.ctx.ferry27.rate>1,5000);
  }
  const lookAt=await page.evaluate(()=>orbitSketch.ctx.ferry27.spec.look);
  await until(lookAt-.02,130000);
  await wait(()=>orbitSketch.ctx.ferry27.rate===1,5000);
  const normal=await shot('Listening');assert(normal.live&&normal.id===ready.id);
  const pass=await page.evaluate(()=>orbitSketch.ctx.ferry27.spec.pass);
  if(track)await key('l');
  await until(pass-7);
  if(!track)await look(sonic?-1.52:-1.30,sonic ? .35:.73);
  await until(pass-2.2);await shot('Inbound');
  await until(pass-.22);await shot('Above');
  await until(pass+1.3);await shot('After');
  if(sonic){
    await until(pass+85,200000);
    await shot('Round');
    await until(pass+93,50000);
    await shot('Return');
  }
  await collect();check();
  report.ok=true;save();console.log('PASS Air path, received flight PCM, projection, vacuum and',sonic?'three pressure pairs':'no boom');
}catch(error){
  report.failure=String(error.stack||error).slice(0,1800);
  console.log('FAIL',report.failure);
  try{await collect();await shot('Issue')}catch{}
  save();process.exitCode=1;
}finally{
  await browser.close();
}
