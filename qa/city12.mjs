// The first approach image must contain the neighborhood on every tier.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dir=resolve('proof',process.argv[2]||'city12');
const tiers=process.argv.slice(3);
mkdirSync(dir,{recursive:true});
for(const tier of tiers.length?tiers:['low','auto','high']){
 const b=await chromium.launch({headless:true,channel:'chrome',args:graphicsArgs(true)});
 try{
  const p=await b.newPage({viewport:{width:1440,height:880}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  p.setDefaultTimeout(150000);
  await p.goto(pathToFileURL(resolve('build-web/index.html')).href+(tier==='auto'?'':'?q='+tier));
  await p.waitForFunction(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held);
  await p.evaluate(()=>{
    const {warmer,renderer,core,ring}=orbitSketch,draw=renderer.renderBufferDirect;
    window.frames12=[];
    renderer.renderBufferDirect=function(cam,scene,geo,mat,obj,...more){
      const c=ring.open?.city;
      if(!c||!scene||(mat!==c.material&&obj!==ring.open?.trees?.mesh))return draw.call(this,cam,scene,geo,mat,obj,...more);
      const t=core.s.t,shadow=warmer.leftOut,n=this.info.render.calls,kind=mat===c.material?'city':'tree';
      const pre=warmer.ready(mat,obj);
      const result=draw.call(this,cam,scene,geo,mat,obj,...more);
      if(t>=1230&&t<1240&&cam===orbitSketch.ctx.camera){
        let f=frames12.at(-1);
        if(!f||f.t!==t)frames12.push(f={t,pre,city:0,tree:0,missing:0});
        if(warmer.leftOut>shadow)f.missing++;
        if(kind==='city'&&obj.name==='city.street'&&this.info.render.calls>n)f.blocks=(f.blocks||0)+1;
        f[kind]+=this.info.render.calls-n;
      }
      return result;
    };
  });
  await p.click('#equipment-intro');await p.click('[data-start=transfer]');
  await p.waitForFunction(()=>orbitSketch.state.whole&&orbitSketch.core.systems?.tie);
  await p.screenshot({path:resolve(dir,tier+'-first.png')});
  await p.waitForFunction(()=>orbitSketch.core.s.t>=1234);
  await p.screenshot({path:resolve(dir,tier+'-after.png')});
  const v=await p.evaluate(()=>({tier:orbitSketch.ctx.quality.name,frames:frames12}));
  console.log(tier,v.tier,'count',v.frames.length,JSON.stringify(v.frames.slice(0,3)),'first city',v.frames.find(f=>f.city>0)?.t,'last',JSON.stringify(v.frames.at(-1)));
  writeFileSync(resolve(dir,tier+'.json'),JSON.stringify(v));
  assert.deepEqual(errors,[]);
  if(!process.env.SURVEY12)assert(v.frames.length>0&&v.frames.every(f=>f.blocks>0&&f.missing===0),'Empty skyline at '+tier);
 }finally{await b.close();}
}
