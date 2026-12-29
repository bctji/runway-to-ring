import { words20 } from './i18n/canvas20.js';
// One observer at zero, in metres. +X is the injection radius, -Z is
// prograde at injection and +Y the orbit normal. Mission state is read only.
// Each headset eye supplies its own projection and tracked offset. MIT.
import * as THREE from 'three';
import { EYE, REST } from './craft-shape.js';
import { jetsNow } from './fx-now.js';
import { Plumes } from './fx-plume.js';
import { plumeLamp } from './fx-math.js';
import { inertialToEcef, siteAxes } from './frames.js';
import { RE, RM, RATE } from './lunar-dynamics19.js';
import { makeMoon19, makeSurface19 } from './selenography19.js';
import { sky } from './sky.js';
import { framing29 } from './memory29-moon-lens.js';

const {PI,cos,sin,atan2,asin,min,max}=Math;
const V=(...p)=>new THREE.Vector3(...p), N=V(0,1,0);
const direction=a=>V(cos(a),0,-sin(a));
const ease=(a,b,x)=>THREE.MathUtils.smoothstep(x,a,b);
const sat=x=>max(0,min(1,x));
const wrap=a=>atan2(sin(a),cos(a));
const frame=(f,u,r)=>new THREE.Matrix4().makeBasis(f,u,r);
const local=(v,b)=>[v.dot(b.f),v.dot(b.u),v.dot(b.r)];
const nearMoon=s=>atan2(s.y-s.my,s.x-s.mx);
const blocked=(toward,sun,r)=>toward.dot(sun)>0&&toward.clone().cross(sun).length()<r;


function orientation(s) {
  const f=direction(s.heading);
  // Roll from a prograde Earth orbit to a retrograde lunar orbit in deep
  // space. The planar solver supplies pitch and nozzle direction, not roll.
  const turn=ease(4e7,2.9e8,s.earthAlt);
  const r=N.clone().applyAxisAngle(f,PI*(1-turn));
  return {f,u:r.clone().cross(f),r};
}

// Resolve the release basis in Earth-fixed axes at the window read, then
// turn Earth forward through the wait and the voyage. The star catalogue
// stays on its original inertial axes throughout.
function worldAxes(ctx,m,clock) {
  const b=m.window?.basis;
  if(!b)return {x:inertialToEcef([1,0,0],clock),y:[0,0,1],z:inertialToEcef([0,-1,0],clock)};
  const {east,north,up}=siteAxes(ctx.START.lat,ctx.START.lon);
  const ecef=v=>inertialToEcef(east.map((e,i)=>e*v[0]+north[i]*v[1]+up[i]*v[2]),clock-m.started);
  return {x:ecef(b.radial),y:ecef(b.normal),z:ecef(b.prograde.map(x=>-x))};
}
function starFrame(m) {
  if(m.stars29)return frame(...m.stars29.map(a=>V(...a)));
  const b=m.window?.basis, k=sky.k;
  if(!b||!k)return frame(V(1,0,0),V(0,0,-1),N);
  const axis=l=>{
    const v=V(k['j2000'+l+'e'],k['j2000'+l+'n'],k['j2000'+l+'u']);
    return V(v.dot(V(...b.radial)),v.dot(V(...b.normal)),-v.dot(V(...b.prograde)));
  };
  return frame(axis('X'),axis('Y'),axis('Z'));
}
// The core's J2000 site axes change as Earth turns. A release basis by
// itself would rotate the historical catalogue whenever a save is opened.
export function lunarStars29(m){
  const matrix=starFrame(m);
  return [0,1,2].map(i=>V().setFromMatrixColumn(matrix,i).toArray())
}

// Use a fixed light in the mission frame. It rakes across the chosen site
// from behind the left wing, leaving Earth above the opposite horizon.
// This is a lighting choice, not an ephemeris prediction.
export {sunlight as siteSun21};
function sunlight(m,s) {
  const a=atan2(s.my,s.mx)+PI+(m.plan.siteLongitude??.756)
    +RATE*((m.plan.landingTime??249868)-(s.absoluteTime-s.epoch));
  return direction(a).multiplyScalar(.52).addScaledVector(direction(a-PI/2),-.71)
    .addScaledVector(N,-.48).normalize();
}

