// A single skin and the flight's own equipment, lights and exhaust. The
// district draws in site axes relative to the base of the camera. A walk
// draws in absolute Ring axes. Neither path repositions the observer. MIT.
import * as T from 'three';
import {bodyAxes,dot,sub,length,three} from './frames.js';
import {ringDirToSite,ringFrame} from './walk-math.js';
import {EDGE,sunOver} from './ring-sun.js';
import {RING} from './core.js';
import {deckView} from './ring-deck-view.js';
import {floodLight,FLOOD} from './craft-flood.js';
import {jetsNow,paintAirframe12,flowPast} from './fx-now.js';
import {leeMist,ringDamp,mistSeen,RING_MIST,transonic,portsFor,valve,plumeLamp,brakeTemp,hotLight} from './fx-math.js';
import {load13} from './fx-load13.js';
import {Mist} from './fx-mist.js';
import {Ports} from './fx-ports.js';
import {Plumes} from './fx-plume.js';
import {WashPlay17} from './wash17.js';
import {Ripple27} from './beacon27-water.js';

const V=a=>new T.Vector3(...a);
const same=a=>a;
const walkAxes={X:[1,0,0],Y:[0,1,0],Z:[0,0,1],local:same};
const body=(p,v)=>[dot(v,p.fwd),dot(v,p.up),dot(v,p.right)];
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);

export function vapor27(core,q){
  if(!q.inAir||q.onDeck||q.crashed||q.qbar<=60||q.pressure<=500)return null;
  const {s}=core,moist={T:288.15,p:q.pressure,damp:ringDamp(q.height)};
  const wind={v:q.speed,q:q.qbar,rho:1.225*q.density,p:q.pressure};
  const sonic=transonic(q.mach),mist=leeMist(s.alpha,q.qbar,moist,core.tv?.burst||null,q.mach);
  for(const key of ['core','sheet','wake'])mist[key]*=RING_MIST;
  const load=load13(s,wind,moist,mist,sonic,true);
  return load.air&&Mist.shows(mist)?{mist,load,barrier:[sonic.shock,sonic.formed,sonic.on]}:null;
}

// The reflective shop windows, white paint and cockpit glass read the
// existing skyline and environment textures. Rotate reflection directions
// from the particular Three scene, independent of either eye's orientation.
function reflect(craft,frame,F,q,skyline,day){
  const {X,Y,Z}=frame,u=craft.uniforms;
  const axes=[X,Y,Z].map(a=>V(three(ringDirToSite(F,a))));
  const turn=new T.Euler().setFromRotationMatrix(new T.Matrix4().makeBasis(...axes).transpose());
  const sky=Math.abs(q.at[1])>500?1:smooth(300,420,q.height);
  for(const m of craft.materials)if(m.isMeshStandardMaterial){
    m.envMapRotation?.copy(turn);m.envMapIntensity=sky;
  }
  if(u.uCity){
    u.uCityLine.value=skyline||null;
    u.uCity.value.set(...q.at,skyline?(1-day)*(1-sky):0);
    u.uToRing.value.set(X[0],Y[0],Z[0],X[1],Y[1],Z[1],X[2],Y[2],Z[2]);
  }
}

// The ordinary pad light fades out at 110 m. Over open land, the broad
// floor and the sunward face of the far wall are still in the lower
// hemisphere. Integrate a strip's projected solid angle, sampled at its
// actual incidence and shadow. uFill is multiplied by the heat tiles'
// own diffuse reflectance and normal, never added as emission.
export function valleyLight27(q,sun,lit,light,pad){
  const h=q.height,c=q.at[1],base=pad||[.10,.11,.125];
  if(h<=0||h>=420||Math.abs(c)>=EDGE)return base;
  const reach=smooth(24,110,h)*(1-smooth(260,420,h));
  if(!reach)return base;
  const [nx,,nz]=q.vertical,R=RING.floor;
  const coverage=d=>d/Math.hypot(d,h);
  const floor=.5*(coverage(EDGE-c)+coverage(EDGE+c));
  const wallSide=sun[1]<0?1:-1;
  const foot=[-R*nx,c,-R*nz],wall=[-(R-h/2)*nx,(EDGE-.1)*wallSide,-(R-h/2)*nz];
  const key=lit?3.2:0;
  const pavement=key*floor*Math.max(0,dot(sun,q.vertical))*sunOver(foot,sun);
  const facade=key*Math.abs(sun[1])*(1-coverage(EDGE-wallSide*c))*.5*sunOver(wall,sun);
  const earth=light?.uEarth?.value;
  const disc=earth?smooth(-.9,.9,nx*earth.x+nz*earth.z):0;
  const blue=light?.uEarthLight?.value?.toArray(),rail=light?.uLamp?.value?.toArray();
  return base.map((x,i)=>x+reach*(pavement*[.42,.46,.45][i]+facade*[.74,.68,.58][i]+
    disc*(blue?.[i]||0)+(1-floor)*(rail?.[i]||0)));
}

