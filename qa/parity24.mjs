// node qa/parity24.mjs ../Parity24 play/runway-to-ring.html medium
// Flight inspection lens vs the ordinary Homestead renderer. One live
// Ring, two surveyed sites and a return to the parked aircraft. The
// screenshots are the real WebGL canvas at the end of each output pass.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import {District24} from '../web/src/district24.js';
import {court24Anchors,home24} from '../web/src/court24-plan.js';
import {cots24,levels24} from '../web/src/riviera24-plan.js';
import {frame24} from '../web/src/district24-horizon.js';

const dest=resolve(process.argv[2]||'proof/parity24');
const pageURL=pathToFileURL(resolve(process.argv[3]||'play/runway-to-ring.html'));
const tier=process.argv[4]||'medium';
pageURL.search=new URLSearchParams({port:'stand',lang:'en',q:tier,res:'fixed'}).toString();
const viewport={width:1280,height:720};
const poses=['street','roof'].map(place=>{
  const a=new District24();
  assert.ok(a.goto(place));
  const id=a.s.location,look=a.view,f=frame24(id);
  const {yaw:y,pitch:p}=look,front={x:Math.sin(y)*Math.cos(p),y:Math.sin(p),z:-Math.cos(y)*Math.cos(p)};
  const home=place==='street';
  return {id,place,look,front,start:f.ring(look),ahead:f.vector(front),up:f.Y,
    title:home?'Street':'Roof',property:home?'Brookhaven Court · property':'Riviera · property',
    mark:home?court24Anchors.bike:[cots24[1][0],levels24.roof+.42,cots24[1][1]],
    angle:home?home24.yaw-.029:0,
    names:home?['Street furniture','Enamel and chrome','Poured limestone','Bermuda grass',
      'Brick and mortar','Brookhaven · red brick','Brookhaven · porch and joinery','Brookhaven · ground floor']:
      ['Riviera · roof / solid','Riviera · roof / metal','Riviera · roof / floor','Riviera · moving water']};
});
mkdirSync(dest,{recursive:true});
const proof={tier,viewport,poses,shots:{},pairs:{},errors:[],failures:[],ok:false};
const save=()=>writeFileSync(resolve(dest,'parity24.json'),JSON.stringify(proof,null,2));
const browser=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs()});
const page=await browser.newPage({viewport,deviceScaleFactor:1});
page.setDefaultTimeout(90000);
page.on('pageerror',e=>{proof.errors.push(e.message);console.error('Page error',e.message.slice(0,400))});
page.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('/favicon.ico'))proof.errors.push(m.text().slice(0,500))});
const wait=(f,arg)=>page.waitForFunction(f,arg,{timeout:150000});
const button=id=>page.locator('#district24 [data-home24="'+id+'"]:visible').first().click();
const status=()=>page.evaluate(()=>{
  const s=window.orbitSketch,c=s?.ctx;
  return {ready:s?.state.whole,held:s?.state.held?.words,first:c?.front?.first,
    pad:s?.core.deck?.pad,parked:s?.core.deck?.onDeck,stand:c?.port17?.open,
    sites:s?.ring.open?.sites24?.stations.length,eye:s?.ring.open?.eye?.length(),
    offer:c?.home24?.visitable,active:c?.home24?.active,spot:c?.home24?.area?.s.location,
    status:document.querySelector('#status')?.textContent?.slice(0,240)};
});

