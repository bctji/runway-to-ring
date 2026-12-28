// Test the walk's camera matrices and stereo drawing contract without
// a browser, WebGL, controller injection or a running flight. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Vector4,Quaternion,Matrix4,Euler,PerspectiveCamera} from 'three';
import {seatOrigin} from '../src/xr-seat.js';
import {OVERLOOK,VIEW} from '../src/visit-plan.js';
import {viewAxes,ringToSite,ringDirToSite,RF} from '../src/walk-math.js';
import {WALK} from '../src/walk-core.js';
import {sub,three,heightOf,RE} from '../src/frames.js';
import {walkView11,drawWalk11} from '../src/xr-walk-render11.js';

const V=xyz=>new Vector3(...xyz);
const near=(a,b,tol=1e-8)=>assert(Math.abs(a-b)<tol,a+' vs '+b);
const same=(a,b,tol=1e-8)=>near(V(a).distanceTo(V(b)),0,tol);
const yaw=a=>new Quaternion().setFromAxisAngle(V([0,1,0]),a);
const rigid=(position,orientation)=>({position,orientation});
const optic=(x,y)=>{
 const lens=new PerspectiveCamera(91,1.1,.04,1e8);
 const m=lens.projectionMatrix.toArray();m[8]=x;m[9]=y;
 return new Float32Array(m);
};
function scene({lean=[.07,-.12,.10],turn=[.29,-.31,.14],cant=.045,angle=-.68}={}){
 const drift=V([1.12,1.65,-.43]),zero=yaw(.58);
 const head=new Quaternion().setFromEuler(new Euler(...turn,'YXZ'));
 const tracked=zero.clone().multiply(head);
 const origin=seatOrigin(rigid(drift,zero)),pos=drift.clone().add(V(lean).applyQuaternion(zero));
 const views=[-1,1].map((sign,i)=>{
   const q=tracked.clone().multiply(yaw(-cant*sign));
   const offset=V([sign*.032,0,0]).applyQuaternion(tracked);
   return {eye:i?'right':'left',projectionMatrix:optic(sign*.17,i?.063:-.025),
     vp:{x:i?514:11,y:i?13:7,width:i?497:503,height:i?420:431},
     transform:rigid(pos.clone().add(offset),q)};
 });
 const xr={pose:{transform:rigid(pos,tracked),views},origin,drawn:false};
 const theta=OVERLOOK.s/RF,r=RF-VIEW.floor-WALK.eye;
 const eye=[r*Math.sin(theta),OVERLOOK.c,r*Math.cos(theta)];
 const axes=viewAxes(theta,angle,0);
 const x=V([.34,.18,.92]).normalize(),z=x.clone().cross(V([0,1,0])).normalize(),y=z.clone().cross(x);
 const F={x:x.toArray(),y:y.toArray(),z:z.toArray(),centre:[3211000,-490000,-345000]};
 const base={eye,fwd:axes.fwd,lean:axes.up,F,F0:{...F,x:[1,0,0]}};
 const root=new Matrix4().makeBasis(V(axes.right),V(axes.up),V(axes.fwd).negate()).setPosition(...eye);
 return {xr,base,root,lean,head,views};
}
test('the physical head is composed once in the current lookout tangent frame',()=>{
 const {xr,base,root,lean,head,views}=scene();
 const before=JSON.stringify({base,xr});
 const view=walkView11(xr,base);
 assert.equal(view.F,base.F);assert.equal(view.F0,base.F0);
 const world=a=>V(a).applyQuaternion(head).transformDirection(root).toArray();
 same(view.eye,V(lean).applyMatrix4(root).toArray());
 same(view.fwd,world([0,0,-1]));same(view.lean,world([0,1,0]));same(view.right,world([1,0,0]));
 assert.equal(view.eyes.length,2);
 for(let i=0;i<2;i++){
   const e=view.eyes[i],sgn=i?1:-1;
   const xyz=V([sgn*.032,0,0]).applyQuaternion(head).add(V(lean)).applyMatrix4(root).toArray();
   same(e.eye,xyz);
   const q=head.clone().multiply(yaw(-sgn*.045));
   same(e.fwd,V([0,0,-1]).applyQuaternion(q).transformDirection(root).toArray());
   // All four live rays per eye fit inside the center visibility cone.
   const lens=views[i].projectionMatrix,vy=Math.tan(view.fov*Math.PI/360);
   for(const a of [-1,1])for(const b of [-1,1]){
     const ray=V([(a+lens[8])/lens[0],(b+lens[9])/lens[5],-1])
       .applyQuaternion(q).applyQuaternion(head.clone().invert());
     assert(Math.abs(ray.x/ray.z)<=vy*view.aspect+1e-8);
     assert(Math.abs(ray.y/ray.z)<=vy+1e-8);
   }
 }
 assert.equal(JSON.stringify({base,xr}),before);
 assert.deepEqual(walkView11(xr,base),view);
});
test('large head translations are restrained once without changing stereo width or head angles',()=>{
 for(const dy of [-2,2]){
   const {xr,base,root}=scene({lean:[1,dy,2],turn:[.4,.64,-.22]});
   const a=walkView11(xr,base),[l,r]=a.eyes;
   const center=V(a.eye).applyMatrix4(root.clone().invert());
   near(Math.hypot(center.x,center.z),.22);near(center.y,dy<0?-.65:.22);
   near(V(l.eye).distanceTo(V(r.eye)),.064);
   same(V(l.eye).lerp(V(r.eye),.5).toArray(),a.eye);
   same(V(l.local.pos).applyMatrix4(root).toArray(),l.eye);
   same(V(r.local.pos).applyMatrix4(root).toArray(),r.eye);
   const ordinary=scene({turn:[.4,.64,-.22]});
   same(a.fwd,walkView11(ordinary.xr,ordinary.base).fwd);
 }
});
test('neutral center follows the moving walker and recentering only cancels tracking-space yaw',()=>{
 const {xr,base}=scene({lean:[0,0,0],turn:[0,0,0]});
 for(const step of [0,.12,.35,1.25,12,18]){
   const moved={...base,eye:V(base.eye).addScaledVector(V(base.lean),step).toArray()};
   const view=walkView11(xr,moved);
   same(view.eye,moved.eye);same(view.lean,base.lean);same(view.fwd,base.fwd);
 }
 const tilted=scene({turn:[.25,.5,0]});
 tilted.xr.origin=seatOrigin(tilted.xr.pose.transform);
 const recentered=walkView11(tilted.xr,tilted.base);
 same(recentered.eye,tilted.base.eye);
 near(V(recentered.fwd).dot(V(tilted.base.lean)),Math.sin(.25));
});