function mount(ctx,m,s,body,earth,moon,camera) {
  const immersive=ctx.xr?.active, id=m.camera;
  const look=immersive?null:ctx.input?.look;
  camera.aspect=ctx.camera.aspect;
  camera.fov=immersive?ctx.xr.viewFov:56;
  const portrait=immersive?1:max(1,1/camera.aspect);
  let eye,ray,up;
  if(id==='cockpit'){
    const {f,u,r}=body;
    eye=f.clone().multiplyScalar(EYE[0]).addScaledVector(u,EYE[1]);
    up=u;ray=f.clone();
    if(!immersive){
      camera.fov=70;
      ray.applyAxisAngle(u,look?.az||0).addScaledVector(u,-.13+((look?.el??.2)-.2));
    }
  }else if(id==='earth'&&s.moonAlt<15000&&s.earthElevation>.15){
    // The Earth from a camera just above the regolith. Fit its actual
    // elevation and the wheels together, including on a flat display.
    const a=nearMoon(s),w=direction(a-PI/2);
    up=direction(a);
    eye=w.clone().multiplyScalar(-46*portrait).addScaledVector(N,-15*portrait)
      .addScaledVector(up,-min(12,s.moonAlt-2.2));
    if(!immersive)camera.fov=74;
    ray=w.multiplyScalar(Math.sign(earth.dot(w))).addScaledVector(N,.09)
      .addScaledVector(up,Math.tan(s.earthElevation*.41));
  }else if(id==='moon'&&s.moonAlt<750){
    // A low camera beside the lighted flank. The same contact shadow,
    // exhaust and ejecta are visible from either eye.
    up=direction(nearMoon(s));
    eye=direction(nearMoon(s)-PI/2).multiplyScalar(17*portrait)
      .addScaledVector(N,-38*portrait).addScaledVector(up,3.6);
    ray=eye.clone().negate().addScaledVector(up,1.4);
  }else if(id==='earth'||id==='moon'){
    // Long lens on desktop only. Move the observer back by the same
    // factor so the airframe stays in frame. XR always uses its own lens.
    const target=id==='earth'?earth:moon, radius=id==='earth'?RE:RM;
    const half=asin(min(1,radius/target.length()));
    const zoom=immersive?1:min(9,max(1,.144/half));
    const scale=1/zoom;
    if(!immersive)camera.fov=2*Math.atan(Math.tan(PI*56/360)*scale)*180/PI;
    const centre=target.clone().normalize();
    const pole=N.clone().multiplyScalar(id==='moon'?1:-1);
    const tangent=pole.clone().cross(centre);
    const angle=max(0,half-.17);
    const toward=centre.clone().multiplyScalar(cos(angle)).addScaledVector(tangent,sin(angle));
    up=tangent.multiplyScalar(cos(angle)).addScaledVector(centre,-sin(angle));
    // Separate the vehicle from the distant disc.
    const side=toward.clone().cross(up);
    ray=toward.clone().addScaledVector(up,-.11*scale).addScaledVector(side,-.13*scale/portrait);
    eye=toward.multiplyScalar(-49*zoom*portrait).addScaledVector(up,13*portrait).addScaledVector(side,11);
  }else{
    // Hold the local horizon through attitude reversals. The camera
    // changes from a prograde to a retrograde mount well outside either
    // gravity well, instead of flipping at the sphere of influence.
    const blend=ease(4e7,2.9e8,s.earthAlt);
    const a=atan2(s.y,s.x),b=nearMoon(s);
    const course=a+PI/2+blend*wrap(b-a-PI);
    const f=direction(course),r=N.clone().applyAxisAngle(f,PI*(1-blend));
    up=r.clone().cross(f);
    const low=1-ease(8,180,s.moonAlt);
    const yaw=(blend*2-1)*(.56+.25*low)+(look?.az||0);
    const tilt=max(-1.1,min(1.35,(look?.el??.2)+.19-.18*low));
    const range=(immersive?37:Math.max(32,Math.min(220,(look?.dist??70)*.64)))*portrait;
    eye=f.multiplyScalar(-range*cos(yaw)*cos(tilt)).addScaledVector(r,-range*sin(yaw)*cos(tilt))
      .addScaledVector(up,range*sin(tilt));
    if(s.moonAlt<300)eye.addScaledVector(up,max(0,4-s.moonAlt-eye.dot(up)));
    ray=eye.clone().negate().addScaledVector(up,1.4);
  }
  // Use an off-axis lens to centre the chase composition in the usable
  // desktop width. The flight-plan drawer never displaces an XR eye.
  if(camera.view?.enabled)camera.clearViewOffset();
  const width=ctx.renderer.domElement.clientWidth;
  if(!immersive&&id==='chase'&&ctx.moon19?.open&&width>820){
    const h=width/camera.aspect;
    camera.setViewOffset(width,h,min(185,width*.16),0,width,h);
  }
  camera.up.copy(up);camera.lookAt(ray);camera.updateMatrixWorld(true);
  return eye;
}