// Install after normal scene preparation. Keep the actual input and host
// code running with zero elapsed time, without altering the native core.
function install(){
  const {ctx,core,state,ring,renderer:r,pipeline}=orbitSketch;
  const home=ctx.home24,advance=home.advance;
  const open=ring.open,sites=open.sites24;
  const q=window.parity24={refs:new Map(),images:new Map()};
  state.warp=0;state.debt=0;
  home.advance=function(dt,now){return advance.call(this,0,now)};
  q.release=()=>{home.advance=advance;q.images.clear();q.refs.clear()};
  q.bank=()=>{
    const {core:c,ring:w}=orbitSketch;
    return {same:c===core&&w===ring&&w.open===open&&w.open.sites24===sites,
      wheel:w.group.uuid,city:w.open.city.group.uuid,hash:c.hash(),time:c.s.t,prop:c.s.prop,
      stock:c.depot17.stock,pad:c.deck.pad,parked:!!c.deck.onDeck,crash:!!c.s.crashed,
      auto:c.s.auto,warp:state.warp,location:home.active?home.area.s.location:null,
      visitor:sites.visitor,detail:sites.detailed,homeTime:home.active?home.area.s.time:null,
      sites:sites.stations.map(s=>({id:s.id,root:s.root.uuid,group:s.detail?.group.uuid,
        returned:!!s.detail&&s.detail.group.parent===s.root,same:s.detail?.group===q.refs.get(s.id)}))};
  };
  const vector=arr=>ctx.camera.position.clone().fromArray(arr);
  const visible=node=>{
    for(let g=node;g;g=g.parent)if(!g.visible)return false;
    return !!node;
  };
  // Furniture is indexed in batches. Count both wheel tori and the
  // spokes around the surveyed hubs, or the actual terrace chair slats.
  function landmark(p,root){
    const street=p.place==='street',names=street?['Street furniture','Enamel and chrome']:['Riviera · roof / solid'];
    const [cx,cy,cz]=p.mark,c=Math.cos(p.angle),s=Math.sin(p.angle);
    const v=vector([0,0,0]);
    const parts=[];
    for(const name of names){
      const obj=root.getObjectByName(name);
      if(!obj)continue;
      const attr=obj.geometry.getAttribute('position');
      const relative=root.matrixWorld.clone().invert().multiply(obj.matrixWorld);
      const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x),wheels=[0,0];
      let count=0;
      for(let i=0;i<attr.count;i++){
        v.fromBufferAttribute(attr,i).applyMatrix4(relative);
        const dx=v.x-cx,dz=v.z-cz,x=dx*c-dz*s,z=dx*s+dz*c;
        if(street?(Math.abs(x)>.89||Math.abs(z)>.29||v.y<0||v.y>1.08):
          (Math.abs(x)>.54||Math.abs(z)>1.08||v.y<cy-.35||v.y>cy+.82))continue;
        for(let j=0;j<3;j++){
          const d=v.getComponent(j);lo[j]=Math.min(lo[j],d);hi[j]=Math.max(hi[j],d);
        }
        if(street&&Math.abs(z)<.04){
          const radius=Math.hypot(Math.abs(x)-.52,v.y-.342);
          if(radius>.269&&radius<.351)wheels[+(x>0)]++;
        }
        count++;
      }
      parts.push({name,count,wheels,lo,hi});
    }
    return parts;
  }
  function lens(p){
    const cam=ctx.camera.clone(),world=open.group.matrixWorld;
    cam.position.copy(vector(p.start).applyMatrix4(world));
    cam.up.copy(vector(p.up).transformDirection(world));
    cam.lookAt(vector(p.ahead).transformDirection(world).add(cam.position));
    cam.fov=Math.min(99,53+Math.max(0,1.38-cam.aspect)*36);
    cam.zoom=1;cam.clearViewOffset();cam.updateMatrixWorld(true);
    return cam;
  }
  function exterior(p){
    const cam=lens(p),scene=ring.group.parent;
    if(!scene||scene===ctx.far||home.active)throw Error('Missing parked flight scene');
    const old={open:open.camera,deck:ring.deck.camera,eye:pipeline.eye,target:r.getRenderTarget(),ppr:sites.ppr};
    try{
      // An inspection lens replaces the normal cockpit projection.
      // Tell the detail selector the lens actually being rendered.
      sites.ppr=r.domElement.height/(2*Math.tan(cam.fov*Math.PI/360));
      open.camera=ring.deck.camera=cam;pipeline.eye=null;
      pipeline.render(()=>{
        cam.near=1e4;cam.far=1e8;cam.updateProjectionMatrix();
        r.render(ctx.far,cam);r.clearDepth();
        cam.near=.038;cam.far=15400;cam.updateProjectionMatrix();
        r.render(scene,cam);
      });
    }finally{
      sites.ppr=old.ppr;open.camera=old.open;ring.deck.camera=old.deck;pipeline.eye=old.eye;r.setRenderTarget(old.target);
    }
  }
  function collect(p,mode,draws,camera){
    const site=sites.stations.find(s=>s.id===p.id),root=site.detail?.group;
    const bank=q.bank();
    const result={mode,bank,time:open.light.uTime.value,eye:open.eye.toArray(),
      exposure:r.toneMappingExposure,hdr:pipeline.hdr,drawCalls:r.info.render.calls,
      visitor:sites.visitor,root:site.root.uuid,rootVisible:visible(site.root),
      proxy:visible(site.near)||visible(site.far),group:root?.uuid,name:root?.name,
      parent:root?.parent?.uuid,attached:root?.parent===site.root,shown:visible(root),
      lens:home.active?home.area.view:p.look,draws:[...draws.values()]};
    if(root){
      if(!q.refs.has(p.id))q.refs.set(p.id,root);
      result.sameGroup=q.refs.get(p.id)===root;
      const meshes=[],materials=new Set(),textures=new Set();
      root.traverse(m=>{
        if(!m.geometry||!m.material)return;
        const mat=[m.material].flat().map(t=>{
          materials.add(t.uuid);
          const maps=['map','aoMap','bumpMap','normalMap'].map(k=>t[k]?.uuid||null);
          for(const id of maps)if(id)textures.add(id);
          return {id:t.uuid,name:t.name,type:t.type,maps};
        });
        meshes.push({id:m.uuid,name:m.name,geometry:m.geometry.uuid,mat,
          vertices:m.geometry.attributes.position.count,indices:m.geometry.index?.count||0});
      });
      result.meshes=meshes;
      result.coverage={meshes:meshes.length,materials:materials.size,textures:textures.size,
        drawn:draws.size,drawnMaterials:new Set([...draws.values()].map(d=>d.material)).size};
      result.landmark=landmark(p,root);
      result.added=site.detail.detail.batches.map(({mesh})=>({
        id:mesh.uuid,material:mesh.material.uuid,name:mesh.name,buffer:mesh.geometry.uuid,
        count:mesh.layers.mask?mesh.geometry.drawRange.count:0,drawn:draws.has(mesh.uuid)
      }));
      result.detail=site.detail.detail.stats;
      if(camera){
        const mv=camera.matrixWorldInverse.clone().multiply(root.matrixWorld);
        const inv=mv.clone().invert();
        const anchor=vector(p.mark).applyMatrix4(mv).applyMatrix4(camera.projectionMatrix);
        result.camera={eye:vector([0,0,0]).applyMatrix4(inv).toArray(),
          front:vector([0,0,-1]).transformDirection(inv).toArray(),
          modelView:mv.toArray(),projection:camera.projectionMatrix.toArray(),
          fov:camera.fov,aspect:camera.aspect,near:camera.near,far:camera.far,
          landmarkNDC:anchor.toArray()};
      }
    }
    const gl=r.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    if(r.getRenderTarget()!==null)throw Error('Expected the final canvas');
    const pixels=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    q.images.set(p.id+mode,{w,h,pixels});
    result.width=w;result.height=h;result.gl=gl.getError();
    return {result,png:r.domElement.toDataURL('image/png')};
  }
  // Observe only submitted draws, after the shader readiness gate and
  // excluding depth-only shadows. Never inject or recolor a mesh.
  q.capture=async(p,mode)=>{
    const site=sites.stations.find(s=>s.id===p.id),visiting=mode==='Home';
    if(!visiting){exterior(p);exterior(p)}
    const original=pipeline.render,draw=r.renderBufferDirect;
    return new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>done(Error('Timed out waiting for '+mode+' '+p.id)),60000);
      function done(error,value){
        clearTimeout(timeout);pipeline.render=original;r.renderBufferDirect=draw;
        if(error)reject(error);else resolve(value);
      }
      pipeline.render=function(...args){
        if(visiting&&(!home.active||home.paused||home.area.s.location!==p.id))
          return original.apply(this,args);
        const draws=new Map();
        let camera;
        r.renderBufferDirect=function(cam,scene,geometry,material,obj,...rest){
          const before=r.info.render.calls,res=draw.call(this,cam,scene,geometry,material,obj,...rest);
          if(r.info.render.calls<=before||!cam.isPerspectiveCamera||material!==obj?.material)return res;
          let node=obj;
          while(node&&node!==site.detail?.group)node=node.parent;
          if(node){
            camera=cam;
            draws.set(obj.uuid,{name:obj.name,id:obj.uuid,geometry:geometry.uuid,material:material.uuid,
              scene:scene?.uuid,matrix:cam.matrixWorldInverse.clone().multiply(obj.matrixWorld).toArray()});
          }
          return res;
        };
        try{
          const value=original.apply(this,args);
          done(null,collect(p,mode,draws,camera));
          return value;
        }catch(e){done(e);throw e}
      };
      if(!visiting)try{exterior(p)}catch(e){done(e)}
    });
  };

  // Pixel statistics over unmodified readbacks. Compare structural
  // contrast in 8 px blocks as well as absolute RGB and large changes.
  q.compare=(id,ndc)=>{
    const {pixels:a,w,h}=q.images.get(id+'Flight'),{pixels:b,w:u,h:v}=q.images.get(id+'Home');
    if(w!==u||h!==v)throw Error('Different drawing buffers');
    const measure=(x0,y0,x1,y1)=>{
      let n=0,total=0,big=0,ssim=0,blocks=0,low=255,high=0,lowB=255,highB=0;
      for(let y=Math.max(0,y0);y+8<=Math.min(y1,h);y+=8)
        for(let x=Math.max(0,x0);x+8<=Math.min(x1,w);x+=8){
          let p=0,q=0,pp=0,qq=0,pq=0;
          for(let j=0;j<8;j++)for(let k=0,i=4*((j+y)*w+x);k<8;k++,i+=4){
            const da=Math.abs(a[i]-b[i]),db=Math.abs(a[i+1]-b[i+1]),dc=Math.abs(a[i+2]-b[i+2]);
            const A=.2126*a[i]+.7152*a[i+1]+.0722*a[i+2],B=.2126*b[i]+.7152*b[i+1]+.0722*b[i+2];
            p+=A;q+=B;pp+=A*A;qq+=B*B;pq+=A*B;
            low=Math.min(low,A);high=Math.max(high,A);lowB=Math.min(lowB,B);highB=Math.max(highB,B);
            total+=da+db+dc;big+=+(Math.max(da,db,dc)>48);n++;
          }
          p/=64;q/=64;
          ssim+=(2*p*q+6.5025)*(2*(pq/64-p*q)+58.5225)/
            ((p*p+q*q+6.5025)*(pp/64-p*p+qq/64-q*q+58.5225));
          blocks++;
        }
      return {pixels:n,meanAbsoluteRGB:n?total/(3*n):null,over48:n?big/n:null,
        ssim:blocks?ssim/blocks:null,contrast:[high-low,highB-lowB]};
    };
    const x=Math.round((1+ndc[0])*w/2),y=Math.round((1+ndc[1])*h/2);
    return {whole:measure(0,0,w,h),centre:measure(w>>2,h>>2,3*w>>2,3*h>>2),
      landmark:measure(x-56,y-56,x+56,y+56)};
  };
  return q.bank();
}