function rig(fail=''){
 const data=scene(),{xr,base}=data;
 const view=walkView11(xr,base);
 const target=xr.target={width:1024,height:455,viewport:new Vector4(0,0,1024,455),scissor:new Vector4(1,4,122,130),scissorTest:false};
 const framebuffer={},savedBuffer={};
 xr.layer={framebuffer,getViewport:e=>e.vp};
 xr.footUI={scene:{id:'ui'}};
 const events=[],clip=[],stats={low:0,near:0,world:0,stars:0,source:0};
 const far={id:'sky'},ring={group:{parent:far,visible:true},open:{camera:{id:'original'}}};
 const craft={group:{parent:far,visible:true}};
 const rock={visible:true};
 let current=savedBuffer;
 function record(id,camera){
   const item={id,scissor:target.scissor.toArray(),viewport:target.viewport.toArray(),
     lens:camera.projectionMatrix.toArray(),near:camera.near,far:camera.far,
     p:camera.position.toArray(),q:camera.quaternion.toArray(),
     fwd:camera.getWorldDirection(new Vector3()).toArray()};
   const unit=camera.projectionMatrix.clone().multiply(camera.projectionMatrixInverse).elements;
   unit.forEach((v,j)=>near(v,j%5===0?1:0,1e-7));
   events.push(item);
   if(fail===id)throw Error('injected '+id);
 }
 const renderer={
   autoClear:true,shadowMap:{autoUpdate:false},getRenderTarget:()=>current,
   getActiveCubeFace:()=>2,getActiveMipmapLevel:()=>4,
   setRenderTarget(t,face,level){current=t;if(t===savedBuffer){assert.equal(face,2);assert.equal(level,4);}},
   setRenderTargetFramebuffer(t,f){assert.equal(t,target);assert.equal(f,framebuffer);},
   clear(){assert(current===target&&target.scissorTest);clip.push(target.scissor.toArray());},
   clearDepth(){assert(current===target&&target.scissorTest);assert.deepEqual(target.scissor.toArray(),target.viewport.toArray());},
   render(scene,cam){
     assert(current===target&&target.scissorTest&&!this.autoClear);
     if(scene===far)assert(!ring.group.visible&&!craft.group.visible);
     if(scene.id==='world'){
        assert(!rock.visible);assert.equal(ring.open.camera,cam);
        assert.equal(stats.low,0);assert.equal(stats.near,0);
     }
     record(scene.id,cam);
     scene.onAfterRender?.();
   }
 };
 const world={scene:{id:'world'},camera:new PerspectiveCamera(),band:{visible:false},outside:{visible:true},left:[],
   leaveOut(){stats.world++;rock.visible=false;this.left.push(rock);},
   low:{giveBack(){stats.low++;}},near:{giveBack(){stats.near++;}},
   skyWindow(){return {x0:.15,x1:.8,y0:.25,y1:.8};}
 };
 world.scene.onAfterRender=()=>{for(const o of world.left)o.visible=true;world.left.length=0;};
 const v={world,cam:world.camera,stage:{
   arrival:{before(r,c,vp){
      assert.equal(vp.x,target.viewport.x);assert.equal(vp.y,target.viewport.y);
      assert.equal(vp.width,target.viewport.z);assert.equal(vp.height,target.viewport.w);
      stats.source++;record('depth',c);
   }},
   render(r,cam,first){r.shadowMap.autoUpdate=first;record(first?'stage-shadow':'stage',cam);r.shadowMap.autoUpdate=true;}
 },play:{scene:{id:'ball'}},terminal:{scene:{id:'terminal'},pose:{at:base.eye}}};
 const earth={viewportHeight:610,update(cam,h,origin,alt,sun){
   assert.equal(h,target.viewport.w);
   this.viewportHeight=h;
   const point=ringToSite(view.F,view.eyes[h===431?0:1].eye);
   same(origin,three(sub([0,0,-RE],point)),1e-6);near(alt,heightOf(point));
   same(sun,[1,0,0]);
 }};
 const ctx={renderer,xr,ring,craft,far,earth,stars:{update(){stats.stars++;}},core:{s:{t:1400}},START:{lat:32.9,lon:-97.0}};
 const opts={enclosed:false,open:true,near:world,observed:{},sunSite:[1,0,0],
   rel:p=>three(sub(p,ringToSite(view.F,view.eye)))};
 const cleanup=()=>{
  assert.equal(current,savedBuffer);assert(!renderer.shadowMap.autoUpdate&&renderer.autoClear);
  assert.deepEqual(target.viewport.toArray(),[0,0,1024,455]);
  assert.deepEqual(target.scissor.toArray(),[1,4,122,130]);
  assert(!target.scissorTest);assert.equal(earth.viewportHeight,610);
  assert(!world.band.visible&&world.outside.visible&&rock.visible&&!world.left.length);
  assert(ring.group.visible&&craft.group.visible);assert.equal(ring.open.camera.id,'original');
  assert.equal(stats.low,1);assert.equal(stats.near,1);
  assert.equal(v.cam,world.camera);same(v.cam.position.toArray(),[0,0,0]);
 };
 return {...data,ctx,v,view,opts,cleanup,events,stats,clip};
}

