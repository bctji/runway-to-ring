// Retained continuity lead, magnetic socket driver and induction seam tool.
// Poses are reconstructed from paid work, without an independent timer. MIT.
import * as T from 'three';
import {Case25,paint as P,Z,sides} from './service25-art-kit.js';
import {curve25,localNormal25,fracture25,anchor25,socket25} from './service25-art-tile.js';
const {PI,cos,sin,max,min,atan2}=Math;
const ease=x=>.5-.5*cos(PI*min(1,max(0,x)));
const ringCount=24,segments=8;
function mark(a,u,v,t,col){
  a.block([u,v,t],[.004,.008,.001],col);
}

// A fixed-length pigtail. Take up slack by changing the bend, not by
// stretching the wire when the plug moves. Share its buffers between poses.
function cable25(mat){
  const a=new Case25();
  for(let i=0;i<ringCount;i++){
    const c=i<2||i>21?P.rubber:i===5||i===18?P.slate:i===6||i===19?P.linen:P.wire;
    const start=a.corners;
    for(let j=0;j<2;j++)for(let k=0;k<segments;k++){
      const t=k*2*PI/segments;
      a.corner([cos(t),sin(t),j],[cos(t),sin(t),0],[0,0],c);
    }
    for(let k=0;k<segments;k++){
      const u=start+k,v=start+(k+1)%segments;
      a.tri(u,v,u+segments);a.tri(v,v+segments,u+segments);
    }
  }
  const mesh=a.mesh('R-25 · insulated lead',mat),g=mesh.geometry;
  const {position,normal}=g.attributes;
  position.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage);
  const arc=new T.CubicBezierCurve3(new T.Vector3(...anchor25),new T.Vector3(),new T.Vector3(),new T.Vector3());
  const pt=new T.Vector3(),last=new T.Vector3(),tan=new T.Vector3(),u=new T.Vector3();
  const v=new T.Vector3(),p=new T.Vector3();
  function bend(h){
    arc.v1.copy(arc.v0);arc.v1.x-=.002;arc.v1.y+=h*.63;arc.v1.z+=h*.79;
    arc.v2.copy(arc.v3);arc.v2.x+=.045;arc.v2.y+=h*.59;arc.v2.z+=h*.155;
    last.copy(arc.v0);
    let length=0;
    for(let i=1;i<=ringCount;i++){
      arc.getPoint(i/ringCount,pt);length+=pt.distanceTo(last);last.copy(pt);
    }
    return length;
  }
  function pose(plug){
    arc.v3.set(.037,0,.013).applyQuaternion(plug.quaternion).add(plug.position);
    let lo=0,hi=.14;
    for(let j=0;j<14;j++){
      const h=(lo+hi)*.5;
      if(bend(h)<.144)lo=h;else hi=h;
    }
    u.set(1,0,0);
    for(let i=0;i<=ringCount;i++){
      const t=i/ringCount;
      arc.getPoint(t,pt);arc.getTangent(t,tan);
      v.crossVectors(tan,u).normalize();u.crossVectors(v,tan).normalize();
      for(let k=0;k<segments;k++){
        const angle=k*2*PI/segments;
        p.copy(u).multiplyScalar(cos(angle)).addScaledVector(v,sin(angle));
        for(let j=0;j<2;j++){
          const index=segments*(i*2+j-1)+k;
          if(index<0||index>=position.count)continue;
          normal.setXYZ(index,p.x,p.y,p.z);
          const r=i<=2||i>=22?.0066:.0054;
          position.setXYZ(index,pt.x+p.x*r,pt.y+p.y*r,pt.z+p.z*r);
        }
      }
    }
    normal.needsUpdate=true;position.needsUpdate=true;g.computeBoundingSphere();
  }
  return {mesh,pose};
}