// Save every view before deciding the result. A failed comparison is
// most useful if both sides of it are available to the artist.
function expect(ok,message){
  if(!ok){proof.failures.push(message);console.error('Mismatch · '+message)}
}
const maxGap=(a,b)=>a?.length&&a.length===b?.length?Math.max(...a.map((n,i)=>Math.abs(n-b[i]))):Infinity;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function bankCheck(label,b){
  const f=proof.flight;
  expect(b.same&&b.parked&&b.pad===1&&!b.crash&&!b.auto&&!b.warp,label+' · expected the same paused Pad 2 ship');
  for(const k of ['wheel','city','hash','time','prop','stock'])
    expect(b[k]===f[k],label+' · '+k+' changed from '+f[k]+' to '+b[k]);
}
async function capture(p,mode){
  const name=p.title+mode;
  const {png,result:s}=await page.evaluate(([p,mode])=>parity24.capture(p,mode),[p,mode]);
  writeFileSync(resolve(dest,name+'.png'),Buffer.from(png.split(',')[1],'base64'));
  proof.shots[name]=s;save();
  console.log(name,s.bank.time,s.name,s.group,s.coverage,s.camera?.fov,s.exposure);
  bankCheck(name,s.bank);
  expect(s.gl===0,name+' · WebGL error '+s.gl);
  expect(s.time===proof.flight.time,name+' · Ring light clock '+s.time);
  expect(maxGap(s.eye,p.start)<.002,name+' · wrong OpenRing eye '+s.eye);
  expect(s.sameGroup&&s.name===p.property&&s.shown&&!s.proxy,name+' · missing, hidden or duplicate property');
  expect(s.attached===(mode!=='Home')&&s.rootVisible===s.attached,name+' · wrong property host');
  expect(s.visitor===(mode==='Home'?p.id:null),name+' · wrong visitor '+s.visitor);
  if(mode==='Home')expect(s.bank.homeTime===0&&s.bank.location===p.id,name+' · visit time or location changed');
  const v=s.camera;
  if(!v){expect(false,name+' · property submitted no draws');return s}
  expect(maxGap(v.eye,[p.look.x,p.look.y,p.look.z])<.002,name+' · wrong physical camera origin '+v.eye);
  expect(maxGap(v.front,[p.front.x,p.front.y,p.front.z])<.0001,name+' · wrong optical axis '+v.front);
  expect(s.coverage.drawnMaterials>=4&&s.coverage.textures>=2,name+' · incomplete property finishes');
  for(const key of p.names)expect(s.draws.some(d=>d.name===key),name+' · no render submission for '+key);
  if(p.place==='street'){
    expect(s.landmark.length===2&&s.landmark.every(m=>m.wheels.every(n=>n>=100)),
      name+' · missing bicycle tyres or spokes');
  }else expect(s.landmark[0]?.count>80,name+' · missing terrace lounger');
  return s;
}
async function compare(p){
  const a=proof.shots[p.title+'Flight'],b=proof.shots[p.title+'Home'];
  if(!a.camera||!b.camera)return;
  const matrix=maxGap(a.camera.modelView,b.camera.modelView);
  const projection=maxGap(a.camera.projection,b.camera.projection);
  const sorted=s=>[...s.meshes].sort((a,b)=>a.id.localeCompare(b.id));
  const meshMatch=same(sorted(a),sorted(b));
  const missing=(x,y)=>x.draws.filter(d=>!y.draws.some(m=>m.id===d.id)).map(d=>d.name);
  const data=proof.pairs[p.place]={matrix,projection,meshMatch,onlyOutside:missing(a,b),onlyHome:missing(b,a),
    drawn:[],pixels:await page.evaluate(([id,at])=>parity24.compare(id,at),[p.id,a.camera.landmarkNDC])};
  expect(a.group===b.group&&a.root===b.root&&a.parent!==b.parent,p.place+' · distinct property or no scene handoff');
  expect(matrix<.002&&projection<.00001,p.place+' · unmatched lens or tangent transform');
  expect(meshMatch,p.place+' · object, geometry, finish or texture identity changed');
  for(const shot of [a,b])expect(shot.added.some(d=>d.drawn&&d.count>0),
    p.place+' · missing progressive detail in '+shot.mode);
  data.sameFinish=same(a.added,b.added);
  expect(data.sameFinish,p.place+' · detail geometry, drawn ranges or material changed at identical resolution');
  expect(a.landmark.length===b.landmark.length&&a.landmark.every((part,i)=>{
    const other=b.landmark[i];
    return other.name===part.name&&other.count===part.count&&same(other.wheels,part.wheels)&&
      maxGap(other.lo,part.lo)<.00001&&maxGap(other.hi,part.hi)<.00001;
  }),p.place+' · surveyed landmark moved');
  for(const name of p.names){
    const x=a.draws.find(d=>d.name===name),y=b.draws.find(d=>d.name===name);
    if(!x||!y)continue;
    const delta=maxGap(x.matrix,y.matrix);
    data.drawn.push({name,id:x.id,geometry:x.geometry,material:x.material,delta});
    expect(x.id===y.id&&x.geometry===y.geometry&&x.material===y.material&&delta<.002,
      p.place+' · transformed or replaced '+name);
  }
  // Full-frame light can differ across the two sky passes. These broad
  // regression limits flag a missing surface or a materially different
  // street, without treating the two views as byte-identical.
  for(const [key,m] of Object.entries(data.pixels)){
    expect(m.pixels>0&&m.contrast.every(c=>c>20),p.place+' · empty '+key+' image');
    expect(m.meanAbsoluteRGB<30&&m.ssim>.70&&m.over48<.25,p.place+' · large '+key+' image difference');
  }
  console.log('Comparison',p.place,JSON.stringify(data.pixels),data.onlyOutside,data.onlyHome);
  save();
}
async function go(p){
  await button('menu');await button('go-'+p.place);
  await wait(id=>{
    const {ctx,ring,state}=orbitSketch,h=ctx.home24;
    return state.whole&&!state.held&&h.active&&!h.paused&&h.area.s.location===id&&
      ring.open.sites24.visitor===id;
  },p.id);
  await capture(p,'Home');
  await compare(p);
}
try{
  await page.goto(pageURL.href,{timeout:150000});
  await wait(()=>window.orbitSketch?.ctx?.home24);
  console.log('Loaded',await status());
  // The departing welcome page may still be fading over a live stand.
  // Only use the visible fallback when startup left us in the menu.
  if(await page.evaluate(()=>document.body.classList.contains('first')&&orbitSketch.ctx.front?.first))
    await page.locator('#port-intro').click();
  await wait(()=>{
    const {ctx,ring,core,state}=orbitSketch;
    return state.whole&&!state.held&&core.deck?.onDeck&&core.deck.pad===1&&ctx.home24.visitable&&
      ring.open?.eye?.length()>4000&&ring.open.sites24?.stations.length===2;
  });
  console.log('Parked',await status());
  if(await page.locator('#port17 [data-port="close"]').isVisible())
    await page.locator('#port17 [data-port="close"]').click();
  proof.flight=await page.evaluate(install);
  bankCheck('Start',proof.flight);
  for(const p of poses)await capture(p,'Flight');
  await page.locator('#street24:visible').click();
  await wait(()=>orbitSketch.ctx.home24.active&&orbitSketch.state.whole&&!orbitSketch.state.held);
  for(const p of poses)await go(p);
  await button('menu');await button('exit');
  await wait(()=>!orbitSketch.ctx.home24.active&&orbitSketch.state.whole&&!orbitSketch.state.held&&
    !orbitSketch.ring.open.sites24.visitor&&orbitSketch.ring.group.parent?.name!=='District · flight Ring');
  proof.returned=await page.evaluate(()=>parity24.bank());
  bankCheck('Return',proof.returned);
  for(const s of proof.returned.sites)expect(s.returned&&s.same,'Return · '+s.id+' was not restored to its station root');
  for(const p of poses){
    const returned=await capture(p,'Returned');
    expect(same(returned.added,proof.shots[p.title+'Flight'].added),p.place+' · return changed detail');
  }
  assert.deepEqual(proof.errors,[]);
  assert.deepEqual(proof.failures,[]);
  proof.ok=true;
  console.log('PASS · street and terrace property identities, lenses, pixels and return · '+tier);
}catch(e){
  proof.issue=String(e.stack||e).slice(0,2200);
  proof.last=await page.evaluate(()=>window.parity24?.bank()).catch(()=>null)??await status().catch(()=>null);
  console.error(proof.issue,proof.errors,proof.last);
  process.exitCode=1;
}finally{
  await page.evaluate(()=>window.parity24?.release()).catch(()=>{});
  save();await browser.close();
}
