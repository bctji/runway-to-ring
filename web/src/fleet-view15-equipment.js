// Engines, bogies and articulated panels. MIT.
import { DEG, TAU, sides15 as sides } from './fleet-view15-geometry.js';
const steel=0x91a2ae,chrome=0xd3dadd,ceramic=0xb8c2ca,edge=0x7d909d,
  graphite=0x303843,cavity=0x0b1620,tyre=0x151923;

function turbine(cfg,engine) {
  const {skin:b,detail,kind,d,palette:[base,lower,fin,accent]}=cfg;
  const {at:[x,y,z],radius:r,length:l}=engine, j=Math.sign(y);
  const at=(u,v,w)=>[x+u*l,y+v*r,z+w*r];
  const n=[10,16,28][detail];
  b.loft([[-.27,.72],[-.165,.86],[.19,1],[.399,.976],[.46,.938]],n,fin,at);
  b.loft([[.435,.956],[.488,.918],[.50,.845],[.486,.794],[.414,.774]],n,chrome,at);
  b.loft([[.418,.777],[.267,.73]],n,graphite,at);
  b.loft([[.269,.73],[.27,.008]],n,cavity,at);
  b.loft([[-.496,.34],[-.36,.56],[-.24,.68],[-.216,.79]],n,steel,at);
  b.loft([[-.50,.325],[-.451,.02]],n,cavity,at);
  if(kind==='regional'){
    // The high regional turbofans are carried by the aft fuselage.
    b.box(x,j*1.31,z,l*.61,1.17,.35,ceramic);
  } else {
    // The pylon runs from the fan case back through the wing root.
    const faces=sides.map(side=>[[.3,-.68],[-.17,-.96],[-.86,-1.43],[-.72,-.83],[-.25,-.43]]
      .map(([a,h])=>at(a,.118*side,h)));
    b.sheet(faces,ceramic);
    for(const face of faces)b.panel(face,ceramic);
  }
  if(!detail)return;
  b.loft([[.304,1],[.363,.991]],n,accent,at);
  b.loft([[-.37,.578],[-.30,.651]],n,graphite,at);
  b.loft([[.278,.181],[.348,.123],[.379,.024]],n,steel,at,true);
  if(detail===2) {
    // Swept fan blades recessed inside the inlet, with rounded spinner.
    const blades=kind==='heavy'?24:18;
    const p=(angle,rad,f)=>at(f,Math.sin(angle)*rad,Math.cos(angle)*rad);
    for(let i=0;i<blades;i++) {
      const a=TAU*i/blades;
      b.quad(p(a,.14,.293),p(a+.316,.71,.295),p(a+.489,.707,.273),p(a+.226,.155,.276),i%2?edge:0x586574);
      b.rod(p(a,.16,.300),p(a+.32,.69,.296),.009*d.radius,chrome,4);
    }
    b.loft([[-.48,.11],[-.502,.05]],10,steel,at,true);
    b.loft([[.099,1.004],[.103,1.004]],n,lower,at);
    b.box(x+.12*l,y,z+r*.98,.28,.08,.046,base);
  }
}
function spaceDrive(cfg,engine,index) {
  const {skin:b,moving:m,kind,palette:[base,lower,fin,accent],detail}=cfg;
  const {at:[x,y,z],radius:r,length:l}=engine,cargo=kind==='cargo';
  const at=(u,v,w)=>[x+u*l,y+v*r,z+w*r];
  const n=[10,16,24][detail];
  const neck=cargo?-.369:-.328;
  b.loft([[neck,.605],[-.25,.89],[-.18,1],[.29,.97],[.437,.756],[.51,.275]],n,lower,at,true);
  b.loft([[-.125,1.002],[.235,.994],[.354,.90],[.466,.64]],n,fin,at);
  b.loft([[.359,.899],[.398,.812]],n,accent,at);
  b.loft([[.473,.59],[.519,.358],[.522,.12]],n,base,at,true);
  if(detail) {
    for(let i=0;i<4;i++) {
      const offset=-.244+.036*i;
      b.loft([[offset,.97],[offset+.012,1.005]],n,i===3?accent:steel,at);
    }
    if(cargo)b.box(x+.06*l,y,z-r*.949,l*.48,.42,.23,base);
  }
  const pivot=at(neck,0,0);
  cfg.pivots[index]=pivot;
  m.joint('nozzle',pivot,1,90*DEG,()=>{
    m.loft([[-.499,.776],[-.466,.749],[neck,.49]],n,steel,at);
    m.loft([[-.5,.771],[-.495,.658],[neck-.01,.297]],n,cavity,at,true);
    m.loft([[-.498,.783],[-.478,.763]],n,graphite,at);
    if(detail)m.loft([[neck-.046,.63],[neck-.029,.614]],n,edge,at);
  });
}

