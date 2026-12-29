// Physical controls, a new browser profile and the offline game. No edits to
// game objects, storage or time. Inspect the actual image and renderer.
// node qa/moon-memory29.mjs <directory> [build-web/index.html] [en] [--rover|--pilot] [--far]
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const args=process.argv.slice(2),options=args.filter(k=>k.startsWith('--'));
const [folder='proof/moon-memory29',file='build-web/index.html',lang='en']=args.filter(k=>!k.startsWith('--'));
const mode=options.includes('--pilot')?'pilot':options.includes('--rover')?'rover':'cabin';
const dir=resolve(folder),app=pathToFileURL(resolve(file)).href,site=options.includes('--far')?'far':'near';
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs()});
const p=await browser.newPage({viewport:{width:1440,height:864}});
const report={mode,site,lang,errors:[],plates:[],shots:{},ok:false},errors=report.errors;
const save=()=>writeFileSync(resolve(dir,'moon-memory29.json'),JSON.stringify(report,null,2));
p.on('pageerror',e=>errors.push((e.stack||e.message).slice(0,600)));
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))});
p.setDefaultTimeout(45000);
const wait=(fn,arg=null,timeout=50000)=>p.waitForFunction(fn,arg,{timeout,polling:'raf'});
const press=key=>p.keyboard.press(key);
const hold=async(key,until)=>{
  await p.keyboard.down(key);
  try{await wait(until,null,20000)}finally{await p.keyboard.up(key)}
};
const tap=async key=>p.locator('[data-home24="'+key+'"]:visible').first().click();
const hab=async key=>{
  await p.locator('[data-hab23="'+key+'"]:visible').first().click();
  await p.waitForTimeout(240)
};
const start=async query=>{
  await p.goto(app+'?q=low&res=fixed&lang='+lang+query);
  await wait(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held&&
    orbitSketch.ctx.mem29&&!orbitSketch.ctx.home24.album.opening,null,100000)
};
const state=()=>p.evaluate(()=>{
  const c=orbitSketch.ctx,f=c.moon21,h=c.home24,a=h.album,v=c.mem29?.viewer;
  const r=v?.scene,view=r?.view,art=view?.art,house=view?.outpost?.house;
  const gl=c.renderer.getContext();
  const plate=c.ring.open?.sites24?.stations?.find(x=>x.id==='homestead')?.detail?.picture28;
  return {slot:a.row('photo')?.id,serial:a.book.serial,total:a.photos.length,open:a.on,
    hung:a.book.walls.homestead,frame:plate?.current?.id,nearby:a.nearby,lang:document.documentElement.lang,
    live:f.active,seat:f.s?.mode,elapsed:f.s?.elapsed,habitat:f.world?.h?.where,power:f.world?.h?.powered,
    camera:c.pilot22?.active?c.pilot22.camera:null,active:!!v,then:v?.then,at:v?.at,mark:r?.mark,
    eye:art?.group.position.toArray(),heading:view?.v?.camera.quaternion.toArray(),
    light:house?.material.uniforms.lamp23.value,screen:house?.screen.mesh.visible,
    rover:art?.rover.body.visible,roverPosition:art?.rover.body.position.toArray(),
    built:art?.structures.filter(m=>m.visible).length,cabin:!!house,ladder:art?.ladder.visible,
    ship:c.craft.group.visible,time:c.core.s.t,prop:c.core.s.prop,
    calls:c.renderer.info.render.calls,triangles:c.renderer.info.render.triangles,
    lost:gl.isContextLost(),error:gl.getError()}
});
// Sample the middle of the actual rendered screen, away from the controls.
async function pixels(image){
  return p.evaluate(async bytes=>{
    const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(bytes),x=>x.charCodeAt(0))],{type:'image/png'}));
    const c=new OffscreenCanvas(64,40),g=c.getContext('2d');
    g.drawImage(bitmap,.2*bitmap.width,.2*bitmap.height,.6*bitmap.width,.6*bitmap.height,0,0,64,40);
    bitmap.close();return Array.from(g.getImageData(0,0,64,40).data).filter((_,i)=>i%4!==3)
  },image.toString('base64'))
}
async function shot(name){
  await p.waitForTimeout(280);
  const s=report.shots[name]=await state();
  const picture=await p.screenshot({path:resolve(dir,name+'.png')});
  console.log(name,s.then,s.slot,s.mark,s.light,s.calls,s.error);save();
  assert.deepEqual(errors,[]);assert(!s.lost);assert.equal(s.error,0);assert.equal(s.lang,lang);
  return {s,picture}
}
async function expose(view,key=true){
  const before=(await state()).total;
  if(key){
    await p.keyboard.down('F8');
    try{await p.keyboard.down('F8')}finally{await p.keyboard.up('F8')}
  }else await p.locator('#shutter29:visible').click();
  await wait(count=>{
    const a=orbitSketch.ctx.home24.album;
    return a.photos.length>count&&!a.busy
  },before);
  const plate=await p.evaluate(async()=>{
    const a=orbitSketch.ctx.home24.album,r=a.photos[0];
    const memory=await a.library.memory(r.id),image=await a.library.read(r.id);
    const bitmap=await createImageBitmap(image),dimensions=[bitmap.width,bitmap.height];
    bitmap.close();
    return {count:a.photos.length,id:r.id,kind:memory.kind,site:memory.site,scope:memory.scope,
      view:memory.view,bytes:JSON.stringify(memory).length,jpeg:image.size,type:image.type,dimensions}
  });
  report.plates.push(plate);save();
  assert.equal(plate.count,before+1);assert.equal(plate.kind,'moon');assert.equal(plate.view,view);
  assert.equal(plate.site,site);assert(plate.bytes<160*1024&&plate.jpeg>2000);assert.equal(plate.type,'image/jpeg');
  return plate.id
}

