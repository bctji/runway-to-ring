// The walker has one physical pose for both eyes. This model is a child
// of the Ring stage, with real scene depth. The existing tracked gloves
// and their wrist controls stay in the hand layer. Original mesh, MIT.
import * as T from 'three';
import {WALK} from './walk-core.js';
import {inSeat} from './xr-seat.js';
import {Shell13,suitMaterial13,fabric,light,fold,webbing,seal,heel,ash,
  pearl,nickel,graphite,alloy,amber,mint} from './xr-body13-mesh.js';
import {boot13,sleeve13} from './xr-body13-suit.js';

const V=T.Vector3,Q=T.Quaternion;
const sides=[-1,1],across=[1,0,0],shaft=new V(0,0,1);
const point=p=>p?.length===3&&p.every(Number.isFinite);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const forward=[Math.PI,0,0],sky=[-Math.PI/2,0,0];
// Pattern measurements in mm above the boot soles, -Z towards the toes.
function trousers(){
  const b=new Shell13();
  b.loft(webbing,[[0,804,52,117,82],[0,871,69,160,110,fabric],[0,944,72,163,111],
    [0,1002,72,144,104,fold],[0,1038,72,141,98,webbing]],16,across,.8);
  for(const s of sides){
    const x=s*123;
    b.loft(fabric,[[s*142,123,-91,48,51],[s*140,192,-82,57,59,webbing],
      [s*139,210,-81,63,64,alloy],[s*139,216,-80,63,64,heel],
      [s*138,242,-76,60,62,light],[s*135,283,-69,57,61,fabric],
      [s*131,343,-48,65,71],[s*130,357,-45,69,73,fold],[s*129,370,-42,67,72,fabric],
      [x,446,-22,67,66],[x,472,-31,63,66,webbing],[x,531,-35,72,74],
      [x,581,-21,70,78,fabric],[x,594,-17,74,77,fold],[x,602,-13,73,79,fabric],
      [s*115,713,12,81,89],[s*106,773,26,88,94],[s*95,857,52,91,101],
      [s*90,916,60,89,99,webbing]],12,across,.84);
    // Knee shell with an elastomer rim, recessed shin and a reflective bar.
    b.loft(heel,[[x,440,-68,48,21],[x,466,-87,65,29],[x,520,-90,70,37,graphite],
      [x,559,-77,68,37,alloy],[x,587,-59,53,26,pearl],[x,590,-55,43,22,seal]],12,across,.68);
    b.pad(amber,x,557,-113,61,8,5,3,[-.37,0,0]);
    b.loft(ash,[[x,269,-132,22,7],[x,344,-119,47,9],[x,417,-95,43,10]],10,across,.65);
    // Tool pockets angle outwards, leaving both thighs visible between them.
    b.mount([s*144,748,-39],[-.38,-s*.32,0],()=>{
      b.pad(fold,0,0,0,131,152,32,17);
      b.pad(light,0,-15,-13,114,106,19,13);
      b.pad(ash,0,46,-23,118,47,14,10);
      b.pad(heel,s*27,33,-32,36,39,10,5);
      b.pad(amber,s*27,38,-38,22,9,4,3);
    });
  }
  return b.geometry();
}
function pack(){
  const b=new Shell13();
  b.loft(fabric,[[0,925,73,145,107],[0,996,76,146,108],[0,1036,72,139,96,fold],
    [0,1092,77,135,98,fabric],[0,1138,81,143,101],[0,1203,91,159,112,light],
    [0,1310,104,178,119],[0,1377,117,181,118,fabric],[0,1436,126,193,100],
    [0,1464,128,154,88,fold]],16,across,.8);
  b.loft(webbing,[[0,962,66,158,112],[0,974,66,159,112,heel],
    [0,1023,67,158,111],[0,1034,68,151,109,graphite]],18,across,.76);
  // Life support recess behind the shoulder yoke.
  b.pad(heel,0,1214,259,334,536,172,47);
  b.pad(ash,0,1229,316,288,475,97,30);
  // Closed neckline and a pressure zipper visible over the sternum.
  b.loft(seal,[[0,1090,-24,11,5],[0,1210,-25,12,6],[0,1330,-16,12,6],
    [0,1390,1,12,6],[0,1435,24,13,6]],8,across,.57);
  b.loft(alloy,[[0,1090,-29,3],[0,1210,-31,3],[0,1330,-22,3],[0,1390,-5,3],[0,1435,18,3]],6);
  b.loft(heel,[[0,1422,115,115,95],[0,1445,119,119,102,graphite],
    [0,1451,119,117,102,nickel],[0,1462,119,111,97,seal],[0,1465,119,102,89]],24,across);
  b.pad(alloy,4,1380,-9,25,42,12,5,[.36,0,0]);
  b.pad(amber,12,1357,-25,15,33,8,4,[.36,0,.32]);
  for(const s of sides){
    // Load-bearing straps lead down to the actual native tether fitting.
    b.loft(seal,[[s*22,1058,-47,22,11],[s*79,1127,-24,25,12,webbing],
      [s*99,1230,-18,27,12],[s*122,1354,0,29,12],[s*135,1422,28,29,12],
      [s*141,1455,61,29,13,graphite],[s*148,1463,128,28,14],
      [s*154,1440,195,24,18,webbing]],10,across,.48);
    b.loft(amber,[[s*40,1085,-53,4],[s*74,1129,-36,4],[s*94,1232,-30,4],
      [s*116,1356,-12,4],[s*132,1427,17,4],[s*144,1465,61,4]],6);
    b.mount([s*100,1227,-29],[.12,0,-s*.19],()=>{
      b.pad(nickel,0,0,0,74,84,19,9);
      b.pad(graphite,0,0,-10,58,63,10,7);
      b.pad(s<0?amber:mint,0,11,-17,36,8,4,3);
      b.pad(heel,0,-14,-19,55,11,8,4);
    });
    // Braided feed and a fold hinge on each removable thrust cassette.
    b.loft(graphite,[[s*161,1060,64,21],[s*220,1078,38,20,20,alloy],
      [s*258,1147,47,20],[s*264,1225,98,20,20,heel]],10);
    b.pad(graphite,s*226,1235,181,130,264,139,29);
    const x=s*273;
    b.loft(heel,[[x,975,122,54],[x,1024,124,45,45,alloy],[x,1037,125,53,53,nickel],
      [x,1047,125,53,53,seal],[x,1097,140,69,66,graphite],[x,1130,145,76,74,pearl],
      [x,1185,152,77,76],[x,1197,153,78,76,amber],[x,1210,154,77,74,graphite],
      [x,1296,164,74,73],[x,1306,164,76,73,alloy],[x,1388,164,76,73,pearl],
      [x,1432,164,69,66],[x,1448,164,56,55,nickel],
      [x,1455,164,47,46,heel],[x,1466,164,35,34]],16,across,.83);
    b.pad(seal,x,1468,164,58,26,9,6,sky);
    b.pad(graphite,x,1473,164,36,9,4,3,sky);
    for(const k of sides)b.pad(nickel,x+21*k,1468,136,8,11,5,3,sky);
    b.pad(seal,x,1359,95,83,79,13,10);
    for(let i=-1;i<=1;i++)b.pad(alloy,x,1359+18*i,85,62,9,9,4,[.33,0,0]);
    b.loft(heel,[[s*285,956,109,75],[s*284,969,110,75,75,nickel],
      [x,999,122,49,49,graphite],[x,1015,124,46]],16,across);
  }
  // The head sits forward of the chest. Keep the load lug 55 mm ahead
  // of the centre of mass even with the harness recessed behind the eye.
  b.pad(graphite,0,1058,-53,110,105,75,20);
  b.loft(heel,[[0,1070,-84,45],[0,1070,-99,48,48,nickel],
    [0,1070,-105,38,38,amber],[0,1070,-106,27,27,seal]],20);
  b.pad(alloy,0,1023,-102,66,15,13,5,forward);
  return b.geometry();
}
function indicators(){
  const b=new Shell13();
  for(const s of sides){
    b.pad(mint,s*273,1474,164,36,9,4,3,sky);
    for(const i of [-1,0,1])b.pad(mint,s*273+12*i,1448,108,8,18,5,2,[-.88,0,0]);
  }
  return b.geometry();
}