test('the XR framebuffer keeps exact asymmetric optics, IPD, scissor, depth and physical panels',()=>{
 const {ctx,v,view,opts,cleanup,events,stats,clip,root}=rig();
 drawWalk11(ctx,v,view,opts);
 assert(ctx.xr.drawn);cleanup();
 assert.deepEqual(stats,{low:1,near:1,world:4,stars:1,source:2});
 assert.equal(clip.length,2);
 for(const [i,e] of view.eyes.entries()){
   const {x,y,width,height}=e.view.vp;
   assert.deepEqual(clip[i],[x,y,width,height]);
   const list=events.filter(r=>r.viewport[0]===x);
   assert.deepEqual(list.map(r=>r.id),['sky','depth','world',i?'stage':'stage-shadow','ball','world','stage','ball','terminal','ui']);
   assert.deepEqual(list.filter(r=>['sky','world','ui'].includes(r.id)).map(r=>[r.near,r.far]),
     [[1e4,1e8],[40,16000],[.05,40.5],[.02,5]]);
   for(const item of list){
     const {lens,near:n,far:f}=item,source=e.view.projectionMatrix;
     for(let k=0;k<16;k++){
       if(k===10)near(lens[k],-(f+n)/(f-n));
       else if(k===14)near(lens[k],-2*f*n/(f-n));
       else assert.equal(lens[k],source[k]);
     }
     assert.deepEqual(item.viewport,[x,y,width,height]);
     const [sx,sy,sw,sh]=item.scissor;
     assert(sx>=x&&sx+sw<=x+width&&sy>=y&&sy+sh<=y+height);
     if(item.id==='sky'){
       assert(sw<width&&sh<height);
       same(item.p,three(ringDirToSite(view.F,sub(e.eye,view.eye))));
       same(item.fwd,three(ringDirToSite(view.F,e.fwd)));
     }else if(item.id==='ui'){
       same(V(item.p).applyMatrix4(root).toArray(),e.eye);
       const uiQ=new Quaternion().fromArray(item.q);
       same(V([0,0,-1]).applyQuaternion(uiQ).transformDirection(root).toArray(),e.fwd);
     }else{
       assert.deepEqual(item.scissor,item.viewport);
       same(item.p,e.eye);same(item.fwd,e.fwd);
     }
   }
 }
});
test('opaque enclosure suppresses the sky per eye and does not draw the absent aircraft',()=>{
 const {ctx,v,view,opts,cleanup,events,stats}=rig();
 let count=0;
 opts.enclosed=true;opts.open=false;opts.near=null;opts.observed=null;
 v.world.hallSky=()=>{
   const show=count++===0;
   v.world.band.visible=v.world.outside.visible=show;
   return show?[{x0:.25,x1:.6,y0:.3,y1:.7}]:[];
 };
 drawWalk11(ctx,v,view,opts);cleanup();
 assert.equal(count,2);assert.equal(stats.source,0);
 assert.deepEqual(events.map(r=>r.id),['sky','world','world','ui','world','world','ui']);
});
test('draw errors restore target, borrowed visibility, lighting and shadow state',()=>{
 for(const site of ['sky','world','stage-shadow','depth','ui']){
   const r=rig(site);
   assert.throws(()=>drawWalk11(r.ctx,r.v,r.view,r.opts),new RegExp('injected '+site));
   r.cleanup();assert.equal(r.xr.drawn,false);
 }
});
test('the actual arrival depth helper uses each physical eye and restores the main render target',async()=>{
 const {ArrivalShip}=await import('../src/arrival-ship.js');
 const {CraftDepth}=await import('../src/fx-volume.js');
 const {ctx,v,view,opts,cleanup}=rig(),r=ctx.renderer;
 const depth=new CraftDepth();
 const original={},before=()=>{};
 const mesh={material:original,onBeforeRender:before};
 const craft={group:{position:new Vector3(1,2,3),updateMatrixWorld(){}},mesh};
 v.stage.arrival=Object.assign(Object.create(ArrivalShip.prototype),{
   craft,depth,exhaust:{mesh:{visible:true}}
 });
 const render=r.render.bind(r),clear=r.clear.bind(r);
 let i=0;
 r.clear=(...args)=>{if(r.getRenderTarget()!==depth.target)clear(...args);};
 r.render=(object,cam)=>{
   if(object!==mesh){render(object,cam);return;}
   const e=view.eyes[i++],{vp,projectionMatrix}=e.view;
   assert.equal(r.getRenderTarget(),depth.target);
   assert.equal(mesh.material,depth.material);
   assert.equal(r.shadowMap.autoUpdate,false);
   same(cam.position.toArray(),e.eye);
   same(cam.getWorldDirection(new Vector3()).toArray(),e.fwd);
   assert.deepEqual(depth.uniforms.uPicture.value.toArray(),[vp.width,vp.height]);
   assert.deepEqual(depth.uniforms.uOrigin.value.toArray(),[vp.x,vp.y]);
   for(let k=0;k<16;k++)if(k!==10&&k!==14)assert.equal(cam.projectionMatrix.elements[k],projectionMatrix[k]);
 };
 try{
   drawWalk11(ctx,v,view,opts);cleanup();
   assert.equal(i,2);
   assert.equal(mesh.material,original);assert.equal(mesh.onBeforeRender,before);
   assert.equal(depth.target.width,503);assert.equal(depth.target.height,431);
 }finally{depth.dispose();}
});