async function cabin(){
  await start('&habitat='+site);
  await wait(()=>orbitSketch.ctx.moon21?.ui?.field?.hab);
  await shot('Threshold');await expose('walk',false);
  await hab('open');await hab('commission');
  await wait(()=>orbitSketch.ctx.moon21.station.h.safe);
  await hab('open');await hab('enter');
  await wait(()=>orbitSketch.ctx.moon21.station.h.where==='inside');
  await hab('open');await hab('next');
  await wait(()=>orbitSketch.ctx.moon21.station.at==='console');
  await shot('Console');const id=await expose('cabin');
  await hab('open');await hab('trip');await hab('trip');
  await wait(()=>!orbitSketch.ctx.moon21.station.h.powered&&orbitSketch.ctx.moon21.saved);
  await hab('back');await p.waitForTimeout(900);await shot('BreakerOff');
  return id
}
async function rover(){
  await start('&surface='+site);
  await wait(()=>orbitSketch.ctx.moon21?.ui?.field);
  if(await p.evaluate(()=>orbitSketch.ctx.moon21.paused))await press('b');
  await hold('ArrowLeft',()=>orbitSketch.ctx.moon21.s.yaw< -1.02);
  await hold('w',()=>orbitSketch.ctx.moon21.s.z< -11.3);
  await p.waitForTimeout(680);
  const use=async note=>{
    await press('e');await wait(id=>orbitSketch.ctx.moon21.s.note===id,note,3500)
  };
  for(const id of ['cache','deploy','drive'])await use(id);
  await shot('Seat');const id=await expose('rover');
  await hold('w',()=>orbitSketch.ctx.moon21.s.z< -55.4);
  await hold('Space',()=>orbitSketch.ctx.moon21.s.rover.speed===0);
  for(const id of ['park','sample','science','solar','beacon','habitat'])await use(id);
  await p.waitForTimeout(1400);await shot('Surveyed');
  return id
}
async function pilot(){
  await start('&pilot22=crew&site='+site);
  await wait(()=>orbitSketch.ctx.pilot22?.ui?.field);
  await press('b');await wait(()=>orbitSketch.ctx.pilot22.s.elapsed>3);
  await shot('Chase');return expose('chase')
}
const inventory=()=>p.evaluate(()=>{
  const c=orbitSketch.ctx,h=c.home24;
  const sites=Object.keys(localStorage).filter(k=>k.startsWith('runway-to-ring.lunar.site.')).sort();
  return {ship:[c.core.s.t,c.core.s.prop,c.core.depot17.stock],house:JSON.stringify(h.area.s),
    book:JSON.stringify(h.album.book),worlds:sites.map(k=>[k,localStorage.getItem(k)])}
});
const seen=then=>wait(value=>{
  const v=orbitSketch.ctx.mem29.viewer;
  return !!v&&v.then===value&&v.scene?.then===value&&v.scene?.view?.art?.site
},then);
async function openView(which){
  // On return the logical tab is set before the next animation frame.
  // Wait for its actual button instead of inspecting the outgoing DOM.
  if(await p.evaluate(()=>orbitSketch.ctx.home24.album.on))await tap('m29-open');
  await tap('m29-'+which);await seen(which==='relive')
}
async function exit(){
  await press('Escape');
  await wait(()=>{
    const c=orbitSketch.ctx;
    return !c.mem29.viewer&&c.home24.paused&&(c.home24.album.on||c.home24.tab==='memory29')
  })
}