const landingLight=(b,systems)=>b.legs?b.legs[0].locked&&(systems?.feed?.[0]??280)>140:b.gear>.9;
function skin(ctx,q,b,motion,day,sun,lamp,jets){
  const {craft,core}=ctx,u=craft.uniforms;
  // No pilot/avatar while the owner is in the water. 'aboard' suppresses
  // the occupant bone just as it does for the ordinary cockpit camera.
  craft.move({...b,aboard:1,stick:[q.turnY,q.turnX],lever:q.throttle,wreck:null});
  paintAirframe12(u,core.systems);
  const g=u.uGlow.value,t=u.uGlowTint.value,thrust=q.throttle**.75,jet=b.jet*Math.sin(b.swivel)*thrust;
  const lampOn=landingLight(b,core.systems);
  g[1]=7.5*thrust;g[2]=5*jet;g[3]=4*jet;g[4]=1;g[5]=.9+.6*day;
  g[6]=lampOn&&!q.crashed?9:0;g[7]=q.crashed?0:.9*(1-day);
  t[1].set(1,.72,.52);t[2].set(1,.66,.42);t[3].set(1,.6,.35);
  t[4].set(...hotLight(brakeTemp(Math.max(...motion.heat))));
  t[6].set(1,.95,.86);t[7].set(.62,1,.55);
  if(u.uInspection26)u.uInspection26.value.w=0;
  u.uNight.value=1-day;u.uSunIn.value=day;u.uSunAt.value.set(...sun);
  u.uFill.value.set(...(ctx.deckBounce||[.10,.11,.125]));
  u.uCabin.value.set(.10,.16,.19).multiplyScalar(1-.65*day);
  u.uSky.value=craft.envMap ? .35 : 1;u.uSky2.value=.69;u.uPrint.value.x=1;
  u.uHot.value.setScalar(275);u.uFlowColour.value.setScalar(0);
  craft.shared.uDaylight.value=day;
  for(let i=0;i<2;i++){
    const l=craft.lamps[i],j=jets[i];
    l.colour.set(120,160,240).multiplyScalar(j?lamp.power*j.power:0);l.size=lamp.size;
    if(j)l.p.fromArray(j.p).addScaledVector(V(j.d),lamp.back);
  }
}

