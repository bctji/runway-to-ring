// Flight renderer survey. Take a normal airborne screenshot, then move
// only the inspection lens around the two lots in that same live Ring.
// No changes to the pilot's aircraft, clock, controls, maps or materials.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {graphicsArgs} from './graphics.mjs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
import {frame24} from '../web/src/district24-horizon.js';

const dest=resolve(process.argv[2]||'proof/station24');
const base=pathToFileURL(resolve(process.argv[3]||'build-web/index.html')).href;
const tier=process.argv[4]||'medium';
const browser=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs()});
const errors=[],survey=[];
mkdirSync(dest,{recursive:true});
try{
  const p=await browser.newPage({viewport:{width:1280,height:720}});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,700))});
  await p.goto(base+'?cruise&q='+tier+'&res=fixed',{timeout:150000});
  await p.waitForFunction(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held&&
    orbitSketch.ctx.cruise.active&&orbitSketch.ring.open?.eye?.length()>4000,null,{timeout:150000});
  await p.keyboard.press('p');
  await p.screenshot({path:resolve(dest,'Flight.png')});
  const bank=await p.evaluate(()=>({time:orbitSketch.core.s.t,city:orbitSketch.ring.open.city.group.uuid,
    station:orbitSketch.ring.group.uuid,airborne:!orbitSketch.core.deck.onDeck,paused:!orbitSketch.state.warp}));
  assert(bank.airborne&&bank.paused);
  for(const [label,id,from,to] of [
    ['Court','homestead',[18,44,30],[1,2,-19]],
    ['Porch','homestead',[3,3,-4],[6,4,-32]],
    ['Oak','homestead',[-4.6,1.7,-1.8],[-7.62,2.8,-1.92]],
    ['Leaves','homestead',[-6.15,1.7,-.21],[-7.15,5.1,-2.3]],
    ['Hotel','riviera',[-85,118,-89],[0,45,0]],
    ['Swim','riviera',[28,94,13],[0,72,0]],
    ['CourtWide','homestead',[-160,158,456],[0,0,0]],
    ['HotelWide','riviera',[-300,306,-682],[0,48,0]],
  ]){
    const f=frame24(id),point=([x,y,z])=>f.ring({x,y,z});
    const q=await p.evaluate(({start,target,up,id})=>{
      const {ctx,ring,renderer:r,core}=orbitSketch,station=ring.group,open=ring.open;
      const dest=station.parent,cam=ctx.camera.clone(),before=core.hash();
      const original=open.camera,deck=ring.deck.camera,prev=r.getRenderTarget();
      const vec=a=>cam.position.clone().fromArray(a);
      const world=a=>vec(a).applyMatrix4(station.matrixWorld);
      try{
        cam.position.copy(world(start));cam.up.copy(vec(up).transformDirection(station.matrixWorld));
        cam.lookAt(world(target));cam.fov=54;cam.near=.4;cam.far=18000;
        cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
        open.camera=ring.deck.camera=cam;
        r.setRenderTarget(null);
        for(let k=0;k<4;k++){r.clear();r.render(dest,cam)}
        const a=open.sites24.stations.find(s=>s.id===id);
        const rich=a.detail?.group.visible&&a.detail.group.parent===a.root;
        const mesh=a.detail.group;
        let vertices=0,draws=0;
        mesh.traverseVisible(m=>{if(m.geometry?.attributes.position){vertices+=m.geometry.attributes.position.count;draws++}});
        return {t:core.s.t,city:open.city.group.uuid,station:station.uuid,
          trees:open.trees.close.roots.length,foliage:open.trees.mesh.geometry.instanceCount,
          visible:a.root.visible&&mesh.visible,mesh:mesh.name,uuid:mesh.uuid,vertices,draws,full:!!rich,
          eye:open.eye.toArray(),err:r.getContext().getError(),stable:core.hash()===before,
          pixels:r.domElement.toDataURL('image/png')};
      }finally{open.camera=original;ring.deck.camera=deck;r.setRenderTarget(prev)}
    },{start:point(from),target:point(to),up:f.Y,id});
    const {pixels,...result}=q;
    writeFileSync(resolve(dest,label+'.png'),Buffer.from(pixels.split(',')[1],'base64'));
    console.log(label,JSON.stringify(result));
    if(label==='Leaves'||label==='Oak')assert(q.full&&q.draws>12&&q.foliage>0);
    assert.equal(q.err,0);assert(q.visible&&q.stable);assert.equal(q.t,bank.time);
    assert(q.eye.every((x,i)=>Math.abs(x-point(from)[i])<.02));
    assert.equal(q.city,bank.city);assert.equal(q.station,bank.station);
    {
      assert(q.full&&q.draws>10);
      const first=survey.find(a=>a.mesh===q.mesh);
      if(first)assert.equal(first.uuid,q.uuid);
    }
    assert.deepEqual(errors,[]);
    survey.push({label,...result});
  }
  await p.keyboard.press('p');
  await p.waitForFunction(t=>orbitSketch.ctx.cruise.active&&orbitSketch.core.s.t>t+.2,bank.time);
  await p.screenshot({path:resolve(dest,'Resumed.png')});
  assert.deepEqual(errors,[]);
  writeFileSync(resolve(dest,'survey.json'),JSON.stringify({bank,survey},null,2));
  console.log('PASS · exterior detail, range, one city and flight resumed');
}finally{await browser.close()}