function truck(cfg,i) {
  const {moving:b,d:{center:H,tyre:r0,axles,halfDepth:B},detail,anchors,space,kind}=cfg;
  const [x,y]=anchors.gear[i],side=Math.sign(y),r=i?r0:r0*.72;
  const root=i?(kind==='cargo'?.86:space?.28:H*.171):B*.75;
  const pivot=[x,y,root],count=i?axles:1;
  b.joint('fold',pivot,i?0:1,i?side*DEG*89:-DEG*91,()=>{
    const axle=H-r, half=(count-1)*1.16*r;
    const leg=(z,offset=0)=>[x+offset,y,z];
    b.rod(pivot,leg(axle),r*.21,chrome,detail===2?10:5);
    if(detail) {
      b.rod(leg(root),leg(root+(axle-root)*.66),r*.295,edge,8);
      b.rod(leg(root,r*1.98),leg(axle-.5*r),r*.104,ceramic,5);
      b.rod(leg(axle-r),leg(axle-.6*r,-r*.39),r*.106,graphite,5);
      b.rod(leg(axle-.61*r,-r*.39),leg(axle-.13*r),r*.096,edge,5);
      if(i)b.box(x-.24*r,y+side*.33*r,root+(axle-root)*.34,1.67*r,.076,(axle-root)*.76,ceramic);
      else b.box(x+.39*r,y,root+(axle-root)*.25,.058,1.3*r,(axle-root)*.47,ceramic);
    }
    if(count>1)b.rod(leg(axle,-half),leg(axle,half),r*.25,steel);
    for(let k=0;k<count;k++){
      const center=x-half+k*2.32*r;
      b.rod([center,y-r*.49,axle],[center,y+r*.49,axle],r*.17,graphite);
      const n=[8,12,16][detail];
      if(!detail){
        b.loft([[-.73,1],[.73,1]],n,tyre,(u,v,w)=>[center+v*r,y+u*r,axle+w*r],true);
        continue;
      }
      for(const s of sides){
        const at=(u,v,w)=>[center+v*r,y+s*r*(u+.43),axle+w*r];
        b.loft([[-.303,.67],[-.265,.89],[-.181,1],[.184,1],[.271,.89],[.303,.67]],n,tyre,at,true);
        b.loft([[.291,.605],[.322,.523]],n,steel,at,true);
        if(detail===2) {
          b.loft([[.328,.41],[.338,.25]],12,graphite,at,true);
          b.loft([[.345,.20],[.37,.16]],10,chrome,at,true);
        }
      }
    }
  });
}

function controls(cfg) {
  const {moving:m,space,kind,d:{span:W,length:L,center:H},detail}=cfg;
  if(space)return;
  for(const j of sides) {
    const y=u=>j*u*W*.5;
    // Fowler flaps, moving down as they trail the wing. Positive rotation
    // about the right axis lowers an aft point in this coordinate frame.
    for(const [a,b] of [[.219,.479],[.487,.702]]){
      const x=u=>L*(-.090-(u-.20)*(kind==='regional'?.046:.141));
      const z=u=>H*(.316-.379*u);
      const pivot=[x((a+b)/2),0,z((a+b)/2)];
      m.joint('flaps',pivot,1,29*DEG,()=>{
        const p=(u,f,q=0)=>[x(u)-f*L*.069,y(u),z(u)+q];
        m.quad(p(a,0),p(b,0),p(b,1),p(a,1),0x9eacb6);
        m.quad(p(a,.91,-.015),p(b,.91,-.015),p(b,1.05),p(a,1.05),edge);
      });
      if(detail) {
        const ax=L*(-.05-(a-.22)*.128);
        const front=[ax,0,z(a)-.25*H];
        m.joint('spoilers',front,1,-43*DEG,()=>{
          const p=(u,t)=>[ax-(u-a)*.15*L-t*L*.045,y(u),z(u)-H*(.264-.113*u)];
          m.quad(p(a,0),p(b,0),p(b,1),p(a,1),0x7b8b97);
        });
      }
    }
  }
}
export function equipment15(cfg) {
  cfg.anchors.engines.forEach((engine,i)=>cfg.space?spaceDrive(cfg,engine,i):turbine(cfg,engine));
  controls(cfg);
  // The closed wheel wells mask the folded tires and struts. Keep these
  // indices contiguous so they can be culled with no material or draw split.
  cfg.closedCount=cfg.moving.index.length;
  for(let i=0;i<3;i++)truck(cfg,i);
}
