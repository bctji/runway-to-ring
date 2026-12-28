import {WashPlay17} from './wash17.js';
// One visual airframe. Borrow the existing walk model, animate the skin
// with the observation and return the parked pose when viewing ends.
// No second flight object, colliders, passengers, controls or commands.
import * as THREE from 'three';
import { Motion } from './craft-motion.js';
import { dot, sub, unit, length } from './frames.js';
import { RING } from './core.js';
import { jetsNow, paintAirframe12 } from './fx-now.js';
import { portsFor, valve } from './fx-math.js';
import { CraftDepth } from './fx-volume.js';
import { Plumes } from './fx-plume.js';
import { Ports } from './fx-ports.js';

const rad=Math.PI/180;
const local=(dir,q)=>[dot(dir,q.fwd),dot(dir,q.up),dot(dir,q.right)];
const n=x=>Number.isFinite(x)?x:0;

export class ArrivalShip {
  constructor(scene){
    this.scene=scene;this.wash17=new WashPlay17(scene);
    this.depth=new CraftDepth();
    this.exhaust=new Plumes(8,this.depth);
    this.ports=new Ports();
    this.effects=new THREE.Group();
    this.effects.add(this.exhaust.mesh,this.ports.mesh);
    scene.add(this.effects);
  }
  start(craft,ladder){
    this.craft=craft;
    this.savedPose={...craft.state};
    this.ladder=ladder;
    this.motion=new Motion();
    this.effects.visible=true;
    this.time=null;
  }
  restore(){
    if(!this.craft)return;
    this.craft.move(this.savedPose);
    this.craft.contact.visible=false;
    this.ladder.visible=true;
    this.effects.visible=false;this.wash17.reset();
    this.craft=this.savedPose=null;
  }
  dispose(){
    this.restore();
    this.effects.removeFromParent();this.wash17.dispose();
    this.exhaust.dispose();this.ports.dispose();this.depth.dispose();
  }
  pose(craft,ladder,q,clock,view,pr,sun,lit,seek){
    if(!this.craft)this.start(craft,ladder);
    const t=clock.time,back=this.time==null||t<this.time||t-this.time>.4;
    if(back||seek){
      this.motion=new Motion();
      this.ports.opened.fill(-1e9);this.ports.shut.fill(-1e9);this.ports.was.fill(0);
    }
    this.time=t;this.wash17.advance(clock,q,sun,lit,seek);
    const at=q.at,height=RING.floor-Math.hypot(at[0],at[2]);
    const vertical=unit([-at[0],0,-at[2]]),up=local(vertical,q);
    const throttle=Math.max(0,Math.min(1,n(q.throttle)));
    const swivel=n(q.nozzle)*rad;
    const pressure=q.pressure??(n(q.density)*101325);
    const input={t,legs:q.systems?.legs,gear:n(q.gear),onFloor:!!q.onDeck,height:height<12?height:null,up,
      speed:n(q.speed),throttle,swivel,turnX:n(q.turnX),turnY:n(q.turnY),turnZ:n(q.turnZ),
      qbar:q.qbar??(n(q.density)*.6125*q.speed*q.speed),alpha:n(q.alpha),brake:n(q.brake),steer:n(q.steer)*rad,probe:0};
    const body=this.motion.step(input);
    if(Number.isFinite(q.jet))body.jet=q.jet;
    craft.group.visible=true;ladder.visible=false;
    craft.update(at,q.fwd,q.up,q.right,{alt:height},t,pr,vertical,sun);
    craft.move({...body,aboard:0,lever:throttle,stick:[input.turnY,input.turnX],wreck:null});
    const u=craft.uniforms,glow=u.uGlow.value,tint=u.uGlowTint.value;
    const heat=Math.pow(throttle,.75);
    glow[1]=heat*7.5;glow[2]=5*body.jet*heat;glow[3]=4*body.jet*heat;
    tint[1].set(1,.72,.52);tint[2].set(1,.66,.42);tint[3].set(1,.6,.35);
    glow[6]=(body.legs?body.legs[0].locked&&(q.systems?.feed?.[0]??280)>140:body.gear>.9)?7:0;tint[6].set(1,.95,.86);
    this.effects.position.copy(craft.group.position);
    this.effects.quaternion.copy(craft.group.quaternion);
    const eye=local(sub(view.eye,at),q);
    paintAirframe12(craft.uniforms,q.systems);
    const jets=jetsNow({throttle,bias:q.systems?.bias,swivel,gimbalPitch:body.gimbalPitch,gimbalYaw:body.gimbalYaw,
      gimbalRoll:body.gimbalRoll,jet:body.jet,turnX:input.turnX});
    const normal=height<360?{up,w:-height}:null;
    this.exhaust.update(jets,throttle,pressure,t,eye,normal,1.5);
    const firing=portsFor([n(q.pushX),-n(q.pushZ),n(q.pushY)],[input.turnX,input.turnZ,input.turnY]);
    this.ports.update(Array.from(firing,(f,i)=>input.qbar<900&&!q.onDeck&&valve(f,t,i)),1,t,lit?[.87,.93,1]:[.43,.54,.72]);
    this.range=length(eye);
    craft.group.updateMatrixWorld(true);
  }
  before(renderer,cam,viewport=null){
    if(!this.craft||!this.exhaust.mesh.visible)return;
    const target=renderer.getRenderTarget(),w=target?.width??renderer.domElement.width,h=target?.height??renderer.domElement.height;
    this.depth.draw(renderer,this.craft,cam,viewport?.width??w,viewport?.height??h,viewport);
  }
}
