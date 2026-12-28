// Original service apron, delivery vehicles and powered flight effects.
// One group in the rotating scene, shared by both eyes. No simulation writes.
// Local +X spinward, +Y inward, +Z along the Ring axis. MIT.
import * as THREE from 'three';
import {TAU} from './fleet-view15-geometry.js';
import {Finish18,finish18,LAMP18,plume18,wash18,shade18} from './booster-style18.js';
import {RING} from './core.js';
import {STANDS18,RAIL18,FOOT18,shoe18,basis18} from './booster-flight18.js';

const R=RING.floor,metal=0x74868d,white=0xeff1e7,black=0x172332,amber=0xe3a335,body=0xc3d4d8;
const mint=0x048982,orange=0xe15c1c,coal=0x131d25,steel=0x526578,silver=0xb6c4cd;
const accent=b=>b.kind==='tanker'?mint:orange;
const basic=(opts={})=>new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,...opts});
const identity=[[1,0,0],[0,1,0],[0,0,1]];
// Stencilled identifiers. Stroke paths use the tank's tangent coordinates,
// so numbers stay on the plating seen from either side, including in XR.
const stencil={
  '1':[[.13,.77,.52,1,.52,0],[.05,.02,.96,.02]],
  '8':[[.2,1,.8,1,1,.87,1,.62,.82,.51,.18,.51,0,.62,0,.87,.2,1],
       [.18,.51,0,.4,0,.12,.18,0,.82,0,1,.12,1,.4,.82,.51]],
  '2':[[0,.78,0,.88,.16,1,.84,1,1,.88,1,.68,0,.18,0,.01,1,.01]],
  B:[[0,0,0,1,.8,1,1,.9,1,.61,.81,.51,0,.51],[.81,.51,1,.4,1,.09,.8,0,0,0]],
  R:[[0,0,0,1,.82,1,1,.83,1,.61,.82,.48,0,.48],[.48,.47,1,0]],
  I:[[.5,0,.5,1],[.05,0,.95,0],[.05,1,.95,1]],
  N:[[0,0,0,1,1,0,1,1]],E:[[1,0,0,0,0,1,1,1],[.01,.5,.8,.5]],
  F:[[0,0,0,1,1,1],[0,.51,.76,.51]],T:[[0,1,1,1],[.5,1,.5,0]]
};
function inscription(g,text,at,y,w,h,pen,colour,map){
  const step=w/(text.length-.24);
  for(let i=0;i<text.length;i++)for(const path of stencil[text[i]]){
    const offset=at-w/2+i*step;
    for(let j=0;j+3<path.length;j+=2){
      const x0=offset+path[j]*.76*step,x1=offset+path[j+2]*.76*step;
      const y0=y+path[j+1]*h,y1=y+path[j+3]*h;
      const scale=.5*pen/Math.hypot(x1-x0,y1-y0);
      const dx=(x1-x0)*scale,dy=(y1-y0)*scale;
      g.quad(map(x0-dy-.64*dx,y0+dx-.64*dy),map(x1-dy+.64*dx,y1+dx+.64*dy),
        map(x1+dy+.64*dx,y1-dx+.64*dy),map(x0+dy-.64*dx,y0-dx-.64*dy),colour);
    }
  }
}

