// Meadowlark 24 · the yellow high-wing trainer, drawn at its actual size.
// All parts are in metres with +X through the spinner and +Z starboard.
// The renderer reads one accepted state. It never winds the motor or flies.
// MIT.
import * as T from 'three';

const {sin,cos,PI}=Math;
const tau=PI*2;
const yellow=0xffb917, sun=0xffcc2e, red=0xc42d18, scarlet=0xf34821;
const navy=0x19283a, smoke=0x283848, tyre=0x171a20, nickel=0x98aabd;
const cream=0xfff1cf, glass=0x16445b, blue=0x396780, honey=0xda7910;
const V=(x,y,z)=>new T.Vector3(x,y,z);

// Vertex-colour batches by moving part. The thin pinstripes, elevator,
// leading-edge sections and windows are geometry, without texture fetches.
function part(root,name,m,x=0,y=0,z=0) {
  const p=[],c=[],tones=new Map();
  function tri(a,b,d,t) {
    if(!tones.has(t)) tones.set(t,new T.Color(t).toArray());
    const col=tones.get(t);
    p.push(...a,...b,...d);
    c.push(...col,...col,...col);
  }
  function poly(row,t) {
    for(let k=1;k+1<row.length;k++) tri(row[0],row[k],row[k+1],t);
  }
  // A loft is built from counterclockwise sections viewed from the high end.
  function skin(a,b,t) {
    for(let j=0;j<a.length;j++) {
      const k=(j+1)%a.length;
      const tone=typeof t==='function'?t(j):t;
      tri(a[j],a[k],b[k],tone);
      tri(a[j],b[k],b[j],tone);
    }
  }
  function rod(a,b,r,t,n=7,r2=r) {
    const A=V(...a),B=V(...b),d=B.clone().sub(A).normalize();
    const u=V(0,1,0);
    if(Math.abs(d.y)>.89) u.set(0,0,1);
    u.cross(d).normalize();
    const v=d.clone().cross(u);
    const ring=(o,r)=>Array.from({length:n},(_,j)=>{
      const a=tau*j/n;
      return o.clone().addScaledVector(u,r*cos(a)).addScaledVector(v,r*sin(a)).toArray();
    });
    const aa=ring(A,r),bb=ring(B,r2);
    skin(aa,bb,t);
    poly(aa.reverse(),t);
    poly(bb,t);
  }
  function slab(outline,z,d,t,edge=t) {
    const a=outline.map(([x,y])=>[x,y,z-d*.5]);
    const b=outline.map(([x,y])=>[x,y,z+d*.5]);
    skin(a,b,edge);
    poly(a.reverse(),t);
    poly(b,t);
  }
  function finish() {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(c,3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const mesh=new T.Mesh(g,m);
    mesh.name=name;
    mesh.position.set(x,y,z);
    mesh.castShadow=mesh.receiveShadow=true;
    root.add(mesh);
    return mesh;
  }
  return {poly,tri,skin,rod,slab,finish};
}

// Two hand-lettered insignia. Segments are arranged on each surface so the
// stencil follows the nearby local slope instead of floating over the paint.
function number24(o,map,ink) {
  const bar=(x0,y0,x1,y1)=>{
    const w=.035;
    o.poly([[x0-w,y0-w],[x1+w,y0-w],[x1+w,y1+w],[x0-w,y1+w]].map(([u,v])=>map(u,v)),ink);
  };
  for(const rect of [
    [0,1,.35,1],[.35,.52,.35,1],[0,.52,.35,.52],[0,0,0,.52],[0,0,.35,0],
    [.56,.48,.56,1],[.56,.48,.95,.48],[.91,0,.91,1]
  ]) bar(...rect);
}

function fuselage(o) {
  // Section, keel, shoulder and rounded cowling. Continuous stripes are
  // boundaries in the shell, including under the tailplane.
  const sections=[
    [-.668,.025,.014,.023],[-.612,.024,.023,.031],[-.45,.016,.04,.047],
    [-.239,.002,.068,.071],[-.115,-.001,.081,.087],[.075,-.001,.084,.088],
    [.194,.001,.082,.085],[.266,.003,.077,.079],[.338,.004,.071,.072],
    [.355,.004,.068,.069],[.37,.004,.062,.063]
  ];
  const profile=[
    [1,0],[.91,.73],[.63,.96],[.43,1],[.21,1],[.08,1],[-.07,1],[-.22,1],[-.64,.94],
    [-.95,.58],[-1,0],[-.95,-.58],[-.64,-.94],[-.22,-1],[-.07,-1],[.08,-1],
    [.21,-1],[.43,-1],[.63,-.96],[.91,-.73]
  ];
  const ring=([x,y,w,h])=>profile.map(([v,u])=>[x,y+v*h,u*w]);
  const rows=sections.map(ring);
  for(let i=1;i<rows.length;i++) {
    o.skin(rows[i-1],rows[i],j=>{
      if(i===10) return navy;
      if(i===9) return cream;
      const k=j<10?j:19-j;
      if(k===4 || k===6) return cream;
      if(k===5) return red;
      if(k===7) return navy;
      if(k>=9) return honey;
      return k<2?sun:yellow;
    });
  }
  o.poly(rows[0].slice().reverse(),honey);
  o.poly(rows.at(-1),tyre);

  // Slanted glazing, aluminium-framed doors and the windscreen divider.
  const rib=[[-.236,.062],[-.177,.145],[.091,.145],[.159,.065]];
  for(const s of [-1,1]) {
    const z=.066*s;
    const glassSide=(a,b,c,d,color)=>o.poly([a,b,c,d].map(([x,y])=>[x,y,z]),color);
    glassSide(rib[0],rib[1],[-.094,.145],[-.094,.064],glass);
    glassSide([-.094,.064],[-.094,.145],rib[2],rib[3],glass);
    o.poly([[-.017,.121],[.012,.141],[.085,.141],[.101,.121]].map(([x,y])=>[x,y,z+s*.0009]),blue);
    for(let i=0;i<3;i++) o.rod([...rib[i],z],[...rib[i+1],z],.006,yellow);
    o.rod([-.094,.061,z],[-.094,.146,z],.0055,cream);
    o.rod([.038,.059,z],[.038,.146,z],.0035,yellow);
    o.rod([-.235,.062,z],[.154,.065,z],.0045,cream);
    o.rod([-.068,.046,.08*s],[-.039,.046,.082*s],.0028,navy);
    for(let j=0;j<4;j++) {
      const x=.211+.024*j;
      const stop=(.083-.00175*j)*s;
      o.rod([x,.047,stop*.963],[x+.013,.016,stop],.0058,navy,6);
    }
    // Cross-braced lift struts and small ferrules at the strut roots.
    for(const x of [-.115,.057]) {
      const bottom=[.055,-.054,.059*s],top=[x,.168,.493*s];
      o.rod(bottom,top,.0055,smoke);
      o.rod([x,.167,.493*s],[x,.177,.493*s],.0105,red);
    }
    o.rod([-.03,.054,.074*s],[-.054,.132,.30*s],.0027,nickel);
    o.rod([.096,-.054,.05*s],[-.058,-.204,.13*s],.0073,nickel);
    o.rod([-.124,-.046,.056*s],[-.058,-.204,.13*s],.0102,navy);
    o.rod([-.066,-.184,.122*s],[-.058,-.204,.13*s],.0134,cream);
  }
  for(const [a,b] of [[rib[0],rib[1]],[rib[2],rib[3]]]) {
    o.poly([[...a,-.066],[...b,-.066],[...b,.066],[...a,.066]],blue);
    o.rod([...a,0],[...b,0],.0034,cream);
  }
  o.rod([-.058,-.204,-.139],[-.058,-.204,.139],.0087,smoke);
  // Short nose strut leaves room for rotation as the wing starts to lift.
  o.rod([.245,-.055,0],[.292,-.164,0],.0095,navy);
  for(const s of [-1,1]) {
    o.rod([.292,-.161,0],[.29,-.184,.016*s],.006,nickel);
    o.rod([.29,-.184,.016*s],[.276,-.218,.016*s],.006,nickel);
  }
  o.rod([.276,-.218,-.013],[.276,-.218,.013],.042,tyre,16);
  o.rod([.276,-.218,-.014],[.276,-.218,.014],.021,cream,12);
  o.rod([.367,.004,0],[.404,.004,0],.021,nickel,12);
  o.rod([.401,.004,0],[.429,.004,0],.047,red,18,.040);
  o.rod([.429,.004,0],[.456,.004,0],.040,scarlet,18,.023);
  o.rod([.456,.004,0],[.464,.004,0],.023,red,18,.004);
}

function wing(o,side,aileron) {
  // Slight dihedral and camber. The span breaks are the actual paint edges.
  const cuts=[0,.093,.287,.334,.518,.556,.567,.607,.646,.658,.718,.73,.779,.806,.82];
  const bands=[sun,yellow,yellow,yellow,cream,navy,navy,yellow,cream,navy,cream,red,red,scarlet];
  const height=z=>.157+.042*z;
  const chord=z=>.271-.019*z-Math.max(0,z-.779)*1.52;
  const section=(d,rear)=>{
    const c=chord(d),y=height(d);
    const cross=rear?
      [[.795,.031],[1,.008],[1,-.009],[.795,-.013]]:
      [[0,0],[.017,.031],[.09,.056],[.265,.067],[.56,.051],[.785,.032],
       [.785,-.013],[.52,-.021],[.16,-.031],[.046,-.023]];
    const row=cross.map(([u,v])=>[
      rear?-(u-.795)*c:.089-c*u,
      rear? (v-.01)*c+.042*(d-.287):y+(v-.01)*c,
      side*d
    ]);
    return side>0?row:row.reverse();
  };
  for(let k=1;k<cuts.length;k++) {
    const l=cuts[k-1],r=cuts[k];
    const a=section(l,false),b=section(r,false);
    o.skin(a,b,bands[k-1]);
    if(k===cuts.length-1) o.poly(b,bands[k-1]);
    const fixed=l<.287 || r>.779, trailing=fixed?o:aileron;
    const aft=d=>section(d,true).map(([x,y,z])=>fixed?
      [x+.089-chord(d)*.795,y+height(.287),z]:[x,y,z]);
    const low=aft(l),high=aft(r);
    trailing.skin(low,high,k<=4?navy:bands[k-1]);
    if(l===.287 || l===.779) trailing.poly(low.reverse(),navy);
    if(r===.287 || r===.779 || r===.82) trailing.poly(high,navy);
  }
  // Stencil across the flat crown of the airfoil, mirrored in placement
  // on the two wings so a pilot can read a number from either side.
  number24(o,(u,v)=>{
    const d=.368+(side>0?u:1-u)*.118;
    return [-.056+.104*v,height(d)+.016,side*d];
  },navy);
  // Navigation lenses in the tip fairing.
  o.rod([.03,.192,.809*side],[.03,.192,.82*side],.008,
    side===1?0x57fbb6:0xf93224,8);
}

function tail(o,elevator,rudder) {
  o.slab([[-.616,.029],[-.45,.029],[-.553,.218],[-.58,.239],[-.616,.239]],0,.018,yellow);
  o.slab([[-.616,.205],[-.548,.205],[-.565,.231],[-.616,.231]],0,.020,red);
  rudder.slab([[-.064,0],[0,0],[0,.21],[-.04,.21],[-.063,.185]],0,.018,yellow,red);
  rudder.slab([[-.064,.171],[0,.171],[0,.197],[-.056,.197]],0,.021,red);
  for(const side of [-1,1]) {
    number24(o,(u,v)=>[-.606+.065*(side<0?1-u:u),.093+.079*v,.0095*side],navy);
  }
  const tab=(x,h,w)=>[[x,h],[x+w,h],[x+w,.057],[x,.057]];
  o.slab(tab(-.595,.038,.128),0,.516,yellow,honey);
  elevator.slab([[-.083,-.008],[0,-.008],[0,.008],[-.083,.008]],0,.506,yellow,navy);
  for(const s of [-1,1]) {
    o.slab(tab(-.595,.037,.128),.238*s,.035,red);
    elevator.slab([[-.083,-.009],[0,-.009],[0,.009],[-.083,.009]],.236*s,.035,red);
    o.rod([-.565,.047,.182*s],[-.575,.169,.009*s],.0016,nickel,5);
  }
}

function wheels(o) {
  for(const side of [-1,1]) {
    const axle=(a,b,r,t,r2=r)=>o.rod([0,0,a*side],[0,0,b*side],r,t,18,r2);
    axle(.118,.124,.046,tyre,.056);
    axle(.124,.152,.056,tyre);
    axle(.152,.159,.056,smoke,.046);
    axle(.159,.161,.032,cream);
    axle(.161,.164,.016,red);
    axle(.164,.166,.007,nickel);
    for(let i=0;i<4;i++) {
      const x=.024*cos(i*PI/2),y=.024*sin(i*PI/2);
      o.rod([x,y,.16*side],[x,y,.162*side],.004,navy,5);
    }
  }
}
function blades(o) {
  for(const s of [-1,1]) {
    const section=(r,w,x)=>{
      const z=s*(.011-r*.12);
      return [[x-.006,s*r,z-w],[x+.005,s*r,z-w],[x+.004,s*r,z+w],[x-.005,s*r,z+w]];
    };
    const cuts=[[.026,.009,.002],[.063,.017,.001],[.134,.016,0],
      [.16,.014,0],[.174,.013,0],[.186,.010,-.002],[.19,.003,-.003]];
    for(let i=1;i<cuts.length;i++) o.skin(section(...cuts[i-1]),section(...cuts[i]),
      i<=3?navy:i===4?cream:scarlet);
    o.poly(section(...cuts.at(-1)),scarlet);
  }
}

export function buildModel24(parent) {
  const root=new T.Group();
  root.name='Meadowlark 24';
  parent?.add(root);
  // Each paint colour shares a single enamel material. Thin window panels
  // and the small control surfaces are visible from either side.
  const paint=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.56,metalness:.06});
  const o=part(root,'Trainer',paint);
  const elev=part(root,'Elevator',paint,-.599,.048,0);
  const rud=part(root,'Rudder',paint,-.62,.029,0);
  const wheel=part(root,'Landing gear',paint,-.058,-.204,0);
  const prop=part(root,'Propeller',paint,.392,.004,0);
  const ailerons=[];
  for(const side of [-1,1]) {
    const a=part(root,side===1?'Right flaperon':'Left flaperon',paint,-.119,.169,0);
    wing(o,side,a);
    ailerons.push(a.finish());
  }
  fuselage(o);
  tail(o,elev,rud);
  wheels(wheel);
  blades(prop);
  o.finish();
  const elevator=elev.finish(),rudder=rud.finish(),gear=wheel.finish(),screw=prop.finish();
  const propMat=new T.MeshBasicMaterial({color:0xf1d8aa,transparent:true,
    opacity:0,depthWrite:false,side:T.DoubleSide});
  propMat.forceSinglePass=true;
  const disc=new T.Mesh(new T.RingGeometry(.045,.189,44),propMat);
  disc.name='Propeller blur';
  disc.position.copy(screw.position);
  disc.rotation.y=PI/2;
  root.add(disc);

  function update(s) {
    root.position.set(s.x,s.y,s.z);
    root.rotation.set(s.roll,PI/2-s.yaw,s.pitch,'YZX');
    gear.rotation.z=-s.wheel;
    screw.rotation.x=s.prop;
    disc.visible=s.rpm>650;
    propMat.opacity=Math.min(.155,Math.max(0,(s.rpm-650)*.000062));
    rudder.rotation.y=.31*s.rollStick;
    elevator.rotation.z=-.38*s.elevator;
    const spoiler=-.46*s.spoiler;
    ailerons[0].rotation.z=spoiler+.31*s.rollStick;
    ailerons[1].rotation.z=spoiler-.31*s.rollStick;
    return root;
  }
  function dispose() {
    root.removeFromParent();
    for(const mesh of root.children) mesh.geometry.dispose();
    paint.dispose();
    propMat.dispose();
  }
  return {root,update,dispose};
}
