// Test the bundled game through its regular headset controls. The only
// injected inputs are the existing virtual compositor and controller poses.
// node qa/moon-xr29.mjs <directory> build-web/index.html en [--far] [--surface] [--mission]
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {step21} from '../web/src/moon21.js';
import {tileHome24} from '../web/src/district24-controls.js';
import {enter,browser,page,errors,view,frames,shot,press,aim,moon,until,tile21,dest,source,lang} from './lunar-rig22.mjs';

const mission=process.argv.includes('--mission'),far=process.argv.includes('--far');
const report={simulatedXR:true,mission,lang,far,errors,strokes:{},views:{},ok:false};
const save=()=>writeFileSync(resolve(dest,'moon-xr29.json'),JSON.stringify(report,null,2));
const wait=(fn,arg=null,timeout=30000)=>page.waitForFunction(fn,arg,{timeout,polling:'raf'});
const close=(x,y,e=1e-8)=>assert(Math.abs(x-y)<e,x+' != '+y);
const mode=()=>page.evaluate(()=>{
  const c=orbitSketch.ctx,a=c.home24.album,m=c.moon19.m,v=c.mem29.viewer,h=c.home24;
  return {photos:a.photos.length,selected:a.row('photo')?.id,serial:a.book.serial,alert:a.alert,
    label:h.tab,viewer:v?.kind,then:v?.then,station:c.core.s.t,prop:c.core.s.prop,
    active:h.active,paused:h.paused,ship:c.craft.group.visible,live:c.moon21.active,
    buttons:h.active?h.ui.fields().buttons.map(b=>b.disabled?null:b.id):[],
    angle:c.xr.eye.quaternion.toArray(),origin:v?.scene?.view?.art?.group.position.toArray(),
    camera:m.camera,phase:m.result?.phase,epoch:m.result?.absoluteTime,paid:m.result?.prop,
    command:c.moon21.lastInput?.vertical,grounded:c.moon21.s?.grounded,viewerTime:v?.at,
    language:document.documentElement.lang,gl:c.renderer.getContext().getError()}
});
const click=async id=>{
  const s=await mode(),i=s.buttons.indexOf(id);
  assert(i>=0&&i<17,'Missing '+id+' in '+s.buttons.join(','));
  await aim(tileHome24(i));await frames(5)
};
async function stereo(name){
  await shot(name);
  const v=report.views[name]=await mode();
  assert.equal(v.language,lang);assert.equal(v.gl,0);save();return v
}