// Read the actual mount, including the flight drawer offset, without
// borrowing or modifying a live camera or advancing the expedition.
export function lunarLens29(ctx,m){
  const s=m.result,camera=new THREE.PerspectiveCamera();
  const eye=mount(ctx,m,s,orientation(s),V(-s.x,0,s.y),V(s.mx-s.x,0,s.y-s.my),camera);
  const shift=camera.view?.enabled?camera.view.offsetX/camera.view.fullWidth:0;
  return {eye,look:camera.getWorldDirection(V()),up:camera.up.clone().normalize(),shift,
    fov:camera.fov,near:m.camera==='cockpit'?.042:.45,far:eye.length()+300}
}

function studio(scene) {
  const key=new THREE.DirectionalLight(0xfff6e9,4);
  const fill=new THREE.HemisphereLight(0xd0dcff,0xaea698,.105);
  scene.add(key,key.target,fill);
  return {key,fill};
}

function restoreParent(o,parent) {
  if(parent)parent.add(o);else o.removeFromParent();
}
function remember(u) {
  const saved=[];
  for(const item of Object.values(u)){
    const v=item.value;
    if(v?.isTexture||typeof v==='number'||v===null)saved.push(()=>{item.value=v;});
    else if(v?.copy&&v.clone){const x=v.clone();saved.push(()=>v.copy(x));}
    else if(ArrayBuffer.isView(v)){const x=v.slice();saved.push(()=>v.set(x));}
    else if(Array.isArray(v)&&v[0]?.copy){const a=v.map(i=>i.clone());saved.push(()=>v.forEach((i,k)=>i.copy(a[k])));}
  }
  return ()=>saved.forEach(f=>f());
}

// The three physical glass displays belong to the plane, so a pilot
// leaning over the controls sees this flight instead of a frozen Ring fix.
function instruments(view,s,now) {
  if(typeof document==='undefined')return;
  if(!view.panel){
    const canvas=document.createElement('canvas');
    canvas.width=960;canvas.height=278;
    view.panel=new THREE.CanvasTexture(canvas);
    view.panel.colorSpace=THREE.SRGBColorSpace;
    view.panel.anisotropy=4;
  }
  if(s.glass22!=null){
    if(view.glass22===s.glass22)return;
    view.glass22=s.glass22;
  }else if(view.refresh>now&&view.phase===s.phase)return;
  view.refresh=now+.12;view.phase=s.phase;
  const g=view.panel.image.getContext('2d');
  const lunar=s.moonAlt<6.5e7;
  const tenth=v=>(Math.abs(v)<.05?0:v).toFixed(1);
  const altitude=v=>v<10000?tenth(v)+' m':(v/1000).toFixed(v<1e5?1:0)+' km';
  const read=(x,y,t,size,colour)=>{
    g.fillStyle=colour;g.font='bold '+size+'px monospace';words20(g,'fillText',t,x,y);
  };
  const screen=(i,title,a,b,c,fraction)=>{
    const x=i*320+18;
    read(x,51,title,22,'#79cdea');
    g.fillStyle='#234756';g.fillRect(x,63,278,3);
    read(x,110,a,36,'#e2ffff');read(x,164,b,29,'#6bffc6');read(x,208,c,23,'#a6cbd5');
    g.fillStyle='#1e3642';g.fillRect(x,233,278,10);
    g.fillStyle='#ffb663';g.fillRect(x,233,278*sat(fraction),10);
  };
  g.fillStyle='#061016';g.fillRect(0,0,960,278);
  screen(0,'01    DRIVE',(s.prop/1000).toFixed(2)+' t',Math.round(100*s.throttle)+'% THRUST',
    Math.round(s.nozzle*180/PI)+'°  DUCT',s.prop/30000);
  screen(1,lunar?'02    LUNAR':'02    EARTH',altitude(lunar?s.groundAlt:s.earthAlt),
    tenth(lunar?s.moonRadial:s.verticalSpeed)+' m/s',s.gear===1?'GEAR DOWN':s.gear>0?'GEAR TRANSIT':'GEAR UP',s.gear);
  screen(2,'03    RANGE',altitude(lunar?s.earthAlt:s.moonAlt),lunar?'EARTH':'MOON',
    (s.dv/1000).toFixed(3)+' km/s DV',s.earthAlt/384400000);
  view.panel.needsUpdate=true;
}