function mesh(parent,name,g,m){
  const part=new T.Mesh(g,m);part.name=name;parent.add(part);return part;
}
function span(part,a,b,pattern,tmp){
  const d=tmp.subVectors(b,a).length();
  part.visible=d>.005;
  if(!part.visible)return;
  part.position.copy(a);part.quaternion.setFromUnitVectors(shaft,tmp.multiplyScalar(1/d));
  part.scale.z=d/pattern;
}
function sleeve(p,h,head){
  const {base,wrist,elbow,ray,bend,side}=p;
  p.upper.visible=p.lower.visible=false;
  if(!point(h?.pos)||h.quat?.length!==4||!h.quat.every(Number.isFinite))return;
  wrist.set(0,-.004,.098).applyQuaternion(p.q.fromArray(h.quat).normalize());
  wrist.add(ray.fromArray(h.pos));wrist.y+=WALK.eye;
  const d=ray.subVectors(wrist,base).length();
  if(d<.045||d>.86||head.distanceToSquared(wrist)<.011)return;
  ray.multiplyScalar(1/d);
  bend.set(side*.65,-1,.24);
  bend.addScaledVector(ray,-bend.dot(ray));
  if(bend.lengthSq()<.035){bend.set(side,0,0);bend.addScaledVector(ray,-bend.dot(ray));}
  const u=d*.5+Math.min(.21*d,(.307**2-.24**2)/(2*d));
  elbow.copy(base).addScaledVector(ray,u).addScaledVector(bend.normalize(),Math.sqrt(Math.max(.001,.307**2-u*u)));
  span(p.upper,base,elbow,.307,ray);
  span(p.lower,wrist,elbow,.24,ray);
}