async function photograph(kind){
  const before=await mode();
  await page.evaluate(()=>{
    rig.heading=.22;rig.pitch=-.13;rig.lean=.063;
    rig.L.gripSpace.position.y=.15;rig.L.targetRaySpace.position.y=.15
  });
  await frames(4);
  // Each entry describes exactly one physical input sample. Start below
  // the digital threshold, hold for several frames, lower the hand with
  // the index still down, then release it slowly. No application writes.
  const stroke=await page.evaluate(()=>new Promise(resolve=>{
    const frames=[.16,.46,.82,1,1,1,1,.97,.62,.38,.09,0,0];
    const samples=[];
    let i=0,initial;
    rig.before=()=>{
      const c=orbitSketch.ctx,f=c.moon21,p=c.pilot22,s=f.active?f.s:null,m=c.moon19.m;
      const input=f.active?f.lastInput:p.active?p.lastInput:null;
      if(!i)initial=s?structuredClone(s):null;
      else samples.push({pressure:frames[i-1],captured:!!c.xr.left?.photo29,trigger:!!c.xr.left?.trigger,
        dt:f.active?f.delta23:0,vertical:input?.vertical,action:input?.action,throttle:input?.throttle,
        y:s?.y,vy:s?.vy,prop:s?.prop,mode:s?.mode,grounded:s?.grounded,paused:f.active?f.paused:p.active?p.paused:c.xr.menu,
        pilot:p.active?p.s.pilot:null,gear:p.active?p.s.gearDown:null,camera:p.active?p.camera:m.camera,
        phase:m.result?.phase,clock:m.result?.absoluteTime,fuel:m.result?.prop});
      if(i===frames.length){rig.before=null;resolve({initial,samples});return}
      const value=frames[i];
      rig.L.gripSpace.position.y=rig.L.targetRaySpace.position.y=i<6?.15:-.28;
      Object.assign(rig.L.gamepad.buttons[0],{value,pressed:value>.65});
      i++
    }
  }));
  const samples=stroke.samples;
  report.strokes[kind]={samples};save();
  const baseline=stroke.initial;
  for(const s of samples){
    assert.equal(s.paused,false);
    assert.equal(s.captured,s.pressure>.08,'The camera owns the complete analog stroke');
    assert.equal(s.trigger,false);assert(!s.action);assert.equal(s.vertical||0,0);
    assert.equal(s.throttle,undefined);
    if(baseline){
      // Jet auto-hover has a real cost. Replay the accepted duration with
      // absolutely no controls and require the same position and fuel.
      step21(baseline,{},s.dt);
      close(s.y,baseline.y);close(s.vy,baseline.vy);close(s.prop,baseline.prop);
      assert.equal(s.mode,kind);assert.equal(s.grounded,baseline.grounded)
    }else if(kind==='space'){
      assert.equal(s.clock,before.epoch);assert.equal(s.fuel,before.paid);assert.equal(s.phase,before.phase);
      assert.equal(s.camera,before.camera)
    }else{
      assert.equal(s.pilot,samples[0].pilot);assert.equal(s.gear,samples[0].gear);assert.equal(s.camera,kind)
    }
  }
  await wait(n=>{
    const a=orbitSketch.ctx.home24.album;
    return !a.busy&&a.photos.length>n&&a.card.id===a.photos[0]?.id
  },before.photos);
  const evidence=await page.evaluate(async()=>{
    const a=orbitSketch.ctx.home24.album,row=a.photos[0];
    const m=await a.library.memory(row.id),b=a.card.blob,img=a.card.image;
    const bytes=new Uint8Array(await b.arrayBuffer());
    let bin='';for(let i=0;i<bytes.length;i+=8192)bin+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return {id:row.id,eye:row.eye,dimensions:[img.naturalWidth,img.naturalHeight],bytes:b.size,type:b.type,
      site:m.site,view:m.view,kind:m.kind,scope:m.scope,tracking:m.lens.tracked,base64:btoa(bin)}
  });
  const {base64,...plate}=evidence;
  report.strokes[kind].plate=plate;
  writeFileSync(resolve(dest,kind+'.jpg'),Buffer.from(base64,'base64'));save();
  assert.equal(plate.kind,'moon');assert.equal(plate.view,kind);assert.equal(plate.eye,'left');
  assert.equal(plate.type,'image/jpeg');assert(plate.bytes>2000);assert.deepEqual(plate.dimensions,[640,640]);
  assert.equal(plate.site,far?'far':'near');
  close(plate.tracking.shift,-.032*.45/2);
  close(plate.tracking.pos[0],.063-.032*Math.cos(.22));close(plate.tracking.pos[2],.032*Math.sin(.22));
  const after=await stereo('Shutter-'+kind);
  assert.equal(after.serial,before.serial+1);assert.equal(after.photos,before.photos+1);
  assert.equal(after.station,before.station);assert.equal(after.prop,before.prop);
  if(kind==='walk'){
    // Compare the scene at the centre of the left panel to the JPEG.
    // The headset display itself still contains its peripheral instruments.
    const delta=await page.evaluate(async()=>{
      const photo=orbitSketch.ctx.home24.album.card.image;
      const xr=new Image();xr.src=rig.img;await xr.decode();
      const g=new OffscreenCanvas(640,640).getContext('2d');
      function sample(img,x){
        g.drawImage(img,x,0,640,640,0,0,640,640);
        return g.getImageData(136,198,368,208).data
      }
      const a=sample(photo,0),l=sample(xr,0),r=sample(xr,640);
      let left=0,right=0,light=0;
      for(let i=0;i<a.length;i++)if(i%4!==3){
        left+=Math.abs(a[i]-l[i]);right+=Math.abs(a[i]-r[i]);light+=a[i]
      }
      const n=3*a.length/4;
      return {left:left/n,right:right/n,mean:light/n}
    });
    report.crop=delta;save();
    assert(delta.mean>2&&delta.left<20,JSON.stringify(delta))
  }
  await page.evaluate(()=>{rig.heading=rig.pitch=rig.lean=0});
  await frames(4);return plate.id
}