export class LunarView19 {
  constructor(ctx) {
    this.ctx=ctx;
    this.camera=new THREE.PerspectiveCamera(56,1,1e4,1e8);
    this.far=new THREE.Scene();
    this.land=new THREE.Scene();
    this.near=new THREE.Scene();
    this.light=studio(this.near);
    this.sun=studio(this.land);
    this.distant=studio(this.far);
  }

  enter() {
    const {earth,craft,fx,quality}=this.ctx,g=craft.group;
    this.moon??=makeMoon19(sky.moonUniforms);
    this.saved={
      earth:earth.mesh.parent,moon:earth.moon,time:earth.time,ratio:earth.ratio,adapt:earth.adapt,
      craft:g.parent,pos:g.position.clone(),q:g.quaternion.clone(),visible:g.visible,
      glass:craft.glass.visible,contact:craft.contact.visible,pose:{...craft.state},
      lamps:craft.lamps.map(l=>({colour:l.colour.clone(),p:l.p.clone(),size:l.size})),
      eyeDepth:fx.eyeDepth,clear:fx.depth.uniforms.uClear.value,on:fx.depth.uniforms.uCraftOn.value,
      skin:remember(craft.uniforms),shared:remember(craft.shared),
    };
    this.far.add(earth.mesh);
    this.near.add(g);
    if(this.depth!==fx.depth){
      this.plumes?.dispose();this.plumes?.mesh.removeFromParent();
      this.depth=fx.depth;
      this.plumes=new Plumes(quality.craft.plumeSteps||8,fx.depth);
      this.near.add(this.plumes.mesh);
    }
    if(!this.stars&&sky.stars){
      this.stars=new THREE.Points(sky.stars.geometry,sky.stars.material.clone());
      this.stars.frustumCulled=false;
      this.stars.matrixAutoUpdate=false;
      this.far.add(this.stars);
    }
    if(!this.glare&&sky.glare){
      const glow=this.glare=new THREE.Mesh(sky.glare.geometry,sky.glare.material.clone());
      glow.frustumCulled=false;glow.renderOrder=1;
      glow.onBeforeRender=(renderer,scene,camera)=>{
        const u=glow.material.uniforms;
        u.uViewProj.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
        const p=u.uSunDir.value.clone().multiplyScalar(1e7).project(camera);
        const on=Math.abs(p.x)<1.1&&Math.abs(p.y)<1.1&&p.z<1;
        u.uOnScreen.value=on?1:0;u.uAspect.value=camera.aspect;
        u.uSunNdc.value.set(on?p.x:0,on?p.y:0);
      };
      this.far.add(glow);
    }
    this.refresh=0;
  }

  leave() {
    const a=this.saved;
    if(!a)return;
    const {craft,earth,fx}=this.ctx,g=craft.group;
    restoreParent(g,a.craft);restoreParent(earth.mesh,a.earth);
    Object.assign(earth,{moon:a.moon,time:a.time,ratio:a.ratio,adapt:a.adapt});
    g.position.copy(a.pos);g.quaternion.copy(a.q);g.visible=a.visible;
    craft.move(a.pose);
    if(!Object.hasOwn(a.pose,'legs'))delete craft.state.legs;
    craft.glass.visible=a.glass;craft.contact.visible=a.contact;
    craft.lamps.forEach((l,i)=>{l.p.copy(a.lamps[i].p);l.colour.copy(a.lamps[i].colour);l.size=a.lamps[i].size;});
    a.skin();a.shared();g.updateMatrixWorld(true);
    fx.eyeDepth=a.eyeDepth;fx.depth.uniforms.uClear.value=a.clear;fx.depth.uniforms.uCraftOn.value=a.on;
    this.saved=null;
  }

