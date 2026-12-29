// New ephemeral browser profile, real keyboard, shutter and menu controls.
// No writes to a camera, gameplay pose, clock, native core or IndexedDB.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import {ringFrame,siteDirToRing} from '../web/src/walk-math.js';
import {length,sub,dot} from '../web/src/frames.js';
const out=resolve(process.argv[2]||'proof/world29'),file=process.argv[3]||'build-web/index.html';
const url=pathToFileURL(resolve(file)).href;
const cases={
  dfw:['scene=runway&date=2026-11-12T03:00Z','flight','earth'],
  approach:['scene=approach','flight','ring'],
  cockpit:['scene=port','cockpit','ring'],
  orbit:['scene=orbit','flight','earth'],
  ring:['scene=deck','flight','ring'],
  walk:['walk=craft','walk','ring'],
  train:['walk=craft','train','ring'],
  eva:['walk=craft','eva','ring']
};
const names=process.argv.length>4?process.argv.slice(4):Object.keys(cases);
for(const name of names)assert(Object.hasOwn(cases,name),name);
const root=process.env.RING_QA_D3D==='1';
if(process.platform==='win32')assert(root,'Set RING_QA_D3D=1 for hardware graphics');
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs()});
const report={ok:false,scenes:{},errors:[]};
const save=()=>writeFileSync(resolve(out,'world-memory29.json'),JSON.stringify(report,null,2));
try{
  for(const name of names){
    const [start,mode,frame]=cases[name];
    const page=await browser.newPage({viewport:{width:1250,height:760}});
    page.setDefaultTimeout(45000);
    page.on('pageerror',e=>{report.errors.push(String(e.stack||e).slice(0,900));console.log(report.errors.at(-1))});
    page.on('console',m=>{
      if(m.type()==='error'||/GL_INVALID|Shader Error|CONTEXT_LOST_WEBGL/.test(m.text())){
        report.errors.push(m.text().slice(0,450));console.log(report.errors.at(-1))
      }
    });
    const wait=(f,t=105000)=>page.waitForFunction(f,null,{polling:75,timeout:t});
    const press=k=>page.keyboard.press(k);
    const button=k=>page.locator('[data-home24="m29-'+k+'"]:visible').first().click({timeout:18000});
    const stage=report.scenes[name]={};
    const read=()=>page.evaluate(()=>{
      const c=orbitSketch.ctx,h=c.home24,a=h.album,g=c.renderer.getContext(),viewer=c.mem29.viewer;
      const s=viewer?.scene[viewer.then?'then':'now']?.core?.s;
      const clock=s?Object.fromEntries(['t','sunE','sunN','sunU','ringE','ringN','ringU','ringAxE','ringAxN','ringAxU','ringRefE','ringRefN','ringRefU'].map(k=>[k,s[k]])):null;
      return {time:c.core.s.t,hash:c.core.hash(),fuel:c.core.s.prop,deck:c.core.deck.onDeck,
        clock,eye:viewer?.scene.pose,at:viewer?.at,duration:viewer?.scene.duration,playing:viewer?.playing,
        traffic:[c.traffic15.rt,c.traffic15.et,c.traffic15.airport.t,c.traffic15.station.tick],
        tape:c.blackbox.tape.count,serial:a.book.serial,photo:a.row('photo')?.id,
        subject:c.craft.group.visible,draws:c.renderer.info.render.calls,triangles:c.renderer.info.render.triangles,
        visit:h.active?{point:{...h.area.p},site:h.area.s.location,paused:h.paused}:null,
        mode:viewer?viewer.then?'then':'now':'live',gl:g.getError(),lost:g.isContextLost(),
        width:document.documentElement.scrollWidth,screen:innerWidth}
    });
    const shot=async label=>{
      await page.waitForTimeout(360);
      const q=stage[label]=await read();save();
      console.log(name,label,q.time,q.hash,q.mode,q.draws,q.subject);
      await page.screenshot({path:resolve(out,name+'-'+label+'.png')});
      assert(!q.lost&&!q.gl&&q.width<=q.screen&&q.draws>0&&q.triangles>0);
      assert.deepEqual(report.errors,[]);return q
    };
    try{
      await page.goto(url+'?'+start+'&world=open&q=low&res=fixed');
      await wait(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held&&!!orbitSketch.ctx.mem29);
      if(start.startsWith('walk')){
        await wait(()=>orbitSketch.ctx.walk.v.on&&!orbitSketch.ctx.walk.v.down);
        if(name==='train'){
          await press('t');
          await page.locator('#city-guide [data-place="exchange"]').click();
          await page.locator('#city-guide .go').click();
          await wait(()=>orbitSketch.ctx.walk.ringLine.elapsed>1)
        }
        if(name==='eva'){
          await wait(()=>orbitSketch.ctx.walk.v.eva?.canArm);
          await page.locator('#eva16 .entry').click();
          await page.locator('#eva16 [data-id="assist"]').click();
          await wait(()=>orbitSketch.ctx.walk.v.eva?.active&&orbitSketch.ctx.walk.v.eva.pack.o.h>2)
        }
      }else{
        const time=await page.evaluate(()=>orbitSketch.core.s.t);
        await page.waitForFunction(t=>orbitSketch.core.s.t>=t+6.1,time,{timeout:60000})
      }
      await shot('live');
      if(name==='dfw')await page.locator('#shutter29').click();
      else await press('F8');
      await wait(()=>orbitSketch.ctx.home24.album.photos.length&&!orbitSketch.ctx.home24.album.busy,18000);
      const info=stage.record=await page.evaluate(async()=>{
        const a=orbitSketch.ctx.home24.album,r=a.photos[0],m=await a.library.memory(r.id);
        if(!m)return {error:'no memory',label:r.memory};
        return {kind:m.kind,frame:m.frame,mode:m.mode,bytes:JSON.stringify(m).length,t:m.t,
          id:r.id,marks:m.history?.samples?.length||0,eye:m.eye,ships:m.traffic?.ships.length,
          air:m.traffic?.air.length,train:m.traffic?.express}
      });
      console.log(name,'record',JSON.stringify(info));save();
      assert.equal(info.kind,'world');assert.equal(info.mode,mode);assert.equal(info.frame,frame);
      assert(info.bytes<192*1024&&info.eye.every(Number.isFinite));
      if(name==='dfw'){assert.equal(info.air,10);assert(info.marks>5)}
      if(name==='ring'||name==='walk')assert.equal(info.ships,2);
      if(name==='train')assert.equal(info.train[1],'exchange');

      // A full reload proves the visit doesn't rely on surviving objects.
      await page.goto(url+'?memories&q=low&res=fixed');
      await wait(()=>window.orbitSketch?.state.whole&&orbitSketch.ctx.home24.active&&
        orbitSketch.ctx.home24.paused&&!orbitSketch.ctx.home24.album.opening);
      await button('open');
      const baseline=await shot('album');assert.equal(baseline.photo,info.id);
      const intact=q=>{
        for(const k of ['hash','time','fuel','traffic','tape','serial','photo','deck'])
          assert.deepEqual(q[k],baseline[k],name+' '+k);
        assert.deepEqual(q.visit.point,baseline.visit.point);assert.equal(q.visit.site,baseline.visit.site)
      };
      const local=q=>{
        const f=ringFrame(q.clock),{eye,target}=q.eye;
        return frame==='earth'?{eye,aim:sub(target,eye)}:
          {eye:siteDirToRing(f,sub(eye,f.centre)),aim:siteDirToRing(f,sub(target,eye))}
      };
      const common=(a,b)=>{
        const x=local(a),y=local(b);
        assert(length(sub(x.eye,y.eye))<1e-4,name+' eye moved during the comparison');
        assert(length(sub(x.aim,y.aim))<1e-5,name+' view rotated during the comparison')
      };
      await button('relive');await wait(()=>orbitSketch.ctx.mem29.viewer?.then,15000);
      const running=await shot('lead');intact(running);
      if(running.playing)await press('Space');
      await wait(()=>!orbitSketch.ctx.mem29.viewer?.playing,5000);
      const then=await shot('then');intact(then);
      assert(Math.abs(then.clock.t-(info.t-then.duration+then.at))<.001);
      await press('t');await wait(()=>orbitSketch.ctx.mem29.viewer?.then===false,5500);
      const now=await shot('now');intact(now);common(then,now);
      assert.equal(now.clock.t,baseline.time);
      await press('t');await wait(()=>orbitSketch.ctx.mem29.viewer?.then,5500);
      const again=await shot('again');intact(again);common(then,again);
      await page.keyboard.down('ArrowRight');await page.waitForTimeout(350);await page.keyboard.up('ArrowRight');
      const looked=await shot('turned');intact(looked);
      assert(length(sub(local(looked).eye,local(then).eye))<1e-4);
      assert(dot(local(looked).aim,local(then).aim)<.999,'observer can turn');
      await page.keyboard.down('t');
      await wait(()=>orbitSketch.ctx.mem29.viewer?.then===false,5500);
      const peek=await shot('peek');intact(peek);common(looked,peek);
      await page.keyboard.up('t');await wait(()=>orbitSketch.ctx.mem29.viewer?.then,5500);
      await press('Escape');await wait(()=>!orbitSketch.ctx.mem29.viewer,5500);
      intact(await shot('returned'));
      const visit=page.locator('[data-home24="m29-visit"]:visible');
      if(!await visit.count())await button('open');
      await button('visit');await wait(()=>orbitSketch.ctx.mem29.viewer?.then===false,15000);
      const current=await shot('visit');intact(current);
      assert(length(sub(local(current).eye,info.eye))<1e-4,'visit is at the original shutter');
      await press('Escape');await wait(()=>!orbitSketch.ctx.mem29.viewer,5500);
      intact(await shot('back'))
    }catch(error){
      stage.error=String(error.message).slice(0,600);
      stage.last=await page.evaluate(()=>document.body.innerText.slice(0,950)).catch(()=>null);
      console.error(name,stage.error,stage.last);save();
      await page.screenshot({path:resolve(out,name+'-error.png'),timeout:5000}).catch(()=>{});
      throw error
    }finally{await page.close()}
  }
  report.ok=true
}finally{save();await browser.close()}