async function practice(){
  await moon('land');if(far)await moon('site');
  await moon('practice21');
  await until(()=>orbitSketch.ctx.moon21.active&&orbitSketch.ctx.moon21.ui?.field);
  await frames(7);
  if((await view()).pause)await press(5);
  await frames(5);const start=await stereo('Start');
  assert(start.grounded&&start.live);assert.equal(start.photos,0);
  const id=await photograph('walk');
  // An ordinary low-hand press must still mean jump.
  await press(0,'L');
  const action=await view();assert.equal(action.note,'jump');
  assert.equal((await mode()).photos,1);
  await until(()=>orbitSketch.ctx.moon21.s.grounded);
  await press(3);await frames(6);assert.equal((await view()).state,'jet');
  await photograph('jet');
  await page.evaluate(()=>{Object.assign(rig.L.gamepad.buttons[0],{value:.91,pressed:true})});
  await frames(3);assert((await mode()).command>.85);
  await page.evaluate(()=>{Object.assign(rig.L.gamepad.buttons[0],{value:0,pressed:false})});
  await frames(3);assert.equal((await mode()).photos,2);
  if(!process.argv.includes('--surface')){
    await press(3);await until(()=>orbitSketch.ctx.moon21.s.grounded);
    await press(5);await aim(tile21('board'));await frames(5);
    assert(!(await view()).live);
    await moon('pilot22');await until(()=>orbitSketch.ctx.pilot22.active&&orbitSketch.ctx.pilot22.paused);
    await frames(6);await press(5);await frames(4);
    assert.equal((await view()).pilotCamera,'cockpit');
    await photograph('cockpit')
  }
  return id
}

async function transfer(){
  await moon('land');if(far)await moon('site');
  await moon('fuel');await until(()=>!orbitSketch.ctx.moon19.m.fueling&&orbitSketch.core.s.prop>29999);
  await moon('depart');
  await until(()=>{
    const c=orbitSketch.ctx;
    return c.moon19.m.owns&&c.xr.moonOwned&&c.xr.menu&&c.xr.moonPage&&c.xr.left?.ray&&c.xr.right?.ray
  });
  await frames(4);await press(5);
  assert(!(await view()).menu);
  for(let i=0;i<4&&(await mode()).phase!=='outbound';i++)await press(4);
  const hold=await stereo('Paid-transfer');assert.equal(hold.phase,'outbound');
  return photograph('space')
}

async function observer(id){
  const url=/^https:/.test(source)?source:pathToFileURL(resolve(source)).href;
  // Reload the same local game and keep this profile's real index and JPEG.
  await page.goto(url+'?album&vr&q=low&res=fixed&lang='+lang);
  await until(()=>window.orbitSketch?.ctx.home24?.active&&orbitSketch.state.whole&&
    !orbitSketch.ctx.home24.album.opening&&orbitSketch.ctx.home24.area.s.time>.2&&
    orbitSketch.ctx.xr.button&&!orbitSketch.ctx.xr.button.disabled);
  await page.evaluate(()=>{rig.deny=false;rig.stepMS=50});
  await page.locator('.d24-live [data-home24="enter"]:visible').click();
  await until(()=>rig.n>10&&orbitSketch.ctx.xr.drawn&&!orbitSketch.ring.stale&&orbitSketch.state.whole);
  if(!(await mode()).paused)await press(5);
  await frames(6);await click('settingsTab');await click('a28-open');
  for(let i=0;i<4&&(await mode()).selected!==id;i++)await click('a28-later');
  await wait(id=>orbitSketch.ctx.home24.album.card.id===id,id);
  const first=await stereo('Collection');assert.equal(first.selected,id);
  await click('m29-open');await click('m29-relive');
  await wait(()=>orbitSketch.ctx.mem29.viewer?.scene?.then===true);
  const then=await stereo('Then');assert(then.then&&then.ship&&then.viewer==='moon');
  await press(4);const now=await stereo('Now');assert(!now.then&&!now.ship);
  assert.deepEqual(now.origin,then.origin);assert.deepEqual(now.angle,then.angle);
  await page.evaluate(()=>{rig.heading=.43;rig.lean=.055});await frames(5);
  const look=await stereo('Look');assert.notDeepEqual(look.angle,now.angle);
  await page.evaluate(()=>{rig.L.gamepad.buttons[0].pressed=true});await frames(4);
  const peek=await stereo('Peek');assert(peek.then);assert.deepEqual(peek.angle,look.angle);
  await page.evaluate(()=>{rig.L.gamepad.buttons[0].pressed=false});await frames(4);
  assert.equal((await mode()).then,false);await press(5);await frames(4);
  const returned=await mode();
  assert(returned.paused&&!returned.viewer);assert.equal(returned.serial,first.serial);
  assert.equal(returned.selected,id);assert.equal(returned.prop,first.prop);
  assert.equal(returned.station,first.station);assert.deepEqual(errors,[])
}

try{
  await enter();
  const id=await (mission?transfer():practice());
  if(!process.argv.includes('--capture-only'))await observer(id);
  assert.deepEqual(errors,[]);report.ok=true;
  console.log('PASS Moon raised trigger and stereo',Object.keys(report.strokes),lang)
}catch(e){
  report.failure=String(e.stack||e).slice(0,850);
  report.last=await mode().catch(()=>null);report.flight=await view().catch(()=>null);
  console.error(report.failure,report.last,report.flight,errors);process.exitCode=1
}finally{save();await browser.close()}