  skyView(m,s,sun,earth,blockedSun) {
    const {renderer,earth:globe}=this.ctx;
    if(this.stars){
      const matrix=starFrame(m),u=this.stars.material.uniforms;
      this.stars.matrix.copy(matrix);this.stars.matrixWorldNeedsUpdate=true;
      u.uPixel.value=renderer.getPixelRatio();u.uSeen.value=.76;
      if(!this.belt&&sky.milky){
        const source=sky.milky.userData.full||sky.milky.material;
        // Reuse the catalogue texture without changing the native exposure.
        const material=new THREE.ShaderMaterial({
          vertexShader:source.vertexShader,fragmentShader:source.fragmentShader,
          uniforms:{uMap:sky.milkyUniforms.uMap,uSeen:{value:.052}},
          transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending
        });
        this.belt=new THREE.Mesh(sky.milky.geometry,material);
        this.belt.frustumCulled=false;this.belt.matrixAutoUpdate=false;
        this.far.add(this.belt);
      }
      if(this.belt){this.belt.matrix.copy(matrix);this.belt.matrixWorldNeedsUpdate=true;}
    }
    if(this.glare){
      const u=this.glare.material.uniforms;
      this.glare.visible=!blockedSun;
      u.uSunDir.value.copy(sun);u.uStrength.value=.85;u.uTint.value.setRGB(1,.97,.92);
    }
    globe.time=s.absoluteTime;globe.moon=null;globe.ratio=renderer.getPixelRatio();globe.adapt=1;
    globe.update(this.camera,renderer.domElement.height,earth.toArray(),earth.length()-RE,sun.toArray(),
      worldAxes(this.ctx,m,s.absoluteTime));
  }

  vehicle(m,s,eye,body,up,sun,shade,now) {
    const {craft,fx,renderer,xr}=this.ctx,inside=m.camera==='cockpit';
    const jet=sat(sin(s.nozzle)*5),gimbalPitch=s.gimbalPitch||0,gimbalYaw=s.gimbalYaw||0;
    craft.group.visible=craft.glass.visible=true;
    craft.update(eye.clone().negate().toArray(),body.f.toArray(),body.u.toArray(),body.r.toArray(),
      s,s.absoluteTime,renderer.getPixelRatio());
    craft.move({...REST,legs:null,wreck:null,gear:s.gear,jet,gimbalPitch,gimbalYaw,compress:s.compress||[0,0,0],swivel:s.nozzle,lever:s.throttle,aboard:+(inside||m.pilotOutside)});
    const u=craft.uniforms,g=u.uGlow.value,t=u.uGlowTint.value;
    if(inside){instruments(this,s,now);if(this.panel)u.uPanel.value=this.panel;}
    else if(this.panel)u.uPanel.value=this.panel;
    const thrust=s.throttle**.75;
    g[1]=7.5*thrust;g[2]=5*jet*thrust;g[3]=4*jet*thrust;g[4]=0;
    g[5]=this.panel?1.4:0;g[6]=s.gear>.95?8:0;g[7]=shade?.9:0;
    t[1].set(1,.72,.52);t[2].set(1,.66,.42);t[3].set(1,.6,.35);t[6].set(1,.95,.86);
    if(u.uCity)u.uCity.value.w=0;
    u.uNight.value=+shade;u.uSunIn.value=+!shade;u.uSunAt.value.set(...local(sun,body));
    u.uFill.value.set(.082,.083,.09);u.uHot.value.set(275,275,275);u.uFlowColour.value.setScalar(0);
    u.uSky.value=1;u.uSky2.value=.075;u.uPrint.value.x=1.08;
    u.uCabin.value.set(.054,.09,.116);craft.shared.uDaylight.value=+!shade;
    const jets=jetsNow({throttle:s.throttle,swivel:s.nozzle,jet,gimbalPitch,gimbalYaw});
    const slab=s.moonAlt<320?{up:local(up,body),w:-s.moonAlt}:null;
    const p=this.plumes;
    p.mesh.position.copy(craft.group.position);p.mesh.quaternion.copy(craft.group.quaternion);
    const lamp=plumeLamp(p.update(inside?[]:jets,s.throttle,0,s.absoluteTime,local(eye,body),slab,1));
    for(let i=0;i<craft.lamps.length;i++){
      const l=craft.lamps[i],j=i<2&&jets[i];
      l.colour.setScalar(0);
      if(j){
        l.colour.set(120,160,240).multiplyScalar(lamp.power*j.power);
        l.size=lamp.size;l.p.fromArray(j.p).addScaledVector(V(...j.d),lamp.back);
      }
    }
    fx.eyeDepth=!!(xr?.active&&p.mesh.visible);
    fx.depth.uniforms.uCraftOn.value=0;fx.depth.uniforms.uClear.value=0;
    if(!xr?.active&&p.mesh.visible){
      const {width,height}=renderer.domElement;
      // The depth pass must use the same off-axis projection as the scene.
      const viewport=this.camera.view?.enabled?{x:0,y:0,width,height}:null;
      fx.depth.draw(renderer,craft,this.camera,width,height,viewport);
    }
  }