function shellPanel(g,r,a0,a1,y0,y1,n,ink){
  const p=(i,y)=>[r*Math.sin(i),y,r*Math.cos(i)];
  for(let j=0;j<n;j++){
    const a=a0+(a1-a0)*j/n,b=a0+(a1-a0)*(j+1)/n;
    g.quad(p(a,y0),p(b,y0),p(b,y1),p(a,y1),ink);
  }
}
function pose(node,s,c,h,b=identity){
  const a=s/R,x=Math.sin(a),z=Math.cos(a);
  const col=([u,v,w])=>new THREE.Vector3(z*u-x*v,w,-x*u-z*v);
  node.position.set((R-h)*x,c,(R-h)*z);
  node.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(...b.map(col)));
}
function insert(root,mesh,name){
  mesh.name='freight18.'+name;root.add(mesh);return mesh;
}
function layer(root,g,mat,name){
  const geo=g.geometry();
  const m=insert(root,new THREE.Mesh(geo,mat),name);
  if(mat.transparent)mat.forceSinglePass=true;
  return m;
}
function lathe(g,rows,n,color,x=0,z=0,cap=true){
  g.loft(rows,n,color,(y,u,v)=>[x+u,y,z+v],cap);
}
function band(g,r0,r1,a,b,h,n,col){
  const p=(r,t)=>[r*Math.cos(t),h,r*Math.sin(t)];
  for(let i=0;i<n;i++){
    const u=a+(b-a)*i/n,v=a+(b-a)*(i+1)/n;
    g.quad(p(r0,u),p(r1,u),p(r1,v),p(r0,v),col);
  }
}
function mark(g,label){
  // Read from the Gateway windows. Raised strokes avoid bitmap textures.
  const segments=[[0,-1,1.56,.28],[.65,-.5,.27,1],[.65,.5,.27,1],
    [0,1,1.56,.28],[-.65,.5,.27,1],[-.65,-.5,.27,1],[0,0,1.56,.28],[0,0,.26,2]];
  const glyph={T:[0,7],C:[0,3,4,5],1:[7,3],2:[0,1,6,4,3]};
  for(let i=0;i<label.length;i++)for(const j of glyph[label[i]]){
    const [x,z,w,d]=segments[j];
    g.box(1.72*(x+(i-.5)*2.15),.065,10.35+1.72*z,w*1.72,.009,d*1.72,white);
  }
  if(label==='T1')g.quad([.63,.071,9.08],[1.69,.071,8.43],[1.97,.071,8.86],[.8,.071,9.56],white);
}
function stand(parent,b){
  const root=insert(parent,new THREE.Group(),b.label);
  pose(root,b.s,b.c,0);
  const g=new Finish18(),a=accent(b);
  band(g,0,15.4,0,TAU,.018,64,0x1c2930);
  for(let i=0;i<32;i++){
    const t=TAU*i/32,step=TAU/32;
    band(g,3.1,13.84,t+.004,t+step-.004,.031,3,i%2?0x475562:0x526576);
    band(g,14.23,15.16,t+.012,t+step-.012,.048,2,i%4? a:white);
    if(i%2===0)band(g,7.35,7.57,t,t+step,.048,2,white);
    if(i%4===0)band(g,13.88,15.5,t-.022,t+.022,.068,1,LAMP18.ice);
    band(g,8.12,8.20,t+.007,t+step-.007,.05,2,0x273746);
    if(i%4===1||i%4===2)band(g,13.06,13.24,t+.002,t+step-.002,.06,2,amber);
  }
  for(let i=-10;i<=10;i++)g.box(0,.049,i*.28,2*Math.sqrt(9-i*i*.0784),.012,.11,metal);
  band(g,3.03,3.23,0,TAU,.06,40,amber);
  band(g,3.28,3.64,0,TAU,.052,40,0x252f35);
  band(g,13.4,13.63,0,TAU,.06,56,white);
  // Steel uprights and two yellow safety ropes mark the walk reservation.
  const radius=RAIL18.r-.09;
  for(let i=0;i<24;i++){
    const t=TAU*i/24,end=TAU*(i+1)/24;
    g.box(radius*Math.cos(t),RAIL18.h/2,radius*Math.sin(t),.16,RAIL18.h,.16,metal);
    if(i%3===0)g.box(radius*Math.cos(t),RAIL18.h-.06,radius*Math.sin(t),.29,.12,.29,LAMP18.amber);
    for(const h of [.44,RAIL18.h-.065]){
      g.rod([radius*Math.cos(t),h,radius*Math.sin(t)],
        [radius*Math.cos(end),h,radius*Math.sin(end)],.058,i%2?amber:white,4);
    }
  }
  for(const [x,z] of FOOT18){
    g.box(x*4.1,.05,z*4.1,2.1,.014,2.1,0x25343c);
    g.box(x*4.1,.063,z*4.1,1.35,.01,1.35,a);
    g.box(x*4.1,.075,z*5.06,1.77,.02,.115,LAMP18.ice);
    // Low deck service cabinets. Stripe, latch and status diode on each.
    const u=x*9.1,v=z*5.55;
    g.box(u,.105,v,3.2,.18,1.98,black);
    g.box(u,.25,v,2.91,.22,1.68,metal);
    g.box(u-.57,.37,v,1.43,.07,1.47,0x344052);
    g.box(u+.87,.38,v,.91,.08,1.47,0x243347);
    g.box(u+.91,.44,v-.42,.56,.045,.15,LAMP18.go);
    g.box(u+.12,.41,v,.12,.025,1.54,amber);
    for(let j=-2;j<=2;j++)g.box(u-.57+j*.233,.43,v,.10,.06,1.16,coal);
    for(const r of [6.85,7.38]){
      const d=r/Math.SQRT2;
      g.quad([x*d,.085,z*(d+.8)],[x*(d+.8),.085,z*d],
        [x*(d+1),.085,z*d],[x*d,.085,z*(d+1)],amber);
    }
  }
  // Flush return well for the retractable freight link, on the far edge.
  g.box(0,.062,-11.8,3.8,.012,1.95,black);
  for(const x of [-1,1])g.box(x*.83,.073,-11.8,1.56,.009,1.62,a);
  // Recessed utility raceways pick up the arm at the far well.
  for(const i of [-1,1]){
    const path=[[.85*i,-11.72],[4.1*i,-11.3],[7.61*i,-8.18],[9.1*i,-6.2]];
    for(let j=1;j<path.length;j++){
      const [x0,z0]=path[j-1],[x1,z1]=path[j];
      g.rod([x0,.09,z0],[x1,.09,z1],.11,coal,5);
      g.rod([x0,.13,z0],[x1,.13,z1],.061,a,5);
    }
  }
  mark(g,b.label);
  // Follow the actual floor all the way to the outer lights. A single
  // tangent disc would disappear 24 mm below the deck at the edges.
  for(let i=0;i<g.pos.length;i+=3){
    const u=g.pos[i]/R,r=R-g.pos[i+1];
    g.pos[i]=r*Math.sin(u);g.pos[i+1]=R-r*Math.cos(u);
  }
  const coat=finish18('apron');
  Object.assign(coat,{polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
  const top=layer(root,g,coat,'apron');
  top.renderOrder=2;
  return root;
}
function airframe(b,fine){
  const g=new Finish18(),n=fine?24:16,a=accent(b);
  lathe(g,[[-6.0,1.35],[-5.55,2.3],[-4.7,2.65],[-2.5,2.65],[-1.7,2.3]],n,coal);
  lathe(g,[[-5.42,2.44],[-4.96,2.64]],n,a,0,0,false);
  lathe(g,[[-4.78,2.68],[-3,2.68]],n,body,0,0,false);
  lathe(g,[[-4.32,2.70],[-4.13,2.70]],n,steel,0,0,false);
  lathe(g,[[-7.45,1.24],[-7.1,1.15],[-6.45,.76],[-6.1,.72],[-5.7,1.14]],n,steel,0,0,false);
  lathe(g,[[-7.49,1.05],[-7.26,1],[-6.87,.78],[-6.53,.48]],n,black,0,0,false);
  lathe(g,[[-7.49,1.24],[-7.34,1.24]],n,0xb19570,0,0,false);
  lathe(g,[[-6.65,.99],[-6.47,.89]],n,silver,0,0,false);
  for(const [x,z] of FOOT18){
    g.box(1.83*x,-2.54,1.83*z,.73,1.3,.73,steel);
    g.box(1.83*x,-2.31,1.83*z,.78,.16,.76,amber);
  }
  for(let i=0;i<12;i++){
    const t=TAU*i/12;
    shellPanel(g,2.73,t-.13,t+.13,-4.03,-3.29,2,0x304453);
    for(const y of [-3.81,-3.59])shellPanel(g,2.76,t-.105,t+.105,y,y+.075,1,metal);
    if(i%3===0)shellPanel(g,2.74,t-.075,t+.075,-4.66,-4.48,1,LAMP18.ice);
  }
  if(b.kind==='tanker'){
    // Insulated pressure shell with a pair of independent side bottles.
    lathe(g,[[-2.25,2.18],[-1.6,2.73],[-.9,2.9],[6.25,2.9],[7,2.7],[7.68,2]],n,white);
    lathe(g,[[4.36,2.94],[5.96,2.94]],n,a,0,0,false);
    for(const y of [-.9,5.99])lathe(g,[[y,2.97],[y+.28,2.97]],n,black,0,0,false);
    for(const y of [-.51,4.12,5.76])lathe(g,[[y,2.963],[y+.085,2.963]],n,steel,0,0,false);
    for(let j=0;j<12;j++){
      const t=(j+.5)*TAU/12;
      shellPanel(g,2.965,t-.026,t+.026,5.99,6.26,1,j%3===1?LAMP18.ice:silver);
      if(j%6>0&&j%6<5)shellPanel(g,2.922,t-.013,t+.013,-.42,4.09,1,metal);
    }
    for(const i of [-1,1]){
      lathe(g,[[-2,.32],[-1.57,.54],[5.45,.54],[5.94,.33]],n/2,body,i*2.98);
      for(const y of [-1.1,4.2])lathe(g,[[y,.59],[y+.48,.59]],n/2,steel,i*2.98,0,false);
      lathe(g,[[4.85,.557],[5.39,.557]],n/2,a,i*2.98,0,false);
      g.box(2.98*i,-.08,.51,.46,.87,.25,coal);
      g.box(2.98*i,.12,.68,.26,.23,.096,LAMP18.amber);
      g.rod([2.98*i,.57,.48],[2.98*i,4.22,.48],.115,steel);
      g.rod([2.6*i,-1.43,1.25],[2.6*i,5.99,1.25],.105,metal);
      g.rod([2.42*i,-1.28,1.57],[2.42*i,6,1.57],.084,coal);
      // Recessed vertical sight glass. Graduations remain when empty.
      g.box(1.91*i,1.92,2.28*i,.36,4.17,.15,coal);
      for(let mark=0;mark<9;mark++)g.box(1.74*i,mark*.48,2.415*i,mark%2?.12:.21,.047,.044,steel);
      for(const y of [-.13,3.97])g.box(1.91*i,y,2.34*i,.41,.18,.17,metal);
      // Keel number and operator stencil printed onto the curved shell.
      const tank=(x,y)=>[i*2.963*Math.sin(x/2.963),y,i*2.963*Math.cos(x/2.963)];
      inscription(g,'18',-.17,.96,2.31,1.84,.218,black,tank);
      inscription(g,'BRINE',-.17,3.22,2.14,.49,.084,black,tank);
      const t=i===1?0:Math.PI;
      shellPanel(g,2.984,t-.389,t+.27,.49,.63,6,a);
      const badge=(x,y)=>[i*3*Math.sin(x/3),y,i*3*Math.cos(x/3)];
      g.panel([[0,5.65],[.42,5.04],[.36,4.79],[0,4.64],[-.36,4.79],[-.42,5.04]].map(([x,y])=>badge(x,y)),white);
      for(const s of [-1,1])shellPanel(g,2.985,t+s*.227,t+s*.51,5.02,5.19,3,white);
      if(fine){
        for(const y of [-.35,3.87])for(const x of [-.42,-.24,0,.24,.42]){
          const a=t+x;shellPanel(g,2.964,a-.014,a+.014,y,y+.065,1,metal);
        }
      }
    }
  }else{
    // Six enclosed cargo cassettes. The contents, not the racks, unload.
    g.box(0,2.69,0,1.42,10.44,4.42,black);
    for(const i of [-1,1])for(let k=0;k<3;k++){
      const y=-.56+3.18*k;
      g.box(i*1.6,y,0,2.72,2.97,4.55,k===1?0xfa8428:a);
      g.box(i*1.6,y+1.37,0,2.8,.19,4.73,steel);
      for(const side of [-1,1]){
        const x=i*1.6;
        g.box(x,y,side*2.3,2.36,2.24,.10,k===1?0x223544:0xb34c22);
        const flat=(u,v)=>[x+side*u,v,side*2.43];
        if(k===1)inscription(g,'2',0,y-.8,1.12,1.61,.22,white,flat);
        else{
          for(const j of [-1,0,1])g.box(x+j*.65,y-.04,side*2.4,.113,1.79,.09,orange);
          g.box(x,y+.56,side*2.455,1.54,.55,.06,black);
          if(k===2)inscription(g,'FRT',0,y+.4,1.15,.33,.066,white,(u,v)=>[x+side*u,v,side*2.506]);
          else for(let j=-3;j<=3;j++)g.box(x+.196*j,y+.56,side*2.5,j%2?.064:.126,.31,.022,silver);
        }
        for(const j of [-1,1]){
          g.box(x+j*.97,y,side*2.404,.09,2.24,.082,steel);
          g.box(x+j*.97,y-.42,side*2.45,.18,.44,.09,white);
          g.box(x+j*.97,y+.95,side*2.48,.22,.19,.08,amber);
        }
      }
      for(const z of [-1.55,-.78,0,.78,1.55])g.box(2.99*i,y,z,.12,2.37,.105,0xad481b);
    }
    for(const [x,z] of FOOT18){
      g.box(x*2.9,2.67,z*2.27,.27,10,.27,black);
      for(const y of [-1.86,.92,4.12,7.26])g.box(x*2.9,y,z*2.27,.32,.33,.37,amber);
    }
    for(const z of [-1,1])g.box(0,2.52,2.441*z,.34,9.5,.15,black);
    g.box(0,7.53,0,5.91,.68,4.85,metal);
  }
  lathe(g,[[7.36,2.12],[8.04,2.43],[9.35,2.41]],n,body);
  lathe(g,[[8.22,2.45],[9.14,2.45]],n,black,0,0,false);
  lathe(g,[[7.82,2.35],[7.96,2.45]],n,steel,0,0,false);
  lathe(g,[[9.28,2.43],[10.45,2.13],[11.45,1.55],[12.1,.82],[12.35,.22]],n,white);
  lathe(g,[[11.35,1.65],[11.77,1.25]],n,a,0,0,false);
  lathe(g,[[10.41,2.18],[10.49,2.14]],n,steel,0,0,false);
  lathe(g,[[12.13,.83],[12.35,.61],[12.4,.24]],12,black);
  for(let j=0;j<12;j++){
    const t=j*TAU/12;
    shellPanel(g,2.495,t-.19,t+.19,8.31,9.065,2,LAMP18.pane);
    shellPanel(g,2.508,t-.135,t+.135,8.86,8.95,2,j%3===0?LAMP18.ice:LAMP18.blue);
    if(j%3===0)shellPanel(g,2.47,t-.064,t+.064,8.015,8.159,1,LAMP18.amber);
    if(fine){
      g.rod([2.44*Math.sin(t),9.32,2.44*Math.cos(t)],
        [1.61*Math.sin(t),11.41,1.61*Math.cos(t)],.028,silver,4);
    }
  }
  for(const i of [-1,1]){
    g.box(i*1.58,9.85,1.64,.37,.54,.45,black);
    g.box(i*1.58,9.93,1.901,.26,.24,.125,LAMP18.pane);
  }
  if(fine){
    for(const y of [-6.95,-6.72,-6.48])lathe(g,[[y,-.54*y-2.66],[y+.08,-.54*y-2.7]],n,amber,0,0,false);
    for(const [x,z] of FOOT18)g.rod([1.75*x,-5.53,1.75*z],[1.75*x,-3,1.75*z],.13,black);
  }
  return g;
}
function legs(gear,fine){
  const g=new Finish18(),[d,y]=shoe18(gear);
  for(const [x,z] of FOOT18){
    const p=[d*x,y+.32,d*z];
    g.rod([1.78*x,-2.38,1.78*z],p,.23,white);
    g.rod([1.7*x,-5.2,1.42*z],p,.19,amber);
    if(fine)g.rod([1.22*x,-5.14,1.9*z],p,.13,metal);
    g.box(d*x,y+.16,d*z,1.07,.32,1.07,black);
    g.box(d*x,y+.37,d*z,.7,.23,.7,metal);
  }
  return g;
}
function rocket(parent,b,fine){
  const root=insert(parent,new THREE.Group(),b.callsign);
  const skin=layer(root,airframe(b,fine),finish18(),'body');
  const shoes=layer(root,legs(0,fine),skin.material,'gear');
  const geo=shoes.geometry,rest=geo.attributes.position.array.slice(),open=legs(1,fine).pos;
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(),15);
  const uv=new Finish18();
  // A vertical payload gauge on each side depletes with actual receipts.
  for(const i of [-1,1]){
    if(b.kind==='cargo')uv.box(0,4.12,i*2.535,.11,8.24,.06,LAMP18.amber);
    else uv.box(1.91*i,1.93,i*2.37,.17,3.86,.075,LAMP18.light);
  }
  const gauge=layer(root,uv,basic(),'inventory');
  gauge.position.y=b.kind==='cargo'?-1.56:-.02;
  const plume=plume18(fine);
  insert(root,plume.mesh,'plume');
  const pulses=new Finish18();
  lathe(pulses,[[12.32,.21],[12.78,.21]],8,0xff3636);
  for(const x of [-1,1])pulses.box(x*2.66,-3.45,0,.27,.37,.52,x>0?0x36ff98:0xff3636);
  const lights=layer(root,pulses,basic({toneMapped:false}),'beacons');
  let lastGear=-1;
  function update(q){
    const basis=basis18(q);
    pose(root,q.s,q.c,q.h,basis);
    if(q.gear!==lastGear){
      const attr=geo.attributes.position,v=attr.array;
      for(let j=0;j<v.length;j++)v[j]=rest[j]+(open[j]-rest[j])*q.gear;
      attr.needsUpdate=true;lastGear=q.gear;
    }
    gauge.scale.y=q.payload/b.payload;gauge.visible=gauge.scale.y>.0001;
    skin.material.color.set(q.damage?0x796961:0xffffff);
    lights.visible=!q.damage&&q.clock%1.05<.28;
    skin.material.userData.coat.hot.value=Math.sqrt(q.thrust);
    plume.update(q,basis);
  }
  return {root,update};
}

function serviceArm(b){
  const g=new Finish18(),a=accent(b);
  if(b.kind==='cargo'){
    // Telescoping freight case with two guide rails, safety rungs and
    // illuminated seams. The moving part stays inside the live sweep.
    g.box(0,.5,0,1.08,1,.85,steel);
    for(const i of [-1,1]){
      g.box(.59*i,.5,0,.17,.97,1,amber);
      g.box(.65*i,.5,0,.09,.91,.57,black);
      for(const z of [-1,1])g.box(.48*i,.5,z*.46,.08,.97,.11,silver);
    }
    for(let j=0;j<12;j++)g.box(0,(j+.5)/12,0,1.18,.022,1.07,j%4?black:LAMP18.amber);
  }else{
    // Insulated fuel line, return line and the two hydraulic stays.
    lathe(g,[[0,.32],[1,.32]],10,coal);
    for(const i of [-1,1]){
      lathe(g,[[.03,.135],[.97,.135]],7,a,i*.41);
      lathe(g,[[.05,.07],[.96,.07]],6,silver,i*.34,.36);
    }
    for(let j=0;j<11;j++){
      const h=.062+.085*j;
      lathe(g,[[h,.39],[h+.022,.39]],10,j%3?steel:LAMP18.ice,0,0,false);
      if(j%2===0)g.box(0,h+.011,0,1.19,.024,.26,amber);
    }
    for(const h of [0,.95])lathe(g,[[h,.56],[h+.045,.56]],10,metal);
  }
  return g;
}

function equipment(parent,b,fine){
  const root=stand(parent,b),ship=rocket(parent,b,fine);
  const link=layer(root,serviceArm(b),finish18('pipe'),'umbilical');
  link.position.set(0,.08,-11.8);
  const vapour=wash18(fine),dark=shade18();
  const cloud=insert(parent,vapour.mesh,'wash'),shadow=insert(parent,dark.mesh,'load shadow');
  const end=new THREE.Vector3(),axis=new THREE.Vector3(0,1,0);
  function update(q){
    ship.root.visible=!!q?.visible;
    shadow.visible=cloud.visible=link.visible=false;
    if(!ship.root.visible)return;
    ship.update(q);
    if(q.link>0){
      link.visible=true;
      end.set(q.s-b.s,q.h-4.15,q.c-b.c-2.15).sub(link.position);
      link.scale.y=end.length()*q.link;link.quaternion.setFromUnitVectors(axis,end.normalize());
      link.material.userData.coat.feed.value=q.flow>0?1:0;
      link.material.userData.coat.flow.value=(q.clock*1.85)%1;
    }
    dark.update(q);vapour.update(q);
    if(shadow.visible)pose(shadow,q.s,q.c,.14);
    if(cloud.visible)pose(cloud,q.s,q.c,.14);
  }
  return {root,ship,update};
}

export class BoosterView18 {
  constructor(){
    this.group=new THREE.Group();this.group.name='Gateway freight';
    this.units=new Map();this.tier=null;
  }
  draw(parent,actors=[],eye=null,tier=2){
    const fine=tier>0;
    if(this.tier!==null&&this.tier!==fine)this.dispose();
    this.tier=fine;
    if(this.group.parent!==parent)parent.add(this.group);
    this.group.visible=true;
    for(const b of Object.values(STANDS18)){
      const q=actors.find(v=>v.kind===b.kind);
      const far=eye&&Math.hypot((eye[0]??eye.x)-R*Math.sin(b.s/R),(eye[1]??eye.y)-b.c,
        (eye[2]??eye.z)-R*Math.cos(b.s/R))>(fine?4500:2350);
      let u=this.units.get(b.kind);
      if(far){if(u){u.root.visible=false;u.update(null);}continue;}
      if(!u){u=equipment(this.group,b,fine);this.units.set(b.kind,u);}
      u.root.visible=true;u.update(q);
    }
  }
  hide(){this.group.visible=false;}
  dispose(){
    const materials=new Set();
    this.group.traverse(m=>{
      if(m.geometry)m.geometry.dispose();
      if(m.material)materials.add(m.material);
      if(m.isInstancedMesh)m.dispose();
    });
    for(const m of materials)m.dispose();
    this.group.clear();this.group.removeFromParent();this.units.clear();this.tier=null;
  }
}