// Flight dynamics report the delivered net jet force. The twin plumes
// depict its boots-directed exhaust component, never a requested throttle.
function wash(){
  const g=new T.CylinderGeometry(.044,.092,1,12,4,true);
  g.translate(0,-.5,0);
  const a=g.attributes.position,colors=[];
  for(let i=0;i<a.count;i++){
    const k=(1+a.getY(i))**2;
    colors.push(.17*k*k,.89*k,1.12*k);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return g;
}
export class XREvaBody16 {
  constructor(scene){
    this.root=new T.Group();this.root.name='EVA · powered suit';this.root.visible=false;
    scene.add(this.root);
    const mat=suitMaterial13(),boot=boot13(),upper=sleeve13(true),lower=sleeve13(false),exhaust=wash();
    this.legs=mesh(this.root,'Reinforced suit',trousers(),mat);
    this.torso=mesh(this.root,'Harness and twin pods',pack(),mat);
    this.torso.position.z=.042;
    this.lamps=mesh(this.root,'Thrust telltales',indicators(),new T.MeshBasicMaterial({
      color:mint,toneMapped:false,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    this.lamps.position.z=this.torso.position.z;
    this.glow=new T.MeshBasicMaterial({vertexColors:true,blending:T.AdditiveBlending,
      toneMapped:false,transparent:true,depthWrite:false});
    this.parts=sides.map(side=>{
      const foot=mesh(this.root,'Boot',boot,mat);
      foot.scale.x=side;foot.rotation.set(-Math.PI/2,-side*.11,0,'YXZ');
      foot.position.set(side*.15,.003,-.15);
      const plume=mesh(this.root,'Jet wash',exhaust,this.glow);
      plume.position.set(side*.285,.956,.151);
      return {side,foot,plume,upper:mesh(this.root,'Shoulder',upper,mat),lower:mesh(this.root,'Cuff',lower,mat),
        base:new V(side*.187,1.408,.110),wrist:new V(),elbow:new V(),ray:new V(),bend:new V(),q:new Q()};
    });
    this.r=new V();this.u=new V();this.b=new V();this.jet=new V();this.head=new V();this.axes=new T.Matrix4();
  }
  draw(e,f,xr){
    if(this.disposed)return;
    const root=this.root;
    root.visible=false;
    if(!e?.active||!xr||!Number.isFinite(f))return;
    const pose=e.pose(f),o=e.pack.o;
    if(![pose?.right,pose?.lean,pose?.fwd,pose?.eye].every(point))return;
    const up=this.u.fromArray(pose.lean),right=this.r.fromArray(pose.right),back=this.b.fromArray(pose.fwd).negate();
    root.quaternion.setFromRotationMatrix(this.axes.makeBasis(right,up,back)).normalize();
    root.position.fromArray(pose.eye).addScaledVector(up,-WALK.eye);
    root.visible=true;
    const t=xr.pose?.transform,head=this.head.set(0,WALK.eye,0);
    if(xr.origin&&t?.position&&t.orientation){
      const [x,y,z]=inSeat(t,xr.origin).pos;head.set(x,WALK.eye+y,z);
    }
    // A deep physical crouch can place an eye inside the breast plate.
    // Clear the same upper garment for both eyes without moving the head.
    this.torso.visible=head.y>1.56;
    const jets=point(o.jets)?this.jet.fromArray(o.jets):this.jet.set(0,0,0);
    const lift=jets.dot(up),power=clamp(lift/3200,0,1);
    this.glow.opacity=Math.sqrt(power)*.81;
    this.lamps.visible=this.torso.visible&&power>.001;
    this.lamps.material.opacity=this.glow.opacity;
    for(const p of this.parts){
      if(this.torso.visible)sleeve(p,p.side<0?xr.left:xr.right,head);
      else p.upper.visible=p.lower.visible=false;
      const jet=p.plume;
      jet.visible=this.torso.visible&&power>.001;
      if(!jet.visible)continue;
      const spread=clamp((o.pressure||0)/101325,0,1);
      jet.scale.set(1,.16+.62*power+.09*spread,1);
      jet.rotation.set(clamp(jets.dot(back)/lift,-.24,.24),0,p.side*.13-clamp(jets.dot(right)/lift,-.13,.13));
    }
  }
  dispose(){
    if(this.disposed)return;
    this.disposed=true;
    this.root.removeFromParent();
    const items=new Set();
    this.root.traverse(o=>{if(o.isMesh){items.add(o.geometry);items.add(o.material);}});
    for(const item of items)item.dispose();
    this.root.clear();
  }
}