  draw(m,now,observation=null) {
    if((!m.owns&&!observation)||!m.result){this.leave();return;}
    if(!this.saved)this.enter();
    const {xr,renderer,pipeline}=this.ctx, camera=this.camera;
    const s=m.result,body=orientation(s),sun=sunlight(m,s);
    const earth=V(-s.x,0,s.y),moon=V(s.mx-s.x,0,s.y-s.my);
    const up=direction(nearMoon(s));
    const shade=blocked(earth,sun,RE)||blocked(moon,sun,RM);
    const lens=observation?.lens;
    const eye=lens?.eye??mount(this.ctx,m,s,body,earth,moon,camera);
    if(lens){
      framing29(camera,lens,this.ctx);
      camera.up.copy(lens.up);camera.lookAt(lens.look);camera.updateMatrixWorld(true)
    }
    earth.sub(eye);moon.sub(eye);
    const range=(n,f)=>{camera.near=n;camera.far=f;camera.updateProjectionMatrix();};
    range(1e4,1e8);
    this.skyView(m,s,sun,earth,shade);
    this.light.key.intensity=shade?0:4;
    this.light.fill.intensity=shade?.21:.16;
    for(const lamp of [this.light,this.sun,this.distant]){
      lamp.key.position.copy(sun);
      lamp.fill.position.copy(up);
    }
    if(observation?.vacant){
      this.ctx.craft.group.visible=false;this.plumes.mesh.visible=false;this.ctx.fx.eyeDepth=false
    }else this.vehicle(m,s,eye,body,up,sun,shade,now);

    const slices=[];
    const site=m.plan.siteLongitude;
    const basin=Number.isFinite(site)&&s.moonAlt<120000&&Math.abs(wrap(s.moonLongitude-site))<.29;
    this.moon.visible=!basin;
    if(this.surface)this.surface.visible=basin;
    if(basin){
      // At this altitude and distance to the site, the curved cap extends
      // beyond the visible limb in every direction. Replace the whole
      // sphere so craters can sink below the datum without z-fighting.
      if(!this.surface){
        this.surface=makeSurface19(sky.moonUniforms);
        this.land.add(this.surface);
      }
      const cap=this.surface;
      cap.quaternion.setFromRotationMatrix(frame(direction(nearMoon(s)-PI/2),up,N));
      cap.position.copy(eye).negate().addScaledVector(up,-s.moonAlt);
      cap.update(s,site);
      // An unoccupied observation has no contact shadow or exhaust.
      if(observation?.vacant)cap.children[0].material.uniforms.uShip19.value.y=64;
      slices.push({scene:this.land,near:max(.18,(s.moonAlt+eye.dot(up)-1300)*.12),far:2e6});
    }else{
      // The native Earth pass alpha-composites over a more distant Moon.
      // In the reverse order, draw the Moon with a fresh depth range.
      const behind=moon.length()>earth.length();
      const target=behind?this.far:this.land;
      if(this.moon.parent!==target)target.add(this.moon);
      const factor=behind?min(1,8e7/moon.length()):1;
      this.moon.position.copy(moon).multiplyScalar(factor);
      this.moon.scale.setScalar(RM*factor);
      this.moon.rotation.y=atan2(-s.my,-s.mx);
      const disc=this.moon.children[0];
      disc.material.transparent=behind;disc.material.depthWrite=!behind;
      disc.renderOrder=2;
      if(!behind)slices.push({scene:this.land,near:max(.5,(moon.length()-RM)*.12),far:moon.length()+2*RM});
    }
    slices.push({scene:this.near,near:m.camera==='cockpit'?.042:.45,far:eye.length()+300});
    if(xr?.active){
      xr.draw(this.far,slices,camera,this.ctx.now??now*1000);
      return;
    }
    pipeline.eye=null;
    pipeline.render(()=>{
      renderer.render(this.far,camera);
      for(const {scene,near,far} of slices){
        renderer.clearDepth();range(near,far);
        renderer.render(scene,camera);
      }
    });
  }

  dispose() {
    this.leave();
    this.plumes?.dispose();this.moon?.dispose();this.surface?.dispose();this.panel?.dispose();
    for(const object of [this.belt,this.stars,this.glare])object?.material.dispose();
  }
}