export class BeaconView27{
  constructor(ctx){
    this.ctx=ctx;
    this.ripple=new Ripple27();
    this.env=new Map();
  }
  prepare(scene){
    const {ctx}=this,{craft,fx}=ctx;
    if(this.depth!==fx.depth){
      this.mist?.dispose();this.walkPlumes?.dispose();this.walkPlumes=null;
      this.depth=fx.depth;this.steps=ctx.quality?.craft?.plumeSteps||8;
      this.mist=new Mist(this.steps,this.depth);
    }
    this.ports??=new Ports();
    if(this.ports.mesh.parent!==scene)scene.add(this.ports.mesh);
    if(this.mist.mesh.parent!==scene)scene.add(this.mist.mesh);
    for(const m of craft.materials)if(m.isMeshStandardMaterial&&!this.env.has(m))
      this.env.set(m,{rotation:m.envMapRotation?.clone(),intensity:m.envMapIntensity});
  }
  district(beacon,view,eye){
    const {ctx}=this,{craft,ring,core,fx}=ctx;
    const {frame,v,city}=view,q=beacon.pose;
    view.vapor.root.visible=false;v.plumes.mesh.visible=false;
    fx.eyeDepth=false;craft.group.visible=false;
    if(!q||!beacon.body||beacon.track?.reason==='far'){this.off();return false}
    this.prepare(city);
    // The flight-deck renderer already consumes the three measured jet
    // strikes, grate heat, light and pad crew. Give it the current readouts
    // with the actual body axes, never a stale remote-camera position.
    const s=core.s;
    if(deckView.craft&&ring?.deck?.setFlight){
      const input={core,s,ring,craft,renderer:ctx.renderer,ready:ctx.ready,traffic15:ctx.traffic15,
        axes:bodyAxes([s.qw,s.qx,s.qy,s.qz]),P:[s.siteE,s.siteN,s.siteU]};
      deckView.update(input);
      this.bounce=input.deckBounce;
    }
    const sun=frame.vector(view.sun);
    if(ring?.setScene&&ring.scene){
      const height=q.height+dot(body(q,q.vertical),FLOOD.at);
      const flood=q.inAir&&!q.crashed?floodLight(height,view.dark?1:1-sunOver(q.at,sun),
        landingLight(beacon.body,core.systems)):null;
      ring.setScene({...ring.scene,craft:{at:V(q.at),nose:V(q.fwd),wing:V(q.right),flood}});
    }
    // A wall hides the observer's sightline. It cannot shut off the
    // physical pad's jets, heat, floodlights or service crews.
    if(!beacon.track?.visible){this.off();return false}
    const point=frame.point(q.at),camera=frame.ring(eye);
    this.walking=false;
    this.show(beacon,{scene:city,frame,camera,at:sub(point,eye.toArray()),sun,lit:!view.dark,plumes:v.plumes});
    if(frame.location==='riviera'){
      const hotel=ring.open?.sites24?.stations?.find(s=>s.id==='riviera')?.detail?.hotel;
      this.ripple.bind(hotel?.rooms?.roof,craft.contact.material.uniforms.uPlan.value);
      this.ripple.place(point,frame.local(q.fwd),frame.local(q.up),frame.local(q.right),this.day,this.jets,q.throttle);
    }else this.ripple.dim();
    this.ownsDepth=fx.eyeDepth=!!(ctx.xr?.active&&this.through);
    if(this.through&&!ctx.xr?.active)this.before(ctx.renderer,v.camera);
    return true;
  }
  walk(beacon,v,view){
    const {ctx}=this,{craft}=ctx;
    const q=beacon.pose,stage=v.stage;
    // OpenStage has already placed the parked ship or the private
    // recording. Do not touch their mesh, lights, ladder or inspection.
    if(!stage||v.core.o.craft||v.arrival?.pose){this.off();return false}
    if(!q||!beacon.body||!beacon.track?.visible){
      craft.group.visible=false;this.off();return false;
    }
    this.prepare(stage.scene);
    this.walking=true;this.ripple.dim();this.bounce=ctx.deckBounce;
    const sun=v.sun,lit=v.world.sky?.lit??!!ctx.ring.daylight;
    const plumes=this.walkPlumes??=new Plumes(this.steps,this.depth);
    if(plumes.mesh.parent!==stage.scene)stage.scene.add(plumes.mesh);
    this.show(beacon,{scene:stage.scene,frame:walkAxes,camera:view.eye,at:q.at,sun,lit,plumes});
    stage.sun.intensity=lit?3.2:0;
    stage.sun.target.position.copy(craft.group.position);
    stage.sun.position.copy(craft.group.position).addScaledVector(V(sun),600);
    stage.sky.position.set(...q.vertical);stage.sky.intensity=.32+.36*this.day;
    stage.castInto(v.world,craft);
    if(!ctx.xr?.foot)this.beforeWalk(ctx.renderer,v.cam);
    return true;
  }
  show(beacon,{scene,frame,camera,at,sun,lit,plumes}){
    const {ctx,depth}=this,{craft,renderer,core,ring}=ctx;
    const {pose:q,body:b}=beacon;
    if(this.plumes&&this.plumes!==plumes)this.plumes.mesh.visible=false;
    this.plumes=plumes;
    if(craft.group.parent!==scene)scene.add(craft.group);
    craft.group.visible=craft.glass.visible=true;
    const near=q.height>=-1&&q.height<400&&Math.abs(q.at[1])<495;
    const day=this.day=lit?(near?sunOver(q.at,sun):1):0;
    const up=frame.local(q.vertical),upBody=body(q,q.vertical);
    const slab=near?{up:upBody,w:-q.height}:null;
    const sunBody=body(q,sun),eye=body(q,sub(camera,q.at));
    const {local}=frame;
    craft.update(at,local(q.fwd),local(q.up),local(q.right),{alt:q.height},q.t,renderer.getPixelRatio(),
      near?up:null,day>0?local(sun):null);
    reflect(craft,frame,ringFrame(core.s),q,ctx.game?.job?.dark?null:ring?.open?.skyline,day);
    const jets=this.jets=jetsNow({...b,throttle:q.throttle,bias:core.systems?.bias,turnX:q.turnX});
    const gas=plumes.update(jets,q.throttle,q.nozzlePressure,q.t,eye,slab,1.8);
    const deckBounce=valleyLight27(q,sun,lit,ring?.open?.light,this.bounce);
    skin({craft,core,deckBounce},q,b,beacon.motion,day,sunBody,plumeLamp(gas),jets);
    const vapor=vapor27(core,q);
    if(vapor)this.mist.update(vapor.mist,mistSeen(length(eye)),flowPast(core.s.alpha,core.s.beta),
      q.speed,q.t,eye,sunBody,[day,day*.95,day*.86],[.24,.29,.36],slab,1.8,vapor);
    else this.mist.mesh.visible=false;
    const free=q.qbar<900&&!q.onDeck&&!q.crashed;
    const share=portsFor([q.pushX,-q.pushZ,q.pushY],[q.turnX,-q.turnZ,q.turnY]);
    this.ports.update(Array.from(share,(x,i)=>free&&valve(x,q.t,i)),1,q.t,[.35+.55*day,.42+.52*day,.6+.43*day]);
    for(const m of [plumes.mesh,this.mist.mesh,this.ports.mesh]){
      m.position.copy(craft.group.position);m.quaternion.copy(craft.group.quaternion);
    }
    this.through=plumes.mesh.visible||this.mist.mesh.visible;
    depth.uniforms.uCraftOn.value=depth.uniforms.uClear.value=0;
    craft.group.updateMatrixWorld(true);
    // WashPlay17 advances the finite particle pool at most once per tick.
    // Its emitter positions use Ring coordinates, while rise and the ground
    // plane are world-space uniforms and must follow the borrowed camera.
    if(q.t-beacon.wash.last<=3&&ring.spin){
      this.wash??=new WashPlay17(ring.spin);
      this.wash.advance({time:q.t,track:beacon.wash},q,local(sun),day>0);
      const u=this.wash.pool.uniforms;
      u.uUp.value.set(...up);u.uFloorAt.value=dot(at,up)-q.height;
    }else if(this.wash)this.wash.pool.mesh.visible=false;
  }
  before(renderer,camera,vp){
    const {width,height}=vp??renderer.domElement;
    this.depth.draw(renderer,this.ctx.craft,camera,width,height,vp);
  }
  beforeWalk(renderer,camera,vp){
    if(this.walking&&this.through)this.before(renderer,camera,vp);
  }
  off(){
    if(this.ownsDepth&&this.ctx.fx.depth===this.depth)this.ctx.fx.eyeDepth=false;
    this.ownsDepth=this.walking=this.through=false;
    for(const p of [this.ports,this.mist,this.plumes,this.wash?.pool])if(p)p.mesh.visible=false;
    this.ripple.dim();
  }
  hide(){
    this.off();this.ripple.release();
    for(const [m,v] of this.env){
      if(v.rotation)m.envMapRotation.copy(v.rotation);
      m.envMapIntensity=v.intensity;
    }
    this.env.clear();
  }
  dispose(){
    this.hide();this.ports?.dispose();this.mist?.dispose();this.walkPlumes?.dispose();this.wash?.dispose();
    this.ctx=null;
  }
}