try{
  const id=await (mode==='pilot'?pilot():mode==='rover'?rover():cabin());
  await start('');await p.locator('#memories-intro').click();
  await wait(id=>{
    const a=orbitSketch.ctx.home24.album;
    return !document.querySelector('#district24[aria-busy]')&&a.on&&a.row('photo')?.id===id&&a.card.id===id
  },id,130000);
  await shot('Album');await tap('a28-home');
  await wait(id=>{
    const a=orbitSketch.ctx.home24.album;
    return !a.busy&&a.book.walls.homestead===id
  },id);
  await tap('a28-preview');await wait(id=>orbitSketch.ctx.home24.album.nearby===id,id);
  const framed=await shot('Brookhaven');
  assert.equal(framed.s.frame,id);await press('g');
  await wait(()=>orbitSketch.ctx.home24.album.on);
  assert.equal((await state()).slot,id);
  const before=await inventory();
  await openView('visit');const now=await shot('Now');
  assert(!now.s.ship&&!now.s.ladder);
  let then;
  await p.keyboard.down('t');
  try{
    await p.keyboard.down('t');await seen(true);await p.waitForTimeout(375);
    then=await shot('Then')
  }finally{await p.keyboard.up('t')}
  await seen(false);
  assert.deepEqual(now.s.eye,then.s.eye);assert.deepEqual(now.s.heading,then.s.heading);
  assert(then.s.ship&&then.s.triangles>1000);assert.equal(then.s.hung,id);
  if(mode==='cabin'){
    assert(!now.s.screen&&then.s.screen);assert(now.s.light<.01&&then.s.light>.99);
    const a=await pixels(now.picture),b=await pixels(then.picture);
    const delta=report.meanAbsoluteDifference=a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0)/a.length;
    assert(delta>1,'Display and lamps must change in the actual scene')
  }else if(mode==='rover'){
    assert(now.s.cabin&&!then.s.cabin);assert(now.s.rover&&then.s.rover);
    assert.notDeepEqual(then.s.roverPosition,now.s.roverPosition)
  }else assert(then.s.mark>0);
  await press('t');await seen(true);
  await p.keyboard.down('ArrowRight');
  try{
    await wait(previous=>{
      const q=orbitSketch.ctx.mem29.viewer.scene.view.v.camera.quaternion.toArray();
      return Math.abs(q.reduce((sum,n,i)=>sum+n*previous[i],0))<.98
    },then.s.heading,6000)
  }finally{await p.keyboard.up('ArrowRight')}
  const look=await shot('Look');assert.notDeepEqual(look.s.heading,then.s.heading);
  await press('t');await seen(false);const back=await shot('Compare');
  assert.deepEqual(back.s.eye,look.s.eye);assert.deepEqual(back.s.heading,look.s.heading);
  await exit();assert.deepEqual(await inventory(),before);
  await openView('relive');await shot('Relive');await exit();
  assert.deepEqual(await inventory(),before);
  assert.deepEqual(errors,[]);report.ok=true;save();
  console.log('PASS Moon memory from an original print',mode,site,lang)
}catch(e){
  report.failure=(e.stack||e.message).slice(0,900);
  report.last=await state().catch(()=>null);save();
  console.error(report.failure,errors,report.last);
  await p.screenshot({path:resolve(dir,'Issue.png')}).catch(()=>{});process.exitCode=1
}finally{await browser.close()}