export function lead25(mat){
  const plug=new T.Group(),a=new Case25(),wire=cable25(mat);
  plug.name='R-25 · connector';
  a.pin([0,0,-.005],[0,0,.006],.021,P.rubber,16);
  a.pin([0,0,.005],[0,0,.016],.024,P.nickel,12);
  a.pin([0,0,.007],[0,0,.011],.025,P.orange,16);
  a.pin([0,0,.016],[0,0,.021],.019,P.slate,16);
  a.pin([.016,0,.013],[.031,0,.013],.01,P.steel,10);
  a.pin([.03,0,.013],[.039,0,.013],.008,P.coal,10);
  a.block([-.018,0,.012],[.014,.022,.016],P.aqua);
  const core=a.mesh('R-25 · strain relief',mat);plug.add(core);
  const c=new Case25();
  c.pin([0,0,.019],[0,0,.024],.016,P.steel,12);
  c.pin([0,0,.024],[0,0,.025],.012,P.coal,10);
  c.block([0,0,.0258],[.017,.003,.0018],P.bright);
  for(let j=0;j<12;j++){
    const t=j*PI/6;
    c.pin([.018*cos(t),.018*sin(t),.017],[.018*cos(t),.018*sin(t),.021],.0016,P.bright,5);
  }
  mark(c,0,.015,.0225,P.lacquer);
  const collar=c.mesh('R-25 · locking collar',mat);plug.add(collar);
  const stamp=new Case25();
  stamp.block([0,-.017,.023],[.005,.011,.001],P.lacquer);
  stamp.block([0,-.018,.024],[.009,.002,.001],P.white);
  const witness=stamp.mesh('R-25 · torque paint',mat);plug.add(witness);
  let last=NaN;
  function update(loose,repaired,progress){
    // The collar and nose stay clear of the socket during a pending
    // reseat. Only the accepted completion actually seats the plug.
    const t=loose ? .62*ease((progress-.18)/.66) : 1;
    if(t!==last){
      plug.position.set(.263-(.263-socket25[0])*t,-.031+.027*t,.061-.030*t+.021*sin(t*PI));
      plug.rotation.set(.226*(1-t),-.381*(1-t),.108*(1-t));
      wire.pose(plug);last=t;
    }
    collar.rotation.z=loose?-1.39+.82*ease((progress-.6)/.37):0;
    witness.visible=!loose&&repaired;
  }
  return {plug,wire:wire.mesh,update};
}

function stylusHead(op){
  const a=new Case25();
  if(op===2){
    for(const s of sides){
      const v=.014*s;
      a.pin([0,v,0],[0,v,.024],.0024,P.pin,8,.0041);
      a.pin([0,v,.019],[0,v,.038],.006,P.ceramic,8);
    }
    a.case([0,0,.036],[.024,.046,.019],.005,P.slate);
  }else if(op===3){
    for(const s of sides){
      const x=.041*s;
      a.pin([x,-.018,.009],[x,.018,.009],.008,P.steel,10);
      a.pin([x,-.008,.009],[x,.008,.009],.0082,P.copper,10);
      a.block([x,0,.023],[.012,.035,.021],P.slate);
    }
    a.block([0,0,.004],[.011,.039,.006],P.tip);
    a.case([0,0,.036],[.095,.044,.013],.005,P.steel);
  }else{
    a.ring([0,0,0],Z,.016,.023,.019,P.nickel,12);
    a.pin([0,0,.018],[0,0,.037],.022,P.slate,12,.014);
    for(const s of sides)a.block([s*.017,0,.012],[.005,.006,.017],P.rail);
  }
  a.pin([0,0,.034],[0,0,.047],.014,P.bright,12);
  a.pin([0,0,.046],[0,0,.055],.016,op===3?P.tip:P.flash,12);
  a.case([0,0,.072],[.039,.045,.036],.009,P.orange);
  a.pin([0,0,.088],[0,0,.103],.016,P.rubber,12);
  a.pin([0,0,.102],[0,0,.107],.013,P.nickel,10);
  a.block([0,0,.108],[.017,.004,.002],P.coal);
  return a;
}

// Short magnetic contact tools. No camera-space fake arms. In profile the
// op 3 rollers ride the swept section, and op 4 meets the moving plug.
export function tool25(mat){
  const tools=[2,3,4].map(op=>stylusHead(op).mesh('R-25 · magnetic tool',mat));
  const normal=new T.Vector3();
  function update(op,t,plug){
    const selected=tools[op-2];
    for(const tool of tools)tool.visible=tool===selected;
    if(!selected)return;
    const approach=.034*(1-ease(t/.127));
    if(op===2){
      selected.position.set(.115,0,.0245+approach);
    }else if(op===3){
      const v=-.058*cos(t*2*PI);
      const n=localNormal25(v);
      normal.fromArray(n);
      selected.position.fromArray(curve25(fracture25(v),v,.022)).addScaledVector(normal,approach);
      selected.rotation.x=-atan2(n[1],n[2]);
    }else{
      selected.position.set(0,0,.021+approach).applyQuaternion(plug.quaternion).add(plug.position);
      selected.quaternion.copy(plug.quaternion);
      selected.rotateZ(PI*2*ease((t-.53)/.425));
    }
  }
  return {tools,update};
}