test('a missing eye orientation invalidates stereo together and clears the prior draw flag',()=>{
 const x=rig();
 x.xr.drawn=true;
 x.xr.pose.views[1].transform.orientation.w=NaN;
 const view=walkView11(x.xr,x.base);
 assert.deepEqual(view.eyes,[]);
 drawWalk11(x.ctx,x.v,view,x.opts);
 assert(!x.xr.drawn&&x.events.length===0);
 x.cleanup();
});

test('walking through the station angular seam does not recenter head yaw or roll',()=>{
 const {xr,base}=scene();
 const sample=t=>{
   const eye=[4980*Math.sin(t),24,4980*Math.cos(t)];
   const {up:lean,fwd}=viewAxes(t,-.56,0);
   return walkView11(xr,{...base,eye,lean,fwd});
 };
 const a=sample(Math.PI-.000001),b=sample(-Math.PI+.000001);
 same(a.fwd,b.fwd,.000003);same(a.lean,b.lean,.000003);
 for(const i of [0,1])same(a.eyes[i].eye,b.eyes[i].eye,.011);
});

test('invalid tracking supplies no invented pose or stale render',()=>{
 const {xr,base,ctx,v,opts,cleanup,events}=rig();
 xr.pose.transform.orientation.x=NaN;
 const skipped=walkView11(xr,base);
 assert.deepEqual(skipped.eyes,[]);
 drawWalk11(ctx,v,skipped,opts);cleanup();
 assert.equal(events.length,0);assert(!xr.drawn);
});
